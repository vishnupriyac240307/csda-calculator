import { describe, expect, it } from 'vitest';
import {
  calculateTargetCgpaPlan,
  formatAcademicSummaryForCopy,
  getDegreeClassification,
  getSubjectGrade,
} from './classification';

describe('getDegreeClassification', () => {
  it('returns null for null or non-finite CGPA', () => {
    expect(getDegreeClassification(null)).toBeNull();
    expect(getDegreeClassification(Number.NaN)).toBeNull();
  });

  it('maps boundary values to official degree classifications', () => {
    expect(getDegreeClassification(7.5)?.label).toBe('First Class with Distinction');
    expect(getDegreeClassification(9.12)?.tier).toBe('distinction');

    expect(getDegreeClassification(7.49)?.label).toBe('First Class');
    expect(getDegreeClassification(6.0)?.tier).toBe('first');

    expect(getDegreeClassification(5.99)?.label).toBe('Second Class');
    expect(getDegreeClassification(5.0)?.tier).toBe('second');

    expect(getDegreeClassification(4.99)?.label).toBe('Pass');
    expect(getDegreeClassification(4.0)?.tier).toBe('pass');

    expect(getDegreeClassification(3.99)?.label).toBe('Below Pass Standard');
    expect(getDegreeClassification(3.99)?.tier).toBe('below');
  });
});

describe('calculateTargetCgpaPlan', () => {
  it('calculates required average SGPA and percentage for remaining credits', () => {
    const plan = calculateTargetCgpaPlan(8.5, {
      cgpa: 8.0,
      completedCredits: 42,
      totalEligibleCredits: 84,
      totalWeightedPoints: 336,
      completedSemestersCount: 3,
    });

    expect(plan.status).toBe('achievable');
    expect(plan.achievable).toBe(true);
    expect(plan.remainingCredits).toBe(42);
    expect(plan.remainingSemestersCount).toBe(3);
    expect(plan.requiredAvgSgpa).toBe(9.0);
    expect(plan.requiredApproxPercentage).toBe(90.0);
    expect(plan.maxPossibleCgpa).toBe(9.0);
  });

  it('flags targets exceeding a 10.00 remaining SGPA as unreachable', () => {
    const plan = calculateTargetCgpaPlan(9.5, {
      cgpa: 8.0,
      completedCredits: 56,
      totalEligibleCredits: 84,
      totalWeightedPoints: 448,
      completedSemestersCount: 4,
    });

    expect(plan.status).toBe('unreachable');
    expect(plan.achievable).toBe(false);
    expect(plan.maxPossibleCgpa).toBe(8.67);
    expect(plan.requiredAvgSgpa).toBe(12.5);
  });

  it('handles already guaranteed and all-credits-completed states', () => {
    const guaranteed = calculateTargetCgpaPlan(5.0, {
      cgpa: 9.0,
      completedCredits: 56,
      totalEligibleCredits: 84,
      totalWeightedPoints: 504,
      completedSemestersCount: 4,
    });
    expect(guaranteed.status).toBe('guaranteed');
    expect(guaranteed.achievable).toBe(true);
    expect(guaranteed.requiredAvgSgpa).toBe(0);

    const graduatedAchieved = calculateTargetCgpaPlan(8.8, {
      cgpa: 9.0,
      completedCredits: 84,
      totalEligibleCredits: 84,
      totalWeightedPoints: 756,
      completedSemestersCount: 6,
    });
    expect(graduatedAchieved.status).toBe('achieved');
    expect(graduatedAchieved.achievable).toBe(true);
    expect(graduatedAchieved.requiredAvgSgpa).toBeNull();
  });

  it('rejects out-of-range targets', () => {
    const invalid = calculateTargetCgpaPlan(10.5, {
      cgpa: 8.0,
      completedCredits: 16,
      totalEligibleCredits: 84,
      totalWeightedPoints: 128,
      completedSemestersCount: 1,
    });
    expect(invalid.status).toBe('invalid');
    expect(invalid.achievable).toBe(false);
  });
});

describe('getSubjectGrade', () => {
  it('returns null when marks are missing or invalid', () => {
    expect(getSubjectGrade(null, 100)).toBeNull();
    expect(getSubjectGrade(50, 0)).toBeNull();
  });

  it('assigns letter grades and flags below 40% as RA arrear', () => {
    expect(getSubjectGrade(95, 100)).toMatchObject({ letter: 'O', isArrear: false });
    expect(getSubjectGrade(40, 50)).toMatchObject({ letter: 'A+', isArrear: false });
    expect(getSubjectGrade(72, 100)).toMatchObject({ letter: 'A', isArrear: false });
    expect(getSubjectGrade(60, 100)).toMatchObject({ letter: 'B+', isArrear: false });
    expect(getSubjectGrade(25, 50)).toMatchObject({ letter: 'B', isArrear: false });
    expect(getSubjectGrade(40, 100)).toMatchObject({ letter: 'C', isArrear: false });
    expect(getSubjectGrade(39, 100)).toMatchObject({ letter: 'RA', isArrear: true });
    expect(getSubjectGrade(19, 50)).toMatchObject({ letter: 'RA', isArrear: true });
  });
});

describe('formatAcademicSummaryForCopy', () => {
  it('formats a clean 2-line resume summary with classification', () => {
    const text = formatAcademicSummaryForCopy({
      fullName: 'Vishnu Priya Chinnasamy',
      rollNumber: '24CSD066',
      yearCategory: '3rd Year',
      summary: {
        cgpa: 9.04,
        displayCgpa: '9.04',
        displayOverallPercentage: '90.32%',
        completedCredits: 56,
        totalEligibleCredits: 84,
        completedSemestersCount: 4,
      },
    });
    expect(text).toContain('Vishnu Priya Chinnasamy (24CSD066)');
    expect(text).toContain('B.Sc. Computer Science with Data Analytics (3rd Year), KPRCAS');
    expect(text).toContain('CGPA: 9.04 / 10.00 (90.32%)');
    expect(text).toContain('First Class with Distinction');
    expect(text).toContain('Credits: 56/84 (4/6 Semesters Completed)');
  });
});
