import React from 'react';
import { useNavigate } from 'react-router-dom';

const STATUS_CONFIG = {
  ready: { label: 'Ready', className: 'badge-ready', icon: '✓' },
  processing: { label: 'Processing', className: 'badge-processing', icon: '⏳' },
  failed: { label: 'Failed', className: 'badge-failed', icon: '✕' },
};

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

export default function DocumentCard({ doc, onDelete }) {
  const navigate = useNavigate();
  const status = STATUS_CONFIG[doc.status] || STATUS_CONFIG.processing;

  return (
    <div className="doc-item">
      <div className="doc-icon">📄</div>

      <div className="doc-info">
        <div className="doc-name" title={doc.filename}>{doc.filename}</div>
        <div className="doc-meta">
          {formatBytes(doc.file_size)} · {formatDate(doc.upload_date)}
          {doc.chunk_count > 0 && ` · ${doc.chunk_count} chunks`}
        </div>
      </div>

      <span className={`badge ${status.className}`}>
        {status.icon} {status.label}
      </span>

      <div className="doc-actions">
        {doc.status === 'ready' && (
          <button
            className="btn btn-primary btn-sm"
            onClick={() => navigate(`/chat/${doc.id}`)}
          >
            💬 Chat
          </button>
        )}
        <button
          className="btn btn-danger btn-sm"
          onClick={() => onDelete(doc)}
          title="Delete document"
        >
          🗑
        </button>
      </div>
    </div>
  );
}
