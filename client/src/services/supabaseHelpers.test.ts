import { describe, expect, it } from 'vitest';
import { normalizeLockedSemesters } from './supabaseHelpers';

describe('normalizeLockedSemesters', () => {
  it('filters invalid semester numbers, deduplicates, and sorts ascending', () => {
    expect(normalizeLockedSemesters([4, '2', 4, 0, 7, -1, 'abc', 1])).toEqual([1, 2, 4]);
    expect(normalizeLockedSemesters(null)).toEqual([]);
    expect(normalizeLockedSemesters(undefined)).toEqual([]);
  });
});
