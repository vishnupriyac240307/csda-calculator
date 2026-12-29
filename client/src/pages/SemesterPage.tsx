import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { academicService } from '../services/academicService';
import { curriculumService } from '../services/curriculumService';
import {
  CurriculumConfig,
  OverallAcademicSummary,
  SemesterCalculationResult,
  SubjectMarkEntry
} from '../types';
import {
  initialCurriculum,
  getSemesterSubjects,
  calculateTotalCurriculumCredits
} from '../data/curriculum';
import {
  calculateOverallSummary,
  calculateSemesterResults,
  validateMarks
} from '../utils/calculation';
import { SubjectTable } from '../components/SubjectTable';
import { SGPAResult } from '../components/SGPAResult';
import {
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Loader2,
  Sparkles,
  CheckCircle2,
  Lock,
  SlidersHorizontal,
  RotateCcw,
  X,
  ArrowRight
} from 'lucide-react';

export const SemesterPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const semParam = parseInt(searchParams.get('sem') || '1', 10);
  const activeSemester = isNaN(semParam) || semParam < 1 || semParam > 6 ? 1 : semParam;

  const [curriculum, setCurriculum] = useState<CurriculumConfig>(initialCurriculum);
  const [userMarks, setUserMarks] = useState<SubjectMarkEntry[]>([]);
  const [calculation, setCalculation] = useState<SemesterCalculationResult | null>(null);
  const [completedSemesters, setCompletedSemesters] = useState<Record<number, boolean>>({});
  const [lockedSemesters, setLockedSemesters] = useState<number[]>([]);
  const [allSemesterResults, setAllSemesterResults] = useState<SemesterCalculationResult[]>([]);

  // Zero-DB What-If / Arrear (RA) Impact Simulator state (never persisted)
  const [simulationMode, setSimulationMode] = useState(false);
  const [simulatedMarks, setSimulatedMarks] = useState<SubjectMarkEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);

  // Debounce timer ref
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch all semesters completed status
  const fetchAllSemestersStatus = async () => {
    try {
      const allRes = await academicService.getAllAcademicRecords();
      if (allRes.success && allRes.data?.semesterResults) {
        const map: Record<number, boolean> = {};
        for (const sr of allRes.data.semesterResults) {
          map[sr.semester] = sr.isCompleted;
        }
        setCompletedSemesters(map);
        setLockedSemesters(allRes.data.lockedSemesters || []);
        setAllSemesterResults(allRes.data.semesterResults);
      }
    } catch {
      // ignore
    }
  };

  // Load Curriculum and Current Semester Records
  const loadSemesterData = useCallback(async (semNum: number) => {
    try {
      setLoading(true);
      setErrorMessage(undefined);

      let activeCurr = curriculum;
      try {
        const currRes = await curriculumService.getCurriculum();
        if (currRes.success && currRes.curriculum) {
          activeCurr = currRes.curriculum;
          setCurriculum(currRes.curriculum);
        }
      } catch (e) {
        // Fallback to local official curriculum
      }

      // Fetch saved record for this semester
      const semRes = await academicService.getSemesterRecord(semNum);
      const subjectDefs = getSemesterSubjects(semNum, activeCurr);

      let marks: SubjectMarkEntry[] = [];
      if (semRes.success && semRes.data && semRes.data.record) {
        marks = semRes.data.record.marks || [];
      }
      if (semRes.success && semRes.data?.lockedSemesters) {
        setLockedSemesters(semRes.data.lockedSemesters);
      }

      setUserMarks(marks);
      const calc = calculateSemesterResults(semNum, subjectDefs, marks);
      setCalculation(calc);
      setCompletedSemesters((prev) => ({ ...prev, [semNum]: calc.isCompleted }));
      setSaveStatus('idle');
    } catch (err: any) {
      console.error('Failed to load semester', err);
      const subjectDefs = getSemesterSubjects(semNum, curriculum);
      const calc = calculateSemesterResults(semNum, subjectDefs, []);
      setCalculation(calc);
      setErrorMessage('Could not load existing marks from server. You can still enter and save.');
    } finally {
      setLoading(false);
    }
  }, [curriculum]);

  useEffect(() => {
    fetchAllSemestersStatus();
  }, []);

  useEffect(() => {
    setSimulationMode(false);
    setSimulatedMarks([]);
    loadSemesterData(activeSemester);
  }, [activeSemester]);

  // Persist marks to MongoDB backend
  const persistMarks = async (semNum: number, marksToSave: SubjectMarkEntry[]) => {
    try {
      setSaveStatus('saving');
      const res = await academicService.saveSemesterMarks(semNum, marksToSave);
      if (res.success) {
        setSaveStatus('saved');
        setTimeout(() => {
          setSaveStatus((current) => (current === 'saved' ? 'idle' : current));
        }, 3000);
      }
    } catch (err: any) {
      console.error('Save failed', err);
      setSaveStatus('error');
      setErrorMessage(err.response?.data?.message || 'Failed to save marks to database.');
    }
  };

  // Handle Mark Input Change
  const isSemesterLocked = lockedSemesters.includes(activeSemester);

  const handleMarkChange = (subjectId: string, rawVal: string) => {
    if (!simulationMode && isSemesterLocked) return;
    const subjectDefs = getSemesterSubjects(activeSemester, curriculum);
    const subDef = subjectDefs.find((s) => s.id === subjectId);
    if (!subDef) return;

    const valResult = validateMarks(rawVal, subDef.maxMarks);

    if (simulationMode) {
      const updatedSimMarks = [...simulatedMarks];
      const existingSimIdx = updatedSimMarks.findIndex((m) => m.subjectId === subjectId);
      if (existingSimIdx >= 0) {
        updatedSimMarks[existingSimIdx] = {
          subjectId,
          marksObtained: valResult.numericValue
        };
      } else {
        updatedSimMarks.push({
          subjectId,
          marksObtained: valResult.numericValue
        });
      }
      setSimulatedMarks(updatedSimMarks);
      return;
    }

    // Update marks array
    const updatedMarks = [...userMarks];
    const existingIndex = updatedMarks.findIndex((m) => m.subjectId === subjectId);

    if (existingIndex >= 0) {
      updatedMarks[existingIndex] = {
        subjectId,
        marksObtained: valResult.numericValue
      };
    } else {
      updatedMarks.push({
        subjectId,
        marksObtained: valResult.numericValue
      });
    }

    setUserMarks(updatedMarks);

    // Live instant calculation
    const liveCalc = calculateSemesterResults(activeSemester, subjectDefs, updatedMarks);
    setCalculation(liveCalc);
    setCompletedSemesters((prev) => ({ ...prev, [activeSemester]: liveCalc.isCompleted }));

    // Debounced auto-save (800ms)
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      persistMarks(activeSemester, updatedMarks);
    }, 800);
  };

  const handleManualSave = () => {
    if (simulationMode || isSemesterLocked) return;
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    persistMarks(activeSemester, userMarks);
  };

  // Reset Current Semester
  const handleResetSemester = async () => {
    if (simulationMode || isSemesterLocked) return;
    try {
      setSaveStatus('saving');
      const res = await academicService.resetSemesterMarks(activeSemester);
      if (res.success) {
        setUserMarks([]);
        const subjectDefs = getSemesterSubjects(activeSemester, curriculum);
        const emptyCalc = calculateSemesterResults(activeSemester, subjectDefs, []);
        setCalculation(emptyCalc);
        setCompletedSemesters((prev) => ({ ...prev, [activeSemester]: false }));
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 3000);
      }
    } catch (err: any) {
      setSaveStatus('error');
      setErrorMessage('Failed to reset semester marks.');
    }
  };

  const switchSemester = (semNum: number) => {
    setSearchParams({ sem: semNum.toString() });
  };

  const displayedCalculation = useMemo(() => {
    if (!simulationMode) return calculation;
    const subjectDefs = getSemesterSubjects(activeSemester, curriculum);
    return calculateSemesterResults(activeSemester, subjectDefs, simulatedMarks);
  }, [simulationMode, calculation, activeSemester, curriculum, simulatedMarks]);

  const { officialOverallSummary, simulatedOverallSummary } = useMemo((): {
    officialOverallSummary: OverallAcademicSummary | null;
    simulatedOverallSummary: OverallAcademicSummary | null;
  } => {
    if (!calculation || !displayedCalculation || allSemesterResults.length === 0) {
      return { officialOverallSummary: null, simulatedOverallSummary: null };
    }
    const totalCredits = calculateTotalCurriculumCredits(curriculum);
    const officialSems = allSemesterResults.map((sem) =>
      sem.semester === activeSemester ? calculation : sem
    );
    const simulatedSems = allSemesterResults.map((sem) =>
      sem.semester === activeSemester ? displayedCalculation : sem
    );
    return {
      officialOverallSummary: calculateOverallSummary(officialSems, totalCredits),
      simulatedOverallSummary: calculateOverallSummary(simulatedSems, totalCredits)
    };
  }, [allSemesterResults, activeSemester, calculation, displayedCalculation, curriculum]);

  const hasArrearInCurrentSemester = Boolean(
    calculation?.subjects.some(
      (s) =>
        s.isIncludedInGPA &&
        s.marksObtained !== null &&
        s.maxMarks > 0 &&
        (s.marksObtained / s.maxMarks) * 100 < 40
    )
  );

  const enterSimulationMode = () => {
    setSimulatedMarks(userMarks.map((m) => ({ ...m })));
    setSimulationMode(true);
  };

  const resetSimulationPreview = () => {
    setSimulatedMarks(userMarks.map((m) => ({ ...m })));
  };

  const exitSimulationMode = () => {
    setSimulationMode(false);
    setSimulatedMarks([]);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-csda-600 animate-spin" />
        <p className="text-slate-600 text-sm font-medium mt-3">
          Loading Semester {activeSemester} coursework...
        </p>
      </div>
    );
  }

  const currentSemDef = curriculum.semesters.find((s) => s.semester === activeSemester);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* User Requested Prominent Headline Banner */}
      <div className="bg-gradient-to-r from-csda-900 to-csda-800 text-white rounded-2xl p-6 sm:p-8 shadow-md">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-csda-200 text-xs font-semibold mb-3 border border-white/10">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            CSDA Academic Engine
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Enter your marks. We'll calculate your SGPA and CGPA automatically.
          </h1>
          <p className="text-sm text-csda-200 mt-2">
            Grading Rule: <strong>Core + Allied + Skill Based</strong> subjects are included in your official SGPA & CGPA calculation.
          </p>
        </div>
      </div>

      {/* Clean Swipeable 6-Semester Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-2 sm:p-3 shadow-sm flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory flex-1 py-0.5">
          {[1, 2, 3, 4, 5, 6].map((sem) => {
            const isDone = completedSemesters[sem];
            const isActive = activeSemester === sem;
            return (
              <button
                key={sem}
                onClick={() => switchSemester(sem)}
                className={`snap-start min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl text-sm font-bold btn-hover-slide whitespace-nowrap inline-flex items-center gap-2 shrink-0 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 hover:border-csda-300'
                }`}
              >
                <span>Semester {sem}</span>
                {lockedSemesters.includes(sem) ? (
                  <Lock
                    className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-teal-600'}`}
                  />
                ) : (
                  isDone && (
                    <CheckCircle2
                      className={`w-4 h-4 ${isActive ? 'text-white' : 'text-emerald-500'}`}
                    />
                  )
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pl-1 border-l border-slate-100">
          <button
            onClick={() => switchSemester(activeSemester - 1)}
            disabled={activeSemester <= 1}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 transition-all disabled:opacity-30 disabled:pointer-events-none"
            title="Previous Semester"
            aria-label="Previous Semester"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => switchSemester(activeSemester + 1)}
            disabled={activeSemester >= 6}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 transition-all disabled:opacity-30 disabled:pointer-events-none"
            title="Next Semester"
            aria-label="Next Semester"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div key={activeSemester} className="space-y-5 sm:space-y-6 slide-panel-enter">
      {simulationMode && calculation && displayedCalculation && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/35 px-5 py-4 shadow-sm space-y-3 slide-down-enter print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                  Score Impact Simulator Active (Preview Only — Not Saved)
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                  Edit any subject mark below (including RA / locked subjects) to preview how re-appear or improved marks affect your SGPA and overall CGPA.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={resetSimulationPreview}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-100/60 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Preview</span>
              </button>
              <button
                type="button"
                onClick={exitSimulationMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Exit Simulator</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800/60 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Semester {activeSemester} SGPA
              </span>
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <span className="text-slate-500 dark:text-slate-400">
                  {calculation.sgpa !== null ? calculation.sgpa.toFixed(2) : '--'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
                <span className="text-amber-700 dark:text-amber-300">
                  {displayedCalculation.sgpa !== null
                    ? displayedCalculation.sgpa.toFixed(2)
                    : '--'}
                </span>
                {calculation.sgpa !== null && displayedCalculation.sgpa !== null && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      displayedCalculation.sgpa - calculation.sgpa > 0
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : displayedCalculation.sgpa - calculation.sgpa < 0
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {displayedCalculation.sgpa - calculation.sgpa >= 0 ? '+' : ''}
                    {(displayedCalculation.sgpa - calculation.sgpa).toFixed(2)}
                  </span>
                )}
              </div>
            </div>

            {officialOverallSummary && simulatedOverallSummary && (
              <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800/60 px-4 py-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Projected Overall CGPA
                </span>
                <div className="flex items-center gap-2 text-sm font-extrabold">
                  <span className="text-slate-500 dark:text-slate-400">
                    {officialOverallSummary.cgpa !== null
                      ? officialOverallSummary.cgpa.toFixed(2)
                      : '--'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
                  <span className="text-amber-700 dark:text-amber-300">
                    {simulatedOverallSummary.cgpa !== null
                      ? simulatedOverallSummary.cgpa.toFixed(2)
                      : '--'}
                  </span>
                  {officialOverallSummary.cgpa !== null &&
                    simulatedOverallSummary.cgpa !== null && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          simulatedOverallSummary.cgpa - officialOverallSummary.cgpa > 0
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                            : simulatedOverallSummary.cgpa - officialOverallSummary.cgpa < 0
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {simulatedOverallSummary.cgpa - officialOverallSummary.cgpa >= 0
                          ? '+'
                          : ''}
                        {(
                          simulatedOverallSummary.cgpa - officialOverallSummary.cgpa
                        ).toFixed(2)}
                      </span>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Prominent SGPA Result Card (Placed directly above table matching Image 1) */}
      {displayedCalculation && (
        <SGPAResult
          calculation={displayedCalculation}
          saveStatus={simulationMode ? 'idle' : saveStatus}
          errorMessage={simulationMode ? undefined : errorMessage}
          onReset={handleResetSemester}
          onManualSave={handleManualSave}
          isLocked={simulationMode || isSemesterLocked}
        />
      )}

      {isSemesterLocked && !simulationMode && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-5 py-3.5 flex items-start sm:items-center gap-3 text-xs sm:text-sm text-teal-900 shadow-xs">
          <Lock className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5 sm:mt-0" />
          <div>
            <p className="font-bold">
              Semester {activeSemester} Marks Verified &amp; Locked by Department
            </p>
            <p className="text-xs text-teal-700 mt-0.5">
              These marks have been verified against your official marksheet and locked for integrity. Contact your CSDA Department Admin if any adjustment is required.
            </p>
          </div>
        </div>
      )}

      {/* Header Info Banner for Current Semester */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 text-xs">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <span className="font-bold text-slate-900 text-sm">Semester {activeSemester} Coursework</span>
          <span>•</span>
          <span className="text-csda-700 font-bold">
            {currentSemDef?.totalEligibleCredits} Eligible Credits
          </span>
          <span>•</span>
          <span>
            {currentSemDef?.subjects.filter((s) => s.isIncludedInGPA).length} Subjects
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Core + Allied + Skill Based official CSDA courses</span>
          </div>
          {!simulationMode ? (
            <button
              type="button"
              onClick={enterSimulationMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors print:hidden ${
                hasArrearInCurrentSemester
                  ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {hasArrearInCurrentSemester
                  ? 'Simulate Re-appear Score'
                  : 'Simulate Score Impact'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={exitSimulationMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 transition-colors print:hidden"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit Simulation</span>
            </button>
          )}
        </div>
      </div>

      {/* Subject Marks Table */}
      {displayedCalculation && (
        <SubjectTable
          subjects={displayedCalculation.subjects}
          onMarkChange={handleMarkChange}
          isSaving={!simulationMode && saveStatus === 'saving'}
          isLocked={simulationMode ? false : isSemesterLocked}
        />
      )}
      </div>
    </div>
  );
};
