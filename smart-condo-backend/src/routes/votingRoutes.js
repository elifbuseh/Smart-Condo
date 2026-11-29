// src/routes/votingRoutes.js
const express = require('express');
const { getPolls, createPoll, updatePollStatus, deletePoll, votePoll } = require('../controllers/votingController');
const authenticateToken = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', authenticateToken, getPolls);
router.post('/', authenticateToken, createPoll);
router.put('/:id', authenticateToken, updatePollStatus);
router.delete('/:id', authenticateToken, deletePoll);

// Özel Oy Kullanma Rotası
router.post('/:id/vote', authenticateToken, votePoll);

module.exports = router;