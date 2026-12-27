import React, { useMemo } from 'react';
import { Award, Crown, Layers, Trophy } from 'lucide-react';
import type { StudentAdminData } from '../types';
import type { CohortConfig } from '../utils/yearCategory';
import { computeBatchComparison } from '../utils/adminAnalytics';

interface AdminBatchComparisonCardProps {
  students: StudentAdminData[];
  cohort: CohortConfig;
  activeYearFilter: string;
  onSelectYear: (year: '1st Year' | '2nd Year' | '3rd Year') => void;
  onOpenMeritCertificate: (student: StudentAdminData) => void;
}

export const AdminBatchComparisonCard: React.FC<AdminBatchComparisonCardProps> = ({
  students,
  cohort,
  activeYearFilter,
  onSelectYear,
  onOpenMeritCertificate
}) => {
  const comparison = useMemo(
    () =>
      computeBatchComparison(students, {
        first: cohort.firstYearPrefix,
        second: cohort.secondYearPrefix,
        third: cohort.thirdYearPrefix
      }),
    [students, cohort]
  );

  if (students.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm no-print space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center flex-shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-800">
              Year-Wise Batch Comparison
            </h2>
            <p className="text-[11px] text-slate-500">
              Side-by-side cohort benchmarks across 1st, 2nd &amp; 3rd Year CSDA batches
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono font-semibold text-slate-400">
          Intake {cohort.academicYearLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {comparison.map((row) => {
          const isSelected = activeYearFilter === row.yearCategory;
          const topperStudent = row.topperId
            ? students.find((s) => s.id === row.topperId) ?? null
            : null;

          return (
            <div
              key={row.yearCategory}
              className={`rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'border-csda-400 bg-csda-50/40 shadow-xs'
                  : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectYear(row.yearCategory)}
                    className="inline-flex items-center gap-1.5 text-left group"
                    title={`Filter table to ${row.yearCategory}`}
                  >
                    <span className="text-sm font-extrabold text-slate-900 group-hover:text-csda-700">
                      {row.yearCategory}
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                      {row.prefixHint}
                    </span>
                  </button>

                  {row.isLeadingAverage && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black">
                      <Crown className="w-3 h-3 text-amber-600" />
                      <span>Top Avg</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-white rounded-lg border border-slate-200/80 p-2.5">
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      Avg CGPA
                    </span>
                    <span className="text-base font-black font-mono text-csda-800">
                      {row.averageCgpa !== null ? row.averageCgpa.toFixed(2) : '--'}
                    </span>
                  </div>
                  <div className="border-x border-slate-100">
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      9.0+ Dist.
                    </span>
                    <span className="text-base font-black font-mono text-emerald-700">
                      {row.distinctionCount}
                      <span className="text-[10px] text-slate-400 font-semibold ml-0.5">
                        ({row.distinctionRate}%)
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      Students
                    </span>
                    <span className="text-base font-black font-mono text-slate-800">
                      {row.rankedStudents}
                      <span className="text-[10px] text-slate-400 font-semibold">
                        /{row.totalStudents}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Syllabus Completion Progress */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-500 font-semibold">Curriculum Completion</span>
                    <span className="font-mono font-bold text-slate-700">{row.completionRate}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-csda-600 transition-all duration-300"
                      style={{ width: `${row.completionRate}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Batch Topper Footer + Merit Certificate Shortcut */}
              <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                {topperStudent && row.topCgpa !== null ? (
                  <>
                    <div className="min-w-0 flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{row.topperName}</p>
                        <p className="text-[10px] font-mono text-slate-500">
                          {row.topperRollNumber} • {row.topCgpa.toFixed(2)} CGPA
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenMeritCertificate(topperStudent)}
                      title={`Generate Merit Certificate for ${topperStudent.fullName}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold shrink-0 transition-colors"
                    >
                      <Award className="w-3 h-3" />
                      <span>Certificate</span>
                    </button>
                  </>
                ) : (
                  <span className="text-[11px] text-slate-400 italic">
                    No ranked marks in {row.yearCategory} yet
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
