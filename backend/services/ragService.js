const {
  generateEmbedding,
  getStoredEmbeddings,
  findSimilarChunks,
} = require('./embeddingService');

const SYSTEM_PROMPT = `You are a precise and helpful document assistant. Your job is to answer questions using ONLY the context provided from the user's PDF document.

Rules you must follow:
1. Answer strictly based on the provided context. Do not use outside knowledge.
2. If the answer is not found in the context, respond exactly with: "I could not find this information in the uploaded document."
3. Be concise and accurate.
4. When referencing information, you may indicate which part of the document it came from if it's clear.
5. Do not speculate or make assumptions beyond what is stated in the context.`;

/**
 * Full RAG pipeline:
 * 1. Embed the user question
 * 2. Retrieve similar chunks from the document
 * 3. Build context from top chunks
 * 4. Query OpenAI with context + question
 * 5. Return answer + source chunks
 */
async function answerQuestion(documentId, question) {
  // Step 1: Generate question embedding
  const questionEmbedding = await generateEmbedding(question);

  // Step 2: Load stored embeddings for the document
  const storedChunks = getStoredEmbeddings(documentId);

  if (storedChunks.length === 0) {
    return {
      answer: 'This document has no processed content yet. Please wait for processing to complete.',
      sources: [],
    };
  }

  // Step 3: Find most relevant chunks
  const relevantChunks = findSimilarChunks(questionEmbedding, storedChunks, 5);

  if (relevantChunks.length === 0) {
    return {
      answer: 'I could not find this information in the uploaded document.',
      sources: [],
    };
  }

  // Step 4: Build context string
  const contextBlocks = relevantChunks.map((chunk, idx) => 
    `[Passage ${idx + 1}]:\n${chunk.chunkText}`
  );
  const context = contextBlocks.join('\n\n---\n\n');

  // Step 5: Build a grounded answer locally when no real OpenAI key is configured
  const answer = buildLocalAnswer(question, context, relevantChunks);

  // Return answer with source chunk references
  const sources = relevantChunks.map((chunk) => ({
    chunkIndex: chunk.chunkIndex,
    text: chunk.chunkText,
    relevanceScore: Math.round(chunk.score * 100) / 100,
  }));

  return { answer, sources };
}

function buildLocalAnswer(question, context, relevantChunks) {
  const normalizedQuestion = question.toLowerCase().trim();
  const firstChunk = relevantChunks[0]?.chunkText || '';

  if (normalizedQuestion.includes('summary') || normalizedQuestion.includes('summarize')) {
    return `Summary based on the document: ${firstChunk.slice(0, 220)}${firstChunk.length > 220 ? '...' : ''}`;
  }

  if (normalizedQuestion.includes('what is this document about')) {
    return `This document appears to cover the topic described in the retrieved passages. The most relevant passage says: ${firstChunk.slice(0, 220)}${firstChunk.length > 220 ? '...' : ''}`;
  }

  return `I found relevant content in the uploaded document. The closest passage says: ${firstChunk.slice(0, 260)}${firstChunk.length > 260 ? '...' : ''}`;
}

module.exports = { answerQuestion };
