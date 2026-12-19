export type StudentYearCategory = '1st Year' | '2nd Year' | '3rd Year' | 'Other';

export const KPRCAS_EMAIL_DOMAIN = '@kprcas.ac.in';
export const CSDA_ROLL_REGEX = /^(24|25|26)CSD[0-9]+$/;

/**
 * Categorizes a CSDA student into their academic year based on roll number prefix:
 * - 26CSD... -> 1st Year
 * - 25CSD... -> 2nd Year
 * - 24CSD... -> 3rd Year
 */
export function getYearFromRollNumber(rollNumber?: string | null): StudentYearCategory {
  const normalized = (rollNumber || '').trim().toUpperCase();
  if (normalized.startsWith('26CSD')) return '1st Year';
  if (normalized.startsWith('25CSD')) return '2nd Year';
  if (normalized.startsWith('24CSD')) return '3rd Year';
  return 'Other';
}

export function isValidKprcasEmail(email: string): boolean {
  const clean = (email || '').trim().toLowerCase();
  return /^\S+@kprcas\.ac\.in$/.test(clean);
}

export function isValidCsdaRollNumber(rollNumber: string): boolean {
  const clean = (rollNumber || '').trim().toUpperCase();
  return CSDA_ROLL_REGEX.test(clean);
}
