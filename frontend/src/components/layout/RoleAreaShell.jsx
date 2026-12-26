import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { verifyRoleAreaAccess } from '../../services/auth/authApi.js';

/**
 * Minimal Phase 1 placeholder shell used strictly to verify role-based routing and API authorization.
 */
export default function RoleAreaShell({ title, description, verifyEndpoint }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [apiCheck, setApiCheck] = useState({ state: 'checking', detail: '' });

  useEffect(() => {
    let active = true;
    setApiCheck({ state: 'checking', detail: '' });

    verifyRoleAreaAccess(verifyEndpoint)
      .then((res) => {
        if (!active) return;
        setApiCheck({
          state: 'granted',
          detail: `${res.area} (${res.access})`,
        });
      })
      .catch((err) => {
        if (!active) return;
        setApiCheck({
          state: 'denied',
          detail: err?.message || 'Verification failed',
        });
      });

    return () => {
      active = false;
    };
  }, [verifyEndpoint]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="setup-shell">
      <section className="setup-card">
        <span className="setup-badge">Phase 1 · Role Verification</span>
        <h1 className="setup-title">{title}</h1>
        <p className="setup-subtitle">{description}</p>

        <div className="profile-summary">
          <div><strong>Name:</strong> {user?.name}</div>
          <div><strong>Email:</strong> {user?.email}</div>
          <div><strong>Role:</strong> {user?.role}</div>
        </div>

        {apiCheck.state === 'checking' && (
          <div className="status-box status-checking">
            Verifying backend authorization for <code>{verifyEndpoint}</code>...
          </div>
        )}

        {apiCheck.state === 'granted' && (
          <div className="status-box status-ok">
            Backend Authorization Verified ✓
            <p className="status-meta">
              Endpoint: <code>{verifyEndpoint}</code> · {apiCheck.detail}
            </p>
          </div>
        )}

        {apiCheck.state === 'denied' && (
          <div className="status-box status-error">
            Backend Authorization Check Failed
            <p className="status-meta">{apiCheck.detail}</p>
          </div>
        )}

        <div className="action-row">
          <button type="button" className="retry-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </section>
    </main>
  );
}
