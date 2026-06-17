const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const { getDb, logActivity } = require('../database/db');
const { processPDF } = require('../services/pdfService');
const { generateEmbeddingsBatch, storeEmbeddings } = require('../services/embeddingService');

// POST /api/documents/upload
const uploadDocument = async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No PDF file provided' });
  }

  const docId = uuidv4();
  const db = getDb();

  // Save initial record with 'processing' status
  db.prepare(`
    INSERT INTO documents (id, user_id, filename, original_name, filepath, file_size, status)
    VALUES (?, ?, ?, ?, ?, ?, 'processing')
  `).run(
    docId,
    req.user.id,
    req.file.filename,
    req.file.originalname,
    req.file.path,
    req.file.size
  );

  logActivity({
    userId: req.user.id,
    action: 'document_uploaded',
    entityType: 'document',
    entityId: docId,
    details: `Uploaded ${req.file.originalname}`,
    req,
  });

  // Respond immediately so the client isn't waiting
  res.status(202).json({
    message: 'File uploaded. Processing started.',
    document: {
      id: docId,
      filename: req.file.originalname,
      status: 'processing',
      upload_date: new Date().toISOString(),
    },
  });

  // Process asynchronously in the background
  processDocumentAsync(docId, req.file.path).catch((err) => {
    console.error(`Processing failed for document ${docId}:`, err.message);
    db.prepare("UPDATE documents SET status = 'failed' WHERE id = ?").run(docId);
  });
};

async function processDocumentAsync(docId, filePath) {
  const db = getDb();

  try {
    // Extract text and chunk it
    const { chunks } = await processPDF(filePath);

    if (chunks.length === 0) {
      db.prepare("UPDATE documents SET status = 'failed' WHERE id = ?").run(docId);
      logActivity({
        action: 'document_failed',
        entityType: 'document',
        entityId: docId,
        details: 'No text extracted from PDF',
      });
      return;
    }

    // Generate embeddings for all chunks
    const embeddings = await generateEmbeddingsBatch(chunks);

    // Store embeddings in DB
    storeEmbeddings(docId, chunks, embeddings);

    // Mark document as ready
    db.prepare(
      "UPDATE documents SET status = 'ready', chunk_count = ? WHERE id = ?"
    ).run(chunks.length, docId);

    logActivity({
      action: 'document_processed',
      entityType: 'document',
      entityId: docId,
      details: `Processed PDF into ${chunks.length} chunks`,
    });
    console.log(`Document ${docId} processed: ${chunks.length} chunks`);
  } catch (err) {
    db.prepare("UPDATE documents SET status = 'failed' WHERE id = ?").run(docId);
    throw err;
  }
}

const reprocessPendingDocuments = async () => {
  const db = getDb();
  const pendingDocs = db.prepare(`
    SELECT id, filepath FROM documents
    WHERE status IN ('processing', 'failed')
  `).all();

  for (const doc of pendingDocs) {
    db.prepare("UPDATE documents SET status = 'processing' WHERE id = ?").run(doc.id);
    processDocumentAsync(doc.id, doc.filepath).catch((err) => {
      console.error(`Reprocessing failed for document ${doc.id}:`, err.message);
      db.prepare("UPDATE documents SET status = 'failed' WHERE id = ?").run(doc.id);
    });
  }
};

// GET /api/documents
const getDocuments = (req, res) => {
  const db = getDb();
  const documents = db.prepare(`
    SELECT id, original_name AS filename, file_size, upload_date, status, chunk_count
    FROM documents
    WHERE user_id = ?
    ORDER BY upload_date DESC
  `).all(req.user.id);

  res.json({ documents });
};

// GET /api/documents/:id
const getDocument = (req, res) => {
  const db = getDb();
  const doc = db.prepare(`
    SELECT id, original_name AS filename, file_size, upload_date, status, chunk_count
    FROM documents
    WHERE id = ? AND user_id = ?
  `).get(req.params.id, req.user.id);

  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }

  logActivity({
    userId: req.user.id,
    action: 'document_viewed',
    entityType: 'document',
    entityId: req.params.id,
    details: `Viewed document ${doc.filename}`,
    req,
  });

  res.json({ document: doc });
};

// DELETE /api/documents/:id
const deleteDocument = (req, res) => {
  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);

  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }

  // Remove physical file
  if (fs.existsSync(doc.filepath)) {
    fs.unlinkSync(doc.filepath);
  }

  // Cascade delete handles embeddings + chat history
  db.prepare('DELETE FROM documents WHERE id = ?').run(doc.id);

  logActivity({
    userId: req.user.id,
    action: 'document_deleted',
    entityType: 'document',
    entityId: doc.id,
    details: `Deleted document ${doc.original_name}`,
    req,
  });

  res.json({ message: 'Document deleted successfully' });
};

module.exports = { uploadDocument, getDocuments, getDocument, deleteDocument, reprocessPendingDocuments };
