import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import ChatMessage from '../components/ChatMessage';
import { documentsApi, chatApi } from '../services/api';

export default function ChatPage() {
  const { documentId } = useParams();
  const navigate = useNavigate();

  const [document, setDocument] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  // Load document info
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await documentsApi.getById(documentId);
        if (data.document.status !== 'ready') {
          toast.error('This document is not ready yet.');
          navigate('/documents');
          return;
        }
        setDocument(data.document);
      } catch {
        toast.error('Document not found');
        navigate('/documents');
      } finally {
        setLoadingDoc(false);
      }
    };
    load();
  }, [documentId, navigate]);

  // Load chat history
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await chatApi.getHistory(documentId);
        const formatted = data.history.flatMap((item) => [
          { role: 'user', content: item.question, created_at: item.created_at },
          { role: 'assistant', content: item.answer, sources: item.sources, created_at: item.created_at },
        ]);
        setMessages(formatted);
      } catch { /* silent — empty history is fine */ }
      finally { setLoadingHistory(false); }
    };
    load();
  }, [documentId]);

  const sendMessage = async () => {
    const question = input.trim();
    if (!question || sending) return;

    // Optimistic UI
    setMessages((prev) => [...prev, {
      role: 'user',
      content: question,
      created_at: new Date().toISOString(),
    }]);
    setInput('');
    setSending(true);

    try {
      const { data } = await chatApi.sendMessage(documentId, question);
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
        created_at: data.created_at,
      }]);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to get answer');
      // Remove optimistic user message on error
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Auto-resize textarea
  const handleInput = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
  };

  if (loadingDoc) {
    return (
      <div className="app-shell">
        <Sidebar />
        <div className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner spinner-dark" />
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex' }}>
      <Sidebar />
      <div className="chat-panel" style={{ marginLeft: 'var(--sidebar-w)', height: '100vh' }}>
        {/* Header */}
        <div className="chat-header">
          <Link to="/documents" className="btn btn-secondary btn-sm btn-icon" title="Back">
            ←
          </Link>
          <div className="chat-header-info">
            <h2>📄 {document?.filename}</h2>
            <p>{document?.chunk_count} chunks indexed · Ask anything about this document</p>
          </div>
        </div>

        {/* Messages */}
        <div className="chat-messages">
          {loadingHistory ? (
            <div style={{ textAlign: 'center', padding: 32 }}>
              <div className="spinner spinner-dark" />
            </div>
          ) : messages.length === 0 ? (
            <div className="empty-state" style={{ margin: 'auto' }}>
              <div className="empty-icon">💬</div>
              <h3>Start a conversation</h3>
              <p>Ask any question about "<strong>{document?.filename}</strong>" and I'll find the answer from the document.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 16 }}>
                {['What is this document about?', 'Summarize the key points', 'What are the main conclusions?'].map((q) => (
                  <button
                    key={q}
                    className="btn btn-secondary btn-sm"
                    onClick={() => { setInput(q); textareaRef.current?.focus(); }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <ChatMessage key={idx} message={msg} />
            ))
          )}

          {/* Typing indicator */}
          {sending && (
            <div className="message assistant">
              <div className="message-avatar">🤖</div>
              <div className="message-bubble">
                <div className="typing-indicator">
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="chat-input-area">
          <div className="chat-input-row">
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder="Ask a question about this document… (Enter to send, Shift+Enter for new line)"
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              disabled={sending}
            />
            <button
              className="chat-send-btn"
              onClick={sendMessage}
              disabled={!input.trim() || sending}
              title="Send message"
            >
              {sending ? <span className="spinner" style={{ width: 16, height: 16 }} /> : '➤'}
            </button>
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
            Answers are based solely on the uploaded document content.
          </p>
        </div>
      </div>
    </div>
  );
}
