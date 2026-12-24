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
