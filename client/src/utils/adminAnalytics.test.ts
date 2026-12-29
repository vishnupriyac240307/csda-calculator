import { describe, expect, it } from 'vitest';
import {
  computeBatchAnalytics,
  computeBatchComparison,
  computeSubjectDifficultyStats
} from './adminAnalytics';
import type { StudentAdminData } from '../types';

function makeStudent(overrides: Partial<StudentAdminData> & { id: string; cgpa: number | null }): StudentAdminData {
  return {
    fullName: 'Test Student',
    rollNumber: '24CSD001',
    yearCategory: '3rd Year',
    accountStatus: 'active',
    email: 'test@kprcas.ac.in',
    username: 'test',
    semesters: {
      1: {
        sgpa: overrides.cgpa,
        displaySgpa: overrides.cgpa !== null ? overrides.cgpa.toFixed(2) : '--',
        completedCredits: overrides.cgpa !== null ? 16 : 0,
        totalEligibleCredits: 16,
        totalMarksObtained: overrides.cgpa !== null ? Math.round(overrides.cgpa * 40) : 0,
        totalMaxMarks: 400,
        percentage: overrides.cgpa !== null ? overrides.cgpa * 10 : null,
        displayPercentage: overrides.cgpa !== null ? `${(overrides.cgpa * 10).toFixed(2)}%` : '--',
        status: overrides.cgpa !== null ? 'Completed' : 'Not Started'
      }
    },
    semesterDetails: [],
    displayCgpa: overrides.cgpa !== null ? overrides.cgpa.toFixed(2) : '--',
    completedCredits: overrides.cgpa !== null ? 16 : 0,
    totalEligibleCredits: 84,
    totalMarksObtained: 0,
    totalMaxMarks: 0,
    overallPercentage: overrides.cgpa !== null ? overrides.cgpa * 10 : null,
    displayOverallPercentage: overrides.cgpa !== null ? `${(overrides.cgpa * 10).toFixed(2)}%` : '--',
    completedSemestersCount: overrides.cgpa !== null ? 1 : 0,
    isFinalCGPA: false,
    status: overrides.cgpa !== null ? 'In Progress' : 'Not Started',
    ...overrides
  };
}

describe('computeBatchAnalytics', () => {
  it('computes CGPA bands, RA counts, and Semester 1-6 class averages accurately', () => {
    const s1 = makeStudent({ id: '1', cgpa: 9.2 });
    const s2 = makeStudent({ id: '2', cgpa: 8.4 });
    const s3 = makeStudent({ id: '3', cgpa: 7.3 });
    const s4 = makeStudent({
      id: '4',
      cgpa: 6.2,
      semesterDetails: [
        {
          semester: 1,
          status: 'In Progress',
          subjects: [
            {
              subjectId: 'CSDA101',
              code: 'Core 1',
              name: 'Programming in C',
              category: 'Core Theory',
              maxMarks: 100,
              credits: 4,
              isIncludedInGPA: true,
              marksObtained: 32,
              isValid: true,
              gradePoint: 3.2,
              weightedPoint: 12.8
            }
          ],
          totalEligibleCredits: 16,
          completedCredits: 4,
          totalWeightedPoints: 12.8,
          totalMarksObtained: 32,
          totalMaxMarks: 100,
          percentage: 32,
          displayPercentage: '32.00%',
          sgpa: 3.2,
          displaySgpa: '3.20',
          isCompleted: false
        }
      ]
    });
    const s5 = makeStudent({ id: '5', cgpa: null });

    const summary = computeBatchAnalytics([s1, s2, s3, s4, s5]);

    expect(summary.totalStudents).toBe(5);
    expect(summary.rankedStudents).toBe(4);
    expect(summary.arrearStudentsCount).toBe(1);

    const byBand = Object.fromEntries(summary.bands.map((b) => [b.id, b.count]));
    expect(byBand.distinction).toBe(1);
    expect(byBand['first-plus']).toBe(1);
    expect(byBand.first).toBe(1);
    expect(byBand['needs-support']).toBe(1);
    expect(byBand.unstarted).toBe(1);

    const sem1 = summary.semesterAverages[0];
    expect(sem1.semester).toBe(1);
    expect(sem1.studentCount).toBe(4);
    expect(sem1.avgSgpa).toBe(7.78);
    expect(summary.semesterAverages[1].studentCount).toBe(0);
    expect(summary.semesterAverages[1].avgSgpa).toBeNull();
  });

  it('compares 1st, 2nd, and 3rd Year cohorts side by side cleanly', () => {
    const firstYr = makeStudent({
      id: 'f1',
      yearCategory: '1st Year',
      rollNumber: '26CSD001',
      fullName: 'First Year Topper',
      cgpa: 8.6,
      completedSemestersCount: 1
    });
    const secondYrA = makeStudent({
      id: 's1',
      yearCategory: '2nd Year',
      rollNumber: '25CSD010',
      fullName: 'Second Year Distinction',
      cgpa: 9.4,
      completedSemestersCount: 3
    });
    const secondYrB = makeStudent({
      id: 's2',
      yearCategory: '2nd Year',
      rollNumber: '25CSD011',
      fullName: 'Second Year Peer',
      cgpa: 8.6,
      completedSemestersCount: 3
    });
    const thirdYr = makeStudent({
      id: 't1',
      yearCategory: '3rd Year',
      rollNumber: '24CSD066',
      fullName: 'Third Year Pending',
      cgpa: null,
      completedSemestersCount: 0
    });

    const rows = computeBatchComparison([firstYr, secondYrA, secondYrB, thirdYr]);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      yearCategory: '1st Year',
      prefixHint: '26CSD',
      totalStudents: 1,
      rankedStudents: 1,
      averageCgpa: 8.6,
      topperName: 'First Year Topper',
      distinctionCount: 0,
      isLeadingAverage: false
    });
    expect(rows[1]).toMatchObject({
      yearCategory: '2nd Year',
      prefixHint: '25CSD',
      totalStudents: 2,
      rankedStudents: 2,
      averageCgpa: 9.0,
      topCgpa: 9.4,
      topperName: 'Second Year Distinction',
      distinctionCount: 1,
      distinctionRate: 50,
      completionRate: 50,
      isLeadingAverage: true
    });
    expect(rows[2]).toMatchObject({
      yearCategory: '3rd Year',
      prefixHint: '24CSD',
      totalStudents: 1,
      rankedStudents: 0,
      averageCgpa: null,
      topCgpa: null,
      topperName: null,
      isLeadingAverage: false
    });
  });

  it('computes subject difficulty averages, top marks, and pass rates', () => {
    const stuA = makeStudent({
      id: 'sa',
      cgpa: 9.0,
      semesterDetails: [
        {
          semester: 1,
          status: 'Completed',
          subjects: [
            {
              subjectId: 'CSDA101',
              code: 'Core 1',
              name: 'Programming in C',
              category: 'Core Theory',
              maxMarks: 100,
              credits: 4,
              isIncludedInGPA: true,
              marksObtained: 92,
              isValid: true,
              gradePoint: 9.2,
              weightedPoint: 36.8
            },
            {
              subjectId: 'CSDA102',
              code: 'Core 2',
              name: 'Data Structures',
              category: 'Core Theory',
              maxMarks: 100,
              credits: 4,
              isIncludedInGPA: true,
              marksObtained: 78,
              isValid: true,
              gradePoint: 7.8,
              weightedPoint: 31.2
            }
          ],
          totalEligibleCredits: 8,
          completedCredits: 8,
          totalWeightedPoints: 68,
          totalMarksObtained: 170,
          totalMaxMarks: 200,
          percentage: 85,
          displayPercentage: '85.00%',
          sgpa: 8.5,
          displaySgpa: '8.50',
          isCompleted: true
        }
      ]
    });
    const stuB = makeStudent({
      id: 'sb',
      cgpa: 5.5,
      semesterDetails: [
        {
          semester: 1,
          status: 'Completed',
          subjects: [
            {
              subjectId: 'CSDA101',
              code: 'Core 1',
              name: 'Programming in C',
              category: 'Core Theory',
              maxMarks: 100,
              credits: 4,
              isIncludedInGPA: true,
              marksObtained: 80,
              isValid: true,
              gradePoint: 8.0,
              weightedPoint: 32
            },
            {
              subjectId: 'CSDA102',
              code: 'Core 2',
              name: 'Data Structures',
              category: 'Core Theory',
              maxMarks: 100,
              credits: 4,
              isIncludedInGPA: true,
              marksObtained: 32,
              isValid: true,
              gradePoint: 3.2,
              weightedPoint: 12.8
            }
          ],
          totalEligibleCredits: 8,
          completedCredits: 8,
          totalWeightedPoints: 44.8,
          totalMarksObtained: 112,
          totalMaxMarks: 200,
          percentage: 56,
          displayPercentage: '56.00%',
          sgpa: 5.6,
          displaySgpa: '5.60',
          isCompleted: true
        }
      ]
    });

    const stats = computeSubjectDifficultyStats([stuA, stuB], 1);
    expect(stats).toHaveLength(2);
    expect(stats[0]).toMatchObject({
      subjectId: 'CSDA102',
      attemptCount: 2,
      avgMarks: 55,
      avgPercentage: 55,
      highestMarks: 78,
      lowestMarks: 32,
      arrearCount: 1,
      passRate: 50
    });
    expect(stats[1]).toMatchObject({
      subjectId: 'CSDA101',
      attemptCount: 2,
      avgMarks: 86,
      highestMarks: 92,
      arrearCount: 0,
      passRate: 100
    });
  });
});
