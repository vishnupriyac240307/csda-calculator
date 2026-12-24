import type { OverallAcademicSummary, SemesterCalculationResult, UserProfile } from '../types';
import { getDegreeClassification, getSubjectGrade } from './classification';

function csvEscape(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStudentTranscriptCsv(params: {
  user: UserProfile | null;
  yearCategory: string;
  summary: OverallAcademicSummary;
  semesters: SemesterCalculationResult[];
}): string {
  const { user, yearCategory, summary, semesters } = params;
  const classification = getDegreeClassification(summary.cgpa);

  const lines: string[] = [];
  lines.push(['KPR College of Arts Science and Research - CSDA Academic Marks Export'].map(csvEscape).join(','));
  lines.push(['Student Name', user?.fullName || '', 'Roll Number', user?.rollNumber || '', 'Batch Year', yearCategory].map(csvEscape).join(','));
  lines.push([
    'Cumulative CGPA',
    summary.displayCgpa,
    'Overall Percentage',
    summary.displayOverallPercentage,
    'Credits Earned',
    `${summary.completedCredits} / ${summary.totalEligibleCredits}`,
    'Standing',
    classification?.label || 'In Progress'
  ].map(csvEscape).join(','));
  lines.push('');

  lines.push(
    [
      'Semester',
      'Subject Code',
      'Subject Title',
      'Category',
      'Max Marks',
      'Credits',
      'Marks Obtained',
      'Grade Point',
      'Letter Grade',
      'Weighted Point',
      'Semester SGPA',
      'Semester %'
    ]
      .map(csvEscape)
      .join(',')
  );

  for (const sem of semesters) {
    const includedSubjects = sem.subjects.filter((s) => s.isIncludedInGPA);
    for (const sub of includedSubjects) {
      const gradeInfo = sub.isValid ? getSubjectGrade(sub.marksObtained, sub.maxMarks) : null;
      lines.push(
        [
          `Semester ${sem.semester}`,
          sub.code,
          sub.name,
          sub.category,
          sub.maxMarks,
          sub.credits,
          sub.marksObtained !== null ? sub.marksObtained : '',
          sub.gradePoint !== null ? sub.gradePoint.toFixed(2) : '',
          gradeInfo ? gradeInfo.letter : '',
          sub.weightedPoint !== null ? sub.weightedPoint.toFixed(2) : '',
          sem.displaySgpa,
          sem.displayPercentage
        ]
          .map(csvEscape)
          .join(',')
      );
    }
  }

  return `\uFEFF${lines.join('\n')}`;
}

export function downloadStudentTranscriptCsv(params: {
  user: UserProfile | null;
  yearCategory: string;
  summary: OverallAcademicSummary;
  semesters: SemesterCalculationResult[];
}): void {
  const csvContent = buildStudentTranscriptCsv(params);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const roll = (params.user?.rollNumber || 'CSDA').replace(/[^a-zA-Z0-9_-]/g, '');
  a.href = url;
  a.download = `${roll}_CSDA_Marks_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
