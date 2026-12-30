import { describe, expect, it } from 'vitest';
import {
  buildStudentActivityFeed,
  computeArrearsAndRoadmap,
  computeSemesterMomentum
} from './semesterMomentum';
import type {
  MarksheetRecord,
  OverallAcademicSummary,
  SemesterCalculationResult
} from '../types';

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

describe('computeArrearsAndRoadmap', () => {
  it('identifies active RA subjects, credits at risk, and target CGPA roadmap', () => {
    const sem1 = makeSemester(1, 8.0, 'Completed');
    sem1.subjects = [
      {
        subjectId: 'CSDA101',
        code: 'Core 1',
        name: 'Programming in C',
        category: 'Core Theory',
        maxMarks: 100,
        credits: 4,
        isIncludedInGPA: true,
        marksObtained: 85,
        isValid: true,
        gradePoint: 8.5,
        weightedPoint: 34
      },
      {
        subjectId: 'CSDA102',
        code: 'Core 2',
        name: 'Data Structures',
        category: 'Core Theory',
        maxMarks: 50,
        credits: 2,
        isIncludedInGPA: true,
        marksObtained: 18,
        isValid: true,
        gradePoint: 3.6,
        weightedPoint: 7.2
      }
    ];
    const sem2 = makeSemester(2, null, 'Not Started');

    const summary: OverallAcademicSummary = {
      cgpa: 8.0,
      displayCgpa: '8.00',
      isFinalCGPA: false,
      cgpaType: 'Current CGPA',
      completedSemestersCount: 1,
      totalSemestersCount: 6,
      completedCredits: 42,
      totalEligibleCredits: 84,
      totalMarksObtained: 300,
      totalMaxMarks: 375,
      overallPercentage: 80,
      displayOverallPercentage: '80.00%',
      overallProgressPercentage: 50,
      totalWeightedPoints: 336,
      semesters: [sem1, sem2],
      explanation: 'Test'
    };

    const res = computeArrearsAndRoadmap(summary, [sem1, sem2]);

    expect(res.arrears).toHaveLength(1);
    expect(res.arrears[0]).toMatchObject({
      semester: 1,
      subjectId: 'CSDA102',
      credits: 2,
      percentage: 36
    });
    expect(res.totalCreditsAtRisk).toBe(2);
    expect(res.remainingCredits).toBe(42);
    expect(res.remainingSemestersCount).toBe(1);

    // Target 7.50: needed = 7.5*84 = 630; remaining needed = (630 - 336) / 42 = 7.00
    expect(res.milestones[0]).toMatchObject({
      targetCgpa: 7.5,
      status: 'reachable',
      requiredRemainingSgpa: 7.0,
      approxPercentage: 70
    });

    // Target 9.00: needed = 9*84 = 756; remaining needed = (756 - 336) / 42 = 10.00
    expect(res.milestones[1]).toMatchObject({
      targetCgpa: 9.0,
      status: 'reachable',
      requiredRemainingSgpa: 10.0,
      approxPercentage: 100
    });
  });

  it('marks impossible target > 10 SGPA as unreachable', () => {
    const sem1 = makeSemester(1, 6.0, 'Completed');
    const summary: OverallAcademicSummary = {
      cgpa: 6.0,
      displayCgpa: '6.00',
      isFinalCGPA: false,
      cgpaType: 'Current CGPA',
      completedSemestersCount: 1,
      totalSemestersCount: 6,
      completedCredits: 56,
      totalEligibleCredits: 84,
      totalMarksObtained: 0,
      totalMaxMarks: 0,
      overallPercentage: 60,
      displayOverallPercentage: '60.00%',
      overallProgressPercentage: 66.7,
      totalWeightedPoints: 336,
      semesters: [sem1],
      explanation: 'Test'
    };

    const res = computeArrearsAndRoadmap(summary, [sem1]);
    expect(res.milestones[1].status).toBe('unreachable');
  });
});
