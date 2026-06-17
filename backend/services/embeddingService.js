const OpenAI = require('openai');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');

let openaiClient = null;

function getOpenAI() {
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || 'dummy-key' });
  }
  return openaiClient;
}

const EMBEDDING_MODEL = 'text-embedding-3-small';
const BATCH_SIZE = 20; // Embeddings per API call to stay within rate limits

/**
 * Generate embedding for a single text string
 */
async function generateEmbedding(text) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'sk-your-openai-api-key-here') {
    return simpleEmbedding(text);
  }

  const openai = getOpenAI();
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text.replace(/\n/g, ' '), // OpenAI recommends replacing newlines
  });
  return response.data[0].embedding;
}

/**
 * Generate embeddings for an array of text chunks in batches
 */
function simpleEmbedding(text) {
  const normalized = (text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const words = normalized.split(/\s+/).filter(Boolean);
  const vector = new Array(8).fill(0);

  words.forEach((word, index) => {
    const hash = Array.from(word).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    vector[hash % vector.length] += 1 + (index % 3);
  });

  return vector;
}

async function generateEmbeddingsBatch(texts) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'sk-your-openai-api-key-here') {
    return texts.map((text) => simpleEmbedding(text));
  }

  const openai = getOpenAI();
  const allEmbeddings = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const cleanedBatch = batch.map((t) => t.replace(/\n/g, ' '));

    const response = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: cleanedBatch,
    });

    // OpenAI returns embeddings in the same order as input
    const batchEmbeddings = response.data.map((item) => item.embedding);
    allEmbeddings.push(...batchEmbeddings);
  }

  return allEmbeddings;
}

/**
 * Store chunk embeddings in the database for a document.
 * Uses a single transaction for performance.
 */
function storeEmbeddings(documentId, chunks, embeddings) {
  const db = getDb();

  const insert = db.prepare(`
    INSERT INTO embeddings_metadata (id, document_id, chunk_index, chunk_text, embedding_json)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction((items) => {
    for (const item of items) {
      insert.run(
        uuidv4(),
        documentId,
        item.chunkIndex,
        item.chunkText,
        JSON.stringify(item.embedding)
      );
    }
  });

  const items = chunks.map((chunk, idx) => ({
    chunkIndex: idx,
    chunkText: chunk,
    embedding: embeddings[idx],
  }));

  insertMany(items);
}

/**
 * Retrieve all stored embeddings for a document
 */
function getStoredEmbeddings(documentId) {
  const db = getDb();
  const rows = db
    .prepare('SELECT chunk_index, chunk_text, embedding_json FROM embeddings_metadata WHERE document_id = ? ORDER BY chunk_index')
    .all(documentId);

  return rows.map((row) => ({
    chunkIndex: row.chunk_index,
    chunkText: row.chunk_text,
    embedding: JSON.parse(row.embedding_json),
  }));
}

/**
 * Cosine similarity between two vectors
 */
function cosineSimilarity(vecA, vecB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Find the top-K most similar chunks to a query embedding
 */
function findSimilarChunks(queryEmbedding, storedChunks, topK = 5) {
  const scored = storedChunks.map((chunk) => ({
    ...chunk,
    score: cosineSimilarity(queryEmbedding, chunk.embedding),
  }));

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .filter((chunk) => chunk.score > 0.2); // Relevance threshold
}

module.exports = {
  generateEmbedding,
  generateEmbeddingsBatch,
  storeEmbeddings,
  getStoredEmbeddings,
  findSimilarChunks,
};
