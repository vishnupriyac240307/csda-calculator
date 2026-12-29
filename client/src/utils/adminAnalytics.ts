import type { StudentAdminData } from '../types';

export interface CgpaBandBucket {
  id: 'distinction' | 'first-plus' | 'first' | 'needs-support' | 'unstarted';
  label: string;
  rangeLabel: string;
  count: number;
  percentage: number;
  barClass: string;
  badgeClass: string;
}

export interface SemesterClassAverage {
  semester: number;
  studentCount: number;
  avgSgpa: number | null;
  avgPercentage: number | null;
}

export interface BatchAnalyticsSummary {
  totalStudents: number;
  rankedStudents: number;
  arrearStudentsCount: number;
  bands: CgpaBandBucket[];
  semesterAverages: SemesterClassAverage[];
}

export function computeBatchAnalytics(students: StudentAdminData[]): BatchAnalyticsSummary {
  const totalStudents = students.length;

  let distinctionCount = 0;
  let firstPlusCount = 0;
  let firstCount = 0;
  let needsSupportCount = 0;
  let unstartedCount = 0;
  let arrearStudentsCount = 0;

  for (const s of students) {
    // Check if student has any subject with entered marks < 40%
    const hasArrear = s.semesterDetails.some((sem) =>
      sem.subjects.some(
        (sub) =>
          sub.isIncludedInGPA &&
          sub.marksObtained !== null &&
          sub.maxMarks > 0 &&
          (sub.marksObtained / sub.maxMarks) * 100 < 40
      )
    );
    if (hasArrear) arrearStudentsCount++;

    if (s.cgpa === null) {
      unstartedCount++;
    } else if (s.cgpa >= 9.0) {
      distinctionCount++;
    } else if (s.cgpa >= 8.0) {
      firstPlusCount++;
    } else if (s.cgpa >= 7.0) {
      firstCount++;
    } else {
      needsSupportCount++;
    }
  }

  const pct = (count: number) =>
    totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0;

  const bands: CgpaBandBucket[] = [
    {
      id: 'distinction',
      label: '9.00+ Distinction',
      rangeLabel: '9.00 – 10.00',
      count: distinctionCount,
      percentage: pct(distinctionCount),
      barClass: 'bg-emerald-500',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    },
    {
      id: 'first-plus',
      label: '8.00 – 8.99',
      rangeLabel: 'High First Class',
      count: firstPlusCount,
      percentage: pct(firstPlusCount),
      barClass: 'bg-csda-600',
      badgeClass: 'bg-csda-50 text-csda-700 border-csda-200'
    },
    {
      id: 'first',
      label: '7.00 – 7.99',
      rangeLabel: 'First Class',
      count: firstCount,
      percentage: pct(firstCount),
      barClass: 'bg-sky-500',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200'
    },
    {
      id: 'needs-support',
      label: 'Below 7.00',
      rangeLabel: '< 7.00 CGPA',
      count: needsSupportCount,
      percentage: pct(needsSupportCount),
      barClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200'
    },
    {
      id: 'unstarted',
      label: 'No Marks Entered',
      rangeLabel: 'Pending Entry',
      count: unstartedCount,
      percentage: pct(unstartedCount),
      barClass: 'bg-slate-400',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200'
    }
  ];

  const semesterAverages: SemesterClassAverage[] = [1, 2, 3, 4, 5, 6].map((sem) => {
    const active = students
      .map((s) => s.semesters[sem])
      .filter((ov) => ov && ov.status !== 'Not Started' && ov.sgpa !== null);

    if (active.length === 0) {
      return {
        semester: sem,
        studentCount: 0,
        avgSgpa: null,
        avgPercentage: null
      };
    }

    const sgpaSum = active.reduce((acc, ov) => acc + (ov.sgpa ?? 0), 0);
    const pctItems = active.filter((ov) => ov.percentage !== null);
    const avgPercentage =
      pctItems.length > 0
        ? Number(
            (pctItems.reduce((acc, ov) => acc + (ov.percentage ?? 0), 0) / pctItems.length).toFixed(2)
          )
        : null;

    return {
      semester: sem,
      studentCount: active.length,
      avgSgpa: Number((sgpaSum / active.length).toFixed(2)),
      avgPercentage
    };
  });

  return {
    totalStudents,
    rankedStudents: totalStudents - unstartedCount,
    arrearStudentsCount,
    bands,
    semesterAverages
  };
}

export interface BatchComparisonRow {
  yearCategory: '1st Year' | '2nd Year' | '3rd Year';
  prefixHint: string;
  totalStudents: number;
  rankedStudents: number;
  averageCgpa: number | null;
  topCgpa: number | null;
  topperId: string | null;
  topperName: string | null;
  topperRollNumber: string | null;
  distinctionCount: number;
  distinctionRate: number;
  completionRate: number;
  isLeadingAverage: boolean;
}

export function computeBatchComparison(
  students: StudentAdminData[],
  prefixes: { first: string; second: string; third: string } = {
    first: '26',
    second: '25',
    third: '24'
  }
): BatchComparisonRow[] {
  const yearSpecs: Array<{
    yearCategory: '1st Year' | '2nd Year' | '3rd Year';
    prefixHint: string;
  }> = [
    { yearCategory: '1st Year', prefixHint: `${prefixes.first}CSD` },
    { yearCategory: '2nd Year', prefixHint: `${prefixes.second}CSD` },
    { yearCategory: '3rd Year', prefixHint: `${prefixes.third}CSD` }
  ];

  const rows: BatchComparisonRow[] = yearSpecs.map(({ yearCategory, prefixHint }) => {
    const batch = students.filter((s) => s.yearCategory === yearCategory);
    const ranked = batch.filter((s) => s.cgpa !== null).sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0));
    const distinctionCount = ranked.filter((s) => (s.cgpa ?? 0) >= 9.0).length;

    const avgCgpa =
      ranked.length > 0
        ? Number((ranked.reduce((acc, s) => acc + (s.cgpa ?? 0), 0) / ranked.length).toFixed(2))
        : null;

    const topper = ranked[0] ?? null;
    const totalCompletedSemesters = batch.reduce((acc, s) => acc + s.completedSemestersCount, 0);
    const completionRate =
      batch.length > 0 ? Math.round((totalCompletedSemesters / (batch.length * 6)) * 100) : 0;

    return {
      yearCategory,
      prefixHint,
      totalStudents: batch.length,
      rankedStudents: ranked.length,
      averageCgpa: avgCgpa,
      topCgpa: topper?.cgpa ?? null,
      topperId: topper?.id ?? null,
      topperName: topper?.fullName ?? null,
      topperRollNumber: topper?.rollNumber ?? null,
      distinctionCount,
      distinctionRate: ranked.length > 0 ? Math.round((distinctionCount / ranked.length) * 100) : 0,
      completionRate,
      isLeadingAverage: false
    };
  });

  let bestAvg = -1;
  let bestYear: string | null = null;
  for (const r of rows) {
    if (r.averageCgpa !== null && r.averageCgpa > bestAvg) {
      bestAvg = r.averageCgpa;
      bestYear = r.yearCategory;
    }
  }

  return rows.map((r) => ({
    ...r,
    isLeadingAverage: bestYear !== null && r.yearCategory === bestYear
  }));
}

export interface SubjectDifficultyStat {
  subjectId: string;
  semester: number;
  code: string;
  name: string;
  category: string;
  maxMarks: number;
  credits: number;
  attemptCount: number;
  avgMarks: number;
  avgPercentage: number;
  highestMarks: number;
  lowestMarks: number;
  arrearCount: number;
  passRate: number;
}

export function computeSubjectDifficultyStats(
  students: StudentAdminData[],
  semester?: number
): SubjectDifficultyStat[] {
  const aggMap = new Map<
    string,
    {
      semester: number;
      code: string;
      name: string;
      category: string;
      maxMarks: number;
      credits: number;
      sumMarks: number;
      highest: number;
      lowest: number;
      arrearCount: number;
      attemptCount: number;
    }
  >();

  for (const stu of students) {
    for (const sem of stu.semesterDetails) {
      if (semester !== undefined && sem.semester !== semester) continue;
      for (const sub of sem.subjects) {
        if (!sub.isIncludedInGPA || !sub.isValid || sub.marksObtained === null || sub.maxMarks <= 0) {
          continue;
        }
        const pct = (sub.marksObtained / sub.maxMarks) * 100;
        const isArrear = pct < 40;
        const existing = aggMap.get(sub.subjectId);
        if (!existing) {
          aggMap.set(sub.subjectId, {
            semester: sem.semester,
            code: sub.code,
            name: sub.name,
            category: sub.category,
            maxMarks: sub.maxMarks,
            credits: sub.credits,
            sumMarks: sub.marksObtained,
            highest: sub.marksObtained,
            lowest: sub.marksObtained,
            arrearCount: isArrear ? 1 : 0,
            attemptCount: 1
          });
        } else {
          existing.sumMarks += sub.marksObtained;
          existing.highest = Math.max(existing.highest, sub.marksObtained);
          existing.lowest = Math.min(existing.lowest, sub.marksObtained);
          if (isArrear) existing.arrearCount += 1;
          existing.attemptCount += 1;
        }
      }
    }
  }

  return Array.from(aggMap.entries())
    .map(([subjectId, item]) => {
      const avgMarks = Number((item.sumMarks / item.attemptCount).toFixed(1));
      const avgPercentage = Number(((avgMarks / item.maxMarks) * 100).toFixed(1));
      const passRate = Math.round(((item.attemptCount - item.arrearCount) / item.attemptCount) * 100);
      return {
        subjectId,
        semester: item.semester,
        code: item.code,
        name: item.name,
        category: item.category,
        maxMarks: item.maxMarks,
        credits: item.credits,
        attemptCount: item.attemptCount,
        avgMarks,
        avgPercentage,
        highestMarks: item.highest,
        lowestMarks: item.lowest,
        arrearCount: item.arrearCount,
        passRate
      };
    })
    .sort((a, b) => a.avgPercentage - b.avgPercentage || a.passRate - b.passRate);
}
