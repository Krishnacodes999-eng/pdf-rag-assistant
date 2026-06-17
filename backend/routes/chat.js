const express = require('express');
const { body } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { sendMessage, getChatHistory } = require('../controllers/chatController');

const router = express.Router();

router.use(authenticateToken);

router.post(
  '/',
  [
    body('documentId').notEmpty().withMessage('documentId is required'),
    body('question')
      .trim()
      .notEmpty()
      .withMessage('Question is required')
      .isLength({ max: 1000 })
      .withMessage('Question must be under 1000 characters'),
  ],
  sendMessage
);

router.get('/history/:documentId', getChatHistory);

module.exports = router;
