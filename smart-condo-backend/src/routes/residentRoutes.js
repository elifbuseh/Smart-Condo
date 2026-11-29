// src/routes/residentRoutes.js
const express = require('express');
// sendBulkMessage eklendi
const { getResidents, addResident, editResident, approveResident, sendBulkMessage } = require('../controllers/residentController');

// 1. Kalkanları İçe Aktar
const authenticateToken = require('../middlewares/authMiddleware'); // Kimlik kontrolü
const authorizeRoles = require('../middlewares/roleMiddleware');    // Yetki kontrolü

const router = express.Router();

// --- GÜVENLİ ROTALAR (SADECE ADMIN VE MANAGER) ---

// GET: Tüm sakinleri listele
router.get('/', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), getResidents);

// POST: Manuel olarak yeni sakin ekle
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), addResident);

// PUT: Sakin bilgilerini güncelle (Daire atama, isim/rol değiştirme)
router.put('/:id', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), editResident);

// PUT: Bekleyen sakini onayla (PENDING -> ACTIVE)
router.put('/:id/approve', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), approveResident);

// YENİ EKLENDİ: Toplu Mesaj Rotası
router.post('/bulk-message', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), sendBulkMessage);

module.exports = router;