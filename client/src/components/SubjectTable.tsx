import React from 'react';
import { SubjectCalculationDetail } from '../types';
import { SubjectRow } from './SubjectRow';
import { getSubjectGrade } from '../utils/classification';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Lock
} from 'lucide-react';

interface SubjectTableProps {
  subjects: SubjectCalculationDetail[];
  onMarkChange: (subjectId: string, value: string) => void;
  isSaving?: boolean;
  isLocked?: boolean;
}

export const SubjectTable: React.FC<SubjectTableProps> = ({
  subjects,
  onMarkChange,
  isSaving,
  isLocked = false
}) => {
  const includedSubjects = subjects.filter((s) => s.isIncludedInGPA);

  return (
    <div className="space-y-6">
      {/* Primary Subjects Container (Core + Allied + Skill Based) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-csda-50/60 px-4 sm:px-6 py-4 border-b border-csda-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Subjects (Core + Allied + Skill Based)</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              These subjects directly determine your official semester SGPA and cumulative CGPA.
            </p>
          </div>
          <span className="text-xs font-bold text-csda-800 bg-white border border-csda-200 px-3 py-1 rounded-full self-start sm:self-auto shrink-0">
            {includedSubjects.length} Subjects
          </span>
        </div>

        {/* APK / Mobile Card View (Zero Horizontal Scroll on Phones) */}
        <div className="md:hidden divide-y divide-slate-100">
          {includedSubjects.map((sub) => {
            const isLab =
              sub.category.includes('Practical') || sub.code.toLowerCase().includes('lab');
            const gradeInfo = sub.isValid
              ? getSubjectGrade(sub.marksObtained, sub.maxMarks)
              : null;
            const isArrear = Boolean(sub.isIncludedInGPA && gradeInfo?.isArrear);

            return (
              <div
                key={sub.subjectId}
                className={`p-4 space-y-3 transition-colors ${
                  !sub.isValid
                    ? 'bg-red-50/60'
                    : isArrear
                    ? 'bg-rose-50/60'
                    : 'bg-white'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      isLab ? 'bg-purple-100 text-purple-700' : 'bg-csda-100 text-csda-700'
                    }`}
                  >
                    {isLab ? (
                      <FlaskConical className="w-4 h-4" />
                    ) : (
                      <BookOpen className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {sub.code}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          isLab
                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {sub.category}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-csda-50 text-csda-800 border border-csda-200">
                        {sub.credits} Cr • Max {sub.maxMarks}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1.5 leading-snug">
                      {sub.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-stretch gap-2.5">
                  <div className="flex-1 min-w-[125px]">
                    <label
                      htmlFor={`mobile-mark-${sub.subjectId}`}
                      className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1"
                    >
                      Your Mark (0–{sub.maxMarks})
                    </label>
                    <input
                      id={`mobile-mark-${sub.subjectId}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={sub.maxMarks}
                      step="any"
                      disabled={isLocked}
                      placeholder={isLocked ? 'Locked' : 'Enter marks'}
                      value={sub.marksObtained !== null ? sub.marksObtained : ''}
                      onChange={(e) => {
                        if (!isLocked) onMarkChange(sub.subjectId, e.target.value);
                      }}
                      className={`w-full min-h-[44px] text-center font-mono font-bold text-base py-2 px-3 rounded-xl border focus:outline-none transition-all shadow-2xs ${
                        isLocked
                          ? 'border-teal-200 bg-teal-50/40 text-slate-700 cursor-not-allowed'
                          : !sub.isValid
                          ? 'border-red-500 bg-red-50 text-red-900 focus:ring-2 focus:ring-red-200'
                          : sub.marksObtained !== null
                          ? 'border-csda-500 bg-csda-50/40 text-csda-950 ring-1 ring-csda-200'
                          : 'border-slate-300 bg-white text-slate-800 placeholder:text-slate-400 placeholder:font-normal placeholder:text-xs focus:border-csda-500 focus:ring-2 focus:ring-csda-100'
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 shrink-0">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 flex flex-col items-center justify-center min-w-[74px]">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Grade</span>
                      {sub.gradePoint !== null ? (
                        <div className="flex items-center gap-1 mt-0.5">
                          <span
                            className={`font-mono text-xs font-extrabold ${
                              isArrear ? 'text-rose-700' : 'text-csda-700'
                            }`}
                          >
                            {sub.gradePoint.toFixed(1)}
                          </span>
                          {gradeInfo && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                                gradeInfo.isArrear
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {gradeInfo.letter}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-slate-300 mt-0.5">—</span>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 flex flex-col items-center justify-center min-w-[68px]">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Wtd Pt</span>
                      <span className="font-mono text-xs font-extrabold text-slate-900 mt-0.5">
                        {sub.weightedPoint !== null ? sub.weightedPoint.toFixed(2) : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {isLocked ? (
                  <div className="flex items-center gap-1 text-[11px] font-bold text-teal-700">
                    <Lock className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Verified &amp; Locked by Department</span>
                  </div>
                ) : sub.errorMessage ? (
                  <div className="flex items-center gap-1 text-xs font-semibold text-red-600">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{sub.errorMessage}</span>
                  </div>
                ) : isArrear ? (
                  <div className="flex items-center gap-1 text-xs font-bold text-rose-700">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Below 40% (RA) — Use Simulate Re-appear Score above to preview</span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Desktop / Tablet Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-700 text-xs uppercase font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 sm:px-6 py-3.5">Subject</th>
                <th className="px-4 sm:px-6 py-3.5 text-center">Max Marks</th>
                <th className="px-4 sm:px-6 py-3.5 text-center">Credits</th>
                <th className="px-4 sm:px-6 py-3.5 text-center">Your Mark</th>
                <th className="px-4 sm:px-6 py-3.5 text-center">Grade Point</th>
                <th className="px-4 sm:px-6 py-3.5 text-center">Weighted Point</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {includedSubjects.map((sub) => (
                <SubjectRow
                  key={sub.subjectId}
                  detail={sub}
                  onMarkChange={onMarkChange}
                  isSaving={isSaving}
                  isLocked={isLocked}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
