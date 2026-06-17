import React, { useRef, useState } from 'react';

export default function UploadZone({ onUpload, uploading, progress }) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) validateAndUpload(file);
  };

  const handleChange = (e) => {
    const file = e.target.files[0];
    if (file) validateAndUpload(file);
    e.target.value = '';
  };

  const validateAndUpload = (file) => {
    if (file.type !== 'application/pdf') {
      alert('Please upload a PDF file.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      alert('File must be under 50MB.');
      return;
    }
    onUpload(file);
  };

  return (
    <div
      className={`upload-zone${dragging ? ' dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !uploading && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleChange}
        style={{ display: 'none' }}
      />

      {uploading ? (
        <>
          <div className="upload-icon">⏳</div>
          <p>Uploading…</p>
          <div className="upload-progress">
            <div className="upload-progress-bar" style={{ width: `${progress}%` }} />
          </div>
          <p className="upload-hint">{progress}% — please wait</p>
        </>
      ) : (
        <>
          <div className="upload-icon">📤</div>
          <p><strong>Drop a PDF here</strong> or click to browse</p>
          <p className="upload-hint">PDF files only · Max 50MB</p>
        </>
      )}
    </div>
  );
}
