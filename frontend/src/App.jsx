import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import OwnerPlaceholderPage from './pages/dashboard/OwnerPlaceholderPage.jsx';
import StaffPlaceholderPage from './pages/dashboard/StaffPlaceholderPage.jsx';
import InstructorPlaceholderPage from './pages/instructors/InstructorPlaceholderPage.jsx';
import LearnerPlaceholderPage from './pages/learners/LearnerPlaceholderPage.jsx';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';
import { getHomePathForRole, ROLES } from './routes/roleRoutes.js';

function RootRedirect() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <main className="setup-shell">
        <section className="setup-card" aria-busy="true">
          <div className="status-box status-checking">Restoring session...</div>
        </section>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getHomePathForRole(user?.role)} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/owner"
            element={
              <ProtectedRoute allowedRoles={[ROLES.OWNER]}>
                <OwnerPlaceholderPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/staff"
            element={
              <ProtectedRoute allowedRoles={[ROLES.OWNER, ROLES.STAFF]}>
                <StaffPlaceholderPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/instructor"
            element={
              <ProtectedRoute allowedRoles={[ROLES.OWNER, ROLES.INSTRUCTOR]}>
                <InstructorPlaceholderPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/learner"
            element={
              <ProtectedRoute allowedRoles={[ROLES.OWNER, ROLES.LEARNER]}>
                <LearnerPlaceholderPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
