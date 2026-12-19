import { describe, it, expect } from 'vitest';
import {
  getYearFromRollNumber,
  isValidCsdaRollNumber,
  isValidKprcasEmail
} from './yearCategory';

describe('Roll Number Year Categorization & Student Validation', () => {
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

  it('accepts only 24CSD/25CSD/26CSD followed by digits for roll numbers', () => {
    expect(isValidCsdaRollNumber('24CSD066')).toBe(true);
    expect(isValidCsdaRollNumber('25csd012')).toBe(true);
    expect(isValidCsdaRollNumber('26CSD1')).toBe(true);
    expect(isValidCsdaRollNumber('24CSDA066')).toBe(false);
    expect(isValidCsdaRollNumber('23CSD066')).toBe(false);
    expect(isValidCsdaRollNumber('24CSD')).toBe(false);
    expect(isValidCsdaRollNumber('24CSDABC')).toBe(false);
  });

  it('accepts only @kprcas.ac.in email addresses', () => {
    expect(isValidKprcasEmail('vishnupriya.28b24@kprcas.ac.in')).toBe(true);
    expect(isValidKprcasEmail('STUDENT@KPRCAS.AC.IN')).toBe(true);
    expect(isValidKprcasEmail('student@gmail.com')).toBe(false);
    expect(isValidKprcasEmail('student@kprcas.ac.in.fake.com')).toBe(false);
    expect(isValidKprcasEmail('@kprcas.ac.in')).toBe(false);
  });
});
