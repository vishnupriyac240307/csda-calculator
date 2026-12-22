import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COHORT_CONFIG } from '../utils/yearCategory';

const { invokeMock, signUpMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  signUpMock: vi.fn()
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: invokeMock
    },
    auth: {
      signUp: signUpMock
    },
    from: vi.fn()
  }
}));

vi.mock('./cohortService', () => ({
  cohortService: {
    fetchCohortConfig: vi.fn().mockResolvedValue(DEFAULT_COHORT_CONFIG)
  }
}));

import { authService } from './authService';

describe('authService.register safeguards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('window', {
      location: { origin: 'https://csda-sgpa-cgpa-calculator.vercel.app' }
    });
  });

  it('rejects fullName shorter than 2 characters before calling Supabase', async () => {
    await expect(
      authService.register({
        fullName: 'S',
        rollNumber: '24CSD054',
        email: 'sowmathi.28b24@kprcas.ac.in',
        username: 'sowmathi',
        password: 'password123',
        confirmPassword: 'password123'
      })
    ).rejects.toThrow('Full name must be at least 2 characters long.');

    expect(invokeMock).not.toHaveBeenCalled();
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it('rejects non-@kprcas.ac.in emails before calling Supabase', async () => {
    await expect(
      authService.register({
        fullName: 'Sowmathi R',
        rollNumber: '24CSD054',
        email: 'sowmathi@gmail.com',
        username: 'sowmathi',
        password: 'password123',
        confirmPassword: 'password123'
      })
    ).rejects.toThrow('@kprcas.ac.in');

    expect(invokeMock).not.toHaveBeenCalled();
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it('omits dropped phone_number column from signup metadata', async () => {
    invokeMock.mockResolvedValue({ data: { success: true }, error: null });
    signUpMock.mockResolvedValue({
      data: { user: { id: 'user-1' }, session: null },
      error: null
    });

    const result = await authService.register({
      fullName: 'SOWMATHI R',
      rollNumber: '24csd054',
      email: 'SOWMATHI.28B24@KPRCAS.AC.IN',
      username: 'Sowmathi',
      password: 'Password123',
      confirmPassword: 'Password123'
    });

    expect(result.requiresEmailVerification).toBe(true);
    expect(signUpMock).toHaveBeenCalledTimes(1);

    const signUpArgs = signUpMock.mock.calls[0][0];
    expect(signUpArgs.email).toBe('sowmathi.28b24@kprcas.ac.in');
    expect(signUpArgs.options.data).toEqual({
      full_name: 'SOWMATHI R',
      register_number: '24CSD054',
      username: 'sowmathi'
    });
    expect(signUpArgs.options.data).not.toHaveProperty('phone_number');
  });

  it('maps database trigger errors to a clear support message', async () => {
    invokeMock.mockResolvedValue({ data: { success: true }, error: null });
    signUpMock.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Database error saving new user' }
    });

    await expect(
      authService.register({
        fullName: 'SOWMATHI R',
        rollNumber: '24CSD054',
        email: 'sowmathi.28b24@kprcas.ac.in',
        username: 'sowmathi',
        password: 'Password123',
        confirmPassword: 'Password123'
      })
    ).rejects.toThrow('server profile setup error');
  });
});
