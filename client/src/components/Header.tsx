import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  GraduationCap,
  LayoutDashboard,
  Calculator,
  FileText,
  HardDrive,
  Settings,
  LogOut,
  Menu,
  X,
  User as UserIcon,
  ShieldCheck,
  Sun,
  Moon,
  Download,
  WifiOff,
  Smartphone,
  Monitor
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const Header: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true ||
      Boolean(
        (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
      )
    );
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPromptEvent(null);
      setIsStandalone(true);
      setShowInstallGuide(false);
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleInstallApp = async () => {
    if (installPromptEvent) {
      try {
        await installPromptEvent.prompt();
        const choice = await installPromptEvent.userChoice;
        if (choice.outcome === 'accepted') {
          setInstallPromptEvent(null);
        }
        return;
      } catch {
        // Fallback to manual install guide modal below
      }
    }
    setShowInstallGuide(true);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      console.error('Logout error', err);
    }
  };

  const isActive = (path: string) => location.pathname === path;
  const isAdmin = user?.role === 'admin';

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-sm no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo and App Title */}
          <Link
            to={isAuthenticated ? (isAdmin ? '/admin' : '/dashboard') : '/'}
            className="flex items-center gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-csda-600 to-csda-800 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 tracking-tight text-lg">CSDA</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-csda-100 text-csda-800 border border-csda-200">
                  Calculator
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium hidden sm:block">
                B.Sc. Computer Science with Data Analytics
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          {isAuthenticated ? (
            <div className="hidden md:flex items-center gap-1 lg:gap-2">
              {isAdmin ? (
                /* ADMIN ONLY: Only Admin Rankings & Settings */
                <Link
                  to="/admin"
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-bold transition-colors ${
                    isActive('/admin')
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  <span>Admin Rankings</span>
                </Link>
              ) : (
                /* STUDENT ONLY: Dashboard, Semester Marks, Results */
                <>
                  <Link
                    to="/dashboard"
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/dashboard')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Dashboard</span>
                  </Link>

                  <Link
                    to="/semesters"
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      location.pathname.startsWith('/semesters')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Calculator className="w-4 h-4" />
                    <span>Semester Marks</span>
                  </Link>

                  <Link
                    to="/results"
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/results')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>Results</span>
                  </Link>

                  <Link
                    to="/drive"
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/drive')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <HardDrive className="w-4 h-4" />
                    <span>Marksheet Drive</span>
                  </Link>
                </>
              )}

              <div className="h-6 w-px bg-slate-200 mx-1"></div>

              {/* Settings with Gear Icon */}
              <Link
                to="/settings"
                title="Settings & Profile"
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/settings')
                    ? 'bg-csda-50 text-csda-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Settings className="w-4 h-4 text-slate-600" />
                <span>Settings</span>
              </Link>

              {/* User Profile Badge */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 text-xs font-medium text-slate-700 ml-1">
                {isAdmin ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                ) : (
                  <UserIcon className="w-3.5 h-3.5 text-csda-600" />
                )}
                <span className="max-w-[130px] truncate font-semibold" title={user?.fullName}>
                  {user?.fullName}
                </span>
                <span className="text-slate-400">|</span>
                <span className="text-slate-500 font-mono">
                  {isAdmin ? 'ADMIN' : user?.rollNumber}
                </span>
              </div>

              {!isOnline && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold ml-1"
                  title="Offline mode — cached app shell active"
                >
                  <WifiOff className="w-3 h-3" />
                  <span className="hidden xl:inline">Offline</span>
                </span>
              )}

              {/* PWA Install App Button */}
              {!isStandalone && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  title="Install CSDA Portal App"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-csda-50 hover:bg-csda-100 text-csda-700 border border-csda-200 text-xs font-bold transition-colors ml-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Install App</span>
                </button>
              )}

              {/* Theme Switcher Button */}
              <button
                type="button"
                onClick={toggleTheme}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors ml-1"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-600" />
                )}
              </button>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                title="Sign out"
                className="flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 hover:bg-red-50 px-3 py-2 rounded-lg transition-colors ml-1"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden lg:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-3">
              {!isStandalone && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  title="Install CSDA Portal App"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-csda-700 bg-csda-50 hover:bg-csda-100 border border-csda-200 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install App</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
              >
                {isDark ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-slate-600" />
                    <span>Dark</span>
                  </>
                )}
              </button>
              <Link
                to="/login"
                className="text-sm font-semibold text-csda-700 hover:text-csda-800 px-4 py-2 rounded-lg hover:bg-csda-50 transition-colors"
              >
                Log In
              </Link>
              <Link
                to="/register"
                className="text-sm font-semibold text-white bg-csda-600 hover:bg-csda-700 px-4 py-2 rounded-lg shadow-sm hover:shadow transition-all"
              >
                Create Account
              </Link>
            </div>
          )}

          {/* Mobile Install + Theme Toggle + Hamburger button */}
          <div className="md:hidden flex items-center gap-1.5">
            {!isOnline && (
              <span
                className="p-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-200"
                title="Offline mode active"
              >
                <WifiOff className="w-4 h-4" />
              </span>
            )}
            {!isStandalone && (
              <button
                type="button"
                onClick={handleInstallApp}
                title="Install CSDA Portal App"
                aria-label="Install CSDA Portal App"
                className="p-2 rounded-lg bg-csda-50 text-csda-700 border border-csda-200 transition-colors"
              >
                <Download className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
            >
              {isDark ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-slate-600" />
              )}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile dropdown menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-5 space-y-2">
          {isAuthenticated ? (
            <>
              <div className="px-3 py-2 bg-slate-50 rounded-lg mb-3">
                <p className="text-xs text-slate-500 font-medium">Signed in as:</p>
                <p className="text-sm font-bold text-slate-900">{user?.fullName}</p>
                <p className="text-xs text-slate-500 font-mono">
                  {isAdmin ? 'Administrator' : `Roll No: ${user?.rollNumber}`}
                </p>
              </div>

              {isAdmin ? (
                /* ADMIN MOBILE MENU: Only Admin Rankings & Settings */
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold ${
                    isActive('/admin')
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  <span>Admin Rankings & Export</span>
                </Link>
              ) : (
                /* STUDENT MOBILE MENU: Dashboard, Semesters, Results */
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive('/dashboard')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 text-csda-600" />
                    <span>Dashboard</span>
                  </Link>

                  <Link
                    to="/semesters"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      location.pathname.startsWith('/semesters')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Calculator className="w-4 h-4 text-csda-600" />
                    <span>Semester Marks</span>
                  </Link>

                  <Link
                    to="/results"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive('/results')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <FileText className="w-4 h-4 text-csda-600" />
                    <span>Academic Results</span>
                  </Link>

                  <Link
                    to="/drive"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive('/drive')
                        ? 'bg-csda-50 text-csda-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <HardDrive className="w-4 h-4 text-csda-600" />
                    <span>Marksheet Drive</span>
                  </Link>
                </>
              )}

              <Link
                to="/settings"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive('/settings')
                    ? 'bg-csda-50 text-csda-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Settings className="w-4 h-4 text-slate-600" />
                <span>Settings & Profile</span>
              </Link>

              <div className="pt-2 border-t border-slate-200">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2 pt-1">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center w-full py-2.5 rounded-lg text-sm font-semibold text-csda-700 bg-csda-50 hover:bg-csda-100"
              >
                Log In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-csda-600 hover:bg-csda-700 shadow-sm"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      )}
      {/* Cross-Browser PWA Install Instructions Modal */}
      {showInstallGuide && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setShowInstallGuide(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icon-192.png"
                  alt="CSDA Portal Icon"
                  className="w-11 h-11 rounded-xl border border-slate-200"
                />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Install CSDA Portal App
                  </h3>
                  <p className="text-xs text-slate-500">
                    Launch directly from your Mac Dock, Desktop, or Home Screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close Install Guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <Monitor className="w-4 h-4 text-csda-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Mac / Desktop (Chrome, Edge, Safari)</p>
                  <p className="mt-0.5 text-slate-600">
                    In <strong>Chrome/Edge</strong>, click the <strong>Install</strong> icon on the right side of the address bar. In <strong>Mac Safari</strong>, choose <strong>File → Add to Dock…</strong>
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">iPhone / iPad / Android</p>
                  <p className="mt-0.5 text-slate-600">
                    In <strong>iOS Safari</strong>, tap <strong>Share → Add to Home Screen</strong>. In <strong>Android Chrome</strong>, open the menu (<strong>⋮</strong>) and tap <strong>Install app</strong>.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full py-2.5 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
