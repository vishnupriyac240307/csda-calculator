import { describe, expect, it } from 'vitest';
import {
  buildCohortFromIntakeYear,
  DEFAULT_COHORT_CONFIG,
  getYearFromRollNumber,
  isValidCsdaRollNumber,
} from './yearCategory';

describe('yearCategory helpers', () => {
  it('maps 26CSD prefixes to 1st Year under default cohort', () => {
    expect(getYearFromRollNumber('26CSD001')).toBe('1st Year');
    expect(getYearFromRollNumber(' 26csd105 ')).toBe('1st Year');
  });

  it('maps 25CSD prefixes to 2nd Year under default cohort', () => {
    expect(getYearFromRollNumber('25CSD042')).toBe('2nd Year');
    expect(getYearFromRollNumber('25csd099')).toBe('2nd Year');
  });

  it('maps 24CSD prefixes to 3rd Year under default cohort', () => {
    expect(getYearFromRollNumber('24CSD066')).toBe('3rd Year');
    expect(getYearFromRollNumber('24CSD023')).toBe('3rd Year');
  });

  it('returns Other for invalid or missing roll prefixes', () => {
    expect(getYearFromRollNumber('23CSDA01')).toBe('Other');
    expect(getYearFromRollNumber('')).toBe('Other');
    expect(getYearFromRollNumber(null)).toBe('Other');
  });

  it('accepts only configured CSD prefixes followed by digits for roll numbers', () => {
    expect(isValidCsdaRollNumber('24CSD066', DEFAULT_COHORT_CONFIG)).toBe(true);
    expect(isValidCsdaRollNumber('25csd012', DEFAULT_COHORT_CONFIG)).toBe(true);
    expect(isValidCsdaRollNumber('26CSD1', DEFAULT_COHORT_CONFIG)).toBe(true);
    expect(isValidCsdaRollNumber('24CSDA066', DEFAULT_COHORT_CONFIG)).toBe(false);
    expect(isValidCsdaRollNumber('23CSD066', DEFAULT_COHORT_CONFIG)).toBe(false);
    expect(isValidCsdaRollNumber('24CSD', DEFAULT_COHORT_CONFIG)).toBe(false);
    expect(isValidCsdaRollNumber('24CSDABC', DEFAULT_COHORT_CONFIG)).toBe(false);
  });

  it('rolls over academic cohorts cleanly when 1st year intake advances', () => {
    const rolled = buildCohortFromIntakeYear(27);
    expect(rolled).toEqual({
      firstYearPrefix: '27',
      secondYearPrefix: '26',
      thirdYearPrefix: '25',
      academicYearLabel: '2027-28',
    });

    expect(getYearFromRollNumber('27CSD001', rolled)).toBe('1st Year');
    expect(getYearFromRollNumber('26CSD001', rolled)).toBe('2nd Year');
    expect(getYearFromRollNumber('25CSD001', rolled)).toBe('3rd Year');
    expect(getYearFromRollNumber('24CSD066', rolled)).toBe('Other');
    expect(isValidCsdaRollNumber('27CSD015', rolled)).toBe(true);
    expect(isValidCsdaRollNumber('24CSD066', rolled)).toBe(false);
  });
});
