import { supabase } from '../lib/supabase';
import { UserProfile } from '../types';
import { formatRollRequirementMessage, isValidCsdaRollNumber, isValidKprcasEmail } from '../utils/yearCategory';
import { createServiceError, mapProfileRow, requireCurrentUserId } from './supabaseHelpers';

export interface UpdateProfileData {
  fullName: string;
  rollNumber: string;
  email: string;
  username: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export const profileService = {
  async getProfile(): Promise<{ success: boolean; profile: UserProfile }> {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw createServiceError(error?.message || 'Unable to load profile.', 404);
    }

    return {
      success: true,
      profile: mapProfileRow(data)
    };
  },

  async updateProfile(data: UpdateProfileData): Promise<{ success: boolean; message: string; profile: UserProfile }> {
    const userId = await requireCurrentUserId();

    const cleanFullName = data.fullName.trim();
    const cleanRoll = data.rollNumber.trim().toUpperCase();
    const cleanUsername = data.username.trim().toLowerCase();
    const cleanEmail = data.email.trim().toLowerCase();

    if (!cleanFullName || !cleanRoll || !cleanEmail || !cleanUsername) {
      throw createServiceError('All fields are required. Please fill in all information.', 400);
    }

    const { data: currentProfile, error: fetchErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (fetchErr || !currentProfile) {
      throw createServiceError('Profile not found.', 404);
    }

    if (currentProfile.role !== 'admin') {
      if (!isValidCsdaRollNumber(cleanRoll)) {
        throw createServiceError(formatRollRequirementMessage(), 400);
      }
      if (!isValidKprcasEmail(cleanEmail)) {
        throw createServiceError(
          'Only official KPRCAS college email addresses ending with @kprcas.ac.in are accepted.',
          400
        );
      }
    }

    const updatePayload: Record<string, string> = {
      full_name: cleanFullName,
      register_number: cleanRoll,
      username: cleanUsername
    };

    let emailChangeNotice = '';
    if (cleanEmail !== (currentProfile.college_email || '').toLowerCase()) {
      const { error: authEmailErr } = await supabase.auth.updateUser({ email: cleanEmail });
      if (authEmailErr) {
        throw createServiceError(authEmailErr.message || 'Could not update email address.', 400);
      }
      updatePayload.college_email = cleanEmail;
      emailChangeNotice = ' (Please confirm your new email address via the verification link sent to your inbox.)';
    }

    const { data: updated, error: updateErr } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', userId)
      .select('*')
      .single();

    if (updateErr) {
      const msg = updateErr.message || '';
      if (updateErr.code === '23505') {
        if (msg.includes('register_number')) {
          throw createServiceError('A student account with this Roll Number already exists.', 409);
        }
        if (msg.includes('username')) {
          throw createServiceError('This username is already taken. Please choose another username.', 409);
        }
        if (msg.includes('college_email')) {
          throw createServiceError('An account with this email address already exists.', 409);
        }
        throw createServiceError('Duplicate value detected. Please use unique details.', 409);
      }
      throw createServiceError(msg || 'Failed to update profile.', 400);
    }

    return {
      success: true,
      message: `Profile updated successfully.${emailChangeNotice}`,
      profile: mapProfileRow(updated)
    };
  },

  async updatePublicQrPrivacy(enabled: boolean): Promise<{ success: boolean; profile: UserProfile }> {
    const userId = await requireCurrentUserId();
    const { data: updated, error } = await supabase
      .from('profiles')
      .update({ public_qr_enabled: enabled })
      .eq('id', userId)
      .select('*')
      .single();

    if (error || !updated) {
      throw createServiceError(error?.message || 'Unable to update QR privacy preference.', 400);
    }

    return {
      success: true,
      profile: mapProfileRow(updated)
    };
  },

  async changePassword(data: ChangePasswordData): Promise<{ success: boolean; message: string }> {
    if (!data.currentPassword || !data.newPassword || !data.confirmNewPassword) {
      throw createServiceError('All password fields are required.', 400);
    }
    if (data.newPassword !== data.confirmNewPassword) {
      throw createServiceError('New passwords do not match.', 400);
    }
    if (data.newPassword.length < 6) {
      throw createServiceError('New password must be at least 6 characters long.', 400);
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    const email = userData?.user?.email;
    if (userErr || !email) {
      throw createServiceError('Authentication required. Please log in again.', 401);
    }

    // Verify current password before updating
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email,
      password: data.currentPassword
    });

    if (verifyErr) {
      throw createServiceError('Current password is incorrect.', 401);
    }

    const { error: updateErr } = await supabase.auth.updateUser({
      password: data.newPassword
    });

    if (updateErr) {
      throw createServiceError(updateErr.message || 'Failed to update password.', 400);
    }

    return {
      success: true,
      message: 'Password updated successfully.'
    };
  }
};
