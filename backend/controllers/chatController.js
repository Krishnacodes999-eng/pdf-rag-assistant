const { v4: uuidv4 } = require('uuid');
const { validationResult } = require('express-validator');
const { getDb, logActivity } = require('../database/db');
const { answerQuestion } = require('../services/ragService');

// POST /api/chat
const sendMessage = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { documentId, question } = req.body;
    const db = getDb();

    // Verify document belongs to user and is ready
    const doc = db.prepare(
      "SELECT id, status FROM documents WHERE id = ? AND user_id = ?"
    ).get(documentId, req.user.id);

    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    if (doc.status === 'processing') {
      return res.status(400).json({ error: 'Document is still being processed. Please wait.' });
    }

    if (doc.status === 'failed') {
      return res.status(400).json({ error: 'Document processing failed. Please re-upload.' });
    }

    // Run RAG pipeline
    const { answer, sources } = await answerQuestion(documentId, question);

    // Persist chat history
    const chatId = uuidv4();
    db.prepare(`
      INSERT INTO chat_history (id, user_id, document_id, question, answer, sources)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(chatId, req.user.id, documentId, question, answer, JSON.stringify(sources));

    logActivity({
      userId: req.user.id,
      action: 'chat_message',
      entityType: 'document',
      entityId: documentId,
      details: `Asked: ${question}`,
      req,
    });

    res.json({
      id: chatId,
      question,
      answer,
      sources,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/chat/history/:documentId
const getChatHistory = (req, res) => {
  const { documentId } = req.params;
  const db = getDb();

  // Verify document ownership
  const doc = db.prepare('SELECT id FROM documents WHERE id = ? AND user_id = ?')
    .get(documentId, req.user.id);

  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }

  const history = db.prepare(`
    SELECT id, question, answer, sources, created_at
    FROM chat_history
    WHERE document_id = ? AND user_id = ?
    ORDER BY created_at ASC
  `).all(documentId, req.user.id);

  const parsed = history.map((item) => ({
    ...item,
    sources: item.sources ? JSON.parse(item.sources) : [],
  }));

  res.json({ history: parsed });
};

module.exports = { sendMessage, getChatHistory };
