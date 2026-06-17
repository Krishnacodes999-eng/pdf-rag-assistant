import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import UploadZone from '../components/UploadZone';
import DocumentCard from '../components/DocumentCard';
import { documentsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pollingIds, setPollingIds] = useState(new Set());

  const fetchDocuments = useCallback(async () => {
    try {
      const { data } = await documentsApi.getAll();
      setDocuments(data.documents);

      // Identify any that are still processing
      const processingIds = data.documents
        .filter((d) => d.status === 'processing')
        .map((d) => d.id);

      if (processingIds.length > 0) {
        setPollingIds(new Set(processingIds));
      }
    } catch {
      toast.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll processing documents until they resolve
  useEffect(() => {
    if (pollingIds.size === 0) return;
    const interval = setInterval(async () => {
      try {
        const { data } = await documentsApi.getAll();
        setDocuments(data.documents);
        const stillProcessing = new Set(
          data.documents.filter((d) => d.status === 'processing').map((d) => d.id)
        );
        setPollingIds(stillProcessing);
        if (stillProcessing.size === 0) {
          toast.success('Document processing complete!');
        }
      } catch { /* silent */ }
    }, 3000);
    return () => clearInterval(interval);
  }, [pollingIds]);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  const handleUpload = async (file) => {
    setUploading(true);
    setUploadProgress(0);
    const formData = new FormData();
    formData.append('pdf', file);

    try {
      await documentsApi.upload(formData, (evt) => {
        if (evt.total) setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
      });
      toast.success('Upload successful! Processing started…');
      fetchDocuments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await documentsApi.delete(deleteTarget.id);
      toast.success('Document deleted');
      setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id));
    } catch {
      toast.error('Failed to delete document');
    } finally {
      setDeleteTarget(null);
    }
  };

  const readyDocs = documents.filter((d) => d.status === 'ready');
  const recentChats = readyDocs.slice(0, 3);

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <h1>👋 Hello, {user?.name?.split(' ')[0] || 'there'}</h1>
          <p>Upload PDF documents and ask questions about their content.</p>
        </div>

        <div className="page-body">
          {/* Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon">📄</div>
              <div className="stat-label">Total documents</div>
              <div className="stat-value">{documents.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">✅</div>
              <div className="stat-label">Ready to chat</div>
              <div className="stat-value">{readyDocs.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">⏳</div>
              <div className="stat-label">Processing</div>
              <div className="stat-value">{documents.filter((d) => d.status === 'processing').length}</div>
            </div>
          </div>

          {/* Upload */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header">
              <h2>Upload a new document</h2>
            </div>
            <div className="card-body">
              <UploadZone
                onUpload={handleUpload}
                uploading={uploading}
                progress={uploadProgress}
              />
            </div>
          </div>

          {/* Document list */}
          <div className="card">
            <div className="card-header">
              <h2>Your documents</h2>
              {documents.length > 0 && (
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {documents.length} file{documents.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <div className="card-body">
              {loading ? (
                <div style={{ textAlign: 'center', padding: 32 }}>
                  <div className="spinner spinner-dark" />
                </div>
              ) : documents.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📭</div>
                  <h3>No documents yet</h3>
                  <p>Upload a PDF above to get started. You can then ask questions about its content.</p>
                </div>
              ) : (
                <div className="doc-list">
                  {documents.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      doc={doc}
                      onDelete={setDeleteTarget}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Delete document?</h2>
            <p>
              "<strong>{deleteTarget.filename}</strong>" and all its chat history will be permanently deleted. This cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
