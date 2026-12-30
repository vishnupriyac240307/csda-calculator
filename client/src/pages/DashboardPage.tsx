import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { academicService } from '../services/academicService';
import { marksheetService } from '../services/marksheetService';
import { cohortService } from '../services/cohortService';
import {
  MarksheetRecord,
  OverallAcademicSummary,
  SemesterCalculationResult,
  StudentBatchStats
} from '../types';
import { initialCurriculum } from '../data/curriculum';
import { calculateTotalCurriculumCredits } from '../data/curriculum';
import { calculateOverallSummary, calculateSemesterResults } from '../utils/calculation';
import { getYearFromRollNumber } from '../utils/yearCategory';
import { formatAcademicSummaryForCopy } from '../utils/classification';
import { downloadAchievementCardPng } from '../utils/achievementCardPng';
import {
  buildStudentActivityFeed,
  computeSemesterMomentum,
  RawStudentAuditRow
} from '../utils/semesterMomentum';
import { DashboardCard } from '../components/DashboardCard';
import { SemesterCard } from '../components/SemesterCard';
import { PerformanceChart } from '../components/PerformanceChart';
import { CategoryBreakdownChart } from '../components/CategoryBreakdownChart';
import { BatchRankBadges } from '../components/BatchRankBadges';
import { SemesterSummary } from '../components/SemesterSummary';
import { CgpaDashboardBanner } from '../components/CgpaDashboardBanner';
import { TargetCgpaPlanner } from '../components/TargetCgpaPlanner';
import { PortfolioReadinessCard } from '../components/PortfolioReadinessCard';
import { DepartmentNoticeBanner } from '../components/DepartmentNoticeBanner';
import { StudentActivityFeed } from '../components/StudentActivityFeed';
import { ArrearAndRoadmapCard } from '../components/ArrearAndRoadmapCard';
import { SkeletonLoader } from '../components/SkeletonLoader';
import {
  Award,
  BookOpen,
  CheckCircle2,
  TrendingUp,
  Settings,
  Calculator,
  FileText,
  FolderOpen,
  UploadCloud,
  AlertTriangle,
  Copy,
  Check,
  ImageDown,
  Loader2,
  AlertCircle
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<OverallAcademicSummary | null>(null);
  const [semesterResults, setSemesterResults] = useState<SemesterCalculationResult[]>([]);
  const [batchStats, setBatchStats] = useState<StudentBatchStats | null>(null);
  const [marksheets, setMarksheets] = useState<MarksheetRecord[]>([]);
  const [lockedSemesters, setLockedSemesters] = useState<number[]>([]);
  const [auditLogs, setAuditLogs] = useState<RawStudentAuditRow[]>([]);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [exportingCard, setExportingCard] = useState(false);

  useEffect(() => {
    const fetchAcademicData = async () => {
      try {
        setLoading(true);
        setError(null);
        const [res, bStats, docs, , myLogs] = await Promise.all([
          academicService.getAllAcademicRecords(),
          academicService.getBatchStats().catch(() => null),
          marksheetService.getMyMarksheets().catch(() => [] as MarksheetRecord[]),
          cohortService.fetchCohortConfig().catch(() => null),
          academicService.getMyAuditLogs(20).catch(() => [] as RawStudentAuditRow[])
        ]);
        if (res.success && res.data) {
          setSummary(res.data.overallSummary);
          setSemesterResults(res.data.semesterResults);
          setLockedSemesters(res.data.lockedSemesters || []);
        }
        setBatchStats(bStats);
        setMarksheets(docs);
        setAuditLogs(myLogs);
      } catch (err: any) {
        console.error('Failed to load academic records', err);
        // Fallback to local default calculation if network glitch
        const totalCredits = calculateTotalCurriculumCredits(initialCurriculum);
        const defaultSemResults = [1, 2, 3, 4, 5, 6].map((sem) =>
          calculateSemesterResults(
            sem,
            initialCurriculum.semesters.find((s) => s.semester === sem)?.subjects || [],
            []
          )
        );
        const defaultSummary = calculateOverallSummary(defaultSemResults, totalCredits);
        setSummary(defaultSummary);
        setSemesterResults(defaultSemResults);
        setError('Could not connect to database. Displaying offline framework.');
      } finally {
        setLoading(false);
      }
    };

    fetchAcademicData();
  }, []);

  if (loading) {
    return <SkeletonLoader variant="dashboard" />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Department Notice & Deadline Banner (Admin-managed) */}
      <DepartmentNoticeBanner />

      {/* Welcome & Student Profile Header */}
      <div className="bg-gradient-to-r from-csda-900 via-csda-800 to-navy-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-xs font-semibold text-csda-200 border border-white/10">
              <span>B.Sc. Computer Science with Data Analytics</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.fullName}!
            </h1>
            <div className="flex items-center gap-3 flex-wrap text-xs sm:text-sm text-csda-200">
              <span className="font-mono bg-white/10 px-2 py-0.5 rounded">
                Roll No: {user?.rollNumber}
              </span>
              {(() => {
                const yr = getYearFromRollNumber(user?.rollNumber);
                if (yr === 'Other') return null;
                return (
                  <span className="font-bold bg-sky-500/20 text-sky-100 border border-sky-300/30 px-2.5 py-0.5 rounded-full text-xs">
                    {yr}
                  </span>
                );
              })()}
              <span>•</span>
              <span className="font-mono">@{user?.username}</span>
            </div>
          </div>

          {/* Header Quick Shortcuts */}
          <div className="flex items-center gap-3 flex-wrap">
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-sm border border-white/15 btn-hover-slide"
            >
              <Settings className="w-4 h-4 text-csda-300" />
              <span>Settings & Profile</span>
            </Link>

            <Link
              to="/semesters?sem=1"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-csda-500 hover:bg-csda-400 text-white text-xs font-semibold shadow-md btn-hover-slide"
            >
              <Calculator className="w-4 h-4" />
              <span>Enter Marks</span>
            </Link>
          </div>
        </div>

        {/* Background decorative pattern */}
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-[radial-gradient(#38a5f6_1.5px,transparent_1.5px)] [background-size:20px_20px] opacity-20 pointer-events-none" />
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Official CGPA Dashboard Banner matching Image 3 */}
      {summary && (
        <CgpaDashboardBanner summary={summary} semesters={semesterResults} />
      )}

      {/* Academic Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 stagger-grid">
        <DashboardCard
          title="Cumulative CGPA"
          value={summary?.displayCgpa || 'N/A'}
          subtitle={summary?.explanation}
          icon={<Award className="w-6 h-6 text-csda-600" />}
          badge={
            summary?.cgpa !== null
              ? {
                  text: summary?.isFinalCGPA ? 'Final CGPA' : 'Current CGPA',
                  variant: summary?.isFinalCGPA ? 'success' : 'info'
                }
              : undefined
          }
        />

        <DashboardCard
          title="Completed Semesters"
          value={`${summary?.completedSemestersCount || 0} / 6`}
          subtitle="All eligible subjects completed"
          icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
          badge={{
            text:
              summary?.completedSemestersCount === 6
                ? 'All Complete'
                : `${6 - (summary?.completedSemestersCount || 0)} Pending`,
            variant: summary?.completedSemestersCount === 6 ? 'success' : 'neutral'
          }}
        />

        <DashboardCard
          title="Earned Credits"
          value={`${summary?.completedCredits || 0} / ${summary?.totalEligibleCredits || 120}`}
          subtitle="Credit-weighted completion"
          icon={<BookOpen className="w-6 h-6 text-csda-600" />}
          progress={summary?.overallProgressPercentage}
        />

        <DashboardCard
          title="Weighted Points"
          value={summary?.totalWeightedPoints?.toFixed(2) || '0.00'}
          subtitle="Σ (Grade Point × Credits)"
          icon={<TrendingUp className="w-6 h-6 text-purple-600" />}
        />
      </div>

      {/* Quick Action Buttons */}
      <div className="flex items-center gap-3 overflow-x-auto pb-1">
        <Link
          to="/semesters"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-csda-300 hover:text-csda-700 text-xs font-semibold shadow-sm btn-hover-slide whitespace-nowrap"
        >
          <Calculator className="w-4 h-4 text-csda-600" />
          <span>Enter Semester Marks</span>
        </Link>

        <Link
          to="/results"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-csda-300 hover:text-csda-700 text-xs font-semibold shadow-sm btn-hover-slide whitespace-nowrap"
        >
          <FileText className="w-4 h-4 text-csda-600" />
          <span>View / Print Results</span>
        </Link>

        <Link
          to="/drive"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-csda-300 hover:text-csda-700 text-xs font-semibold shadow-sm btn-hover-slide whitespace-nowrap"
        >
          <FolderOpen className="w-4 h-4 text-indigo-600" />
          <span>Marksheet Drive</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            {marksheets.length}/6
          </span>
        </Link>

        <Link
          to="/settings"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-csda-300 hover:text-csda-700 text-xs font-semibold shadow-sm btn-hover-slide whitespace-nowrap"
        >
          <Settings className="w-4 h-4 text-slate-500" />
          <span>Account Settings</span>
        </Link>

        {summary && (
          <button
            type="button"
            onClick={async () => {
              const text = formatAcademicSummaryForCopy({
                fullName: user?.fullName,
                rollNumber: user?.rollNumber,
                yearCategory: getYearFromRollNumber(user?.rollNumber),
                summary
              });
              try {
                await navigator.clipboard.writeText(text);
                setCopiedSummary(true);
                setTimeout(() => setCopiedSummary(false), 2500);
              } catch {
                // ignore clipboard failure
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-emerald-400 hover:text-emerald-700 text-xs font-semibold shadow-sm btn-hover-slide whitespace-nowrap"
          >
            {copiedSummary ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">Copied Summary!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-emerald-600" />
                <span>Copy Academic Summary</span>
              </>
            )}
          </button>
        )}

        {summary && user && (
          <button
            type="button"
            disabled={exportingCard}
            onClick={async () => {
              try {
                setExportingCard(true);
                const verifiedCount = marksheets.filter(
                  (m) => m.verificationStatus === 'verified'
                ).length;
                const verificationUrl = `${window.location.origin}/verify/${encodeURIComponent(
                  (user.rollNumber || '').toLowerCase()
                )}`;
                await downloadAchievementCardPng({
                  fullName: user.fullName,
                  rollNumber: user.rollNumber,
                  yearCategory: getYearFromRollNumber(user.rollNumber),
                  summary,
                  semesters: semesterResults,
                  verifiedMarksheetsCount: verifiedCount,
                  verificationUrl
                });
              } finally {
                setExportingCard(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 text-xs font-semibold shadow-sm btn-hover-slide whitespace-nowrap disabled:opacity-60"
          >
            {exportingCard ? (
              <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
            ) : (
              <ImageDown className="w-4 h-4 text-indigo-600" />
            )}
            <span>{exportingCard ? 'Generating Card...' : 'Save Card (PNG)'}</span>
          </button>
        )}
      </div>

      {/* Smart Marksheet & Verification Reminders */}
      {(() => {
        const reuploadNeededDocs = marksheets.filter(
          (m) => m.verificationStatus === 'reupload_needed'
        );
        const uploadedSemSet = new Set(marksheets.map((m) => m.semesterNumber));
        const missingCompletedSems = semesterResults
          .filter((s) => s.status === 'Completed' && !uploadedSemSet.has(s.semester))
          .map((s) => s.semester);

        if (reuploadNeededDocs.length === 0 && missingCompletedSems.length === 0) {
          return null;
        }

        return (
          <div className="space-y-3">
            {reuploadNeededDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-rose-900">
                      Semester {doc.semesterNumber} Marksheet Requires Re-upload
                    </p>
                    <p className="text-xs text-rose-700 mt-0.5">
                      {doc.adminRemark
                        ? `Admin Remark: "${doc.adminRemark}"`
                        : 'Department admin flagged this marksheet for re-upload. Please upload a clearer copy.'}
                    </p>
                  </div>
                </div>
                <Link
                  to="/drive"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors whitespace-nowrap self-start sm:self-center"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Fix in Drive</span>
                </Link>
              </div>
            ))}

            {missingCompletedSems.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <UploadCloud className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-amber-900">
                      Upload Missing Semester {missingCompletedSems.length === 1 ? 'Marksheet' : 'Marksheets'}
                    </p>
                    <p className="text-xs text-amber-700 mt-0.5">
                      You have completed marks for{' '}
                      {missingCompletedSems.map((s) => `Semester ${s}`).join(', ')}, but no official
                      marksheet file is uploaded yet in your Drive.
                    </p>
                  </div>
                </div>
                <Link
                  to="/drive"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors whitespace-nowrap self-start sm:self-center"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Upload Now</span>
                </Link>
              </div>
            )}
          </div>
        );
      })()}

      {/* Batch-Synced KPR Rank Badges */}
      <BatchRankBadges batchStats={batchStats} summary={summary} />

      {/* Active Arrear (RA) Tracker & Next-Semester Target Roadmap */}
      {summary && (
        <ArrearAndRoadmapCard summary={summary} semesters={semesterResults} />
      )}

      {/* Performance & Category Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PerformanceChart
          semesters={semesterResults}
          batchAverageCgpa={batchStats?.batchAverageCgpa}
          batchYear={batchStats?.batchYear}
        />
        <CategoryBreakdownChart semesters={semesterResults} />
      </div>

      {/* Target CGPA Planner & Portfolio Readiness / Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TargetCgpaPlanner summary={summary} />
        <PortfolioReadinessCard
          summary={summary}
          semesters={semesterResults}
          marksheets={marksheets}
        />
      </div>

      {/* 6 Semester Cards Grid */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Semester Performance Cards</h2>
            <p className="text-xs text-slate-500">Access individual semester coursework and marks</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 stagger-grid">
          {(() => {
            const momentumMap = computeSemesterMomentum(semesterResults);
            return semesterResults.map((sem) => {
              const momentum = momentumMap.get(sem.semester);
              return (
                <SemesterCard
                  key={sem.semester}
                  result={sem}
                  isLocked={lockedSemesters.includes(sem.semester)}
                  sgpaDelta={momentum?.sgpaDelta ?? null}
                  isBestSemester={Boolean(momentum?.isBestSemester)}
                />
              );
            });
          })()}
        </div>
      </div>

      {/* Verification & Academic Activity Timeline */}
      <StudentActivityFeed
        items={buildStudentActivityFeed({
          marksheets,
          lockedSemesters,
          auditLogs
        })}
      />

      {/* Semester Summary Table */}
      <SemesterSummary semesters={semesterResults} />
    </div>
  );
};
