import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import DocumentCard from '../components/DocumentCard';
import UploadZone from '../components/UploadZone';
import { documentsApi } from '../services/api';

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pollingIds, setPollingIds] = useState(new Set());
  const [showUpload, setShowUpload] = useState(false);

  const fetchDocuments = useCallback(async () => {
    try {
      const { data } = await documentsApi.getAll();
      setDocuments(data.documents);
      const processingIds = new Set(
        data.documents.filter((d) => d.status === 'processing').map((d) => d.id)
      );
      setPollingIds(processingIds);
    } catch {
      toast.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  useEffect(() => {
    if (pollingIds.size === 0) return;
    const interval = setInterval(async () => {
      const { data } = await documentsApi.getAll();
      setDocuments(data.documents);
      const still = new Set(data.documents.filter((d) => d.status === 'processing').map((d) => d.id));
      setPollingIds(still);
      if (still.size === 0) toast.success('All documents processed!');
    }, 3000);
    return () => clearInterval(interval);
  }, [pollingIds]);

  const handleUpload = async (file) => {
    setUploading(true);
    setUploadProgress(0);
    const formData = new FormData();
    formData.append('pdf', file);
    try {
      await documentsApi.upload(formData, (evt) => {
        if (evt.total) setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
      });
      toast.success('Uploaded! Processing in background…');
      setShowUpload(false);
      fetchDocuments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    try {
      await documentsApi.delete(deleteTarget.id);
      toast.success('Document deleted');
      setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id));
    } catch { toast.error('Delete failed'); }
    finally { setDeleteTarget(null); }
  };

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <h1>My Documents</h1>
              <p>Manage your uploaded PDF documents</p>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => setShowUpload((s) => !s)}
              style={{ marginTop: 4 }}
            >
              {showUpload ? '✕ Cancel' : '+ Upload PDF'}
            </button>
          </div>
        </div>

        <div className="page-body">
          {showUpload && (
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-body">
                <UploadZone
                  onUpload={handleUpload}
                  uploading={uploading}
                  progress={uploadProgress}
                />
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <h2>All documents</h2>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {documents.length} total
              </span>
            </div>
            <div className="card-body">
              {loading ? (
                <div style={{ textAlign: 'center', padding: 32 }}>
                  <div className="spinner spinner-dark" />
                </div>
              ) : documents.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📂</div>
                  <h3>No documents uploaded</h3>
                  <p>Click "Upload PDF" above to add your first document.</p>
                </div>
              ) : (
                <div className="doc-list">
                  {documents.map((doc) => (
                    <DocumentCard key={doc.id} doc={doc} onDelete={setDeleteTarget} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Delete document?</h2>
            <p>
              "<strong>{deleteTarget.filename}</strong>" will be permanently deleted along with all chat history.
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
