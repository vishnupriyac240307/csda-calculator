import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { cohortService } from './services/cohortService';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Header } from './components/Header';
import { Footer } from './components/Footer';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { SemesterPage } from './pages/SemesterPage';
import { ResultsPage } from './pages/ResultsPage';
import { MarksheetDrivePage } from './pages/MarksheetDrivePage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { VerifyTranscriptPage } from './pages/VerifyTranscriptPage';

export const App: React.FC = () => {
  useEffect(() => {
    cohortService.fetchCohortConfig().catch(() => null);
  }, []);

  return (
    <ThemeProvider>
      <Router>
        <AuthProvider>
          <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
          <Header />
          <main className="flex-1">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify/:rollNumber" element={<VerifyTranscriptPage />} />

              {/* Student Only Protected Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute requiredRole="student">
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/semesters"
                element={
                  <ProtectedRoute requiredRole="student">
                    <SemesterPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/results"
                element={
                  <ProtectedRoute requiredRole="student">
                    <ResultsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/drive"
                element={
                  <ProtectedRoute requiredRole="student">
                    <MarksheetDrivePage />
                  </ProtectedRoute>
                }
              />

              {/* Shared Protected Route */}
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin Only Protected Route */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </AuthProvider>
    </Router>
    </ThemeProvider>
  );
};

export default App;
