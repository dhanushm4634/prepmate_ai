import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { EnglishHistoryPage, EnglishTutorPage } from './pages/EnglishTutorPage.tsx';
import {
  InterviewReportPage,
  LiveInterviewRoomPage,
  MockInterviewSetupPage,
} from './pages/MockInterviewPages.tsx';
import {
  AiGdRoomPage,
  FriendsGdRoomPage,
  GdReportPage,
  GroupDiscussionDashboardPage,
} from './pages/GroupDiscussionPages.tsx';
import {
  SubjectDetailsPage,
  TechnicalPracticeCenterPage,
} from './pages/TechnicalPracticePages.tsx';
import { CodingPracticePage } from './pages/CodingPracticePage.tsx';
import { ResumeAnalyzerPage } from './pages/ResumeAnalyzerPage.tsx';
import {
  AchievementsPage,
  AnalyticsPage,
  DailyChallengesPage,
  NotificationsPage,
} from './pages/AnalyticsAndDailyPages.tsx';
import {
  AdminDashboardPage,
  ProfilePage,
  SettingsPage,
} from './pages/ProfileSettingsAdminPages.tsx';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { firebaseUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#080B14] flex items-center justify-center text-sm text-[#94A3B8]">
        Loading PrepMate AI...
      </div>
    );
  }
  if (!firebaseUser) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { firebaseUser, dbUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#080B14] flex items-center justify-center text-sm text-[#94A3B8]">
        Verifying permissions...
      </div>
    );
  }
  if (!firebaseUser) return <Navigate to="/login" replace />;
  if (dbUser && dbUser.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tutor"
            element={
              <ProtectedRoute>
                <EnglishTutorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tutor/history"
            element={
              <ProtectedRoute>
                <EnglishHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/interview/setup"
            element={
              <ProtectedRoute>
                <MockInterviewSetupPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/interview/room/:id"
            element={
              <ProtectedRoute>
                <LiveInterviewRoomPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/interview/report/:id"
            element={
              <ProtectedRoute>
                <InterviewReportPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/gd"
            element={
              <ProtectedRoute>
                <GroupDiscussionDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/gd/ai/:code"
            element={
              <ProtectedRoute>
                <AiGdRoomPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/gd/friends/:code"
            element={
              <ProtectedRoute>
                <FriendsGdRoomPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/gd/report/:code"
            element={
              <ProtectedRoute>
                <GdReportPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/practice"
            element={
              <ProtectedRoute>
                <TechnicalPracticeCenterPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/practice/:slug"
            element={
              <ProtectedRoute>
                <SubjectDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coding"
            element={
              <ProtectedRoute>
                <CodingPracticePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/resume"
            element={
              <ProtectedRoute>
                <ResumeAnalyzerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/daily-challenge"
            element={
              <ProtectedRoute>
                <DailyChallengesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/achievements"
            element={
              <ProtectedRoute>
                <AchievementsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboardPage />
              </AdminRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
