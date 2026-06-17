const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { upload } = require('../config/multer');
const {
  uploadDocument,
  getDocuments,
  getDocument,
  deleteDocument,
} = require('../controllers/documentController');

const router = express.Router();

// All document routes require authentication
router.use(authenticateToken);

router.post('/upload', upload.single('pdf'), uploadDocument);
router.get('/', getDocuments);
router.get('/:id', getDocument);
router.delete('/:id', deleteDocument);

module.exports = router;
