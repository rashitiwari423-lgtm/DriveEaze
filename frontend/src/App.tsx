import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { OwnerDashboard } from './features/dashboard/OwnerDashboard';
import {
  InstructorDashboard,
  LearnerDashboard,
  StaffDashboard,
} from './features/dashboard/RoleDashboards';
import { LearnerProfilePage, LearnersListPage } from './features/learners/LearnersPages';
import { EnquiriesPage } from './features/enquiries/EnquiriesPage';
import { EnquiryDetailPage } from './features/enquiries/EnquiryDetailPage';
import { CoursesPage } from './features/courses/CoursesPage';
import { CourseDetailPage } from './features/courses/CourseDetailPage';
import { InstructorsPage } from './features/instructors/InstructorsPage';
import { InstructorProfilePage } from './features/instructors/InstructorProfilePage';
import { VehiclesPage } from './features/vehicles/VehiclesPage';
import { VehicleDetailPage } from './features/vehicles/VehicleDetailPage';
import { VehicleReplacementPage } from './features/vehicles/VehicleReplacementPage';
import { BookingsPage } from './features/bookings/BookingsPage';
import {
  AvailabilityPage,
  LessonsPage,
} from './features/operations/OperationsPages';
import { LessonDetailPage } from './features/lessons/LessonDetailPage';
import {
  LicencesPage,
  LogbookPage,
  ProgressPage,
  ProgressSharePage,
  PublicProgressPage,
} from './features/learning/LearningPages';
import { CourseFreezesPage, ExpensesPage, PaymentsPage } from './features/finance/FinancePages';
import {
  ChatbotPage,
  FraudAlertsPage,
  ReportsPage,
} from './features/intelligence/IntelligencePages';
import { HelpCenterPage, SettingsPage } from './features/settings/SettingsPages';
import { NotificationCenterPage } from './features/notifications/NotificationCenterPage';
import {
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
} from './features/auth/AuthPages';
import { LandingPage } from './features/public/LandingPage';
import { PortalsPage } from './features/public/PortalsPage';
import { NotFoundPage } from './features/public/NotFoundPage';

const RoleDashboard: React.FC = () => {
  const { role } = useApp();
  if (role === 'staff') return <StaffDashboard />;
  if (role === 'instructor') return <InstructorDashboard />;
  if (role === 'learner') return <LearnerDashboard />;
  return <OwnerDashboard />;
};

const ProtectedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useApp();
  if (!isAuthenticated) {
    return <Navigate to="/portals" replace />;
  }
  return <AppShell>{children}</AppShell>;
};

const HomeEntry: React.FC = () => {
  const { isAuthenticated } = useApp();
  if (isAuthenticated) {
    return (
      <ProtectedShell>
        <RoleDashboard />
      </ProtectedShell>
    );
  }
  return <LandingPage />;
};

const AppRoutes: React.FC = () => (
  <Routes>
    {/* Public Website & Portal Entry Routes */}
    <Route path="/" element={<HomeEntry />} />
    <Route path="/home" element={<LandingPage />} />
    <Route path="/about" element={<LandingPage initialSection="about" />} />
    <Route path="/contact" element={<LandingPage initialSection="contact" />} />
    <Route path="/portals" element={<PortalsPage />} />

    {/* Authentication & Public Share Routes */}
    <Route path="/login" element={<LoginPage />} />
    <Route path="/login/owner" element={<LoginPage initialRole="owner" />} />
    <Route path="/login/instructor" element={<LoginPage initialRole="instructor" />} />
    <Route path="/login/learner" element={<LoginPage initialRole="learner" />} />
    <Route path="/login/staff" element={<LoginPage initialRole="staff" />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    <Route path="/share/:token" element={<PublicProgressPage />} />

    {/* Main Protected Application Routes */}
    <Route path="/dashboard" element={<ProtectedShell><RoleDashboard /></ProtectedShell>} />
    <Route path="/bookings" element={<ProtectedShell><BookingsPage /></ProtectedShell>} />
    <Route path="/enquiries" element={<ProtectedShell><EnquiriesPage /></ProtectedShell>} />
    <Route path="/enquiries/:id" element={<ProtectedShell><EnquiryDetailPage /></ProtectedShell>} />
    <Route path="/instructors" element={<ProtectedShell><InstructorsPage /></ProtectedShell>} />
    <Route path="/instructors/:id" element={<ProtectedShell><InstructorProfilePage /></ProtectedShell>} />
    <Route path="/learners" element={<ProtectedShell><LearnersListPage /></ProtectedShell>} />
    <Route path="/learners/:id" element={<ProtectedShell><LearnerProfilePage /></ProtectedShell>} />
    <Route path="/vehicles" element={<ProtectedShell><VehiclesPage /></ProtectedShell>} />
    <Route path="/vehicles/replace" element={<ProtectedShell><VehicleReplacementPage /></ProtectedShell>} />
    <Route path="/vehicles/:id" element={<ProtectedShell><VehicleDetailPage /></ProtectedShell>} />
    <Route path="/lessons" element={<ProtectedShell><LessonsPage /></ProtectedShell>} />
    <Route path="/lessons/:id" element={<ProtectedShell><LessonDetailPage /></ProtectedShell>} />
    <Route path="/availability" element={<ProtectedShell><AvailabilityPage /></ProtectedShell>} />
    <Route path="/courses" element={<ProtectedShell><CoursesPage /></ProtectedShell>} />
    <Route path="/courses/:id" element={<ProtectedShell><CourseDetailPage /></ProtectedShell>} />
    <Route path="/progress" element={<ProtectedShell><ProgressPage /></ProtectedShell>} />
    <Route path="/logbook" element={<ProtectedShell><LogbookPage /></ProtectedShell>} />
    <Route path="/logbook/:learnerId" element={<ProtectedShell><LogbookPage /></ProtectedShell>} />
    <Route path="/licences" element={<ProtectedShell><LicencesPage /></ProtectedShell>} />
    <Route path="/sharing" element={<ProtectedShell><ProgressSharePage /></ProtectedShell>} />
    <Route path="/payments" element={<ProtectedShell><PaymentsPage /></ProtectedShell>} />
    <Route path="/course-freezes" element={<ProtectedShell><CourseFreezesPage /></ProtectedShell>} />
    <Route path="/expenses" element={<ProtectedShell><ExpensesPage /></ProtectedShell>} />
    <Route path="/reports" element={<ProtectedShell><ReportsPage /></ProtectedShell>} />
    <Route path="/pnl" element={<ProtectedShell><ReportsPage defaultTab="pnl" /></ProtectedShell>} />
    <Route path="/fraud-alerts" element={<ProtectedShell><FraudAlertsPage /></ProtectedShell>} />
    <Route path="/notifications" element={<ProtectedShell><NotificationCenterPage /></ProtectedShell>} />
    <Route path="/chatbot" element={<ProtectedShell><ChatbotPage /></ProtectedShell>} />
    <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />
    <Route path="/help" element={<ProtectedShell><HelpCenterPage /></ProtectedShell>} />

    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#23182F] p-6 text-white">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#2B1D3B] p-6 shadow-2xl space-y-4">
            <h1 className="font-display text-xl font-bold text-[#E8B94F]">
              DriveEaze Workspace Recovery
            </h1>
            <p className="text-xs leading-relaxed text-white/80">
              A rendering error occurred ({this.state.error.message}). Resetting cached workspace state usually resolves stale browser data.
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem('driveeaze_state_v7');
                  localStorage.removeItem('driveeaze_auth_token');
                } catch {
                  // ignore storage errors
                }
                window.location.reload();
              }}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#E8B94F] px-4 text-xs font-semibold text-[#23182F] hover:bg-[#f0c667] cursor-pointer"
            >
              Reset Local State &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </AppErrorBoundary>
  );
}
