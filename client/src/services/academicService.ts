import { supabase } from '../lib/supabase';
import { calculateTotalCurriculumCredits, getSemesterSubjects } from '../data/curriculum';
import { calculateOverallSummary, calculateSemesterResults } from '../utils/calculation';
import {
  CurriculumConfig,
  OverallAcademicSummary,
  SemesterCalculationResult,
  StudentBatchStats,
  SubjectMarkEntry
} from '../types';
import {
  buildMergedCurriculum,
  createServiceError,
  getSubjectMapping,
  normalizeLockedSemesters,
  requireCurrentUserId,
  SubjectMappingCache
} from './supabaseHelpers';

export interface AcademicResponse {
  success: boolean;
  data: {
    overallSummary: OverallAcademicSummary;
    semesterResults: SemesterCalculationResult[];
    savedRecords: any[];
    lockedSemesters: number[];
  };
}

export interface SemesterResponse {
  success: boolean;
  data: {
    semester: number;
    record: any;
    calculation: SemesterCalculationResult;
    lockedSemesters: number[];
  };
}

function getExcludedMarksStorageKey(userId: string): string {
  return `csda_excluded_marks_${userId}`;
}

function loadExcludedMarks(userId: string): Record<string, number | null> {
  try {
    const raw = localStorage.getItem(getExcludedMarksStorageKey(userId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveExcludedMarks(userId: string, map: Record<string, number | null>): void {
  try {
    localStorage.setItem(getExcludedMarksStorageKey(userId), JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function buildSemesterMarkEntries(
  semester: number,
  curriculum: CurriculumConfig,
  mapping: SubjectMappingCache,
  dbMarksByDbId: Map<string, number | null>,
  excludedMarks: Record<string, number | null>
): SubjectMarkEntry[] {
  const subjects = getSemesterSubjects(semester, curriculum);
  return subjects.map((sub) => {
    const dbId = mapping.appIdToDbId.get(sub.id);
    if (dbId && dbMarksByDbId.has(dbId)) {
      return {
        subjectId: sub.id,
        marksObtained: dbMarksByDbId.get(dbId) ?? null
      };
    }
    if (Object.prototype.hasOwnProperty.call(excludedMarks, sub.id)) {
      return {
        subjectId: sub.id,
        marksObtained: excludedMarks[sub.id] ?? null
      };
    }
    return {
      subjectId: sub.id,
      marksObtained: null
    };
  });
}

export const academicService = {
  async getAllAcademicRecords(): Promise<AcademicResponse> {
    const userId = await requireCurrentUserId();
    const [mapping, curriculum, marksRes, profileRes] = await Promise.all([
      getSubjectMapping(),
      buildMergedCurriculum(),
      supabase
        .from('marks')
        .select('subject_id, marks_obtained')
        .eq('student_id', userId),
      supabase
        .from('profiles')
        .select('locked_semesters')
        .eq('id', userId)
        .maybeSingle()
    ]);

    if (marksRes.error) {
      throw createServiceError(marksRes.error.message || 'Failed to load academic marks.', 500);
    }

    const lockedSemesters = normalizeLockedSemesters(profileRes.data?.locked_semesters);

    const dbMarksByDbId = new Map<string, number | null>();
    for (const row of marksRes.data || []) {
      dbMarksByDbId.set(
        row.subject_id,
        row.marks_obtained !== null && row.marks_obtained !== undefined ? Number(row.marks_obtained) : null
      );
    }

    const excludedMarks = loadExcludedMarks(userId);
    const semesterResults: SemesterCalculationResult[] = [];
    const savedRecords: any[] = [];

    for (let sem = 1; sem <= 6; sem++) {
      const subjectDefs = getSemesterSubjects(sem, curriculum);
      const entries = buildSemesterMarkEntries(sem, curriculum, mapping, dbMarksByDbId, excludedMarks);
      const calc = calculateSemesterResults(sem, subjectDefs, entries);
      semesterResults.push(calc);
      savedRecords.push({ semester: sem, marks: entries });
    }

    const totalCurriculumCredits = calculateTotalCurriculumCredits(curriculum);
    const overallSummary = calculateOverallSummary(semesterResults, totalCurriculumCredits);

    return {
      success: true,
      data: {
        overallSummary,
        semesterResults,
        savedRecords,
        lockedSemesters
      }
    };
  },

  async getSemesterRecord(semester: number): Promise<SemesterResponse> {
    const userId = await requireCurrentUserId();
    const [mapping, curriculum, profileRes] = await Promise.all([
      getSubjectMapping(),
      buildMergedCurriculum(),
      supabase
        .from('profiles')
        .select('locked_semesters')
        .eq('id', userId)
        .maybeSingle()
    ]);
    const lockedSemesters = normalizeLockedSemesters(profileRes.data?.locked_semesters);

    const semDbIds = mapping.semesterToDbIds.get(semester) || [];
    const dbMarksByDbId = new Map<string, number | null>();

    if (semDbIds.length > 0) {
      const { data, error } = await supabase
        .from('marks')
        .select('subject_id, marks_obtained')
        .eq('student_id', userId)
        .in('subject_id', semDbIds);

      if (error) {
        throw createServiceError(error.message || 'Failed to load semester marks.', 500);
      }

      for (const row of data || []) {
        dbMarksByDbId.set(
          row.subject_id,
          row.marks_obtained !== null && row.marks_obtained !== undefined ? Number(row.marks_obtained) : null
        );
      }
    }

    const excludedMarks = loadExcludedMarks(userId);
    const subjectDefs = getSemesterSubjects(semester, curriculum);
    const entries = buildSemesterMarkEntries(semester, curriculum, mapping, dbMarksByDbId, excludedMarks);
    const calculation = calculateSemesterResults(semester, subjectDefs, entries);

    return {
      success: true,
      data: {
        semester,
        record: { semester, marks: entries },
        calculation,
        lockedSemesters
      }
    };
  },

  async saveSemesterMarks(semester: number, marks: SubjectMarkEntry[]): Promise<SemesterResponse> {
    const userId = await requireCurrentUserId();
    const [mapping, curriculum, profileRes] = await Promise.all([
      getSubjectMapping(),
      buildMergedCurriculum(),
      supabase
        .from('profiles')
        .select('locked_semesters')
        .eq('id', userId)
        .maybeSingle()
    ]);

    const lockedSemesters = normalizeLockedSemesters(profileRes.data?.locked_semesters);
    if (lockedSemesters.includes(semester)) {
      throw createServiceError(
        `Semester ${semester} marks are verified and locked by the Department Admin and cannot be modified.`,
        403
      );
    }

    const subjectDefs = getSemesterSubjects(semester, curriculum);
    const subjectById = new Map(subjectDefs.map((s) => [s.id, s]));
    const excludedMarks = loadExcludedMarks(userId);

    const rowsToUpsert: { student_id: string; subject_id: string; marks_obtained: number | null }[] = [];

    for (const entry of marks) {
      const subDef = subjectById.get(entry.subjectId);
      if (!subDef) continue;

      // Validate bounds before DB call
      if (entry.marksObtained !== null && entry.marksObtained !== undefined) {
        if (entry.marksObtained < 0 || entry.marksObtained > subDef.maxMarks) {
          throw createServiceError(`Marks for ${subDef.name} cannot exceed ${subDef.maxMarks}.`, 400);
        }
      }

      const dbId = mapping.appIdToDbId.get(entry.subjectId);
      if (dbId) {
        rowsToUpsert.push({
          student_id: userId,
          subject_id: dbId,
          marks_obtained: entry.marksObtained
        });
      } else {
        // Excluded/configurable subjects live safely in localStorage and never affect GPA
        excludedMarks[entry.subjectId] = entry.marksObtained;
      }
    }

    saveExcludedMarks(userId, excludedMarks);

    if (rowsToUpsert.length > 0) {
      const { error } = await supabase
        .from('marks')
        .upsert(rowsToUpsert, { onConflict: 'student_id,subject_id' });

      if (error) {
        throw createServiceError(error.message || 'Failed to save marks to Supabase.', 400);
      }
    }

    const calculation = calculateSemesterResults(semester, subjectDefs, marks);
    return {
      success: true,
      data: {
        semester,
        record: { semester, marks },
        calculation,
        lockedSemesters
      }
    };
  },

  async resetSemesterMarks(
    semester: number
  ): Promise<{ success: boolean; message: string; calculation: SemesterCalculationResult }> {
    const userId = await requireCurrentUserId();
    const [mapping, curriculum, profileRes] = await Promise.all([
      getSubjectMapping(),
      buildMergedCurriculum(),
      supabase
        .from('profiles')
        .select('locked_semesters')
        .eq('id', userId)
        .maybeSingle()
    ]);

    const lockedSemesters = normalizeLockedSemesters(profileRes.data?.locked_semesters);
    if (lockedSemesters.includes(semester)) {
      throw createServiceError(
        `Semester ${semester} marks are verified and locked by the Department Admin and cannot be reset.`,
        403
      );
    }

    const semDbIds = mapping.semesterToDbIds.get(semester) || [];
    if (semDbIds.length > 0) {
      // Update marks_obtained = null instead of DELETE (students cannot delete mark rows per DB policy)
      const { error } = await supabase
        .from('marks')
        .update({ marks_obtained: null })
        .eq('student_id', userId)
        .in('subject_id', semDbIds);

      if (error) {
        throw createServiceError(error.message || 'Failed to reset semester marks.', 400);
      }
    }

    const subjectDefs = getSemesterSubjects(semester, curriculum);
    const excludedMarks = loadExcludedMarks(userId);
    for (const sub of subjectDefs) {
      delete excludedMarks[sub.id];
    }
    saveExcludedMarks(userId, excludedMarks);

    const calculation = calculateSemesterResults(semester, subjectDefs, []);
    return {
      success: true,
      message: `Semester ${semester} marks have been reset.`,
      calculation
    };
  },

  async resetAllAcademicMarks(): Promise<{ success: boolean; message: string }> {
    const userId = await requireCurrentUserId();
    const [mapping, profileRes] = await Promise.all([
      getSubjectMapping(),
      supabase
        .from('profiles')
        .select('locked_semesters')
        .eq('id', userId)
        .maybeSingle()
    ]);

    const lockedSemesters = normalizeLockedSemesters(profileRes.data?.locked_semesters);
    const unlockedSubjectIds: string[] = [];
    for (let sem = 1; sem <= 6; sem++) {
      if (!lockedSemesters.includes(sem)) {
        unlockedSubjectIds.push(...(mapping.semesterToDbIds.get(sem) || []));
      }
    }

    if (unlockedSubjectIds.length === 0) {
      throw createServiceError(
        'All completed semesters are currently verified and locked by the Department Admin.',
        403
      );
    }

    const { error } = await supabase
      .from('marks')
      .update({ marks_obtained: null })
      .eq('student_id', userId)
      .in('subject_id', unlockedSubjectIds);

    if (error) {
      throw createServiceError(error.message || 'Failed to reset academic marks.', 400);
    }

    try {
      localStorage.removeItem(getExcludedMarksStorageKey(userId));
    } catch {
      // ignore
    }

    return {
      success: true,
      message:
        lockedSemesters.length > 0
          ? `Unlocked semester marks cleared (verified locked semesters ${lockedSemesters.join(', ')} were preserved).`
          : 'All academic marks have been cleared successfully.'
    };
  },

  async getMyAuditLogs(limit = 20): Promise<
    {
      id: string;
      subjectName: string;
      subjectCode: string;
      semesterNumber: number | null;
      oldMarks: number | null;
      newMarks: number | null;
      action: string;
      changedAt: string;
    }[]
  > {
    const userId = await requireCurrentUserId();
    const [logsRes, mapping] = await Promise.all([
      supabase
        .from('audit_logs')
        .select('id, subject_id, old_marks, new_marks, action, changed_at, created_at')
        .eq('student_id', userId)
        .order('changed_at', { ascending: false })
        .limit(limit),
      getSubjectMapping()
    ]);

    if (logsRes.error) {
      return [];
    }

    const subjectMap = new Map(mapping.dbSubjects.map((s) => [s.id, s]));
    return (logsRes.data || []).map((row: any) => {
      const sub = row.subject_id ? subjectMap.get(row.subject_id) : null;
      return {
        id: row.id,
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

  async getBatchStats(): Promise<StudentBatchStats | null> {
    const { data, error } = await supabase.functions.invoke('student-batch-stats');
    if (error || !data?.success) {
      return null;
    }
    return data as StudentBatchStats;
  }
};
