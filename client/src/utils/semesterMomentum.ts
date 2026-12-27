import type {
  MarksheetRecord,
  SemesterCalculationResult
} from '../types';

export interface SemesterMomentumInfo {
  semester: number;
  sgpaDelta: number | null;
  isBestSemester: boolean;
}

export interface StudentActivityItem {
  id: string;
  category: 'verification' | 'marks' | 'lock';
  title: string;
  detail: string;
  timestamp: string | null;
  tone: 'emerald' | 'amber' | 'rose' | 'teal' | 'sky';
}

export interface RawStudentAuditRow {
  id: string;
  subjectName: string;
  subjectCode: string;
  semesterNumber: number | null;
  oldMarks: number | null;
  newMarks: number | null;
  action: string;
  changedAt: string;
}

export function computeSemesterMomentum(
  semesters: SemesterCalculationResult[]
): Map<number, SemesterMomentumInfo> {
  const sorted = [...semesters].sort((a, b) => a.semester - b.semester);
  const result = new Map<number, SemesterMomentumInfo>();

  // Determine Best Semester: highest SGPA among semesters with SGPA > 0 (prefer completed on ties)
  let bestSem: number | null = null;
  let bestSgpa = -1;
  let bestCompleted = false;

  for (const sem of sorted) {
    if (sem.sgpa === null || sem.status === 'Not Started') continue;
    if (
      sem.sgpa > bestSgpa ||
      (sem.sgpa === bestSgpa && sem.isCompleted && !bestCompleted)
    ) {
      bestSgpa = sem.sgpa;
      bestSem = sem.semester;
      bestCompleted = sem.isCompleted;
    }
  }

  let prevSgpa: number | null = null;
  for (const sem of sorted) {
    let delta: number | null = null;
    if (sem.sgpa !== null && sem.status !== 'Not Started') {
      if (prevSgpa !== null) {
        delta = Number((sem.sgpa - prevSgpa).toFixed(2));
      }
      prevSgpa = sem.sgpa;
    }

    result.set(sem.semester, {
      semester: sem.semester,
      sgpaDelta: delta,
      isBestSemester: bestSem === sem.semester
    });
  }

  return result;
}

export function buildStudentActivityFeed(params: {
  marksheets: MarksheetRecord[];
  lockedSemesters: number[];
  auditLogs: RawStudentAuditRow[];
}): StudentActivityItem[] {
  const { marksheets, lockedSemesters, auditLogs } = params;
  const items: StudentActivityItem[] = [];

  for (const doc of marksheets) {
    if (doc.verificationStatus === 'verified') {
      items.push({
        id: `doc-verified-${doc.id}`,
        category: 'verification',
        title: `Semester ${doc.semesterNumber} Marksheet Verified`,
        detail: `${doc.fileName} approved by CSDA Department Admin`,
        timestamp: doc.verifiedAt || doc.updatedAt || doc.uploadedAt,
        tone: 'emerald'
      });
    } else if (doc.verificationStatus === 'reupload_needed') {
      items.push({
        id: `doc-reupload-${doc.id}`,
        category: 'verification',
        title: `Semester ${doc.semesterNumber} Marksheet Needs Re-upload`,
        detail: doc.adminRemark
          ? `Admin Remark: ${doc.adminRemark}`
          : 'Please upload a clearer PDF or photo in Marksheet Drive',
        timestamp: doc.updatedAt || doc.uploadedAt,
        tone: 'rose'
      });
    } else {
      items.push({
        id: `doc-pending-${doc.id}`,
        category: 'verification',
        title: `Semester ${doc.semesterNumber} Marksheet Uploaded`,
        detail: `${doc.fileName} — awaiting Admin verification`,
        timestamp: doc.updatedAt || doc.uploadedAt,
        tone: 'amber'
      });
    }
  }

  for (const sem of lockedSemesters) {
    const doc = marksheets.find((m) => m.semesterNumber === sem);
    items.push({
      id: `lock-sem-${sem}`,
      category: 'lock',
      title: `Semester ${sem} Marks Verified & Locked`,
      detail: 'Official marks locked by Department Admin against accidental edits',
      timestamp: doc?.verifiedAt || doc?.updatedAt || null,
      tone: 'teal'
    });
  }

  for (const log of auditLogs) {
    const semTag = log.semesterNumber ? `Sem ${log.semesterNumber} · ` : '';
    const transition =
      log.oldMarks === null
        ? `Entered ${log.newMarks ?? '--'}`
        : `Updated ${log.oldMarks} → ${log.newMarks ?? '--'}`;

    items.push({
      id: `audit-${log.id}`,
      category: 'marks',
      title: `${semTag}${log.subjectName}`,
      detail: `${transition} (${log.subjectCode})`,
      timestamp: log.changedAt,
      tone: 'sky'
    });
  }

  return items.sort((a, b) => {
    const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return tb - ta;
  });
}
