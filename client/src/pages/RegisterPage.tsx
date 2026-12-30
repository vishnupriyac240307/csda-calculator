import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { cohortService, COHORT_UPDATED_EVENT } from '../services/cohortService';
import {
  CohortConfig,
  formatRollRequirementMessage,
  getActiveCohortConfig,
  getYearFromRollNumber,
  isValidCsdaRollNumber,
  isValidKprcasEmail
} from '../utils/yearCategory';
import {
  User,
  Hash,
  Mail,
  AtSign,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  MailCheck,
  RefreshCw
} from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: '',
    rollNumber: '',
    email: '',
    username: '',
    password: '',
    confirmPassword: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [cohort, setCohort] = useState<CohortConfig>(getActiveCohortConfig());

  useEffect(() => {
    cohortService.fetchCohortConfig().then(setCohort).catch(() => null);
    const onCohortUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<CohortConfig>).detail;
      if (detail) setCohort(detail);
    };
    window.addEventListener(COHORT_UPDATED_EVENT, onCohortUpdate);
    return () => window.removeEventListener(COHORT_UPDATED_EVENT, onCohortUpdate);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanName = formData.fullName.trim();
    const cleanRoll = formData.rollNumber.trim().toUpperCase();
    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanUsername = formData.username.trim().toLowerCase();

    if (!cleanName || !cleanRoll || !cleanEmail || !cleanUsername || !formData.password || !formData.confirmPassword) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (cleanName.length < 2) {
      setErrorMessage('Full name must be at least 2 characters long.');
      return;
    }

    if (!isValidCsdaRollNumber(cleanRoll, cohort)) {
      setErrorMessage(formatRollRequirementMessage(cohort));
      return;
    }

    if (!isValidKprcasEmail(cleanEmail)) {
      setErrorMessage('Only official KPRCAS college email addresses ending with @kprcas.ac.in are accepted.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }

    if (formData.password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (!/[a-zA-Z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      setErrorMessage('Password must include at least one letter and one number (e.g. csda2026).');
      return;
    }

    try {
      setLoading(true);
      const res = await register({
        fullName: cleanName,
        rollNumber: cleanRoll,
        email: cleanEmail,
        username: cleanUsername,
        password: formData.password,
        confirmPassword: formData.confirmPassword
      });

      if (res.requiresEmailVerification) {
        setVerificationEmail(res.email || cleanEmail);
        return;
      }

      navigate('/dashboard');
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        (err.message === 'Network Error'
          ? 'Network Error: Unable to reach Supabase authentication. Please check your internet connection and try again.'
          : err.message || 'Registration failed. Please check your information and try again.');
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!verificationEmail) return;
    setResendMessage(null);
    setErrorMessage(null);
    try {
      setResending(true);
      await authService.resendVerificationEmail(verificationEmail);
      setResendMessage('A fresh verification link has been sent to your @kprcas.ac.in inbox.');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Unable to resend verification email right now.');
    } finally {
      setResending(false);
    }
  };

  if (verificationEmail) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
          <div className="bg-white py-8 px-6 sm:px-8 shadow-sm rounded-2xl border border-slate-200 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <MailCheck className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-slate-900">
                Verify Your KPRCAS Email
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                We sent a verification link to{' '}
                <span className="font-mono font-bold text-slate-900">{verificationEmail}</span>.
                Please open your college inbox (or Spam folder) and click the link to activate your account before logging in.
              </p>
            </div>

            {resendMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                {resendMessage}
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                {errorMessage}
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <Link
                to="/login"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-csda-600 hover:bg-csda-700 shadow-sm transition-all"
              >
                <span>Go to Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50"
              >
                {resending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Resend Verification Email</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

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
          Create CSDA Student Account
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Department of B.Sc. Computer Science with Data Analytics (KPRCAS)
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 relative z-10">
        <div className="modal-pop-enter bg-white py-8 px-6 sm:px-8 shadow-md rounded-2xl border border-slate-200/90">
          {errorMessage && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Vishnu Priya Chinnasamy"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
              </div>
            </div>

            {/* Roll Number */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Roll Number <span className="text-red-500">*</span>
                </label>
                {(() => {
                  const yr = getYearFromRollNumber(formData.rollNumber, cohort);
                  if (yr === 'Other') return null;
                  return (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-csda-50 text-csda-700 border border-csda-200">
                      {yr}
                    </span>
                  );
                })()}
              </div>
              <div className="relative">
                <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder={`${cohort.thirdYearPrefix}CSD066 / ${cohort.secondYearPrefix}CSD001 / ${cohort.firstYearPrefix}CSD001`}
                  value={formData.rollNumber}
                  onChange={(e) => setFormData({ ...formData, rollNumber: e.target.value.toUpperCase() })}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Must start with <span className="font-mono font-semibold">{cohort.thirdYearPrefix}CSD</span> (3rd Yr),{' '}
                <span className="font-mono font-semibold">{cohort.secondYearPrefix}CSD</span> (2nd Yr), or{' '}
                <span className="font-mono font-semibold">{cohort.firstYearPrefix}CSD</span> (1st Yr) followed by numbers.
              </p>
            </div>

            {/* College Email Address */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                College Email Address <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  placeholder="yourname@kprcas.ac.in"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value.toLowerCase() })}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Only <span className="font-mono font-semibold">@kprcas.ac.in</span> college emails are allowed (verification link required).
              </p>
            </div>

            {/* Username */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Username <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="choose_username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value.toLowerCase() })}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 font-mono focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Min 6 chars with a letter & number"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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

            {/* Confirm Password */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  placeholder="Re-enter password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="w-full pl-9 pr-10 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-csda-600 hover:bg-csda-700 shadow-sm btn-hover-slide disabled:opacity-50 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-500">
            <span>Already have an account? </span>
            <Link to="/login" className="font-semibold text-csda-600 hover:text-csda-800">
              Log in here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
