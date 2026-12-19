import React from 'react';
import { OverallAcademicSummary, StudentBatchStats } from '../types';
import { Trophy, Medal, Award, Sparkles, CheckCircle2, HardDrive } from 'lucide-react';

interface BatchRankBadgesProps {
  batchStats: StudentBatchStats | null;
  summary: OverallAcademicSummary | null;
}

export const BatchRankBadges: React.FC<BatchRankBadgesProps> = ({ batchStats, summary }) => {
  if (!batchStats && !summary) return null;

  const cgpa = summary?.cgpa ?? batchStats?.myCgpa ?? null;
  const completedSems = summary?.completedSemestersCount ?? batchStats?.completedSemestersCount ?? 0;
  const rank = batchStats?.myRank ?? null;
  const rankedTotal = batchStats?.rankedStudentsCount ?? 0;
  const batchYear = batchStats?.batchYear && batchStats.batchYear !== 'Other' ? batchStats.batchYear : 'KPRCSDA';
  const uploadedDocs = batchStats?.uploadedMarksheetsCount ?? 0;

  const badges: {
    id: string;
    title: string;
    subtitle: string;
    earned: boolean;
    tone: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'kpr-rank',
      title:
        rank === 1
          ? `KPR ${batchYear} Topper (#1)`
          : rank !== null && rank <= 3
          ? `KPR ${batchYear} Top 3 (#${rank})`
          : rank !== null
          ? `KPR ${batchYear} Rank #${rank}`
          : `${batchYear} Batch Pending`,
      subtitle:
        rank !== null
          ? `Ranked #${rank} of ${rankedTotal} in your KPRCAS batch`
          : 'Enter semester marks to unlock your batch rank',
      earned: rank !== null,
      tone:
        rank === 1
          ? 'bg-amber-50 border-amber-300 text-amber-900'
          : rank !== null && rank <= 3
          ? 'bg-sky-50 border-sky-300 text-sky-900'
          : 'bg-csda-50 border-csda-200 text-csda-900',
      icon: rank === 1 ? <Trophy className="w-5 h-5 text-amber-600" /> : <Medal className="w-5 h-5 text-csda-600" />
    },
    {
      id: 'gpa-tier',
      title:
        cgpa !== null && cgpa >= 9.0
          ? 'KPR 9.0+ Elite Scholar'
          : cgpa !== null && cgpa >= 8.0
          ? 'First Class Distinction'
          : cgpa !== null && cgpa >= 6.5
          ? 'First Class Standing'
          : 'Distinction Tracker',
      subtitle:
        cgpa !== null
          ? `Current CGPA: ${cgpa.toFixed(2)} / 10.00`
          : 'Reach 8.0+ CGPA for Distinction badge',
      earned: cgpa !== null && cgpa >= 6.5,
      tone: 'bg-emerald-50 border-emerald-200 text-emerald-900',
      icon: <Sparkles className="w-5 h-5 text-emerald-600" />
    },
    {
      id: 'semesters',
      title: completedSems >= 6 ? 'All 6 Semesters Completed' : `${completedSems}/6 Semesters Logged`,
      subtitle:
        completedSems >= 6
          ? 'Full CSDA degree marks recorded'
          : `Complete ${6 - completedSems} more semester(s)`,
      earned: completedSems > 0,
      tone: 'bg-indigo-50 border-indigo-200 text-indigo-900',
      icon: <CheckCircle2 className="w-5 h-5 text-indigo-600" />
    },
    {
      id: 'drive',
      title: uploadedDocs >= 6 ? 'Verified Drive Complete' : `Marksheet Drive (${uploadedDocs}/6)`,
      subtitle:
        uploadedDocs > 0
          ? `${uploadedDocs} semester marksheet(s) stored in Drive`
          : 'Upload marksheets in Marksheet Drive',
      earned: uploadedDocs > 0,
      tone: 'bg-purple-50 border-purple-200 text-purple-900',
      icon: <HardDrive className="w-5 h-5 text-purple-600" />
    }
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <span>Batch-Synced KPR Rank Badges ({batchYear})</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Live standing synced automatically with your KPRCAS {batchYear} batch
          </p>
        </div>

        {batchStats && batchStats.batchTopCgpa !== null && (
          <div className="flex items-center gap-3 text-xs font-mono bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200">
            <span>
              Batch Avg: <strong className="text-slate-900">{batchStats.batchAverageCgpa?.toFixed(2)}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Batch Top: <strong className="text-emerald-700">{batchStats.batchTopCgpa?.toFixed(2)}</strong>
            </span>
            {batchStats.percentile !== null && (
              <>
                <span className="text-slate-300">|</span>
                <span className="font-bold text-csda-700">Top {100 - batchStats.percentile + 1}%</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {badges.map((b) => (
          <div
            key={b.id}
            className={`rounded-xl border p-4 flex items-start gap-3 transition-all ${
              b.earned ? b.tone : 'bg-slate-50 border-slate-200 text-slate-500 opacity-75'
            }`}
          >
            <div className="p-2 rounded-lg bg-white/80 border border-black/5 flex-shrink-0">
              {b.icon}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold leading-snug">{b.title}</p>
              <p className="text-[11px] opacity-80 mt-0.5 leading-snug">{b.subtitle}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
