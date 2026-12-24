import { describe, expect, it } from 'vitest';
import { computeBatchAnalytics } from './adminAnalytics';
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
});
