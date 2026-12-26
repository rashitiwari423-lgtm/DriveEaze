import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { getHomeRouteForRole, useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types/domain';

import { ForgotPasswordPage, LoginPage, ResetPasswordPage } from '@/pages/auth/AuthPages';
import { OwnerDashboardPage } from '@/pages/dashboard/OwnerDashboardPage';
import { StaffDashboardPage } from '@/pages/dashboard/StaffDashboardPage';
import { InstructorDashboardPage } from '@/pages/dashboard/InstructorDashboardPage';
import { LearnerDashboardPage } from '@/pages/dashboard/LearnerDashboardPage';

import { LearnersPage } from '@/pages/learners/LearnersPage';
import { LearnerProfilePage } from '@/pages/learners/LearnerProfilePage';
import { EnquiriesPage } from '@/pages/enquiries/EnquiriesPage';
import { CoursesPage } from '@/pages/courses/CoursesPage';
import { InstructorsPage } from '@/pages/instructors/InstructorsPage';
import { VehiclesPage } from '@/pages/vehicles/VehiclesPage';
import { VehicleReplacementPage } from '@/pages/vehicles/VehicleReplacementPage';

import { BookingsPage } from '@/pages/bookings/BookingsPage';
import { AvailabilityPage } from '@/pages/bookings/AvailabilityPage';
import { LessonsPage } from '@/pages/lessons/LessonsPage';

import { ProgressPage } from '@/pages/progress/ProgressPage';
import { DigitalLogbookPage } from '@/pages/logbook/DigitalLogbookPage';
import { LicencesPage } from '@/pages/licences/LicencesPage';
import { CourseFreezePage } from '@/pages/progress/CourseFreezePage';
import { ProgressSharingPage } from '@/pages/progress/ProgressSharingPage';
import { PublicProgressPage } from '@/pages/progress/PublicProgressPage';

import { PaymentsPage } from '@/pages/payments/PaymentsPage';
import { ExpensesPage } from '@/pages/payments/ExpensesPage';

import { FraudAlertsPage } from '@/pages/fraud/FraudAlertsPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { ChatbotPage } from '@/pages/chatbot/ChatbotPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { HelpCenterPage } from '@/pages/settings/HelpCenterPage';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return <>{children}</>;
}

function RoleHomeRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Auth & Read-Only Progress Share */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/share/:token" element={<PublicProgressPage />} />

        {/* Authenticated Shell */}
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<RoleHomeRedirect />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <OwnerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff-dashboard"
            element={
              <ProtectedRoute allowedRoles={['STAFF']}>
                <StaffDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructor-dashboard"
            element={
              <ProtectedRoute allowedRoles={['INSTRUCTOR']}>
                <InstructorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/learner-dashboard"
            element={
              <ProtectedRoute allowedRoles={['LEARNER']}>
                <LearnerDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/learners"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'INSTRUCTOR']}>
                <LearnersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/learners/:id"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'INSTRUCTOR']}>
                <LearnerProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/enquiries"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF']}>
                <EnquiriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/courses"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'LEARNER']}>
                <CoursesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructors"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF']}>
                <InstructorsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vehicles"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'INSTRUCTOR']}>
                <VehiclesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vehicle-replacement"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'INSTRUCTOR']}>
                <VehicleReplacementPage />
              </ProtectedRoute>
            }
          />

          <Route path="/bookings" element={<BookingsPage />} />
          <Route
            path="/availability"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'INSTRUCTOR']}>
                <AvailabilityPage />
              </ProtectedRoute>
            }
          />
          <Route path="/lessons" element={<LessonsPage />} />

          <Route
            path="/progress"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'INSTRUCTOR', 'LEARNER']}>
                <ProgressPage />
              </ProtectedRoute>
            }
          />
          <Route path="/logbook" element={<DigitalLogbookPage />} />
          <Route
            path="/licences"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'LEARNER']}>
                <LicencesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/course-freeze"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'LEARNER']}>
                <CourseFreezePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/progress-sharing"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'LEARNER']}>
                <ProgressSharingPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/payments"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'LEARNER']}>
                <PaymentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/expenses"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <ExpensesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fraud-alerts"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <FraudAlertsPage />
              </ProtectedRoute>
            }
          />

          <Route path="/chatbot" element={<ChatbotPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/help" element={<HelpCenterPage />} />
        </Route>

        <Route path="*" element={<RoleHomeRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
