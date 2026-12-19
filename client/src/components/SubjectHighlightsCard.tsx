import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { SemesterCalculationResult } from '../types';
import { Trophy, AlertCircle, ArrowUpRight } from 'lucide-react';

interface SubjectHighlightsCardProps {
  semesters: SemesterCalculationResult[];
}

interface RankedSubject {
  subjectId: string;
  semester: number;
  code: string;
  name: string;
  marksObtained: number;
  maxMarks: number;
  credits: number;
  percentage: number;
}

export const SubjectHighlightsCard: React.FC<SubjectHighlightsCardProps> = ({ semesters }) => {
  const { strongest, focusSubjects, totalEntered } = useMemo(() => {
    const items: RankedSubject[] = [];

    for (const sem of semesters) {
      for (const subj of sem.subjects) {
        if (
          subj.isIncludedInGPA &&
          subj.isValid &&
          subj.marksObtained !== null &&
          subj.maxMarks > 0
        ) {
          items.push({
            subjectId: subj.subjectId,
            semester: sem.semester,
            code: subj.code,
            name: subj.name,
            marksObtained: subj.marksObtained,
            maxMarks: subj.maxMarks,
            credits: subj.credits,
            percentage: Number(((subj.marksObtained / subj.maxMarks) * 100).toFixed(1)),
          });
        }
      }
    }

    const sortedDesc = [...items].sort((a, b) => b.percentage - a.percentage);
    const strongestList = sortedDesc.slice(0, 3);
    const strongestIds = new Set(strongestList.map((s) => s.subjectId));

    const sortedAsc = [...items]
      .filter((s) => items.length <= 3 || !strongestIds.has(s.subjectId))
      .sort((a, b) => a.percentage - b.percentage);

    return {
      strongest: strongestList,
      focusSubjects: sortedAsc.slice(0, 3),
      totalEntered: items.length,
    };
  }, [semesters]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 mb-1">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>Strongest & Focus Subjects</span>
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Subject-level performance highlights
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {totalEntered > 0
              ? `Analyzed across ${totalEntered} entered GPA-eligible subjects`
              : 'Enter semester marks to unlock subject insights'}
          </p>
        </div>

        <Link
          to="/semesters"
          className="inline-flex items-center gap-1 text-xs font-semibold text-csda-600 hover:text-csda-800 whitespace-nowrap"
        >
          <span>Edit Marks</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {totalEntered === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-xs font-medium text-slate-500">
            No subject marks entered yet. Add your semester scores to see your top strengths and areas for focus.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Strongest */}
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
              <Trophy className="w-3.5 h-3.5 text-emerald-600" />
              <span>Top Scoring</span>
            </div>
            <div className="space-y-2">
              {strongest.map((item) => (
                <div
                  key={item.subjectId}
                  className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-emerald-100"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{item.name}</p>
                    <p className="text-[10px] text-slate-500">
                      Sem {item.semester} · {item.marksObtained}/{item.maxMarks} ({item.credits} Cr)
                    </p>
                  </div>
                  <span className="text-xs font-black font-mono text-emerald-700 shrink-0">
                    {item.percentage.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Focus */}
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>Needs Focus</span>
            </div>
            <div className="space-y-2">
              {focusSubjects.map((item) => (
                <div
                  key={item.subjectId}
                  className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-amber-100"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{item.name}</p>
                    <p className="text-[10px] text-slate-500">
                      Sem {item.semester} · {item.marksObtained}/{item.maxMarks} ({item.credits} Cr)
                    </p>
                  </div>
                  <span className="text-xs font-black font-mono text-amber-700 shrink-0">
                    {item.percentage.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
