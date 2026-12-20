import type { OverallAcademicSummary } from '../types';

export type ClassificationTier =
  | 'distinction'
  | 'first'
  | 'second'
  | 'pass'
  | 'below';

export interface DegreeClassification {
  label: string;
  shortLabel: string;
  tier: ClassificationTier;
}

export type TargetPlanStatus =
  | 'invalid'
  | 'achieved'
  | 'guaranteed'
  | 'achievable'
  | 'unreachable';

export interface TargetCgpaPlan {
  status: TargetPlanStatus;
  achievable: boolean;
  targetCgpa: number;
  currentCgpa: number | null;
  completedCredits: number;
  remainingCredits: number;
  totalEligibleCredits: number;
  remainingSemestersCount: number;
  requiredAvgSgpa: number | null;
  requiredApproxPercentage: number | null;
  maxPossibleCgpa: number;
}

/**
 * Returns the university degree classification for a given CGPA (0-10 scale).
 */
export function getDegreeClassification(
  cgpa: number | null
): DegreeClassification | null {
  if (cgpa === null || !Number.isFinite(cgpa)) {
    return null;
  }

  if (cgpa >= 7.5) {
    return {
      label: 'First Class with Distinction',
      shortLabel: 'Distinction',
      tier: 'distinction',
    };
  }
  if (cgpa >= 6.0) {
    return {
      label: 'First Class',
      shortLabel: 'First Class',
      tier: 'first',
    };
  }
  if (cgpa >= 5.0) {
    return {
      label: 'Second Class',
      shortLabel: 'Second Class',
      tier: 'second',
    };
  }
  if (cgpa >= 4.0) {
    return {
      label: 'Pass',
      shortLabel: 'Pass',
      tier: 'pass',
    };
  }

  return {
    label: 'Below Pass Standard',
    shortLabel: 'Needs Improvement',
    tier: 'below',
  };
}

/**
 * Computes the required average SGPA across remaining eligible credits
 * to achieve a desired target CGPA by graduation.
 */
export function calculateTargetCgpaPlan(
  targetCgpa: number,
  summary: Pick<
    OverallAcademicSummary,
    | 'cgpa'
    | 'completedCredits'
    | 'totalEligibleCredits'
    | 'totalWeightedPoints'
    | 'completedSemestersCount'
  >
): TargetCgpaPlan {
  const totalEligibleCredits = Math.max(0, summary.totalEligibleCredits);
  const completedCredits = Math.max(0, summary.completedCredits);
  const remainingCredits = Math.max(0, totalEligibleCredits - completedCredits);
  const remainingSemestersCount = Math.max(0, 6 - summary.completedSemestersCount);

  const maxPossibleCgpa =
    totalEligibleCredits > 0
      ? Number(
          (
            (summary.totalWeightedPoints + 10 * remainingCredits) /
            totalEligibleCredits
          ).toFixed(2)
        )
      : 0;

  if (
    !Number.isFinite(targetCgpa) ||
    targetCgpa <= 0 ||
    targetCgpa > 10 ||
    totalEligibleCredits <= 0
  ) {
    return {
      status: 'invalid',
      achievable: false,
      targetCgpa,
      currentCgpa: summary.cgpa,
      completedCredits,
      remainingCredits,
      totalEligibleCredits,
      remainingSemestersCount,
      requiredAvgSgpa: null,
      requiredApproxPercentage: null,
      maxPossibleCgpa,
    };
  }

  if (remainingCredits === 0) {
    const achieved = (summary.cgpa ?? 0) + 1e-9 >= targetCgpa;
    return {
      status: achieved ? 'achieved' : 'unreachable',
      achievable: achieved,
      targetCgpa,
      currentCgpa: summary.cgpa,
      completedCredits,
      remainingCredits: 0,
      totalEligibleCredits,
      remainingSemestersCount: 0,
      requiredAvgSgpa: null,
      requiredApproxPercentage: null,
      maxPossibleCgpa,
    };
  }

  const requiredTotalWeightedPoints = targetCgpa * totalEligibleCredits;
  const neededWeightedPoints =
    requiredTotalWeightedPoints - summary.totalWeightedPoints;
  const rawRequiredSgpa = neededWeightedPoints / remainingCredits;

  if (rawRequiredSgpa <= 0) {
    return {
      status: 'guaranteed',
      achievable: true,
      targetCgpa,
      currentCgpa: summary.cgpa,
      completedCredits,
      remainingCredits,
      totalEligibleCredits,
      remainingSemestersCount,
      requiredAvgSgpa: 0,
      requiredApproxPercentage: 0,
      maxPossibleCgpa,
    };
  }

  const roundedRequiredSgpa = Number(rawRequiredSgpa.toFixed(2));
  const roundedRequiredPct = Number((rawRequiredSgpa * 10).toFixed(1));

  if (rawRequiredSgpa > 10 + 1e-9) {
    return {
      status: 'unreachable',
      achievable: false,
      targetCgpa,
      currentCgpa: summary.cgpa,
      completedCredits,
      remainingCredits,
      totalEligibleCredits,
      remainingSemestersCount,
      requiredAvgSgpa: roundedRequiredSgpa,
      requiredApproxPercentage: roundedRequiredPct,
      maxPossibleCgpa,
    };
  }

  return {
    status: 'achievable',
    achievable: true,
    targetCgpa,
    currentCgpa: summary.cgpa,
    completedCredits,
    remainingCredits,
    totalEligibleCredits,
    remainingSemestersCount,
    requiredAvgSgpa: roundedRequiredSgpa,
    requiredApproxPercentage: roundedRequiredPct,
    maxPossibleCgpa,
  };
}

export type LetterGradeCode = 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'RA';

export interface SubjectGradeInfo {
  letter: LetterGradeCode;
  label: string;
  percentage: number;
  isArrear: boolean;
}

/**
 * Maps an individual subject's obtained marks to a letter grade and passing status.
 * Any score strictly below 40% is flagged as RA (Re-Appear / Arrear).
 */
export function getSubjectGrade(
  marksObtained: number | null,
  maxMarks: number
): SubjectGradeInfo | null {
  if (
    marksObtained === null ||
    !Number.isFinite(marksObtained) ||
    !Number.isFinite(maxMarks) ||
    maxMarks <= 0
  ) {
    return null;
  }

  const percentage = Number(((marksObtained / maxMarks) * 100).toFixed(2));

  if (percentage < 40) {
    return { letter: 'RA', label: 'Re-Appear (< 40%)', percentage, isArrear: true };
  }
  if (percentage >= 90) {
    return { letter: 'O', label: 'Outstanding', percentage, isArrear: false };
  }
  if (percentage >= 80) {
    return { letter: 'A+', label: 'Excellent', percentage, isArrear: false };
  }
  if (percentage >= 70) {
    return { letter: 'A', label: 'Very Good', percentage, isArrear: false };
  }
  if (percentage >= 60) {
    return { letter: 'B+', label: 'Good', percentage, isArrear: false };
  }
  if (percentage >= 50) {
    return { letter: 'B', label: 'Above Average', percentage, isArrear: false };
  }
  return { letter: 'C', label: 'Average', percentage, isArrear: false };
}

/**
 * Formats a concise, resume-ready academic summary string for clipboard sharing.
 */
export function formatAcademicSummaryForCopy(params: {
  fullName?: string | null;
  rollNumber?: string | null;
  yearCategory?: string | null;
  summary: Pick<
    OverallAcademicSummary,
    | 'cgpa'
    | 'displayCgpa'
    | 'displayOverallPercentage'
    | 'completedCredits'
    | 'totalEligibleCredits'
    | 'completedSemestersCount'
  >;
}): string {
  const { fullName, rollNumber, yearCategory, summary } = params;
  const classification = getDegreeClassification(summary.cgpa);
  const identityParts = [fullName?.trim(), rollNumber ? `(${rollNumber.trim()})` : '']
    .filter(Boolean)
    .join(' ');
  const cohortSuffix =
    yearCategory && yearCategory !== 'Other' ? ` (${yearCategory})` : '';

  const line1 = `${identityParts || 'CSDA Student'} — B.Sc. Computer Science with Data Analytics${cohortSuffix}, KPRCAS`;
  const metrics = [
    `CGPA: ${summary.displayCgpa} / 10.00 (${summary.displayOverallPercentage})`,
    classification ? classification.label : null,
    `Credits: ${summary.completedCredits}/${summary.totalEligibleCredits} (${summary.completedSemestersCount}/6 Semesters Completed)`,
  ].filter(Boolean);

  return `${line1}\n${metrics.join(' • ')}`;
}
