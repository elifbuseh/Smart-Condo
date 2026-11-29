const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Ayarları ve Kullanıcı İstatistiklerini Getir
const getSettings = async (req, res) => {
  try {
    // 1. Ayarları Bul
    let settings = await prisma.siteSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
        settings = await prisma.siteSettings.create({
            data: { id: 1 }
        });
    }


    
    // 2. Health (Sağlık) İstatistiklerini Hesapla
    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({
        where: { status: 'ACTIVE' }
    });

    // Yüzde hesaplama (Sıfıra bölünme hatasını engellemek için kontrol)
    const completionRate = totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0;

    // Ayarları ve istatistikleri birleştirip gönder
    res.json({
        ...settings,
        healthStats: {
            total: totalUsers,
            active: activeUsers,
            percentage: completionRate
        }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Ayarlar alınamadı." });
  }
};

// Ayarları Güncelle
const updateSettings = async (req, res) => {
  try {
    // healthStats sadece okuma amaçlıdır, veritabanına kaydedilmez. Bu yüzden onu ayırıyoruz.
    const { healthStats, ...dataToSave } = req.body;

    const updated = await prisma.siteSettings.upsert({
      where: { id: 1 },
      update: dataToSave,
      create: { ...dataToSave, id: 1 }
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Ayarlar kaydedilemedi." });
  }
};

module.exports = { getSettings, updateSettings };