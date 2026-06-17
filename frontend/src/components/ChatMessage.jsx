import React, { useState } from 'react';

function formatTime(dateStr) {
  return new Date(dateStr).toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit',
  });
}

function SourceItem({ source, idx }) {
  const preview = source.text.length > 200
    ? source.text.slice(0, 200) + '…'
    : source.text;

  return (
    <div className="source-chip">
      <div className="source-chip-header">
        Passage {idx + 1} · relevance {Math.round(source.relevanceScore * 100)}%
      </div>
      <div>{preview}</div>
    </div>
  );
}

export default function ChatMessage({ message }) {
  const [showSources, setShowSources] = useState(false);
  const isUser = message.role === 'user';
  const hasSources = message.sources?.length > 0;

  return (
    <div className={`message ${isUser ? 'user' : 'assistant'}`}>
      <div className="message-avatar">
        {isUser ? '👤' : '🤖'}
      </div>
      <div>
        <div className="message-bubble">
          <div style={{ whiteSpace: 'pre-wrap' }}>{message.content}</div>

          {!isUser && hasSources && (
            <>
              <button
                className="sources-toggle"
                onClick={() => setShowSources((s) => !s)}
              >
                {showSources ? '▲ Hide sources' : `▼ View ${message.sources.length} source${message.sources.length > 1 ? 's' : ''}`}
              </button>
              {showSources && (
                <div className="sources-list">
                  {message.sources.map((src, idx) => (
                    <SourceItem key={idx} source={src} idx={idx} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        {message.created_at && (
          <div className="message-time">{formatTime(message.created_at)}</div>
        )}
      </div>
    </div>
  );
}
