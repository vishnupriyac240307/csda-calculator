import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type {
  MarksheetRecord,
  OverallAcademicSummary,
  SemesterCalculationResult,
} from '../types';
import {
  ShieldCheck,
  Award,
  Sparkles,
  CheckCircle2,
  BookCheck,
  FolderOpen,
  Star,
} from 'lucide-react';

interface PortfolioReadinessCardProps {
  summary: OverallAcademicSummary | null;
  semesters: SemesterCalculationResult[];
  marksheets: MarksheetRecord[];
}

export const PortfolioReadinessCard: React.FC<PortfolioReadinessCardProps> = ({
  summary,
  semesters,
  marksheets,
}) => {
  const stats = useMemo(() => {
    const completedSemNums = semesters
      .filter((s) => s.isCompleted)
      .map((s) => s.semester);
    const completedCount = completedSemNums.length;

    const marksheetMap = new Map<number, MarksheetRecord>();
    for (const m of marksheets) {
      marksheetMap.set(m.semesterNumber, m);
    }

    const verifiedCompletedCount = completedSemNums.filter(
      (sem) => marksheetMap.get(sem)?.verificationStatus === 'verified'
    ).length;

    let centuryCount = 0;
    for (const sem of semesters) {
      for (const sub of sem.subjects) {
        if (
          sub.isIncludedInGPA &&
          sub.isValid &&
          sub.marksObtained !== null &&
          sub.maxMarks > 0 &&
          Math.abs(sub.marksObtained - sub.maxMarks) < 1e-6
        ) {
          centuryCount += 1;
        }
      }
    }

    const cgpa = summary?.cgpa ?? null;
    const isDistinction = cgpa !== null && cgpa >= 7.5;
    const isHalfway = completedCount >= 3;
    const isAllCompletedVerified =
      completedCount > 0 && verifiedCompletedCount === completedCount;

    const marksPct = Math.round((completedCount / 6) * 100);
    const drivePct =
      completedCount > 0
        ? Math.round((verifiedCompletedCount / completedCount) * 100)
        : 0;

    return {
      completedCount,
      verifiedCompletedCount,
      uploadedCount: marksheets.length,
      centuryCount,
      isDistinction,
      isHalfway,
      isAllCompletedVerified,
      marksPct,
      drivePct,
    };
  }, [summary, semesters, marksheets]);

  const badges = [
    {
      id: 'century',
      title: 'Century Club',
      desc:
        stats.centuryCount > 0
          ? `${stats.centuryCount}× full marks scored`
          : 'Score 100% in any course',
      unlocked: stats.centuryCount > 0,
      icon: Star,
    },
    {
      id: 'distinction',
      title: 'Distinction Pace',
      desc: stats.isDistinction ? 'CGPA 7.50+ maintained' : 'Reach 7.50+ CGPA',
      unlocked: stats.isDistinction,
      icon: Award,
    },
    {
      id: 'halfway',
      title: 'Halfway Milestone',
      desc:
        stats.isHalfway
          ? `${stats.completedCount}/6 semesters done`
          : 'Complete 3+ semesters',
      unlocked: stats.isHalfway,
      icon: BookCheck,
    },
    {
      id: 'verified',
      title: '100% Drive Verified',
      desc: stats.isAllCompletedVerified
        ? 'All completed sems verified'
        : 'Verify completed docs in Drive',
      unlocked: stats.isAllCompletedVerified,
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 mb-1">
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>Portfolio Readiness &amp; Milestones</span>
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Degree completion &amp; verification progress
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Track completed semesters alongside Admin-verified marksheet documents
          </p>
        </div>

        <Link
          to="/drive"
          className="inline-flex items-center gap-1 text-xs font-semibold text-csda-600 hover:text-csda-800 whitespace-nowrap"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Drive</span>
        </Link>
      </div>

      {/* Two Readiness Progress Bars */}
      <div className="space-y-3.5">
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-slate-700">Academic Marks Completed</span>
            <span className="font-mono font-bold text-csda-700">
              {stats.completedCount} / 6 Semesters ({stats.marksPct}%)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-csda-600 to-sky-500 transition-all duration-500"
              style={{ width: `${stats.marksPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-slate-700">
              Completed Sem Marksheets Verified
            </span>
            <span className="font-mono font-bold text-teal-700">
              {stats.verifiedCompletedCount} / {stats.completedCount} Verified ({stats.uploadedCount}/6 uploaded)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 transition-all duration-500"
              style={{ width: `${stats.drivePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        {badges.map((b) => {
          const IconComp = b.icon;
          return (
            <div
              key={b.id}
              className={`rounded-xl border px-3 py-2.5 flex items-center gap-2.5 transition-colors ${
                b.unlocked
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-slate-50 border-slate-200 opacity-70'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  b.unlocked
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                <IconComp className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <p className="text-xs font-bold text-slate-900 truncate">{b.title}</p>
                  {b.unlocked && (
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 truncate">{b.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
