import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import {
  AtSign,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    const suspendedNotice = window.sessionStorage.getItem('csda_suspended_notice');
    if (suspendedNotice) {
      setErrorMessage(suspendedNotice);
      window.sessionStorage.removeItem('csda_suspended_notice');
    } else if (searchParams.get('verified') === 'true') {
      setInfoMessage('Email verified successfully! Please sign in with your credentials.');
    } else if (searchParams.get('reset') === 'true') {
      setInfoMessage('Password updated successfully! Sign in with your new password.');
    }
  }, [searchParams]);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'admin' ? '/admin' : from, { replace: true });
    }
  }, [isAuthenticated, user, from, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setUnverifiedEmail(null);

    if (!username.trim() || !password) {
      setErrorMessage('Please enter both your username/email and password.');
      return;
    }

    try {
      setLoading(true);
      await login({
        username: username.trim(),
        password
      });

      if (
        username.trim().toLowerCase() === 'admin' ||
        username.trim().toLowerCase() === 'admin@csda.ac.in'
      ) {
        navigate('/admin', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err: any) {
      let msg = err.response?.data?.message;
      if (!msg) {
        if (err.message === 'Network Error' || err.code === 'ECONNREFUSED' || err.response?.status === 503) {
          msg = 'Unable to connect to Supabase authentication. Please check your internet connection and try again.';
        } else {
          msg = err.message || 'Invalid username or password. Please try again.';
        }
      }
      if (err.unverifiedEmail) {
        setUnverifiedEmail(err.unverifiedEmail);
      }
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedEmail) return;
    try {
      setResending(true);
      await authService.resendVerificationEmail(unverifiedEmail);
      setInfoMessage(`Verification link resent to ${unverifiedEmail}. Please check your inbox.`);
      setErrorMessage(null);
      setUnverifiedEmail(null);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="relative overflow-hidden min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[520px] h-[240px] rounded-full bg-csda-400/15 blur-3xl pointer-events-none" />
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center justify-center group mb-4">
          <div
            className="rounded-2xl px-4 py-2 border border-slate-200 shadow-sm group-hover:scale-[1.02] transition-transform"
            style={{ backgroundColor: '#ffffff' }}
          >
            <img
              src="/kprcas-logo.png"
              alt="KPR College of Arts Science and Research"
              className="h-11 w-auto object-contain"
            />
          </div>
        </Link>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Student Portal Login
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          CSDA SGPA & CGPA Calculation System
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 relative z-10">
        <div className="modal-pop-enter bg-white py-8 px-6 sm:px-8 shadow-md rounded-2xl border border-slate-200/90">
          {infoMessage && (
            <div className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
              {unverifiedEmail && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-100 text-[11px] font-bold transition-colors"
                >
                  {resending ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                  <span>Resend Verification Email</span>
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username or Email */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Username, Roll Number, or Email
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="Enter username, roll no, or @kprcas.ac.in email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-bold text-csda-600 hover:text-csda-800 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-csda-600 hover:bg-csda-700 shadow-sm btn-hover-slide disabled:opacity-50 mt-4"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-500">
            <span>New student? </span>
            <Link to="/register" className="font-semibold text-csda-600 hover:text-csda-800">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
