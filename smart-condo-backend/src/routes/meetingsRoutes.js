// src/routes/meetingsRoutes.js
const express = require('express');
// updateMeeting fonksiyonu içeri aktarıldı
const { getMeetings, createMeeting, updateMeeting } = require('../controllers/meetingsController');

// 1. Kalkanları İçe Aktar
const authenticateToken = require('../middlewares/authMiddleware'); // Kimlik kontrolü (Herkes için)
const authorizeRoles = require('../middlewares/roleMiddleware');    // Yetki kontrolü (Sadece Yöneticiler)

const router = express.Router();

// --- HERKESE AÇIK ROTALAR (TENANT DAHİL) ---
// Toplantıları Listele: Tüm site sakinleri yaklaşan toplantıları görebilir
router.get('/', authenticateToken, getMeetings);


// --- SADECE YÖNETİCİLERE ÖZEL ROTALAR (ADMIN & MANAGER) ---
// Yeni Toplantı Oluştur: Sadece yetkili kişiler toplantı/etkinlik planlayabilir
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), createMeeting);

// Toplantıyı Düzenle: Mevcut toplantı bilgilerini güncellemek veya "Yapıldı" işaretlemek için (YENİ EKLENDİ)
router.put('/:id', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), updateMeeting);

module.exports = router;