import { supabase } from '../lib/supabase';
import { calculateTotalCurriculumCredits, getSemesterSubjects } from '../data/curriculum';
import { calculateOverallSummary, calculateSemesterResults } from '../utils/calculation';
import {
  AdminPerformanceResponse,
  AdminStats,
  SemesterCalculationResult,
  StudentAdminData,
  StudentSemesterOverview,
  SubjectMarkEntry
} from '../types';
import { buildMergedCurriculum, createServiceError, getSubjectMapping } from './supabaseHelpers';
import { getYearFromRollNumber } from '../utils/yearCategory';

export const adminService = {
  async getStudentsPerformance(): Promise<AdminPerformanceResponse> {
    const [mapping, curriculum, profilesRes, marksRes] = await Promise.all([
      getSubjectMapping(),
      buildMergedCurriculum(),
      supabase
        .from('profiles')
        .select('id, full_name, register_number, college_email, username, role, account_status')
        .eq('role', 'student')
        .order('register_number', { ascending: true }),
      supabase
        .from('marks')
        .select('student_id, subject_id, marks_obtained')
    ]);

    if (profilesRes.error) {
      throw createServiceError(profilesRes.error.message || 'Failed to load student profiles.', 403);
    }
    if (marksRes.error) {
      throw createServiceError(marksRes.error.message || 'Failed to load student marks.', 403);
    }

    const marksByStudent = new Map<string, Map<string, number | null>>();
    for (const row of marksRes.data || []) {
      let studentMap = marksByStudent.get(row.student_id);
      if (!studentMap) {
        studentMap = new Map<string, number | null>();
        marksByStudent.set(row.student_id, studentMap);
      }
      studentMap.set(
        row.subject_id,
        row.marks_obtained !== null && row.marks_obtained !== undefined ? Number(row.marks_obtained) : null
      );
    }

    const totalCurriculumCredits = calculateTotalCurriculumCredits(curriculum);
    const students: StudentAdminData[] = [];

    for (const p of profilesRes.data || []) {
      const studentDbMarks = marksByStudent.get(p.id) || new Map<string, number | null>();
      const semesterResults: SemesterCalculationResult[] = [];
      const semestersMap: Record<number, StudentSemesterOverview> = {};

      for (let sem = 1; sem <= 6; sem++) {
        const subjectDefs = getSemesterSubjects(sem, curriculum);
        const entries: SubjectMarkEntry[] = subjectDefs.map((sub) => {
          const dbId = mapping.appIdToDbId.get(sub.id);
          return {
            subjectId: sub.id,
            marksObtained: dbId && studentDbMarks.has(dbId) ? studentDbMarks.get(dbId) ?? null : null
          };
        });

        const semCalc = calculateSemesterResults(sem, subjectDefs, entries);
        semesterResults.push(semCalc);
        semestersMap[sem] = {
          sgpa: semCalc.sgpa,
          displaySgpa: semCalc.displaySgpa,
          completedCredits: semCalc.completedCredits,
          totalEligibleCredits: semCalc.totalEligibleCredits,
          totalMarksObtained: semCalc.totalMarksObtained,
          totalMaxMarks: semCalc.totalMaxMarks,
          percentage: semCalc.percentage,
          displayPercentage: semCalc.displayPercentage,
          status: semCalc.status
        };
      }

      const overall = calculateOverallSummary(semesterResults, totalCurriculumCredits);
      const email = p.college_email || '';
      const fallbackUsername = email ? email.split('@')[0].toLowerCase() : (p.register_number || '').toLowerCase();

      const status: 'Completed' | 'In Progress' | 'Not Started' = overall.isFinalCGPA
        ? 'Completed'
        : overall.completedCredits > 0
          ? 'In Progress'
          : 'Not Started';

      students.push({
        id: p.id,
        fullName: p.full_name,
        rollNumber: p.register_number,
        yearCategory: getYearFromRollNumber(p.register_number),
        email,
        username: p.username || fallbackUsername,
        semesters: semestersMap,
        cgpa: overall.cgpa,
        displayCgpa: overall.displayCgpa,
        completedCredits: overall.completedCredits,
        totalEligibleCredits: overall.totalEligibleCredits,
        totalMarksObtained: overall.totalMarksObtained,
        totalMaxMarks: overall.totalMaxMarks,
        overallPercentage: overall.overallPercentage,
        displayOverallPercentage: overall.displayOverallPercentage,
        completedSemestersCount: overall.completedSemestersCount,
        isFinalCGPA: overall.isFinalCGPA,
        status
      });
    }

    const withCgpa = students.filter((s) => s.cgpa !== null).map((s) => s.cgpa as number);
    const stats: AdminStats = {
      totalStudents: students.length,
      studentsWithCgpaCount: withCgpa.length,
      departmentAverageCGPA:
        withCgpa.length > 0 ? Number((withCgpa.reduce((a, b) => a + b, 0) / withCgpa.length).toFixed(2)) : null,
      highestCGPA: withCgpa.length > 0 ? Math.max(...withCgpa) : null,
      lowestCGPA: withCgpa.length > 0 ? Math.min(...withCgpa) : null,
      completedDegreeCount: students.filter((s) => s.isFinalCGPA).length
    };

    return {
      success: true,
      stats,
      students
    };
  }
};
