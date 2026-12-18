export type StudentYearCategory = '1st Year' | '2nd Year' | '3rd Year' | 'Other';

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
