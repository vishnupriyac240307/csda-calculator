import { describe, expect, it } from 'vitest';
import {
  buildStudentActivityFeed,
  computeSemesterMomentum
} from './semesterMomentum';
import type { MarksheetRecord, SemesterCalculationResult } from '../types';

function makeSemester(
  semester: number,
  sgpa: number | null,
  status: SemesterCalculationResult['status'] = sgpa === null ? 'Not Started' : 'Completed'
): SemesterCalculationResult {
  return {
    semester,
    status,
    subjects: [],
    totalEligibleCredits: 16,
    completedCredits: status === 'Completed' ? 16 : status === 'In Progress' ? 8 : 0,
    totalWeightedPoints: sgpa !== null ? Number((sgpa * 16).toFixed(2)) : 0,
    totalMarksObtained: 0,
    totalMaxMarks: 400,
    percentage: sgpa !== null ? Number((sgpa * 10).toFixed(2)) : null,
    displayPercentage: sgpa !== null ? `${(sgpa * 10).toFixed(2)}%` : '--',
    sgpa,
    displaySgpa: sgpa !== null ? sgpa.toFixed(2) : 'N/A',
    isCompleted: status === 'Completed'
  };
}

describe('computeSemesterMomentum', () => {
  it('computes positive and negative SGPA deltas across active semesters', () => {
    const semesters = [
      makeSemester(3, 9.07, 'Completed'),
      makeSemester(1, 8.4, 'Completed'),
      makeSemester(2, 9.3, 'Completed'),
      makeSemester(4, 8.95, 'Completed'),
      makeSemester(5, null, 'Not Started')
    ];

    const momentum = computeSemesterMomentum(semesters);

    expect(momentum.get(1)).toEqual({ semester: 1, sgpaDelta: null, isBestSemester: false });
    expect(momentum.get(2)).toEqual({ semester: 2, sgpaDelta: 0.9, isBestSemester: true });
    expect(momentum.get(3)).toEqual({ semester: 3, sgpaDelta: -0.23, isBestSemester: false });
    expect(momentum.get(4)).toEqual({ semester: 4, sgpaDelta: -0.12, isBestSemester: false });
    expect(momentum.get(5)).toEqual({ semester: 5, sgpaDelta: null, isBestSemester: false });
  });

  it('compares across skipped unstarted semesters and prefers completed semester on best tie', () => {
    const semesters = [
      makeSemester(1, 8.5, 'Completed'),
      makeSemester(2, null, 'Not Started'),
      makeSemester(3, 9.2, 'In Progress'),
      makeSemester(4, 9.2, 'Completed')
    ];

    const momentum = computeSemesterMomentum(semesters);

    expect(momentum.get(3)).toEqual({ semester: 3, sgpaDelta: 0.7, isBestSemester: false });
    expect(momentum.get(4)).toEqual({ semester: 4, sgpaDelta: 0, isBestSemester: true });
  });

  it('handles all unstarted semesters cleanly', () => {
    const momentum = computeSemesterMomentum([
      makeSemester(1, null, 'Not Started'),
      makeSemester(2, null, 'Not Started')
    ]);

    expect(momentum.get(1)).toEqual({ semester: 1, sgpaDelta: null, isBestSemester: false });
    expect(momentum.get(2)).toEqual({ semester: 2, sgpaDelta: null, isBestSemester: false });
  });
});

describe('buildStudentActivityFeed', () => {
  it('merges marksheets, lock events, and audit logs ordered newest first', () => {
    const marksheets: MarksheetRecord[] = [
      {
        id: 'm1',
        studentId: 'stu-1',
        semesterNumber: 1,
        fileName: 'sem1.pdf',
        filePath: 'stu-1/sem1.pdf',
        mimeType: 'application/pdf',
        fileSize: 1024,
        uploadedAt: '2026-12-20T10:00:00.000Z',
        updatedAt: '2026-12-20T10:00:00.000Z',
        verificationStatus: 'verified',
        adminRemark: '',
        studentNote: '',
        verifiedAt: '2026-12-21T09:00:00.000Z'
      },
      {
        id: 'm2',
        studentId: 'stu-1',
        semesterNumber: 2,
        fileName: 'sem2.jpg',
        filePath: 'stu-1/sem2.jpg',
        mimeType: 'image/jpeg',
        fileSize: 2048,
        uploadedAt: '2026-12-22T08:00:00.000Z',
        updatedAt: '2026-12-22T09:00:00.000Z',
        verificationStatus: 'reupload_needed',
        adminRemark: 'Blurry scan',
        studentNote: '',
        verifiedAt: null
      }
    ];

    const feed = buildStudentActivityFeed({
      marksheets,
      lockedSemesters: [1, 3],
      auditLogs: [
        {
          id: 'a1',
          subjectName: 'Python Programming',
          subjectCode: 'Core 6',
          semesterNumber: 4,
          oldMarks: null,
          newMarks: 95,
          action: 'INSERT',
          changedAt: '2026-12-24T12:00:00.000Z'
        },
        {
          id: 'a2',
          subjectName: 'Deep Learning',
          subjectCode: 'Allied 4',
          semesterNumber: 4,
          oldMarks: 45,
          newMarks: 49,
          action: 'UPDATE',
          changedAt: '2026-12-23T12:00:00.000Z'
        }
      ]
    });

    expect(feed).toHaveLength(6);
    expect(feed[0].id).toBe('audit-a1');
    expect(feed[0].detail).toBe('Entered 95 (Core 6)');
    expect(feed[1].id).toBe('audit-a2');
    expect(feed[1].detail).toBe('Updated 45 → 49 (Allied 4)');
    expect(feed[2].id).toBe('doc-reupload-m2');
    expect(feed[2].detail).toBe('Admin Remark: Blurry scan');
    expect(feed[3].id).toBe('doc-verified-m1');
    expect(feed[4].id).toBe('lock-sem-1');
    expect(feed[5].id).toBe('lock-sem-3');
    expect(feed[5].timestamp).toBeNull();
  });
});
