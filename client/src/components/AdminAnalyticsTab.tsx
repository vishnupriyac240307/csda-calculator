import React, { useMemo, useState } from 'react';
import type {
  AdminStudentMarksheet,
  StudentAdminData,
  StudentYearCategory,
} from '../types';
import { initialCurriculum } from '../data/curriculum';
import {
  BarChart3,
  AlertTriangle,
  Award,
  BookOpen,
  Users,
  Eye,
} from 'lucide-react';

interface AdminAnalyticsTabProps {
  students: StudentAdminData[];
  allMarksheets: AdminStudentMarksheet[];
  onViewStudentMarks: (student: StudentAdminData) => void;
}

type AnalyticsYearFilter = 'all' | StudentYearCategory;

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({
  students,
  allMarksheets,
  onViewStudentMarks,
}) => {
  const [subjectYearFilter, setSubjectYearFilter] = useState<AnalyticsYearFilter>('all');
  const [subjectSemFilter, setSubjectSemFilter] = useState<number | 'all'>('all');

  const marksheetsByStudent = useMemo(() => {
    const map = new Map<string, AdminStudentMarksheet[]>();
    for (const doc of allMarksheets) {
      const list = map.get(doc.studentId) || [];
      list.push(doc);
      map.set(doc.studentId, list);
    }
    return map;
  }, [allMarksheets]);

  // Year batch comparison
  const batchSummaries = useMemo(() => {
    const years: StudentYearCategory[] = ['1st Year', '2nd Year', '3rd Year'];
    return years.map((yr) => {
      const batch = students.filter((s) => s.yearCategory === yr);
      const activeCgpas = batch
        .filter((s) => s.cgpa !== null)
        .map((s) => s.cgpa as number);
      const avgCgpa =
        activeCgpas.length > 0
          ? Number(
              (activeCgpas.reduce((a, b) => a + b, 0) / activeCgpas.length).toFixed(2)
            )
          : null;
      const topCgpa = activeCgpas.length > 0 ? Math.max(...activeCgpas) : null;
      const belowThreshold = batch.filter(
        (s) => s.cgpa !== null && s.cgpa < 6.5
      ).length;
      const batchDocs = allMarksheets.filter((m) => m.yearCategory === yr);
      const verifiedDocs = batchDocs.filter(
        (m) => m.verificationStatus === 'verified'
      ).length;

      return {
        year: yr,
        codeHint: yr === '1st Year' ? '26CSD' : yr === '2nd Year' ? '25CSD' : '24CSD',
        studentCount: batch.length,
        avgCgpa,
        topCgpa,
        belowThreshold,
        docsCount: batchDocs.length,
        verifiedDocs,
      };
    });
  }, [students, allMarksheets]);

  // Subject-wise averages and top scorers
  const subjectStats = useMemo(() => {
    const targetStudents =
      subjectYearFilter === 'all'
        ? students
        : students.filter((s) => s.yearCategory === subjectYearFilter);

    const rows: {
      subjectId: string;
      semester: number;
      code: string;
      name: string;
      maxMarks: number;
      credits: number;
      entriesCount: number;
      avgMarks: number | null;
      avgPct: number | null;
      topMarks: number | null;
      topStudentName: string | null;
      topStudentRoll: string | null;
    }[] = [];

    for (const semObj of initialCurriculum.semesters) {
      if (subjectSemFilter !== 'all' && semObj.semester !== subjectSemFilter) {
        continue;
      }

      for (const subj of semObj.subjects) {
        if (!subj.isIncludedInGPA) continue;

        let sum = 0;
        let count = 0;
        let topMarks = -1;
        let topStudentName: string | null = null;
        let topStudentRoll: string | null = null;

        for (const student of targetStudents) {
          const semResult = student.semesterDetails.find(
            (s) => s.semester === semObj.semester
          );
          const match = semResult?.subjects.find((x) => x.subjectId === subj.id);
          if (match && match.isValid && match.marksObtained !== null) {
            sum += match.marksObtained;
            count += 1;
            if (match.marksObtained > topMarks) {
              topMarks = match.marksObtained;
              topStudentName = student.fullName;
              topStudentRoll = student.rollNumber;
            }
          }
        }

        const avgMarks = count > 0 ? Number((sum / count).toFixed(1)) : null;
        const avgPct =
          avgMarks !== null && subj.maxMarks > 0
            ? Number(((avgMarks / subj.maxMarks) * 100).toFixed(1))
            : null;

        rows.push({
          subjectId: subj.id,
          semester: semObj.semester,
          code: subj.code,
          name: subj.name,
          maxMarks: subj.maxMarks,
          credits: subj.credits,
          entriesCount: count,
          avgMarks,
          avgPct,
          topMarks: count > 0 ? topMarks : null,
          topStudentName,
          topStudentRoll,
        });
      }
    }

    return rows;
  }, [students, subjectYearFilter, subjectSemFilter]);

  // At-risk students (< 6.50 CGPA or completed semesters without marksheets)
  const attentionStudents = useMemo(() => {
    return students
      .map((student) => {
        const docs = marksheetsByStudent.get(student.id) || [];
        const docSems = new Set(docs.map((d) => d.semesterNumber));
        const missingCompletedSems = student.semesterDetails
          .filter((s) => s.status === 'Completed' && !docSems.has(s.semester))
          .map((s) => s.semester);
        const lowCgpa = student.cgpa !== null && student.cgpa < 6.5;
        return {
          student,
          lowCgpa,
          missingCompletedSems,
        };
      })
      .filter((item) => item.lowCgpa || item.missingCompletedSems.length > 0);
  }, [students, marksheetsByStudent]);

  return (
    <div className="space-y-6 no-print">
      {/* Batch Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {batchSummaries.map((b) => (
          <div
            key={b.year}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{b.year} Batch</h3>
                <span className="text-[11px] font-mono text-slate-400">
                  Prefix {b.codeHint}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                <Users className="w-3.5 h-3.5" />
                {b.studentCount}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">
                  Batch Avg CGPA
                </span>
                <span className="text-xl font-black font-mono text-slate-900">
                  {b.avgCgpa !== null ? b.avgCgpa.toFixed(2) : 'N/A'}
                </span>
              </div>

              <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3">
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                  Top CGPA
                </span>
                <span className="text-xl font-black font-mono text-emerald-800">
                  {b.topCgpa !== null ? b.topCgpa.toFixed(2) : 'N/A'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
              <span>
                Verified Docs:{' '}
                <strong className="font-mono text-slate-900">
                  {b.verifiedDocs}/{b.docsCount}
                </strong>
              </span>
              {b.belowThreshold > 0 ? (
                <span className="text-rose-600 font-bold">
                  {b.belowThreshold} below 6.50
                </span>
              ) : (
                <span className="text-emerald-600 font-semibold">All &ge; 6.50</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Attention / At-Risk & Missing Marksheets Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-amber-50/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Academic & Compliance Attention List
              </h3>
              <p className="text-xs text-slate-500">
                Students with CGPA below 6.50 or completed semesters missing Drive marksheets
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold font-mono">
            {attentionStudents.length}
          </span>
        </div>

        {attentionStudents.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            All students are above 6.50 CGPA and have uploaded marksheets for completed semesters.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {attentionStudents.map(({ student, lowCgpa, missingCompletedSems }) => (
              <div
                key={student.id}
                className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-xs text-slate-900">
                      {student.rollNumber}
                    </span>
                    <span className="font-bold text-sm text-slate-900">
                      {student.fullName}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                      {student.yearCategory}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    {lowCgpa && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                        CGPA {student.cgpa?.toFixed(2)} (&lt; 6.50)
                      </span>
                    )}
                    {missingCompletedSems.length > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                        Missing Drive Marksheet: Sem {missingCompletedSems.join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onViewStudentMarks(student)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-csda-50 hover:bg-csda-100 text-csda-700 border border-csda-200 text-xs font-bold self-start sm:self-center"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Marks</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Subject-wise Averages & Top Scorers */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-csda-600" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Subject-Wise Averages & Top Scorers
              </h3>
              <p className="text-xs text-slate-500">
                Department averages across the 26 official GPA-eligible CSDA courses
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {(['all', '1st Year', '2nd Year', '3rd Year'] as AnalyticsYearFilter[]).map(
              (yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSubjectYearFilter(yr)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    subjectYearFilter === yr
                      ? 'bg-csda-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {yr === 'all' ? 'All Years' : yr}
                </button>
              )
            )}

            <select
              value={subjectSemFilter}
              onChange={(e) =>
                setSubjectSemFilter(
                  e.target.value === 'all' ? 'all' : Number(e.target.value)
                )
              }
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 bg-white"
            >
              <option value="all">All Semesters (1-6)</option>
              {[1, 2, 3, 4, 5, 6].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-700 uppercase font-extrabold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-center">Sem</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-3 py-3 text-center">Max</th>
                <th className="px-3 py-3 text-center">Entries</th>
                <th className="px-4 py-3 text-center">Avg Marks</th>
                <th className="px-4 py-3 text-center">Avg %</th>
                <th className="px-4 py-3">Top Scorer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subjectStats.map((row) => (
                <tr key={row.subjectId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-center font-bold text-slate-700">
                    Sem {row.semester}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-csda-500 shrink-0" />
                      <div>
                        <div className="font-bold text-slate-900">{row.name}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {row.code} • {row.credits} Cr
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center font-mono text-slate-600">
                    {row.maxMarks}
                  </td>
                  <td className="px-3 py-3 text-center font-mono font-bold text-slate-700">
                    {row.entriesCount}
                  </td>
                  <td className="px-4 py-3 text-center font-mono font-bold text-slate-900">
                    {row.avgMarks !== null ? `${row.avgMarks}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-center font-mono">
                    {row.avgPct !== null ? (
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold ${
                          row.avgPct >= 80
                            ? 'bg-emerald-50 text-emerald-700'
                            : row.avgPct >= 65
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {row.avgPct.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.topMarks !== null && row.topStudentName ? (
                      <div className="flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="font-bold text-slate-800">
                          {row.topStudentName}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          ({row.topStudentRoll})
                        </span>
                        <span className="ml-1 font-mono font-black text-emerald-700">
                          {row.topMarks}/{row.maxMarks}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
