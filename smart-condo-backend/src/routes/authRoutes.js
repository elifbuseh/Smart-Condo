// src/routes/authRoutes.js
const express = require('express');

// Bütün fonksiyonları (Bildirimler dahil) authController'dan içe aktarıyoruz
const { 
    register, 
    login, 
    getMe, 
    forgotPassword, 
    resetPassword, 
    changePassword,
    getMyNotifications, 
    markNotificationsRead 
} = require('../controllers/authController');

const authenticateToken = require('../middlewares/authMiddleware');

const router = express.Router();

// --- KİMLİK DOĞRULAMA ROTALARI ---
router.post('/register', register);
router.post('/login', login);

// --- ŞİFRE SIFIRLAMA ROTALARI (Dışarıdan - Link ile) ---
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// --- KORUMALI ROTALAR ---
// GET: /api/auth/me (Sadece geçerli token'ı olan giriş yapmış kullanıcılar)
router.get('/me', authenticateToken, getMe);

// PUT: /api/auth/change-password (Giriş yapmış kullanıcının şifresini değiştirmesi)
router.put('/change-password', authenticateToken, changePassword);

// --- BİLDİRİM ROTALARI ---
// GET: /api/auth/notifications (Kullanıcının kendi bildirimlerini getirir)
router.get('/notifications', authenticateToken, getMyNotifications);

// PUT: /api/auth/notifications/read (Kullanıcının bildirimlerini okundu olarak işaretler)
router.put('/notifications/read', authenticateToken, markNotificationsRead);

module.exports = router;