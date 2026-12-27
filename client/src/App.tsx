import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { cohortService } from './services/cohortService';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';

// Keep landing page eager for zero-delay first paint
import { LandingPage } from './pages/LandingPage';

function lazyNamed<T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: keyof T
) {
  return React.lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}

// Route-level code-split chunks
const LoginPage = lazyNamed(() => import('./pages/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('./pages/RegisterPage'), 'RegisterPage');
const ForgotPasswordPage = lazyNamed(
  () => import('./pages/ForgotPasswordPage'),
  'ForgotPasswordPage'
);
const ResetPasswordPage = lazyNamed(() => import('./pages/ResetPasswordPage'), 'ResetPasswordPage');
const DashboardPage = lazyNamed(() => import('./pages/DashboardPage'), 'DashboardPage');
const SemesterPage = lazyNamed(() => import('./pages/SemesterPage'), 'SemesterPage');
const ResultsPage = lazyNamed(() => import('./pages/ResultsPage'), 'ResultsPage');
const MarksheetDrivePage = lazyNamed(
  () => import('./pages/MarksheetDrivePage'),
  'MarksheetDrivePage'
);
const SettingsPage = lazyNamed(() => import('./pages/SettingsPage'), 'SettingsPage');
const AdminDashboardPage = lazyNamed(
  () => import('./pages/AdminDashboardPage'),
  'AdminDashboardPage'
);
const VerifyTranscriptPage = lazyNamed(
  () => import('./pages/VerifyTranscriptPage'),
  'VerifyTranscriptPage'
);

const RouteFallback: React.FC = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 px-4">
    <Loader2 className="w-8 h-8 text-csda-600 animate-spin" />
    <p className="text-xs font-medium text-slate-500">Loading view...</p>
  </div>
);

const AppShell: React.FC = () => {
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  return (
    <div
      className={`min-h-screen flex flex-col bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 ${
        isAuthenticated ? 'pb-20 md:pb-0 print:pb-0' : ''
      }`}
    >
      <Header />
      <main className="flex-1">
        <div key={location.pathname} className="app-route-enter">
          <Suspense fallback={<RouteFallback />}>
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
          </Suspense>
        </div>
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
};

export const App: React.FC = () => {
  useEffect(() => {
    cohortService.fetchCohortConfig().catch(() => null);
  }, []);

  return (
    <ThemeProvider>
      <Router>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </Router>
    </ThemeProvider>
  );
};

export default App;
