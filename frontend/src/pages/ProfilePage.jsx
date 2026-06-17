import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import { authApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await authApi.getProfile();
        setProfile(data.user);
      } catch {
        toast.error('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <h1>Profile</h1>
          <p>Your account information</p>
        </div>

        <div className="page-body">
          {loading ? (
            <div style={{ textAlign: 'center', padding: 48 }}>
              <div className="spinner spinner-dark" />
            </div>
          ) : (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                  <div style={{
                    width: 72, height: 72,
                    background: 'var(--primary-subtle)',
                    borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 28, fontWeight: 700, color: 'var(--primary)',
                    flexShrink: 0,
                  }}>
                    {initials}
                  </div>
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{profile?.name}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{profile?.email}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>
                      Member since {new Date(profile?.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon">📄</div>
                  <div className="stat-label">Documents uploaded</div>
                  <div className="stat-value">{profile?.document_count ?? 0}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">💬</div>
                  <div className="stat-label">Questions asked</div>
                  <div className="stat-value">{profile?.chat_count ?? 0}</div>
                </div>
              </div>

              <div className="card" style={{ marginTop: 20 }}>
                <div className="card-header"><h2>Account details</h2></div>
                <div className="card-body">
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <tbody>
                      {[
                        ['Full name', profile?.name],
                        ['Email address', profile?.email],
                        ['Account ID', profile?.id],
                        ['Created', new Date(profile?.created_at).toLocaleString()],
                      ].map(([label, value]) => (
                        <tr key={label} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{ padding: '12px 0', color: 'var(--text-muted)', width: 160, fontWeight: 500 }}>{label}</td>
                          <td style={{ padding: '12px 0', color: 'var(--text-primary)', fontFamily: label === 'Account ID' ? 'monospace' : 'inherit', fontSize: label === 'Account ID' ? 12 : 14 }}>{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
