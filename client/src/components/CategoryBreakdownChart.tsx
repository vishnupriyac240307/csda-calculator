import React from 'react';
import { SemesterCalculationResult } from '../types';
import { BarChart3 } from 'lucide-react';

interface CategoryBreakdownChartProps {
  semesters: SemesterCalculationResult[];
}

interface CategoryStat {
  key: string;
  label: string;
  colorClass: string;
  badgeClass: string;
  totalSubjects: number;
  completedSubjects: number;
  marksObtained: number;
  maxMarks: number;
  weightedPoints: number;
  completedCredits: number;
}

export const CategoryBreakdownChart: React.FC<CategoryBreakdownChartProps> = ({ semesters }) => {
  const buckets: CategoryStat[] = [
    {
      key: 'core-theory',
      label: 'Core Theory',
      colorClass: 'bg-csda-600',
      badgeClass: 'bg-csda-50 text-csda-800 border-csda-200',
      totalSubjects: 0,
      completedSubjects: 0,
      marksObtained: 0,
      maxMarks: 0,
      weightedPoints: 0,
      completedCredits: 0
    },
    {
      key: 'core-lab',
      label: 'Core Practical (Labs)',
      colorClass: 'bg-indigo-600',
      badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      totalSubjects: 0,
      completedSubjects: 0,
      marksObtained: 0,
      maxMarks: 0,
      weightedPoints: 0,
      completedCredits: 0
    },
    {
      key: 'allied',
      label: 'Allied Subjects',
      colorClass: 'bg-emerald-600',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      totalSubjects: 0,
      completedSubjects: 0,
      marksObtained: 0,
      maxMarks: 0,
      weightedPoints: 0,
      completedCredits: 0
    },
    {
      key: 'skill',
      label: 'Skill Based Subjects',
      colorClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      totalSubjects: 0,
      completedSubjects: 0,
      marksObtained: 0,
      maxMarks: 0,
      weightedPoints: 0,
      completedCredits: 0
    }
  ];

  const byKey = new Map(buckets.map((b) => [b.key, b]));

  for (const sem of semesters) {
    for (const sub of sem.subjects) {
      if (!sub.isIncludedInGPA) continue;
      let targetKey = 'core-theory';
      if (sub.category === 'Core Practical') targetKey = 'core-lab';
      else if (sub.category === 'Allied Theory' || sub.category === 'Allied Practical') targetKey = 'allied';
      else if (sub.category === 'Skill Based') targetKey = 'skill';

      const stat = byKey.get(targetKey);
      if (!stat) continue;

      stat.totalSubjects += 1;
      if (sub.marksObtained !== null && sub.isValid && sub.weightedPoint !== null) {
        stat.completedSubjects += 1;
        stat.marksObtained += sub.marksObtained;
        stat.maxMarks += sub.maxMarks;
        stat.weightedPoints += sub.weightedPoint;
        stat.completedCredits += sub.credits;
      }
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-csda-600" />
            <span>Category Performance Breakdown</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Average score &amp; GPA across Core Theory, Core Labs, Allied, and Skill Based subjects
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {buckets.map((b) => {
          const pct = b.maxMarks > 0 ? (b.marksObtained / b.maxMarks) * 100 : 0;
          const avgGpa = b.completedCredits > 0 ? b.weightedPoints / b.completedCredits : null;

          return (
            <div key={b.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full font-bold border ${b.badgeClass}`}>
                    {b.label}
                  </span>
                  <span className="text-slate-500 font-medium">
                    {b.completedSubjects}/{b.totalSubjects} subjects
                  </span>
                </div>

                <div className="flex items-center gap-3 font-mono">
                  {b.maxMarks > 0 ? (
                    <>
                      <span className="text-slate-500">
                        {b.marksObtained}/{b.maxMarks}
                      </span>
                      <span className="font-bold text-slate-900">{pct.toFixed(1)}%</span>
                      {avgGpa !== null && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">
                          GP {avgGpa.toFixed(2)}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400">No marks entered</span>
                  )}
                </div>
              </div>

              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${b.colorClass}`}
                  style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
