const pdfParse = require('pdf-parse');
const fs = require('fs');

const CHUNK_SIZE = 800;       // characters per chunk
const CHUNK_OVERLAP = 150;    // overlap between consecutive chunks

/**
 * Extract raw text from a PDF file on disk
 */
async function extractTextFromPDF(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);
  return data.text;
}

/**
 * Clean extracted PDF text:
 * - Remove excessive whitespace
 * - Normalize line endings
 * - Remove non-printable characters
 */
function cleanText(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[^\x20-\x7E\n]/g, ' ') // keep printable ASCII + newlines
    .replace(/[ \t]+/g, ' ')          // collapse spaces/tabs
    .replace(/\n{3,}/g, '\n\n')       // max 2 consecutive newlines
    .trim();
}

/**
 * Split text into overlapping chunks for embedding.
 * Uses sentence-aware splitting to avoid cutting mid-sentence.
 */
function chunkText(text) {
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = start + CHUNK_SIZE;

    if (end < text.length) {
      // Try to end at a sentence boundary (period + space, newline, etc.)
      const boundarySearch = text.substring(end - 100, end + 100);
      const boundaryMatch = boundarySearch.match(/[.!?\n]\s/);
      if (boundaryMatch) {
        end = end - 100 + boundaryMatch.index + 1;
      }
    } else {
      end = text.length;
    }

    const chunk = text.substring(start, end).trim();
    if (chunk.length > 50) { // Skip tiny chunks
      chunks.push(chunk);
    }

    // Move forward with overlap
    start = Math.max(start + 1, end - CHUNK_OVERLAP);
  }

  return chunks;
}

/**
 * Full pipeline: extract → clean → chunk
 */
async function processPDF(filePath) {
  const rawText = await extractTextFromPDF(filePath);
  const cleanedText = cleanText(rawText);
  const chunks = chunkText(cleanedText);
  return { rawText, cleanedText, chunks };
}

module.exports = { processPDF, extractTextFromPDF, cleanText, chunkText };
