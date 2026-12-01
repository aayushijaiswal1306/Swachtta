import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from './components/common/EmptyState';
import { getPortalHome, useAuth } from './contexts/AuthContext';
import { CitizenLayout } from './layouts/CitizenLayout';
import { FieldLayout } from './layouts/FieldLayout';
import { MunicipalLayout } from './layouts/MunicipalLayout';
import { AboutPage } from './pages/citizen/AboutPage';
import { CitizenDashboardPage } from './pages/citizen/CitizenDashboardPage';
import { ComplaintDetailPage } from './pages/citizen/ComplaintDetailPage';
import { DraftsPage } from './pages/citizen/DraftsPage';
import { ExplorePage } from './pages/citizen/ExplorePage';
import { HomePage } from './pages/citizen/HomePage';
import { LoginPage } from './pages/citizen/LoginPage';
import { ReportPage } from './pages/citizen/ReportPage';
import { TrackPage } from './pages/citizen/TrackPage';
import { VerifyPage } from './pages/citizen/VerifyPage';
import { VotePage } from './pages/citizen/VotePage';
import { FieldAwaitingPage } from './pages/field/FieldAwaitingPage';
import { FieldCompletedPage } from './pages/field/FieldCompletedPage';
import { FieldTaskDetailPage } from './pages/field/FieldTaskDetailPage';
import { FieldTasksPage } from './pages/field/FieldTasksPage';
import { AnalyticsPage } from './pages/municipal/AnalyticsPage';
import { AreaAnalyticsPage } from './pages/municipal/AreaAnalyticsPage';
import { AssignmentsPage } from './pages/municipal/AssignmentsPage';
import { EscalationsPage } from './pages/municipal/EscalationsPage';
import { IncomingQueuePage } from './pages/municipal/IncomingQueuePage';
import { RecurringPage } from './pages/municipal/RecurringPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import type { UserRole } from './types';

function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getPortalHome(user.role)} replace />;
  }
  return <>{children}</>;
}

function PublicHomeOrRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  // Never leave logged-in officers on the public homepage
  if (user && user.role !== 'citizen') {
    return <Navigate to={getPortalHome(user.role)} replace />;
  }
  return <HomePage />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Portal A: Public & Citizen Portal (Green #13845B) */}
        <Route element={<CitizenLayout />}>
          <Route path="/" element={<PublicHomeOrRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/vote" element={<VotePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/complaints/:id" element={<ComplaintDetailPage />} />

          <Route
            path="/citizen/dashboard"
            element={
              <RoleGuard allowedRoles={['citizen']}>
                <CitizenDashboardPage />
              </RoleGuard>
            }
          />
          <Route
            path="/citizen/verify"
            element={
              <RoleGuard allowedRoles={['citizen']}>
                <VerifyPage />
              </RoleGuard>
            }
          />
          <Route
            path="/citizen/drafts"
            element={
              <RoleGuard allowedRoles={['citizen']}>
                <DraftsPage />
              </RoleGuard>
            }
          />
          <Route
            path="/citizen/notifications"
            element={
              <RoleGuard allowedRoles={['citizen']}>
                <NotificationsPage />
              </RoleGuard>
            }
          />
        </Route>

        {/* Portal B: Municipal Officer Console (Blue #3187D5) */}
        <Route
          path="/municipal"
          element={
            <RoleGuard allowedRoles={['municipal_officer']}>
              <MunicipalLayout />
            </RoleGuard>
          }
        >
          <Route index element={<Navigate to="/municipal/incoming" replace />} />
          <Route path="incoming" element={<IncomingQueuePage />} />
          <Route path="assignments" element={<AssignmentsPage />} />
          <Route path="escalations" element={<EscalationsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="areas" element={<AreaAnalyticsPage />} />
          <Route path="recurring" element={<RecurringPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Portal C: Field Officer Application (Orange #F39C32) */}
        <Route
          path="/field"
          element={
            <RoleGuard allowedRoles={['field_officer']}>
              <FieldLayout />
            </RoleGuard>
          }
        >
          <Route index element={<Navigate to="/field/tasks" replace />} />
          <Route path="tasks" element={<FieldTasksPage />} />
          <Route path="tasks/:id" element={<FieldTaskDetailPage />} />
          <Route path="awaiting" element={<FieldAwaitingPage />} />
          <Route path="completed" element={<FieldCompletedPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
