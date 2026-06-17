const { processPDF } = require('./services/pdfService');
const { generateEmbeddingsBatch } = require('./services/embeddingService');
const path = require('path');

(async () => {
  const filePath = path.join(process.cwd(), 'uploads', '7ec91e82-0161-4739-91a9-ec33d1eb7660', '1781692838105-619386811.pdf');
  const { chunks } = await processPDF(filePath);
  console.log('chunks', chunks.length);
  const embeddings = await generateEmbeddingsBatch(chunks);
  console.log('embeddings', embeddings.length, embeddings[0]?.length);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
