import React, { useMemo } from 'react';
import type {
  AdminStudentMarksheet,
  StudentAdminData,
  StudentYearCategory,
} from '../types';
import {
  AlertTriangle,
  Users,
  Eye,
} from 'lucide-react';

interface AdminAnalyticsTabProps {
  students: StudentAdminData[];
  allMarksheets: AdminStudentMarksheet[];
  onViewStudentMarks: (student: StudentAdminData) => void;
}

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({
  students,
  allMarksheets,
  onViewStudentMarks,
}) => {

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
    </div>
  );
};
