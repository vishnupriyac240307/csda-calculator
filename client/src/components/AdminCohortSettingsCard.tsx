import React, { useEffect, useState } from 'react';
import { cohortService } from '../services/cohortService';
import {
  buildCohortFromIntakeYear,
  CohortConfig,
  getActiveCohortConfig,
} from '../utils/yearCategory';
import {
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowUpRight,
  Save,
} from 'lucide-react';

export const AdminCohortSettingsCard: React.FC = () => {
  const [cohort, setCohort] = useState<CohortConfig>(getActiveCohortConfig());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const cfg = await cohortService.fetchCohortConfig();
        if (active) setCohort(cfg);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleRolloverNextYear = () => {
    const currentFirst = Number.parseInt(cohort.firstYearPrefix, 10);
    if (!Number.isFinite(currentFirst) || currentFirst >= 98) {
      setErrorMsg('Cannot auto-advance from the current prefix. Edit manually.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setCohort(buildCohortFromIntakeYear(currentFirst + 1));
  };

  const handleIntakeYearChange = (val: string) => {
    const digitsOnly = val.replace(/\D/g, '').slice(0, 2);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (digitsOnly.length === 2) {
      setCohort(buildCohortFromIntakeYear(Number.parseInt(digitsOnly, 10)));
    } else {
      setCohort((prev) => ({ ...prev, firstYearPrefix: digitsOnly }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      const saved = await cohortService.updateCohortConfig(cohort);
      setCohort(saved);
      setSuccessMsg(
        `Saved! Active batches (${saved.academicYearLabel}): 1st Yr = ${saved.firstYearPrefix}CSD, 2nd Yr = ${saved.secondYearPrefix}CSD, 3rd Yr = ${saved.thirdYearPrefix}CSD.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save cohort configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-amber-600" />
            <span>Academic Year & Admission Batch Rollover</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure the active roll-number prefixes mapped to 1st, 2nd, and 3rd Year students
          </p>
        </div>

        <button
          type="button"
          onClick={handleRolloverNextYear}
          disabled={loading || saving}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 self-start sm:self-center"
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
          <span>Advance to Next Intake (+1 Yr)</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="p-6 space-y-5">
        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="cohort-academic-label"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Academic Year Label
            </label>
            <input
              id="cohort-academic-label"
              type="text"
              value={cohort.academicYearLabel}
              onChange={(e) =>
                setCohort((prev) => ({ ...prev, academicYearLabel: e.target.value }))
              }
              placeholder="2026-27"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500"
            />
          </div>

          <div>
            <label
              htmlFor="cohort-first-year"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              1st Year Prefix (Intake)
            </label>
            <div className="flex items-center">
              <input
                id="cohort-first-year"
                type="text"
                maxLength={2}
                value={cohort.firstYearPrefix}
                onChange={(e) => handleIntakeYearChange(e.target.value)}
                className="w-full px-3 py-2 rounded-l-lg border border-slate-300 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500"
              />
              <span className="px-3 py-2 rounded-r-lg border border-l-0 border-slate-300 bg-slate-100 text-xs font-mono font-bold text-slate-600">
                CSD
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="cohort-second-year"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              2nd Year Prefix
            </label>
            <div className="flex items-center">
              <input
                id="cohort-second-year"
                type="text"
                maxLength={2}
                value={cohort.secondYearPrefix}
                onChange={(e) =>
                  setCohort((prev) => ({
                    ...prev,
                    secondYearPrefix: e.target.value.replace(/\D/g, '').slice(0, 2),
                  }))
                }
                className="w-full px-3 py-2 rounded-l-lg border border-slate-300 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500"
              />
              <span className="px-3 py-2 rounded-r-lg border border-l-0 border-slate-300 bg-slate-100 text-xs font-mono font-bold text-slate-600">
                CSD
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="cohort-third-year"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              3rd Year Prefix
            </label>
            <div className="flex items-center">
              <input
                id="cohort-third-year"
                type="text"
                maxLength={2}
                value={cohort.thirdYearPrefix}
                onChange={(e) =>
                  setCohort((prev) => ({
                    ...prev,
                    thirdYearPrefix: e.target.value.replace(/\D/g, '').slice(0, 2),
                  }))
                }
                className="w-full px-3 py-2 rounded-l-lg border border-slate-300 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500"
              />
              <span className="px-3 py-2 rounded-r-lg border border-l-0 border-slate-300 bg-slate-100 text-xs font-mono font-bold text-slate-600">
                CSD
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Student signups and year filters will immediately use{' '}
            <span className="font-mono font-bold text-slate-700">
              {cohort.thirdYearPrefix}CSD / {cohort.secondYearPrefix}CSD / {cohort.firstYearPrefix}CSD
            </span>
            . Click Save after previewing a rollover.
          </p>

          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 self-start sm:self-center"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Save Batch Configuration</span>
          </button>
        </div>
      </form>
    </div>
  );
};
