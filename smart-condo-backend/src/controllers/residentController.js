// src/controllers/residentController.js
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

// 1. Tüm Sakinleri Getir
const getResidents = async (req, res) => {
  try {
    const residents = await prisma.user.findMany({
      where: { role: { in: ['TENANT', 'LANDLORD', 'APPLICANT'] } },
      include: { unit: true, payments: true },
      orderBy: { createdAt: 'desc' }
    });

    const formattedResidents = residents.map(user => {
      const totalDebt = user.payments
        .filter(p => p.status === 'PENDING' || p.status === 'OVERDUE')
        .reduce((sum, p) => sum + Number(p.amount), 0);

      return {
        id: user.id,
        unit: user.unit ? user.unit.unitNumber : 'No Unit',
        name: user.fullName,
        email: user.email,
        avatar: user.avatarUrl || "https://i.pravatar.cc/150?u=default",
        role: user.role,
        status: totalDebt > 0 ? 'Debt' : (user.status === 'ACTIVE' ? 'Paid' : user.status),
        lastActivity: "Just now",
        debt: totalDebt
      };
    });

    res.json(formattedResidents);
  } catch (error) {
    res.status(500).json({ message: "Sakinler listelenirken hata oluştu." });
  }
};

// 2. YENİ SAKİN EKLE
const addResident = async (req, res) => {
  const { unit, name, email, role, status, password } = req.body;

  try {
    // A. Validasyonlar
    if (!name || !email) {
      return res.status(400).json({ message: "İsim ve e-posta zorunludur." });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ message: "Bu e-posta adresi zaten kayıtlı." });
    }

    // B. Daire (Unit) İşlemi
    let foundUnit = null;
    if (unit) {
        foundUnit = await prisma.unit.findFirst({
            where: { unitNumber: unit }
        });
        
        // Daire yoksa otomatik oluştur
        if (!foundUnit) {
            foundUnit = await prisma.unit.create({
                data: { blockName: unit.charAt(0).toUpperCase(), unitNumber: unit, floorNumber: 1 }
            });
        }
    }

    // C. Kullanıcıyı Oluştur (Şifre formdan gelmezse varsayılan 123456 olacak)
    const plainPassword = password && password.trim() !== '' ? password : '123456';
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const newUser = await prisma.user.create({
      data: {
        fullName: name,
        email: email,
        passwordHash: hashedPassword,
        role: role.toUpperCase(), 
        status: 'ACTIVE', 
        unitId: foundUnit ? foundUnit.id : null, // Unit yoksa null kalır
        avatarUrl: `https://i.pravatar.cc/150?u=${Date.now()}`
      }
    });

    res.status(201).json(newUser);

  } catch (error) {
    console.error("Add Resident Error:", error);
    res.status(500).json({ message: "Sakin eklenirken sunucu hatası oluştu." });
  }
};

// 3. SAKİN DÜZENLE (Durum / Status Güncellemesi Eklendi)
const editResident = async (req, res) => {
    const { id } = req.params;
    const { unit, name, email, role, status } = req.body;

    try {
        // 1. Daireyi Güncelle/Oluştur
        let targetUnitId = null;
        if (unit && unit.trim() !== '' && unit !== 'No Unit') {
            let foundUnit = await prisma.unit.findFirst({ where: { unitNumber: unit } });
            
            if (!foundUnit) {
                foundUnit = await prisma.unit.create({
                    data: { blockName: unit.charAt(0).toUpperCase(), unitNumber: unit, floorNumber: 1 }
                });
            }
            targetUnitId = foundUnit.id;
        }

        // 2. Kullanıcıyı Güncelle
        const updatedUser = await prisma.user.update({
            where: { id: parseInt(id) },
            data: {
                fullName: name,
                email: email,
                role: role.toUpperCase(),
                unitId: targetUnitId,
                // YENİ EKLENEN: Arayüzden gelen status'u (MOVED_OUT vb.) veritabanına büyük harfle yazar
                ...(status && { status: status.toUpperCase() })
            },
            include: { unit: true } // Güncellenmiş daire bilgisiyle geri dön
        });

        // 3. Frontend'in beklediği formata çevirip gönder
        res.json({
            id: updatedUser.id,
            unit: updatedUser.unit ? updatedUser.unit.unitNumber : 'No Unit',
            name: updatedUser.fullName,
            email: updatedUser.email,
            role: updatedUser.role,
            status: updatedUser.status === 'ACTIVE' ? 'Paid' : updatedUser.status,
            lastActivity: "Updated just now"
        });

    } catch (error) {
        console.error("Edit Resident Error:", error);
        res.status(500).json({ message: "Kullanıcı güncellenirken hata oluştu." });
    }
};

// 4. SAKİN ONAYLAMA
const approveResident = async (req, res) => {
  const { id } = req.params; 

  try {
    const updatedUser = await prisma.user.update({
      where: { id: parseInt(id) }, 
      data: { status: 'ACTIVE' }
    });

    res.json({ message: "Sakin başarıyla onaylandı.", user: updatedUser });
  } catch (error) {
    console.error("Approve Error:", error);
    res.status(500).json({ message: "Onaylama işlemi sırasında bir hata oluştu." });
  }
};

// 5. TOPLU MESAJ GÖNDERME
const sendBulkMessage = async (req, res) => {
    const { userIds, message } = req.body;

    if (!userIds || userIds.length === 0 || !message) {
        return res.status(400).json({ message: "Geçerli kullanıcılar ve mesaj gerekli." });
    }

    try {
        // Seçili her kullanıcı için bir bildirim (Notification) objesi oluşturuyoruz
        const notificationsData = userIds.map(id => ({
            userId: id,
            title: "Admin Announcement 📢",
            message: message,
            type: "info"
        }));

        // Prisma createMany ile tek seferde toplu kayıt atıyoruz
        await prisma.notification.createMany({
            data: notificationsData
        });

        res.status(200).json({ message: "Mesaj başarıyla gönderildi!" });
    } catch (error) {
        console.error("Bulk Message Error:", error);
        res.status(500).json({ message: "Mesajlar gönderilirken bir hata oluştu." });
    }
};

module.exports = { getResidents, addResident, editResident, approveResident, sendBulkMessage };