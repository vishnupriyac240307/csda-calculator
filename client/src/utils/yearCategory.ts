export type StudentYearCategory = '1st Year' | '2nd Year' | '3rd Year' | 'Other';

export interface CohortConfig {
  firstYearPrefix: string;
  secondYearPrefix: string;
  thirdYearPrefix: string;
  academicYearLabel: string;
}

export const KPRCAS_EMAIL_DOMAIN = '@kprcas.ac.in';

export const DEFAULT_COHORT_CONFIG: CohortConfig = {
  firstYearPrefix: '26',
  secondYearPrefix: '25',
  thirdYearPrefix: '24',
  academicYearLabel: '2026-27',
};

let activeCohortConfig: CohortConfig = { ...DEFAULT_COHORT_CONFIG };

export const CSDA_ROLL_REGEX = /^(24|25|26)CSD[0-9]+$/;

function normalizePrefix(val: string, fallback: string): string {
  const clean = (val || '').trim().toUpperCase();
  return /^\d{2}$/.test(clean) ? clean : fallback;
}

export function normalizeCohortConfig(
  input?: Partial<CohortConfig> | null
): CohortConfig {
  const firstYearPrefix = normalizePrefix(
    input?.firstYearPrefix || '',
    DEFAULT_COHORT_CONFIG.firstYearPrefix
  );
  const secondYearPrefix = normalizePrefix(
    input?.secondYearPrefix || '',
    DEFAULT_COHORT_CONFIG.secondYearPrefix
  );
  const thirdYearPrefix = normalizePrefix(
    input?.thirdYearPrefix || '',
    DEFAULT_COHORT_CONFIG.thirdYearPrefix
  );
  const academicYearLabel =
    (input?.academicYearLabel || '').trim() ||
    buildAcademicYearLabel(Number(firstYearPrefix));

  return {
    firstYearPrefix,
    secondYearPrefix,
    thirdYearPrefix,
    academicYearLabel,
  };
}

export function buildAcademicYearLabel(firstYearTwoDigit: number): string {
  const nextYear = (firstYearTwoDigit + 1) % 100;
  return `20${String(firstYearTwoDigit).padStart(2, '0')}-${String(nextYear).padStart(2, '0')}`;
}

export function buildCohortFromIntakeYear(firstYearTwoDigit: number): CohortConfig {
  const first = Math.max(10, Math.min(99, Math.floor(firstYearTwoDigit)));
  return {
    firstYearPrefix: String(first).padStart(2, '0'),
    secondYearPrefix: String(first - 1).padStart(2, '0'),
    thirdYearPrefix: String(first - 2).padStart(2, '0'),
    academicYearLabel: buildAcademicYearLabel(first),
  };
}

export function getActiveCohortConfig(): CohortConfig {
  return activeCohortConfig;
}

export function setActiveCohortConfig(config?: Partial<CohortConfig> | null): CohortConfig {
  activeCohortConfig = normalizeCohortConfig(config);
  return activeCohortConfig;
}

/**
 * Categorizes a CSDA student into their academic year based on roll number prefix
 * using either the supplied cohort config or the active configured cohort.
 */
export function getYearFromRollNumber(
  rollNumber?: string | null,
  config: CohortConfig = activeCohortConfig
): StudentYearCategory {
  const normalized = (rollNumber || '').trim().toUpperCase();
  if (normalized.startsWith(`${config.firstYearPrefix}CSD`)) return '1st Year';
  if (normalized.startsWith(`${config.secondYearPrefix}CSD`)) return '2nd Year';
  if (normalized.startsWith(`${config.thirdYearPrefix}CSD`)) return '3rd Year';
  return 'Other';
}

export function isValidKprcasEmail(email: string): boolean {
  const clean = (email || '').trim().toLowerCase();
  return /^\S+@kprcas\.ac\.in$/.test(clean);
}

export function isValidCsdaRollNumber(
  rollNumber: string,
  config: CohortConfig = activeCohortConfig
): boolean {
  const clean = (rollNumber || '').trim().toUpperCase();
  const allowed = [
    config.thirdYearPrefix,
    config.secondYearPrefix,
    config.firstYearPrefix,
  ].join('|');
  const dynamicRegex = new RegExp(`^(${allowed})CSD[0-9]+$`);
  return dynamicRegex.test(clean);
}

export function formatRollRequirementMessage(
  config: CohortConfig = activeCohortConfig
): string {
  return `Roll number must start with ${config.thirdYearPrefix}CSD, ${config.secondYearPrefix}CSD, or ${config.firstYearPrefix}CSD followed by your roll digits (e.g. ${config.thirdYearPrefix}CSD066).`;
}
