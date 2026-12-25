import { supabase } from '../lib/supabase';
import { calculateTotalCurriculumCredits, getSemesterSubjects } from '../data/curriculum';
import { calculateOverallSummary, calculateSemesterResults } from '../utils/calculation';
import {
  AdminAuditLogEntry,
  AdminPerformanceResponse,
  AdminStats,
  SemesterCalculationResult,
  StudentAdminData,
  StudentSemesterOverview,
  SubjectMarkEntry
} from '../types';
import {
  buildMergedCurriculum,
  createServiceError,
  getSubjectMapping,
  normalizeLockedSemesters
} from './supabaseHelpers';
import { getYearFromRollNumber } from '../utils/yearCategory';

async function extractFnErrorMessage(fnError: any, fallback: string): Promise<string> {
  let msg = fnError?.message || fallback;
  try {
    const ctx = fnError?.context;
    if (ctx && typeof ctx.json === 'function') {
      const errBody = await ctx.json();
      if (errBody?.message) msg = errBody.message;
    }
  } catch {
    // ignore
  }
  return msg;
}

export const adminService = {
  async getStudentsPerformance(): Promise<AdminPerformanceResponse> {
    const [mapping, curriculum, profilesRes, marksRes] = await Promise.all([
      getSubjectMapping(),
      buildMergedCurriculum(),
      supabase
        .from('profiles')
        .select('id, full_name, register_number, college_email, username, role, account_status, locked_semesters')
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
        accountStatus: p.account_status === 'suspended' ? 'suspended' : 'active',
        email,
        username: p.username || fallbackUsername,
        semesters: semestersMap,
        semesterDetails: semesterResults,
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
        lockedSemesters: normalizeLockedSemesters(p.locked_semesters),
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
  },

  async getAuditLogs(limit = 150): Promise<AdminAuditLogEntry[]> {
    const [logsRes, mapping, profilesRes] = await Promise.all([
      supabase
        .from('audit_logs')
        .select('id, student_id, subject_id, old_marks, new_marks, action, changed_at, created_at')
        .order('changed_at', { ascending: false })
        .limit(limit),
      getSubjectMapping(),
      supabase.from('profiles').select('id, full_name, register_number')
    ]);

    if (logsRes.error) {
      throw createServiceError(logsRes.error.message || 'Failed to load audit logs.', 403);
    }

    const profileMap = new Map<string, { full_name: string; register_number: string }>();
    for (const p of profilesRes.data || []) {
      profileMap.set(p.id, p);
    }

    const subjectMap = new Map(mapping.dbSubjects.map((s) => [s.id, s]));

    return (logsRes.data || []).map((row: any) => {
      const prof = row.student_id ? profileMap.get(row.student_id) : null;
      const sub = row.subject_id ? subjectMap.get(row.subject_id) : null;
      return {
        id: row.id,
        studentId: row.student_id,
        studentName: prof?.full_name || 'Student',
        rollNumber: prof?.register_number || 'N/A',
        subjectName: sub?.subject_name || 'Subject',
        subjectCode: sub?.code || 'CSDA',
        semesterNumber: sub ? sub.semester_number || sub.semester_id : null,
        oldMarks: row.old_marks !== null && row.old_marks !== undefined ? Number(row.old_marks) : null,
        newMarks: row.new_marks !== null && row.new_marks !== undefined ? Number(row.new_marks) : null,
        action: row.action,
        changedAt: row.changed_at || row.created_at
      };
    });
  },

  async toggleStudentStatus(studentId: string, status: 'active' | 'suspended'): Promise<void> {
    const { data, error } = await supabase.functions.invoke('admin-actions', {
      body: { action: 'toggle-status', studentId, status }
    });
    if (error) {
      throw createServiceError(await extractFnErrorMessage(error, 'Failed to update student status.'), 400);
    }
    if (!data?.success) {
      throw createServiceError(data?.message || 'Failed to update student status.', 400);
    }
  },

  async deleteStudentAccount(studentId: string): Promise<void> {
    const { data, error } = await supabase.functions.invoke('admin-actions', {
      body: { action: 'delete-student', studentId }
    });
    if (error) {
      throw createServiceError(await extractFnErrorMessage(error, 'Failed to delete student account.'), 400);
    }
    if (!data?.success) {
      throw createServiceError(data?.message || 'Failed to delete student account.', 400);
    }
  },

  async toggleSemesterLock(
    studentId: string,
    semester: number,
    shouldLock: boolean
  ): Promise<number[]> {
    const { data: row, error: fetchErr } = await supabase
      .from('profiles')
      .select('locked_semesters')
      .eq('id', studentId)
      .single();

    if (fetchErr) {
      throw createServiceError(fetchErr.message || 'Failed to read student lock state.', 400);
    }

    const current = new Set(normalizeLockedSemesters(row?.locked_semesters));
    if (shouldLock) {
      current.add(semester);
    } else {
      current.delete(semester);
    }
    const nextLocked = Array.from(current).sort((a, b) => a - b);

    const { error: updErr } = await supabase
      .from('profiles')
      .update({ locked_semesters: nextLocked })
      .eq('id', studentId);

    if (updErr) {
      throw createServiceError(updErr.message || 'Failed to update semester lock status.', 403);
    }

    return nextLocked;
  }
};
