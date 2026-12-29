import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, TrendingUp, BookOpen } from 'lucide-react';
import type { StudentAdminData } from '../types';
import { computeBatchAnalytics, computeSubjectDifficultyStats } from '../utils/adminAnalytics';

interface AdminBatchAnalyticsChartProps {
  students: StudentAdminData[];
  scopeLabel: string;
}

export const AdminBatchAnalyticsChart: React.FC<AdminBatchAnalyticsChartProps> = ({
  students,
  scopeLabel
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedSubjectSem, setSelectedSubjectSem] = useState<number>(1);
  const [showSubjectBreakdown, setShowSubjectBreakdown] = useState(false);

  const analytics = useMemo(() => computeBatchAnalytics(students), [students]);
  const subjectStats = useMemo(
    () => computeSubjectDifficultyStats(students, selectedSubjectSem),
    [students, selectedSubjectSem]
  );

  if (students.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm no-print space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-8 h-8 rounded-xl bg-csda-50 border border-csda-200 text-csda-700 flex items-center justify-center flex-shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-800">
              {scopeLabel} CGPA Distribution &amp; Semester Trend
            </h2>
            <p className="text-[11px] text-slate-500">
              Across {analytics.totalStudents} student{analytics.totalStudents === 1 ? '' : 's'} ({analytics.rankedStudents} with entered marks)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {analytics.arrearStudentsCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{analytics.arrearStudentsCount} with RA (&lt; 40%)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>0 RA Across Batch</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            <span>{collapsed ? 'Show Charts' : 'Hide Charts'}</span>
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
          {/* Left: CGPA Band Distribution */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">CGPA Band Distribution</span>
              <span className="text-slate-400 font-mono">% of {scopeLabel}</span>
            </div>

            <div className="space-y-2.5">
              {analytics.bands.map((band) => (
                <div key={band.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${band.badgeClass}`}
                      >
                        {band.label}
                      </span>
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        {band.rangeLabel}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-slate-700 text-xs">
                      {band.count} <span className="text-slate-400 font-normal">({band.percentage}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${band.barClass}`}
                      style={{ width: `${band.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Semester 1-6 Class Average SGPA Progression */}
          <div className="space-y-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-csda-600" />
                <span>Semester 1–6 Class Average SGPA</span>
              </span>
              <span className="text-slate-400 font-mono">Scale 0 – 10</span>
            </div>

            <div className="grid grid-cols-6 gap-2.5 sm:gap-4 items-end h-44 border-b border-slate-200 px-1 pt-6 pb-1">
              {analytics.semesterAverages.map((item) => {
                const heightPct =
                  item.avgSgpa !== null ? Math.max(8, (item.avgSgpa / 10) * 100) : 4;
                return (
                  <div
                    key={item.semester}
                    className="flex flex-col items-center justify-end h-full group"
                    title={
                      item.avgSgpa !== null
                        ? `Sem ${item.semester}: Avg SGPA ${item.avgSgpa.toFixed(2)} (${item.avgPercentage?.toFixed(1) ?? '--'}%) across ${item.studentCount} student(s)`
                        : `Sem ${item.semester}: No data yet`
                    }
                  >
                    <span
                      className={`text-[11px] font-mono font-bold mb-1 ${
                        item.avgSgpa !== null ? 'text-slate-800' : 'text-slate-300'
                      }`}
                    >
                      {item.avgSgpa !== null ? item.avgSgpa.toFixed(2) : '—'}
                    </span>

                    <div className="w-full max-w-[40px] flex-1 flex items-end justify-center">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${
                          item.avgSgpa !== null
                            ? 'bg-gradient-to-t from-csda-700 to-sky-400 group-hover:from-csda-800 group-hover:to-sky-500'
                            : 'bg-slate-100 border border-dashed border-slate-300'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-6 gap-2.5 sm:gap-4 px-1 text-center">
              {analytics.semesterAverages.map((item) => (
                <div key={item.semester} className="leading-tight">
                  <span className="text-[11px] font-bold text-slate-700 block">
                    Sem {item.semester}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {item.studentCount > 0 ? `n=${item.studentCount}` : '0'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!collapsed && (
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSubjectBreakdown((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 hover:text-csda-700 transition-colors self-start"
            >
              <BookOpen className="w-3.5 h-3.5 text-csda-600" />
              <span>Subject Difficulty &amp; Pass-Rate Analyzer</span>
              {showSubjectBreakdown ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showSubjectBreakdown && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {[1, 2, 3, 4, 5, 6].map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setSelectedSubjectSem(sem)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      selectedSubjectSem === sem
                        ? 'bg-csda-600 text-white border-csda-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Sem {sem}
                  </button>
                ))}
              </div>
            )}
          </div>

          {showSubjectBreakdown && (
            subjectStats.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">
                No entered subject marks for Semester {selectedSubjectSem} in {scopeLabel}.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {subjectStats.map((sub, idx) => (
                  <div
                    key={sub.subjectId}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                        {sub.code} • Max {sub.maxMarks}
                      </span>
                      {idx === 0 && subjectStats.length > 1 ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                          Lowest Avg
                        </span>
                      ) : sub.arrearCount === 0 ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          100% Pass
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          {sub.arrearCount} RA
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                      {sub.name}
                    </p>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-slate-500">
                          Avg: <strong className="text-slate-800">{sub.avgMarks}</strong> ({sub.avgPercentage}%)
                        </span>
                        <span className="text-emerald-700 font-bold">
                          Top: {sub.highestMarks}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            sub.passRate < 80
                              ? 'bg-rose-500'
                              : sub.avgPercentage >= 75
                              ? 'bg-emerald-500'
                              : 'bg-csda-600'
                          }`}
                          style={{ width: `${Math.min(100, sub.avgPercentage)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>Pass Rate: {sub.passRate}%</span>
                        <span className="font-mono">n={sub.attemptCount}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
