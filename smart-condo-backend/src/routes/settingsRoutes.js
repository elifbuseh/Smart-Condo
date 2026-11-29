// src/routes/settingsRoutes.js
const express = require('express');
const router = express.Router();

// 1. Controller fonksiyonlarını çağır
const { getSettings, updateSettings } = require('../controllers/settingsController');

// 2. Güvenlik Kalkanlarını (Middleware) çağır
const authenticateToken = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/roleMiddleware'); 

// 3. ROTALAR VE KORUMA UYGULAMASI
// Ayarları okumak (GET) sadece Yöneticilere özel:
router.get('/', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), getSettings);

// Ayarları değiştirmek (PUT) sadece Yöneticilere özel:
router.put('/', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), updateSettings);

module.exports = router;