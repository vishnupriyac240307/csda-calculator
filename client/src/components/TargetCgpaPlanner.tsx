import React, { useMemo, useState } from 'react';
import type { OverallAcademicSummary } from '../types';
import { calculateTargetCgpaPlan } from '../utils/classification';
import { Target, CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';

interface TargetCgpaPlannerProps {
  summary: OverallAcademicSummary | null;
}

const PRESET_TARGETS = [7.5, 8.0, 8.5, 9.0, 9.5];

export const TargetCgpaPlanner: React.FC<TargetCgpaPlannerProps> = ({ summary }) => {
  const [targetInput, setTargetInput] = useState<string>('9.0');

  const parsedTarget = Number.parseFloat(targetInput);

  const plan = useMemo(() => {
    if (!summary) return null;
    return calculateTargetCgpaPlan(parsedTarget, summary);
  }, [parsedTarget, summary]);

  if (!summary) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-csda-700 mb-1">
            <Target className="w-4 h-4 text-csda-600" />
            <span>Target CGPA Planner</span>
          </div>
          <h3 className="text-base font-bold text-slate-900">
            See what average SGPA you need next
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Based on {summary.completedCredits}/{summary.totalEligibleCredits} eligible credits completed
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="target-cgpa-input" className="text-xs font-semibold text-slate-600">
            Target:
          </label>
          <input
            id="target-cgpa-input"
            type="number"
            min="4"
            max="10"
            step="0.05"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            className="w-24 px-3 py-1.5 rounded-xl border border-slate-300 text-sm font-bold font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
          />
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
          Presets:
        </span>
        {PRESET_TARGETS.map((val) => {
          const active = Math.abs(parsedTarget - val) < 0.001;
          return (
            <button
              key={val}
              type="button"
              onClick={() => setTargetInput(val.toFixed(1))}
              className={`px-3 py-1 rounded-lg text-xs font-bold font-mono transition-all ${
                active
                  ? 'bg-csda-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {val.toFixed(1)}
            </button>
          );
        })}
      </div>

      {/* Result Banner */}
      {plan && (
        <div
          className={`rounded-xl p-4 border ${
            plan.status === 'invalid'
              ? 'bg-slate-50 border-slate-200 text-slate-700'
              : plan.status === 'unreachable'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : plan.status === 'achieved' || plan.status === 'guaranteed'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-blue-50/70 border-blue-200 text-slate-900'
          }`}
        >
          {plan.status === 'invalid' && (
            <p className="text-xs font-medium text-slate-600">
              Enter a valid target CGPA between 0.01 and 10.00 to calculate your path.
            </p>
          )}

          {plan.status === 'achieved' && (
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-900">
                  Target Achieved! ({summary.displayCgpa} / 10.00)
                </p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  All {plan.totalEligibleCredits} eligible credits are complete and meet your target of{' '}
                  {plan.targetCgpa.toFixed(2)}.
                </p>
              </div>
            </div>
          )}

          {plan.status === 'guaranteed' && (
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-900">
                  Already Guaranteed!
                </p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Your accumulated weighted points already secure at least{' '}
                  {plan.targetCgpa.toFixed(2)} CGPA. Maximum achievable CGPA is{' '}
                  <span className="font-mono font-bold">{plan.maxPossibleCgpa.toFixed(2)}</span>.
                </p>
              </div>
            </div>
          )}

          {plan.status === 'achievable' && plan.requiredAvgSgpa !== null && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-600 block">
                    Required Avg SGPA ({plan.remainingCredits} remaining credits)
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-black font-mono text-csda-700">
                      {plan.requiredAvgSgpa.toFixed(2)}
                    </span>
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      ~{plan.requiredApproxPercentage?.toFixed(1)}% avg
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-semibold text-slate-500 block">
                    Max Possible CGPA
                  </span>
                  <span className="text-sm font-bold font-mono text-slate-800">
                    {plan.maxPossibleCgpa.toFixed(2)} / 10.00
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-600">
                Maintain an average SGPA of{' '}
                <span className="font-bold text-slate-900">{plan.requiredAvgSgpa.toFixed(2)}</span> across your
                remaining {plan.remainingSemestersCount}{' '}
                {plan.remainingSemestersCount === 1 ? 'semester' : 'semesters'} to finish with{' '}
                <span className="font-bold text-slate-900">{plan.targetCgpa.toFixed(2)}</span> CGPA.
              </p>

              {/* Practical Exam Marks Breakdown */}
              {plan.requiredApproxPercentage !== null && (
                <div className="pt-2.5 border-t border-blue-200/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                    Concrete Marks Target per Subject Type
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white border border-slate-200 px-2 py-2">
                      <span className="block text-[10px] text-slate-500 font-semibold">
                        100-Mark Paper
                      </span>
                      <span className="text-xs sm:text-sm font-black font-mono text-csda-700">
                        ~{Math.min(100, Math.ceil(plan.requiredApproxPercentage))} / 100
                      </span>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 px-2 py-2">
                      <span className="block text-[10px] text-slate-500 font-semibold">
                        75-Mark Lab
                      </span>
                      <span className="text-xs sm:text-sm font-black font-mono text-csda-700">
                        ~{Math.min(75, Math.ceil(plan.requiredApproxPercentage * 0.75))} / 75
                      </span>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 px-2 py-2">
                      <span className="block text-[10px] text-slate-500 font-semibold">
                        50-Mark Paper
                      </span>
                      <span className="text-xs sm:text-sm font-black font-mono text-csda-700">
                        ~{Math.min(50, Math.ceil(plan.requiredApproxPercentage * 0.5))} / 50
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {plan.status === 'unreachable' && (
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-rose-900">
                  Target Exceeds 10.00 Ceiling
                </p>
                <p className="text-xs text-rose-700 mt-0.5">
                  Reaching {plan.targetCgpa.toFixed(2)} would require{' '}
                  {plan.requiredAvgSgpa !== null ? `${plan.requiredAvgSgpa.toFixed(2)} SGPA` : 'more credits'}. Your
                  highest possible graduation CGPA is{' '}
                  <span className="font-mono font-bold">{plan.maxPossibleCgpa.toFixed(2)}</span>.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
