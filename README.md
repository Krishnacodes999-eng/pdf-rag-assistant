# 📄 PDF RAG Assistant

A production-ready, full-stack application that lets you upload PDF documents and have intelligent conversations with their content using Retrieval-Augmented Generation (RAG).

---

## ✨ Features

- **JWT Authentication** — Register, login, protected routes
- **PDF Upload** — Drag-and-drop, multiple files, size validation (50MB)
- **Automatic Processing** — Text extraction → chunking → embedding generation (async)
- **RAG Pipeline** — Vector similarity search + GPT-4o-mini grounded answers
- **Source Citations** — Every answer shows which document passages it came from
- **Chat History** — Full conversation history per document, persisted in SQLite
- **Modern UI** — Clean SaaS interface with sidebar, toast notifications, empty states

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────┐
│                   Frontend                   │
│  React + React Router + Axios               │
│  Login / Register / Dashboard / Chat        │
└───────────────────┬─────────────────────────┘
                    │ HTTP / REST
┌───────────────────▼─────────────────────────┐
│                   Backend                    │
│  Express.js + JWT + Multer                  │
│                                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │   Auth   │  │   Docs   │  │   Chat   │  │
│  └──────────┘  └────┬─────┘  └────┬─────┘  │
│                     │             │         │
│              ┌──────▼─────────────▼──────┐  │
│              │       RAG Pipeline         │  │
│              │  PDF Parse → Chunk →       │  │
│              │  Embed → Store → Search    │  │
│              └──────────────┬────────────┘  │
│                             │               │
│              ┌──────────────▼────────────┐  │
│              │     OpenAI API            │  │
│              │  Embeddings + GPT-4o-mini │  │
│              └───────────────────────────┘  │
│                                             │
│              ┌───────────────────────────┐  │
│              │     SQLite Database       │  │
│              │  Users / Docs / Chat /    │  │
│              │  Embeddings               │  │
│              └───────────────────────────┘  │
└─────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
pdf-rag-assistant/
├── backend/
│   ├── controllers/
│   │   ├── authController.js       # Register, login, profile
│   │   ├── documentController.js   # Upload, list, delete + async processing
│   │   └── chatController.js       # Send message, get history
│   ├── routes/
│   │   ├── auth.js
│   │   ├── documents.js
│   │   └── chat.js
│   ├── middleware/
│   │   ├── auth.js                 # JWT verification
│   │   └── errorHandler.js         # Global error handler
│   ├── services/
│   │   ├── pdfService.js           # PDF extraction + chunking
│   │   ├── embeddingService.js     # OpenAI embeddings + cosine similarity
│   │   └── ragService.js           # Full RAG pipeline
│   ├── database/
│   │   └── db.js                   # SQLite init + schema
│   ├── config/
│   │   └── multer.js               # File upload config
│   ├── uploads/                    # PDF storage (gitignored)
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── components/
    │   │   ├── Sidebar.jsx
    │   │   ├── ProtectedRoute.jsx
    │   │   ├── UploadZone.jsx
    │   │   ├── DocumentCard.jsx
    │   │   └── ChatMessage.jsx
    │   ├── pages/
    │   │   ├── LoginPage.jsx
    │   │   ├── RegisterPage.jsx
    │   │   ├── DashboardPage.jsx
    │   │   ├── DocumentsPage.jsx
    │   │   ├── ChatPage.jsx
    │   │   └── ProfilePage.jsx
    │   ├── context/
    │   │   └── AuthContext.jsx
    │   ├── services/
    │   │   └── api.js
    │   ├── styles/
    │   │   └── global.css
    │   ├── App.jsx
    │   └── index.js
    ├── package.json
    └── .env.example
```

---

## 🚀 Installation & Setup

### Prerequisites

- **Node.js** v18+ ([download](https://nodejs.org))
- **OpenAI API key** ([get one](https://platform.openai.com/api-keys))

---

### Step 1 — Clone & enter the project

```bash
git clone <your-repo-url>
cd pdf-rag-assistant
```

---

### Step 2 — Backend setup

```bash
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

Edit `backend/.env`:

```env
PORT=5000
JWT_SECRET=your_very_long_random_secret_at_least_32_chars
OPENAI_API_KEY=sk-your-openai-key-here
NODE_ENV=development
```

Start the backend:

```bash
npm run dev        # development (nodemon)
# or
npm start          # production
```

The API will be live at `http://localhost:5000`.

---

### Step 3 — Frontend setup

Open a **new terminal**:

```bash
cd frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

The default `.env` is:

```env
REACT_APP_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm start
```

The app will open at `http://localhost:3000`.

---

## 🔌 API Reference

### Authentication

| Method | Endpoint | Auth | Body | Description |
|--------|----------|------|------|-------------|
| POST | `/api/auth/register` | ✗ | `{name, email, password}` | Create account |
| POST | `/api/auth/login` | ✗ | `{email, password}` | Login |
| GET | `/api/auth/profile` | ✓ | — | Get profile + stats |

### Documents

| Method | Endpoint | Auth | Body | Description |
|--------|----------|------|------|-------------|
| POST | `/api/documents/upload` | ✓ | `multipart/form-data (pdf)` | Upload PDF |
| GET | `/api/documents` | ✓ | — | List all documents |
| GET | `/api/documents/:id` | ✓ | — | Get single document |
| DELETE | `/api/documents/:id` | ✓ | — | Delete document |

### Chat

| Method | Endpoint | Auth | Body | Description |
|--------|----------|------|------|-------------|
| POST | `/api/chat` | ✓ | `{documentId, question}` | Ask a question |
| GET | `/api/chat/history/:documentId` | ✓ | — | Get chat history |

**Authentication:** All protected routes require `Authorization: Bearer <token>` header.

---

## 🧠 RAG Pipeline

```
User question
     │
     ▼
Generate question embedding (text-embedding-3-small)
     │
     ▼
Load document chunk embeddings from SQLite
     │
     ▼
Cosine similarity search → top 5 relevant chunks
     │
     ▼
Build context string from top chunks
     │
     ▼
GPT-4o-mini: system prompt + context + question
     │
     ▼
Grounded answer + source references
```

**Chunking strategy:** 800-character chunks with 150-character overlap, split at sentence boundaries.

**Similarity threshold:** Chunks with cosine similarity < 0.20 are discarded.

---

## 🛡 Security

- Passwords hashed with **bcrypt** (12 rounds)
- **JWT** tokens expire in 7 days
- File uploads restricted to PDF only
- Users can only access their own documents
- Input validation on all endpoints via `express-validator`
- Foreign key constraints + cascade deletes in SQLite

---

## 🗃 Database Schema

```sql
-- Users
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Documents
CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  filepath TEXT NOT NULL,
  file_size INTEGER,
  upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  status TEXT DEFAULT 'processing',   -- processing | ready | failed
  chunk_count INTEGER DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Chat history
CREATE TABLE chat_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sources TEXT,                        -- JSON array
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);

-- Embeddings
CREATE TABLE embeddings_metadata (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  chunk_text TEXT NOT NULL,
  embedding_json TEXT NOT NULL,        -- JSON float array
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);
```

---

## 🌐 Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (default: 5000) |
| `JWT_SECRET` | **Yes** | Secret for signing tokens (min 32 chars) |
| `OPENAI_API_KEY` | **Yes** | OpenAI API key |
| `NODE_ENV` | No | `development` or `production` |
| `FRONTEND_URL` | No | CORS origin (default: `http://localhost:3000`) |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `REACT_APP_API_URL` | No | Backend API URL (default: `/api` via proxy) |

---

## ⚙️ Production Deployment

1. Build the frontend: `cd frontend && npm run build`
2. Serve the `build/` folder via Express static middleware or a CDN
3. Set `NODE_ENV=production` and strong secrets in your environment
4. Use a process manager like **PM2**: `pm2 start backend/server.js`
5. Put behind **Nginx** or similar reverse proxy for HTTPS

---

## 📝 License

MIT
