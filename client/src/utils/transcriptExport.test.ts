import { describe, expect, it } from 'vitest';
import { buildStudentTranscriptCsv } from './transcriptExport';
import { calculateOverallSummary, calculateSemesterResults } from './calculation';
import { getSemesterSubjects, initialCurriculum } from '../data/curriculum';

describe('buildStudentTranscriptCsv', () => {
  it('generates UTF-8 BOM CSV with KPRCAS header and GPA-eligible subject rows', () => {
    const sem1Subs = getSemesterSubjects(1, initialCurriculum);
    const sem1Calc = calculateSemesterResults(1, sem1Subs, [
      { subjectId: 'CSDA101', marksObtained: 85 },
      { subjectId: 'CSDA102', marksObtained: 90 },
      { subjectId: 'CSDA103P', marksObtained: 95 },
      { subjectId: 'CSDA104A', marksObtained: 80 }
    ]);
    const summary = calculateOverallSummary([sem1Calc], 84);

    const csv = buildStudentTranscriptCsv({
      user: {
        id: 'u1',
        fullName: 'Sowmathi R',
        rollNumber: '24CSD054',
        email: 'sowmathi.28b24@kprcas.ac.in',
        username: 'sowmathi',
        role: 'student'
      },
      yearCategory: '3rd Year',
      summary,
      semesters: [sem1Calc]
    });

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('KPR College of Arts Science and Research - CSDA Academic Marks Export');
    expect(csv).toContain('24CSD054');
    expect(csv).toContain('Programming in C');
    expect(csv).toContain('85');
    expect(csv).toContain('8.75');
    expect(csv).not.toContain('Environmental Studies');
  });
});
