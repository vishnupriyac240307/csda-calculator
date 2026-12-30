import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  ShieldCheck,
  Sparkles,
  Target
} from 'lucide-react';
import type { OverallAcademicSummary, SemesterCalculationResult } from '../types';
import { computeArrearsAndRoadmap } from '../utils/semesterMomentum';

interface ArrearAndRoadmapCardProps {
  summary: OverallAcademicSummary;
  semesters: SemesterCalculationResult[];
}

export const ArrearAndRoadmapCard: React.FC<ArrearAndRoadmapCardProps> = ({
  summary,
  semesters
}) => {
  const data = useMemo(() => computeArrearsAndRoadmap(summary, semesters), [summary, semesters]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm card-hover-lift space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Active Arrear (RA) & Credits-at-Risk Tracker */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                  data.arrears.length > 0
                    ? 'bg-rose-50 text-rose-600 border-rose-200'
                    : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                }`}
              >
                {data.arrears.length > 0 ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Active Arrear (RA) Tracker
                </h2>
                <p className="text-xs text-slate-500">
                  Subjects scoring below 40% passing minimum
                </p>
              </div>
            </div>

            {data.arrears.length > 0 ? (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0 font-mono">
                {data.arrears.length} RA • {data.totalCreditsAtRisk} Cr Risk
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                0 Active RA
              </span>
            )}
          </div>

          {data.arrears.length === 0 ? (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 flex items-center gap-3 text-xs text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">Zero Active Arrears Across All Entered Semesters</p>
                <p className="text-emerald-700 mt-0.5">
                  Every entered eligible course meets the 40% passing threshold for placement eligibility.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.arrears.map((item) => (
                <div
                  key={`${item.semester}-${item.subjectId}`}
                  className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono">
                      <span className="font-bold text-rose-800 bg-white px-1.5 py-0.5 rounded border border-rose-200">
                        Sem {item.semester}
                      </span>
                      <span className="font-bold text-rose-700">
                        {item.marksObtained}/{item.maxMarks} ({item.percentage}%)
                      </span>
                      <span className="text-rose-600">• {item.credits} Cr</span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 truncate mt-1">{item.name}</p>
                  </div>

                  <Link
                    to={`/semesters?sem=${item.semester}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shrink-0 btn-hover-slide"
                  >
                    <span>Simulate</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Remaining-Semester Score Roadmap */}
        <div className="space-y-3 lg:border-l lg:border-slate-100 lg:pl-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-csda-50 text-csda-700 border border-csda-200 flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Next-Semester Score Roadmap
                </h2>
                <p className="text-xs text-slate-500">
                  Exact SGPA needed across remaining credits
                </p>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-csda-50 text-csda-800 border border-csda-200 shrink-0">
              {data.remainingCredits} Cr Left
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {data.milestones.map((m) => (
              <div
                key={m.targetCgpa}
                className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                  m.status === 'achieved'
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : m.status === 'reachable'
                    ? 'bg-slate-50/80 border-slate-200'
                    : 'bg-amber-50/60 border-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                    {m.targetCgpa >= 9 ? (
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Target className="w-3.5 h-3.5 text-csda-600" />
                    )}
                    <span>{m.label}</span>
                  </span>
                </div>

                {m.status === 'achieved' ? (
                  <p className="text-xs font-extrabold text-emerald-700">
                    Target Secured ✓
                  </p>
                ) : m.status === 'reachable' && m.requiredRemainingSgpa !== null ? (
                  <div>
                    <p className="text-lg font-black font-mono text-csda-800 leading-tight">
                      {m.requiredRemainingSgpa.toFixed(2)} SGPA
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      ~{m.approxPercentage}% avg across {data.remainingSemestersCount} remaining{' '}
                      {data.remainingSemestersCount === 1 ? 'sem' : 'sems'}
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-bold text-amber-800">
                      Exceeds 10.00 SGPA cap
                    </p>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      Requires improving existing marks via re-appear.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
