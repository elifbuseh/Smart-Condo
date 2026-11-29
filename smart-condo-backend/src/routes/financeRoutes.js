// src/routes/financeRoutes.js
const express = require('express');
const { 
    getFinanceSummary, 
    getTransactions, 
    addExpense, 
    recordPayment, 
    sendReminder,
    uploadReceipt,   // YENİ EKLENDİ
    approvePayment   // YENİ EKLENDİ
} = require('../controllers/financeController');

const authenticateToken = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/roleMiddleware');

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir)
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
    }
});

const upload = multer({ storage: storage });
const router = express.Router();

// --- SADECE YÖNETİCİLERE ÖZEL ROTALAR ---
router.post('/expense', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), upload.single('receipt'), addExpense);
router.post('/remind', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), sendReminder);

// YENİ EKLENDİ: Yöneticinin dekontu onaylaması veya reddetmesi
router.put('/payment/:id/approve', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), approvePayment);

// --- HERKESE AÇIK ROTALAR ---
router.get('/transactions', authenticateToken, getTransactions);
router.post('/payment', authenticateToken, recordPayment);
// Herkes kendi özetini görebilsin diye authorizeRoles kaldırıldı
router.get('/summary', authenticateToken, getFinanceSummary);

// YENİ EKLENDİ: Kiracının kendi borcu için dekont yüklemesi
router.put('/payment/:id/receipt', authenticateToken, upload.single('receipt'), uploadReceipt);

module.exports = router;