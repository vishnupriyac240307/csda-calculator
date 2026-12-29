import { supabase } from '../lib/supabase';
import { initialCurriculum } from '../data/curriculum';
import { CurriculumConfig, SubjectCategory, SubjectDefinition, UserProfile } from '../types';
import { getYearFromRollNumber } from '../utils/yearCategory';

export interface DbSubjectRow {
  id: string;
  semester_id: number;
  semester_number: number | null;
  code: string;
  subject_name: string;
  category: string;
  maximum_marks: number;
  credits: number;
  display_order: number;
}

export interface SubjectMappingCache {
  dbSubjects: DbSubjectRow[];
  appIdToDbId: Map<string, string>;
  dbIdToAppId: Map<string, string>;
  semesterToAppIds: Map<number, string[]>;
  semesterToDbIds: Map<number, string[]>;
  fetchedAt: number;
}

let mappingCache: SubjectMappingCache | null = null;

export function normalizeLockedSemesters(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const valid = raw
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 6);
  return Array.from(new Set(valid)).sort((a, b) => a - b);
}

export function mapProfileRow(row: any): UserProfile {
  const email = row.college_email || '';
  const fallbackUsername = email ? email.split('@')[0].toLowerCase() : (row.register_number || '').toLowerCase();
  return {
    id: row.id,
    fullName: row.full_name,
    rollNumber: row.register_number,
    yearCategory: getYearFromRollNumber(row.register_number),
    email,
    username: row.username || fallbackUsername,
    role: row.role === 'admin' ? 'admin' : 'student',
    lockedSemesters: normalizeLockedSemesters(row.locked_semesters),
    publicQrEnabled: row.public_qr_enabled !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function createServiceError(message: string, status = 400): Error & { response: { status: number; data: { success: false; message: string } } } {
  const err = new Error(message) as Error & {
    response: { status: number; data: { success: false; message: string } };
  };
  err.response = {
    status,
    data: {
      success: false,
      message
    }
  };
  return err;
}

function mapDbCategory(dbCat: string, existing?: SubjectCategory): SubjectCategory {
  if (existing) return existing;
  if (dbCat === 'Core') return 'Core Theory';
  if (dbCat === 'Core Lab') return 'Core Practical';
  if (dbCat === 'Allied') return 'Allied Theory';
  if (dbCat === 'Skill Based') return 'Skill Based';
  return 'Core Theory';
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function normalizeSubjectName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/^skill based subject \d+(?: lab)?:\s*/i, '');
}

export async function getSubjectMapping(forceRefresh = false): Promise<SubjectMappingCache> {
  if (mappingCache && !forceRefresh && Date.now() - mappingCache.fetchedAt < 5 * 60 * 1000) {
    return mappingCache;
  }

  const { data: rows, error } = await supabase
    .from('subjects')
    .select('id, semester_id, semester_number, code, subject_name, category, maximum_marks, credits, display_order')
    .order('semester_id', { ascending: true })
    .order('display_order', { ascending: true });

  if (error) {
    throw createServiceError(error.message || 'Failed to load subjects from Supabase.', 500);
  }

  const dbSubjects: DbSubjectRow[] = (rows || []) as DbSubjectRow[];
  const appIdToDbId = new Map<string, string>();
  const dbIdToAppId = new Map<string, string>();
  const semesterToAppIds = new Map<number, string[]>();
  const semesterToDbIds = new Map<number, string[]>();

  // Build lookup of local official subjects by (semester, normalized name) and normalized id
  const localBySemAndName = new Map<string, SubjectDefinition>();
  const localBySemAndCode = new Map<string, SubjectDefinition>();

  for (const sem of initialCurriculum.semesters) {
    const appIds: string[] = [];
    for (const sub of sem.subjects) {
      appIds.push(sub.id);
      if (sub.isIncludedInGPA) {
        localBySemAndName.set(`${sem.semester}:${normalizeSubjectName(sub.name)}`, sub);
        localBySemAndCode.set(`${sem.semester}:${normalizeCode(sub.id)}`, sub);
        // Also map CSDA103P -> CSDA103, CSDA104A -> CSDA104, CSDA305S -> CSDA305
        localBySemAndCode.set(`${sem.semester}:${normalizeCode(sub.id).replace(/[PAS]$/, '')}`, sub);
      }
    }
    semesterToAppIds.set(sem.semester, appIds);
  }

  for (const dbSub of dbSubjects) {
    const semNum = dbSub.semester_number || dbSub.semester_id;
    const semDbIds = semesterToDbIds.get(semNum) || [];
    semDbIds.push(dbSub.id);
    semesterToDbIds.set(semNum, semDbIds);

    const byName = localBySemAndName.get(`${semNum}:${normalizeSubjectName(dbSub.subject_name)}`);
    const byCode = localBySemAndCode.get(`${semNum}:${normalizeCode(dbSub.code)}`);
    const matched = byName || byCode;
    const appId = matched ? matched.id : dbSub.code;

    appIdToDbId.set(appId, dbSub.id);
    dbIdToAppId.set(dbSub.id, appId);
  }

  mappingCache = {
    dbSubjects,
    appIdToDbId,
    dbIdToAppId,
    semesterToAppIds,
    semesterToDbIds,
    fetchedAt: Date.now()
  };

  return mappingCache;
}

export async function buildMergedCurriculum(): Promise<CurriculumConfig> {
  const mapping = await getSubjectMapping();
  const dbById = new Map(mapping.dbSubjects.map((s) => [s.id, s]));

  const mergedSemesters = initialCurriculum.semesters.map((sem) => {
    const updatedSubjects = sem.subjects.map((sub) => {
      const dbId = mapping.appIdToDbId.get(sub.id);
      if (!dbId) return sub;
      const dbRow = dbById.get(dbId);
      if (!dbRow) return sub;

      return {
        ...sub,
        name: dbRow.subject_name || sub.name,
        maxMarks: dbRow.maximum_marks ?? sub.maxMarks,
        credits: dbRow.credits ?? sub.credits,
        category: mapDbCategory(dbRow.category, sub.category)
      };
    });

    const totalEligibleCredits = updatedSubjects
      .filter((s) => s.isIncludedInGPA)
      .reduce((acc, s) => acc + s.credits, 0);

    return {
      ...sem,
      subjects: updatedSubjects,
      totalEligibleCredits
    };
  });

  return {
    ...initialCurriculum,
    semesters: mergedSemesters
  };
}

export async function requireCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    throw createServiceError('Authentication required. Please log in to continue.', 401);
  }
  return data.user.id;
}
