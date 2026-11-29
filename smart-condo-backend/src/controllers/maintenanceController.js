// src/controllers/maintenanceController.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const statusToDb = { 'New': 'NEW', 'In Progress': 'IN_PROGRESS', 'Resolved': 'RESOLVED' };
const statusToFront = { 'NEW': 'New', 'IN_PROGRESS': 'In Progress', 'RESOLVED': 'Resolved' };

const prioToDb = { 'Low': 'LOW', 'Medium': 'MEDIUM', 'High': 'HIGH', 'Emergency': 'EMERGENCY' };
const prioToFront = { 'LOW': 'Low', 'MEDIUM': 'Medium', 'HIGH': 'High', 'EMERGENCY': 'Emergency' };

// 1. Tüm Biletleri Getir
const getTickets = async (req, res) => {
  try {
    const tickets = await prisma.ticket.findMany({
      include: {
        user: { select: { fullName: true, unit: { select: { unitNumber: true } } } },
        logs: { 
          include: { user: { select: { fullName: true } } },
          orderBy: { createdAt: 'desc' }
        },
        photos: true // YENİ: Biletin fotoğraflarını da veritabanından çek
      },
      orderBy: { createdAt: 'desc' }
    });

    const formattedTickets = tickets.map(t => ({
      id: t.id,
      resident: t.user ? t.user.fullName : 'Unknown',
      unit: t.user?.unit ? t.user.unit.unitNumber : '-',
      category: t.category,
      priority: prioToFront[t.priority] || 'Low',
      status: statusToFront[t.status] || 'New',
      title: t.title,
      description: t.description,
      date: t.createdAt,
      // YENİ: Fotoğrafların URL'lerini düz bir diziye çevir
      photos: t.photos ? t.photos.map(p => p.photoUrl) : [],
      activityLog: t.logs.map((log, index) => ({
        title: log.actionText, 
        time: new Date(log.createdAt).toLocaleDateString(),
        user: log.user ? log.user.fullName : 'System',
        active: index === 0
      }))
    }));

    res.json(formattedTickets);
  } catch (error) {
    console.error("Get Tickets Error:", error);
    res.status(500).json({ message: "Biletler alınamadı." });
  }
};

// 2. Yeni Bilet Oluştur (YENİ: Fotoğraf desteği eklendi)
const createTicket = async (req, res) => {
  // FormData kullandığımız için veriler req.body'den, dosya ise req.file'dan gelir.
  const { resident, unit, category, priority, title, description } = req.body;
  const loggedInUserId = req.user.id; 
  
  // Eğer Multer bir dosya yakaladıysa URL'sini oluştur
  const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    let targetUser = await prisma.user.findFirst({ 
        where: { fullName: { equals: resident, mode: 'insensitive' } } 
    });

    if (!targetUser) {
        return res.status(400).json({ message: `Veritabanında '${resident}' adında bir sakin bulunamadı. Lütfen tam adını doğru girin.` });
    }
    
    // Bileti oluştururken fotoğrafı da TicketPhoto tablosuna ekliyoruz
    const newTicket = await prisma.ticket.create({
      data: {
        userId: targetUser.id,
        title,
        description,
        category,
        priority: prioToDb[priority] || 'LOW',
        status: 'NEW',
        logs: {
          create: { 
              actionText: 'Ticket Created',
              userId: loggedInUserId 
          } 
        },
        // Eğer fotoğraf varsa TicketPhoto tablosuna bağla
        ...(photoUrl && {
            photos: {
                create: { photoUrl: photoUrl }
            }
        })
      },
      include: { user: { include: { unit: true } }, logs: { include: { user: true } }, photos: true }
    });

    res.status(201).json(newTicket);
  } catch (error) {
    console.error("Create Ticket Error:", error);
    res.status(500).json({ message: "Bilet oluşturulamadı." });
  }
};

// 3. Bileti Güncelle
const updateTicket = async (req, res) => {
  const { id } = req.params;
  const { status, priority, note } = req.body;
  const loggedInUserId = req.user.id;

  try {
    const updateData = {};
    if (status) updateData.status = statusToDb[status] || 'NEW';
    if (priority) updateData.priority = prioToDb[priority] || 'LOW';

    let actionText = note || `Status updated to ${status || priority}`;

    updateData.logs = {
        create: { 
            actionText: actionText,
            userId: loggedInUserId 
        }
    };

    const updatedTicket = await prisma.ticket.update({
      where: { id: parseInt(id) },
      data: updateData,
      include: { user: { include: { unit: true } }, logs: { orderBy: { createdAt: 'desc' }, include: { user: true } } }
    });

    res.json(updatedTicket);
  } catch (error) {
    console.error("Update Ticket Error:", error);
    res.status(500).json({ message: "Bilet güncellenemedi." });
  }
};

// 4. Bileti Sil
const deleteTicket = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.ticket.delete({ where: { id: parseInt(id) } });
    res.json({ message: "Bilet başarıyla silindi." });
  } catch (error) {
    console.error("Delete Ticket Error:", error);
    res.status(500).json({ message: "Bilet silinemedi." });
  }
};

module.exports = { getTickets, createTicket, updateTicket, deleteTicket };