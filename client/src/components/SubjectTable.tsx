import React from 'react';
import { SubjectCalculationDetail } from '../types';
import { SubjectRow } from './SubjectRow';
import { CheckCircle2 } from 'lucide-react';

interface SubjectTableProps {
  subjects: SubjectCalculationDetail[];
  onMarkChange: (subjectId: string, value: string) => void;
  isSaving?: boolean;
  isLocked?: boolean;
}

export const SubjectTable: React.FC<SubjectTableProps> = ({ subjects, onMarkChange, isSaving, isLocked = false }) => {
  const includedSubjects = subjects.filter((s) => s.isIncludedInGPA);

  return (
    <div className="space-y-6">
      {/* Primary Subjects Table (Core + Allied + Skill Based) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-csda-50/60 px-6 py-4 border-b border-csda-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Subjects (Core + Allied + Skill Based)</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              These subjects directly determine your official semester SGPA and cumulative CGPA.
            </p>
          </div>
          <span className="text-xs font-bold text-csda-800 bg-white border border-csda-200 px-3 py-1 rounded-full self-start sm:self-auto">
            {includedSubjects.length} Subjects
          </span>
        </div>

        <div className="overflow-x-auto">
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
