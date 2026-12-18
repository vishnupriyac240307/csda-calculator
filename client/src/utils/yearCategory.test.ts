import { describe, it, expect } from 'vitest';
import { getYearFromRollNumber } from './yearCategory';

describe('Roll Number Year Categorization', () => {
  it('maps 26CSD prefixes to 1st Year', () => {
    expect(getYearFromRollNumber('26CSD001')).toBe('1st Year');
    expect(getYearFromRollNumber(' 26csd105 ')).toBe('1st Year');
  });

  it('maps 25CSD prefixes to 2nd Year', () => {
    expect(getYearFromRollNumber('25CSD042')).toBe('2nd Year');
    expect(getYearFromRollNumber('25csd099')).toBe('2nd Year');
  });

  it('maps 24CSD prefixes to 3rd Year', () => {
    expect(getYearFromRollNumber('24CSD066')).toBe('3rd Year');
    expect(getYearFromRollNumber('24CSD023')).toBe('3rd Year');
  });

  it('maps unknown or empty roll numbers to Other', () => {
    expect(getYearFromRollNumber('23CSDA01')).toBe('Other');
    expect(getYearFromRollNumber('')).toBe('Other');
    expect(getYearFromRollNumber(null)).toBe('Other');
  });
});
