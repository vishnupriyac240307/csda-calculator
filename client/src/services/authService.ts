import { supabase } from '../lib/supabase';
import { UserProfile } from '../types';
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
  user: UserProfile;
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

export const authService = {
  async register(data: RegisterData): Promise<AuthResponse> {
    if (!data.fullName.trim() || !data.rollNumber.trim() || !data.email.trim() || !data.username.trim() || !data.password) {
      throw createServiceError('All fields are required. Please fill in all information.', 400);
    }
    if (data.password !== data.confirmPassword) {
      throw createServiceError('Passwords do not match. Please verify and re-enter.', 400);
    }
    if (data.password.length < 6) {
      throw createServiceError('Password must be at least 6 characters long.', 400);
    }

    const cleanEmail = data.email.trim().toLowerCase();
    const cleanRoll = data.rollNumber.trim().toUpperCase();
    const cleanUsername = data.username.trim().toLowerCase();

    const { data: fnData, error: fnError } = await supabase.functions.invoke('register-student', {
      body: {
        fullName: data.fullName.trim(),
        rollNumber: cleanRoll,
        email: cleanEmail,
        username: cleanUsername,
        password: data.password
      }
    });

    if (fnError) {
      let msg = fnError.message || 'Registration failed. Please try again.';
      try {
        const ctx = (fnError as any).context;
        if (ctx && typeof ctx.json === 'function') {
          const errBody = await ctx.json();
          if (errBody?.message) msg = errBody.message;
        }
      } catch {
        // ignore parse fallback
      }
      throw createServiceError(msg, 400);
    }

    if (!fnData?.success) {
      throw createServiceError(fnData?.message || 'Registration failed. Please try again.', 400);
    }

    // Sign in immediately with newly created & pre-confirmed credentials
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: data.password
    });

    if (signInError || !signInData.user) {
      throw createServiceError(
        signInError?.message || 'Account created, but automatic login failed. Please sign in manually.',
        400
      );
    }

    const profile = await fetchProfileWithRetry(signInData.user.id);
    if (!profile) {
      throw createServiceError('Account created, but profile initialization failed. Please try logging in.', 500);
    }

    return {
      success: true,
      message: 'Account registered successfully.',
      token: signInData.session?.access_token,
      user: mapProfileRow(profile)
    };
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
        throw createServiceError('Please confirm your email address before logging in.', 401);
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
      throw createServiceError('This account is suspended. Please contact the CSDA administrator.', 403);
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
    if (!profile || profile.account_status === 'suspended') {
      return { success: false, user: null as any };
    }

    return {
      success: true,
      user: mapProfileRow(profile)
    };
  }
};
