import { supabase } from '../lib/supabase';
import { UserProfile } from '../types';
import {
  formatRollRequirementMessage,
  getActiveCohortConfig,
  isValidCsdaRollNumber,
  isValidKprcasEmail
} from '../utils/yearCategory';
import { cohortService } from './cohortService';
import { createServiceError, mapProfileRow } from './supabaseHelpers';

export interface RegisterData {
  fullName: string;
  rollNumber: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
}

export interface LoginData {
  username: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  requiresEmailVerification?: boolean;
  email?: string;
  user?: UserProfile;
}

async function fetchProfileWithRetry(userId: string, attempts = 4): Promise<any> {
  for (let i = 0; i < attempts; i++) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw createServiceError(error.message || 'Unable to load user profile.', 500);
    }
    if (data) return data;

    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

async function resolveIdentifierToEmail(identifier: string): Promise<string> {
  const clean = identifier.trim();
  if (clean.includes('@')) {
    return clean.toLowerCase();
  }
  if (clean.toLowerCase() === 'admin') {
    return 'admin@csda.ac.in';
  }

  const { data, error } = await supabase.functions.invoke('resolve-login', {
    body: { identifier: clean }
  });

  if (error || !data?.email) {
    throw createServiceError('Invalid username or password. Please try again.', 401);
  }

  return String(data.email).toLowerCase();
}

async function extractFnErrorMessage(fnError: any, fallback: string): Promise<string> {
  let msg = fnError?.message || fallback;
  try {
    const ctx = fnError?.context;
    if (ctx && typeof ctx.json === 'function') {
      const errBody = await ctx.json();
      if (errBody?.message) msg = errBody.message;
    }
  } catch {
    // ignore
  }
  return msg;
}

export const authService = {
  async register(data: RegisterData): Promise<AuthResponse> {
    if (
      !data.fullName.trim() ||
      !data.rollNumber.trim() ||
      !data.email.trim() ||
      !data.username.trim() ||
      !data.password
    ) {
      throw createServiceError('All fields are required. Please fill in all information.', 400);
    }

    const cleanName = data.fullName.trim();
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanRoll = data.rollNumber.trim().toUpperCase();
    const cleanUsername = data.username.trim().toLowerCase();

    if (cleanName.length < 2) {
      throw createServiceError('Full name must be at least 2 characters long.', 400);
    }

    const activeCohort = await cohortService
      .fetchCohortConfig()
      .catch(() => getActiveCohortConfig());

    if (!isValidCsdaRollNumber(cleanRoll, activeCohort)) {
      throw createServiceError(formatRollRequirementMessage(activeCohort), 400);
    }

    if (!isValidKprcasEmail(cleanEmail)) {
      throw createServiceError(
        'Only official KPRCAS college email addresses ending with @kprcas.ac.in are accepted.',
        400
      );
    }

    if (data.password !== data.confirmPassword) {
      throw createServiceError('Passwords do not match. Please verify and re-enter.', 400);
    }
    if (data.password.length < 6) {
      throw createServiceError('Password must be at least 6 characters long.', 400);
    }
    if (!/[a-zA-Z]/.test(data.password) || !/[0-9]/.test(data.password)) {
      throw createServiceError('Password must include at least one letter and one number (e.g. csda2026).', 400);
    }

    // 1. Validate uniqueness & format via Edge Function (also cleans up orphaned unprofiled auth rows)
    const { data: checkData, error: checkErr } = await supabase.functions.invoke('check-registration', {
      body: {
        fullName: data.fullName.trim(),
        rollNumber: cleanRoll,
        email: cleanEmail,
        username: cleanUsername
      }
    });

    if (checkErr) {
      const msg = await extractFnErrorMessage(checkErr, 'Registration validation failed.');
      throw createServiceError(msg, 400);
    }
    if (!checkData?.success) {
      throw createServiceError(checkData?.message || 'Registration validation failed.', 400);
    }

    // 2. Sign up with mandatory email verification link
    const emailRedirectTo = `${window.location.origin}/login?verified=true`;
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: cleanEmail,
      password: data.password,
      options: {
        emailRedirectTo,
        data: {
          full_name: cleanName,
          register_number: cleanRoll,
          username: cleanUsername
        }
      }
    });

    if (signUpError) {
      const msg = signUpError.message || 'Registration failed.';
      if (msg.toLowerCase().includes('rate limit')) {
        throw createServiceError(
          'Too many verification emails sent recently. Please wait a few minutes and try again.',
          429
        );
      }
      if (msg.toLowerCase().includes('database error saving new user')) {
        throw createServiceError(
          'Account registration encountered a server profile setup error. Please check your details and try again or contact the department admin.',
          500
        );
      }
      throw createServiceError(msg, 400);
    }

    if (!signUpData.user) {
      throw createServiceError('Registration failed. Please try again.', 400);
    }

    // Email confirmation required when session is null
    if (!signUpData.session) {
      return {
        success: true,
        requiresEmailVerification: true,
        email: cleanEmail,
        message: `Verification email sent to ${cleanEmail}. Please click the link in your KPRCAS inbox before logging in.`
      };
    }

    const profile = await fetchProfileWithRetry(signUpData.user.id);
    if (!profile) {
      throw createServiceError('Account created, but profile initialization failed. Please try logging in.', 500);
    }

    return {
      success: true,
      message: 'Account registered successfully.',
      token: signUpData.session.access_token,
      user: mapProfileRow(profile)
    };
  },

  async resendVerificationEmail(email: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw createServiceError('Please enter your @kprcas.ac.in email address.', 400);
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/login?verified=true`
      }
    });
    if (error) {
      throw createServiceError(error.message || 'Could not resend verification email.', 400);
    }
  },

  async requestPasswordReset(identifier: string): Promise<string> {
    const clean = identifier.trim();
    if (!clean) {
      throw createServiceError('Please enter your registered @kprcas.ac.in email, username, or roll number.', 400);
    }

    if (clean.toLowerCase() === 'admin' || clean.toLowerCase() === 'admin@csda.ac.in') {
      throw createServiceError(
        'Administrator password cannot be reset via email. Sign in with the department admin credentials or contact the system maintainer.',
        400
      );
    }

    let email: string;
    try {
      email = await resolveIdentifierToEmail(clean);
    } catch {
      throw createServiceError('No registered student account was found with those details.', 404);
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });

    if (error) {
      const msg = error.message || 'Failed to send password reset email.';
      if (msg.toLowerCase().includes('rate limit') || msg.toLowerCase().includes('seconds')) {
        throw createServiceError(
          'Too many reset emails requested recently. Please wait 60 seconds and try again.',
          429
        );
      }
      throw createServiceError(msg, 400);
    }

    return email;
  },

  async completePasswordReset(newPassword: string): Promise<void> {
    if (!newPassword || newPassword.length < 6) {
      throw createServiceError('Password must be at least 6 characters long.', 400);
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      throw createServiceError('Password must include at least one letter and one number.', 400);
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw createServiceError(error.message || 'Failed to reset password. Your reset link may have expired.', 400);
    }
  },

  async login(data: LoginData): Promise<AuthResponse> {
    if (!data.username.trim() || !data.password) {
      throw createServiceError('Please enter your username and password.', 400);
    }

    const email = await resolveIdentifierToEmail(data.username);

    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: data.password
    });

    if (signInError || !signInData.user) {
      const msg = signInError?.message || '';
      if (msg.toLowerCase().includes('email not confirmed')) {
        const err = createServiceError(
          `Your email (${email}) is not verified yet. Please check your KPRCAS inbox for the verification link.`,
          401
        ) as Error & { unverifiedEmail?: string; response: any };
        err.unverifiedEmail = email;
        throw err;
      }
      throw createServiceError('Invalid username or password. Please try again.', 401);
    }

    const profile = await fetchProfileWithRetry(signInData.user.id, 2);
    if (!profile) {
      await supabase.auth.signOut();
      throw createServiceError('Student profile not found. Please contact the administrator.', 404);
    }

    if (profile.account_status === 'suspended') {
      await supabase.auth.signOut();
      throw createServiceError(
        'Your student account has been suspended by the CSDA Department Admin. Please contact the department office.',
        403
      );
    }

    return {
      success: true,
      message: 'Logged in successfully.',
      token: signInData.session?.access_token,
      user: mapProfileRow(profile)
    };
  },

  async logout(): Promise<void> {
    await supabase.auth.signOut();
    localStorage.removeItem('csda_auth_token');
  },

  async getMe(): Promise<{ success: boolean; user: UserProfile }> {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      return { success: false, user: null as any };
    }

    const profile = await fetchProfileWithRetry(data.user.id, 2);
    if (!profile) {
      return { success: false, user: null as any };
    }

    if (profile.account_status === 'suspended') {
      await supabase.auth.signOut();
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(
          'csda_suspended_notice',
          'Your student account has been suspended by the CSDA Department Admin. Please contact the department office.'
        );
      }
      return { success: false, user: null as any };
    }

    return {
      success: true,
      user: mapProfileRow(profile)
    };
  }
};
