import { describe, expect, it } from 'vitest';
import { calculateTargetCgpaPlan, getDegreeClassification } from './classification';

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
