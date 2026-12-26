import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getHomePathForRole } from '../../routes/roleRoutes.js';

export default function AccessDeniedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const homePath = getHomePathForRole(user?.role);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="setup-shell">
      <section className="setup-card" role="alert">
        <span className="setup-badge">Authorization</span>
        <h1 className="setup-title">403 — Access Denied</h1>
        <p className="setup-subtitle">
          Your current role (<strong>{user?.role || 'Unknown'}</strong>) does not have permission to
          view this area.
        </p>
        <div className="action-row">
          <Link to={homePath} className="primary-btn link-btn">
            Go to My Area
          </Link>
          <button type="button" className="retry-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </section>
    </main>
  );
}
