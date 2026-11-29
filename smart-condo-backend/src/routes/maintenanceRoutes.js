// src/routes/maintenanceRoutes.js
const express = require('express');
const { getTickets, createTicket, updateTicket, deleteTicket } = require('../controllers/maintenanceController');

// 1. Kalkanları İçe Aktar
const authenticateToken = require('../middlewares/authMiddleware'); // Kimlik kontrolü (Herkes)
const authorizeRoles = require('../middlewares/roleMiddleware');    // Yetki kontrolü (Sadece Yöneticiler)

// --- MULTER VE DOSYA SİSTEMİ AYARLARI (FOTOĞRAF YÜKLEME İÇİN) ---
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// 'uploads' klasörü yoksa otomatik olarak oluştur
const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Dosyaların nereye ve hangi isimle kaydedileceğini belirliyoruz
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir) 
    },
    filename: function (req, file, cb) {
        // Dosya isminin çakışmaması için benzersiz bir isim üretiyoruz (ticket- öneki ile)
        cb(null, 'ticket-' + Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
    }
});

const upload = multer({ storage: storage });

const router = express.Router();

// --- HERKESE AÇIK ROTALAR (KİRACILAR DAHİL) ---

// Arıza Kayıtlarını Listele (Herkes görebilir)
router.get('/', authenticateToken, getTickets);

// Yeni Arıza Kaydı Oluştur - DİKKAT: 'upload.single("photo")' eklendi!
router.post('/', authenticateToken, upload.single('photo'), createTicket);


// --- SADECE YÖNETİCİLERE ÖZEL ROTALAR (ADMIN & MANAGER) ---

// Arıza Kaydını Güncelle (Personel atama, durum değiştirme, acil durum ilanı)
router.put('/:id', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), updateTicket);

// Arıza Kaydını Sil
router.delete('/:id', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), deleteTicket);

module.exports = router;