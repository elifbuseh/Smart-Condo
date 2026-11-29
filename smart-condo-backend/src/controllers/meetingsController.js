// src/controllers/meetingsController.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// 1. Tüm Toplantıları Getir
const getMeetings = async (req, res) => {
  try {
    const meetings = await prisma.meeting.findMany({
      orderBy: { date: 'asc' }
    });
    res.json(meetings);
  } catch (error) {
    console.error("Get Meetings Error:", error);
    res.status(500).json({ message: "Toplantılar alınamadı." });
  }
};

// 2. Yeni Toplantı Oluştur
const createMeeting = async (req, res) => {
  // GÜNCELLENDİ: linkPoll veritabanından silindiği için buradan da çıkarıldı
  const { title, date, time, type, role } = req.body;
  
  try {
    const newMeeting = await prisma.meeting.create({
      data: {
        title,
        date,
        time,
        type: type || 'general',
        role: role || 'All Residents'
      }
    });
    res.status(201).json(newMeeting);
  } catch (error) {
    console.error("Create Meeting Error:", error);
    res.status(500).json({ message: "Toplantı oluşturulamadı." });
  }
};

// 3. Toplantıyı Düzenle ve Durumunu Güncelle (YENİ EKLENDİ)
const updateMeeting = async (req, res) => {
  const { id } = req.params;
  const { title, date, time, type, role, status } = req.body;

  try {
    const updatedMeeting = await prisma.meeting.update({
      where: { id: parseInt(id) },
      data: { 
        title, 
        date, 
        time, 
        type, 
        role, 
        status // "UPCOMING" veya "COMPLETED" olarak güncellenecek
      }
    });
    res.json(updatedMeeting);
  } catch (error) {
    console.error("Update Meeting Error:", error);
    res.status(500).json({ message: "Toplantı güncellenirken hata oluştu." });
  }
};

// YENİ EKLENEN FONKSİYONU DIŞA AKTARMAYI UNUTMUYORUZ
module.exports = { getMeetings, createMeeting, updateMeeting };