import React, { useState } from 'react';
import type { StudentAdminData } from '../types';
import { getDegreeClassification } from '../utils/classification';
import {
  X,
  BookOpen,
  CheckCircle2,
  Clock,
  MinusCircle,
  Award,
  ChevronLeft,
  ChevronRight,
  Lock,
  Unlock,
  Loader2
} from 'lucide-react';

interface AdminStudentMarksModalProps {
  student: StudentAdminData | null;
  studentsList?: StudentAdminData[];
  onSelectStudent?: (student: StudentAdminData) => void;
  onToggleSemesterLock?: (studentId: string, semester: number, shouldLock: boolean) => Promise<void>;
  lockingSemesterKey?: string | null;
  onClose: () => void;
}

export const AdminStudentMarksModal: React.FC<AdminStudentMarksModalProps> = ({
  student,
  studentsList = [],
  onSelectStudent,
  onToggleSemesterLock,
  lockingSemesterKey,
  onClose,
}) => {
  const [selectedSem, setSelectedSem] = useState<number>(1);

  if (!student) return null;

  const currentIdx = studentsList.findIndex((s) => s.id === student.id);
  const canSwitch = Boolean(onSelectStudent && studentsList.length > 1 && currentIdx >= 0);
  const prevStudent = canSwitch && currentIdx > 0 ? studentsList[currentIdx - 1] : null;
  const nextStudent =
    canSwitch && currentIdx < studentsList.length - 1 ? studentsList[currentIdx + 1] : null;

  const currentSem =
    student.semesterDetails.find((s) => s.semester === selectedSem) || null;
  const classification = getDegreeClassification(student.cgpa);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 no-print">
      <div className="modal-pop-enter bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col gap-3">
          <div className="flex items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <BookOpen className="w-4 h-4 text-csda-600" />
                <h3 className="text-base font-bold text-slate-900">
                  {student.fullName} — Academic Marks (Read-Only)
                </h3>
                {student.accountStatus === 'suspended' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                    Suspended
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-mono">
                {student.rollNumber} • {student.yearCategory} • {student.email}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              aria-label="Close Marks View"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {canSwitch && onSelectStudent && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                  Student ({currentIdx + 1} / {studentsList.length}):
                </span>
                <select
                  value={student.id}
                  onChange={(e) => {
                    const chosen = studentsList.find((s) => s.id === e.target.value);
                    if (chosen) onSelectStudent(chosen);
                  }}
                  className="max-w-xs w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-csda-500"
                >
                  {studentsList.map((st, idx) => (
                    <option key={st.id} value={st.id}>
                      #{idx + 1} — {st.rollNumber} ({st.fullName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={!prevStudent}
                  onClick={() => prevStudent && onSelectStudent(prevStudent)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={!nextStudent}
                  onClick={() => nextStudent && onSelectStudent(nextStudent)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary Strip */}
        <div className="px-6 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                Cumulative CGPA
              </span>
              <span className="text-xl font-black font-mono text-white">
                {student.cgpa !== null ? student.cgpa.toFixed(2) : 'N/A'}
              </span>
            </div>
            <div className="h-8 w-px bg-slate-700 hidden sm:block" />
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                Overall %
              </span>
              <span className="text-sm font-bold font-mono text-emerald-400">
                {student.displayOverallPercentage}
              </span>
            </div>
            <div className="h-8 w-px bg-slate-700 hidden sm:block" />
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                Credits Earned
              </span>
              <span className="text-sm font-bold font-mono text-slate-200">
                {student.completedCredits} / {student.totalEligibleCredits}
              </span>
            </div>
          </div>

          {classification && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-300 text-xs font-bold">
              <Award className="w-3.5 h-3.5" />
              <span>{classification.label}</span>
            </span>
          )}
        </div>

        {/* Semester Tabs */}
        <div className="px-6 py-3 border-b border-slate-200 bg-white flex items-center gap-2 overflow-x-auto">
          {[1, 2, 3, 4, 5, 6].map((sem) => {
            const semCalc = student.semesterDetails.find((s) => s.semester === sem);
            const active = selectedSem === sem;
            const isLocked = Boolean(student.lockedSemesters?.includes(sem));
            return (
              <button
                key={sem}
                type="button"
                onClick={() => setSelectedSem(sem)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${
                  active
                    ? 'bg-csda-600 text-white border-csda-600 shadow-sm'
                    : isLocked
                    ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {isLocked && (
                  <Lock
                    className={`w-3 h-3 ${active ? 'text-white' : 'text-teal-600'}`}
                  />
                )}
                <span>Sem {sem}</span>
                {semCalc?.sgpa !== null && semCalc?.sgpa !== undefined && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                    }`}
                  >
                    {semCalc.sgpa.toFixed(2)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Marks Table (Strictly Read-Only) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {currentSem ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Semester {currentSem.semester}
                  </span>
                  {currentSem.status === 'Completed' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      Completed
                    </span>
                  )}
                  {currentSem.status === 'In Progress' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                      <Clock className="w-3 h-3" />
                      In Progress
                    </span>
                  )}
                  {currentSem.status === 'Not Started' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                      <MinusCircle className="w-3 h-3" />
                      Not Started
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  {onToggleSemesterLock && (
                    (() => {
                      const isSemLocked = Boolean(student.lockedSemesters?.includes(currentSem.semester));
                      const isToggling = lockingSemesterKey === `${student.id}:${currentSem.semester}`;
                      return (
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() =>
                            onToggleSemesterLock(student.id, currentSem.semester, !isSemLocked)
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors disabled:opacity-50 ${
                            isSemLocked
                              ? 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-300'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                          title={
                            isSemLocked
                              ? 'Unlock semester so student can edit marks'
                              : 'Lock verified semester marks so student cannot edit'
                          }
                        >
                          {isToggling ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isSemLocked ? (
                            <Unlock className="w-3.5 h-3.5 text-teal-700" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-600" />
                          )}
                          <span>
                            {isSemLocked
                              ? `Locked • Unlock Sem ${currentSem.semester}`
                              : `Lock Sem ${currentSem.semester} Marks`}
                          </span>
                        </button>
                      );
                    })()
                  )}
                  <div className="flex items-center gap-4 text-xs font-mono">
                  <span className="text-slate-600">
                    Marks:{' '}
                    <strong className="text-slate-900">
                      {currentSem.totalMarksObtained}/{currentSem.totalMaxMarks}
                    </strong>
                  </span>
                  <span className="text-slate-600">
                    SGPA:{' '}
                    <strong className="text-csda-700">
                      {currentSem.displaySgpa}
                    </strong>
                  </span>
                  <span className="text-slate-600">
                    Percentage:{' '}
                    <strong className="text-emerald-700">
                      {currentSem.displayPercentage}
                    </strong>
                  </span>
                </div>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-bold tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-3 py-3 text-center">Category</th>
                      <th className="px-3 py-3 text-center">Credits</th>
                      <th className="px-3 py-3 text-center">Max Marks</th>
                      <th className="px-3 py-3 text-center">Marks Obtained</th>
                      <th className="px-3 py-3 text-center">Grade Point</th>
                      <th className="px-3 py-3 text-center">Weighted Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentSem.subjects
                      .filter((s) => s.isIncludedInGPA)
                      .map((subj) => (
                        <tr key={subj.subjectId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{subj.name}</div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {subj.code}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              {subj.category}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-slate-700">
                            {subj.credits}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-slate-600">
                            {subj.maxMarks}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-slate-900">
                            {subj.marksObtained !== null ? subj.marksObtained : '—'}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-csda-700">
                            {subj.gradePoint !== null ? subj.gradePoint.toFixed(2) : '—'}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-slate-800">
                            {subj.weightedPoint !== null ? subj.weightedPoint.toFixed(2) : '—'}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 text-center py-8">
              Semester data not available.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
