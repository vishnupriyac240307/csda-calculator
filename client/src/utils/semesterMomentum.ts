import type {
  MarksheetRecord,
  OverallAcademicSummary,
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

export interface ArrearSubjectItem {
  semester: number;
  subjectId: string;
  code: string;
  name: string;
  marksObtained: number;
  maxMarks: number;
  credits: number;
  percentage: number;
}

export interface RoadmapMilestone {
  targetCgpa: number;
  label: string;
  status: 'achieved' | 'reachable' | 'unreachable';
  requiredRemainingSgpa: number | null;
  approxPercentage: number | null;
}

export interface ArrearAndRoadmapSummary {
  arrears: ArrearSubjectItem[];
  totalCreditsAtRisk: number;
  remainingCredits: number;
  remainingSemestersCount: number;
  milestones: RoadmapMilestone[];
}

export function computeArrearsAndRoadmap(
  summary: OverallAcademicSummary,
  semesters: SemesterCalculationResult[]
): ArrearAndRoadmapSummary {
  const arrears: ArrearSubjectItem[] = [];
  let totalCreditsAtRisk = 0;

  const sortedSemesters = [...semesters].sort((a, b) => a.semester - b.semester);
  for (const sem of sortedSemesters) {
    for (const sub of sem.subjects) {
      if (!sub.isIncludedInGPA || !sub.isValid || sub.marksObtained === null || sub.maxMarks <= 0) {
        continue;
      }
      const percentage = Number(((sub.marksObtained / sub.maxMarks) * 100).toFixed(1));
      if (percentage < 40) {
        arrears.push({
          semester: sem.semester,
          subjectId: sub.subjectId,
          code: sub.code,
          name: sub.name,
          marksObtained: sub.marksObtained,
          maxMarks: sub.maxMarks,
          credits: sub.credits,
          percentage
        });
        totalCreditsAtRisk += sub.credits;
      }
    }
  }

  const remainingCredits = Math.max(0, summary.totalEligibleCredits - summary.completedCredits);
  const remainingSemestersCount = sortedSemesters.filter((s) => !s.isCompleted).length;

  const targets = [
    { targetCgpa: 7.5, label: '7.50+ First Class / Placement' },
    { targetCgpa: 9.0, label: '9.00+ Distinction' }
  ];

  const milestones: RoadmapMilestone[] = targets.map(({ targetCgpa, label }) => {
    if (remainingCredits === 0) {
      const achieved = summary.cgpa !== null && summary.cgpa >= targetCgpa;
      return {
        targetCgpa,
        label,
        status: achieved ? 'achieved' : 'unreachable',
        requiredRemainingSgpa: null,
        approxPercentage: null
      };
    }

    const totalWeightedNeeded = targetCgpa * summary.totalEligibleCredits;
    const rawRequired = (totalWeightedNeeded - summary.totalWeightedPoints) / remainingCredits;
    const requiredRounded = Number(Math.max(0, rawRequired).toFixed(2));

    if (rawRequired <= 0) {
      return {
        targetCgpa,
        label,
        status: 'achieved',
        requiredRemainingSgpa: 0,
        approxPercentage: 0
      };
    }

    if (rawRequired > 10) {
      return {
        targetCgpa,
        label,
        status: 'unreachable',
        requiredRemainingSgpa: requiredRounded,
        approxPercentage: null
      };
    }

    return {
      targetCgpa,
      label,
      status: 'reachable',
      requiredRemainingSgpa: requiredRounded,
      approxPercentage: Number((requiredRounded * 10).toFixed(1))
    };
  });

  return {
    arrears,
    totalCreditsAtRisk,
    remainingCredits,
    remainingSemestersCount,
    milestones
  };
}
