import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { academicService } from '../services/academicService';
import { marksheetService } from '../services/marksheetService';
import {
  formatAcademicSummaryForCopy,
  getDegreeClassification,
  getSubjectGrade
} from '../utils/classification';
import { getYearFromRollNumber } from '../utils/yearCategory';
import { downloadAchievementCardPng } from '../utils/achievementCardPng';
import { downloadStudentTranscriptCsv } from '../utils/transcriptExport';
import { MarksheetRecord, OverallAcademicSummary, SemesterCalculationResult } from '../types';
import {
  Printer,
  RotateCcw,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Copy,
  Check,
  QrCode,
  Share2,
  ImageDown,
  FileSpreadsheet,
  PenLine,
  X,
  LayoutList,
  FileCheck2,
  Lock
} from 'lucide-react';

export const ResultsPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<OverallAcademicSummary | null>(null);
  const [semesterResults, setSemesterResults] = useState<SemesterCalculationResult[]>([]);
  const [lockedSemesters, setLockedSemesters] = useState<number[]>([]);
  const [marksheets, setMarksheets] = useState<MarksheetRecord[]>([]);
  const [transcriptMode, setTranscriptMode] = useState<'detailed' | 'compact'>('detailed');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [generatedAt] = useState<string>(() => new Date().toLocaleString());
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [exportingCard, setExportingCard] = useState(false);
  const [showSignatureBlock, setShowSignatureBlock] = useState(true);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copiedVerifyUrl, setCopiedVerifyUrl] = useState(false);
  const [showResetAllModal, setShowResetAllModal] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const fetchResults = async () => {
    try {
      setLoading(true);
      const [res, docs] = await Promise.all([
        academicService.getAllAcademicRecords(),
        marksheetService.getMyMarksheets().catch(() => [] as MarksheetRecord[])
      ]);
      if (res.success && res.data) {
        setSummary(res.data.overallSummary);
        setSemesterResults(res.data.semesterResults);
        setLockedSemesters(res.data.lockedSemesters || []);
      }
      setMarksheets(docs);
    } catch (err) {
      console.error('Failed to load results', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, []);

  const verifiedMarksheetsCount = marksheets.filter(
    (m) => m.verificationStatus === 'verified'
  ).length;
  const classification = getDegreeClassification(summary?.cgpa ?? null);
  const verificationUrl =
    user?.rollNumber && typeof window !== 'undefined'
      ? `${window.location.origin}/verify/${encodeURIComponent(user.rollNumber.toLowerCase())}`
      : '';

  useEffect(() => {
    if (!verificationUrl) return;

    QRCode.toDataURL(verificationUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [verificationUrl]);

  const handlePrint = () => {
    // Inject A4 Portrait styles with tight print margins and multi-page (or 1-page compact) support
    const marginCm = transcriptMode === 'compact' ? '0.65cm' : '0.8cm';
    const fontSizePt = transcriptMode === 'compact' ? '9pt' : '9.5pt';
    const style = document.createElement('style');
    style.id = 'results-print-portrait-style';
    style.innerHTML = `
      @page {
        size: A4 portrait !important;
        margin: ${marginCm} !important;
      }
      @media print {
        body {
          font-size: ${fontSizePt} !important;
        }
        .print-container {
          padding: 0 !important;
          border: none !important;
          box-shadow: none !important;
        }
      }
    `;
    document.head.appendChild(style);

    window.print();

    setTimeout(() => {
      const el = document.getElementById('results-print-portrait-style');
      if (el) el.remove();
    }, 1000);
  };

  const handleResetAll = async () => {
    try {
      setLoading(true);
      const res = await academicService.resetAllAcademicMarks();
      if (res.success) {
        setResetMessage(res.message);
        setShowResetAllModal(false);
        await fetchResults();
      }
    } catch (err: any) {
      alert('Failed to reset all academic marks');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-csda-600 animate-spin" />
        <p className="text-slate-600 text-sm font-medium mt-3">Compiling academic transcript...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Controls Bar (hidden during printing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Academic Performance Transcript
          </h1>
          <p className="text-xs text-slate-500">
            Comprehensive semester-wise report and cumulative CGPA
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Transcript Format Toggle: Detailed vs 1-Page Compact Placement Summary */}
          <div
            className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-100 p-0.5 text-xs font-bold shadow-2xs"
            role="group"
            aria-label="Transcript View Format"
          >
            <button
              type="button"
              onClick={() => setTranscriptMode('detailed')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg transition-colors ${
                transcriptMode === 'detailed'
                  ? 'bg-white text-csda-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Detailed</span>
            </button>
            <button
              type="button"
              onClick={() => setTranscriptMode('compact')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg transition-colors ${
                transcriptMode === 'compact'
                  ? 'bg-white text-csda-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Condense all 6 semesters onto a single A4 page for internships & placements"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>1-Page Compact</span>
            </button>
          </div>

          <button
            type="button"
            onClick={async () => {
              if (!summary) return;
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
                // fallback prompt if clipboard denied
              }
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-csda-400 hover:text-csda-700 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
          >
            {copiedSummary ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">Summary Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Summary</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            disabled={!qrDataUrl}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-indigo-400 hover:text-indigo-700 text-slate-700 text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50"
          >
            <QrCode className="w-4 h-4 text-indigo-600" />
            <span>Verification QR</span>
          </button>

          {summary && user && (
            <button
              type="button"
              disabled={exportingCard}
              onClick={async () => {
                try {
                  setExportingCard(true);
                  await downloadAchievementCardPng({
                    fullName: user.fullName,
                    rollNumber: user.rollNumber,
                    yearCategory: getYearFromRollNumber(user.rollNumber),
                    summary,
                    semesters: semesterResults,
                    verifiedMarksheetsCount,
                    verificationUrl
                  });
                } finally {
                  setExportingCard(false);
                }
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-emerald-400 hover:text-emerald-700 text-slate-700 text-xs font-semibold shadow-2xs transition-colors disabled:opacity-60"
            >
              {exportingCard ? (
                <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
              ) : (
                <ImageDown className="w-4 h-4 text-emerald-600" />
              )}
              <span>{exportingCard ? 'Generating...' : 'Save Card (PNG)'}</span>
            </button>
          )}

          {summary && (
            <button
              type="button"
              onClick={() =>
                downloadStudentTranscriptCsv({
                  user,
                  yearCategory: getYearFromRollNumber(user?.rollNumber),
                  summary,
                  semesters: semesterResults
                })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-teal-400 hover:text-teal-700 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-teal-600" />
              <span>Marks CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSignatureBlock((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold shadow-2xs transition-colors ${
              showSignatureBlock
                ? 'bg-csda-50 border-csda-300 text-csda-800'
                : 'bg-white border-slate-300 text-slate-600 hover:border-slate-400'
            }`}
            title="Toggle formal signature lines on printed transcript"
          >
            <PenLine className="w-4 h-4" />
            <span>{showSignatureBlock ? 'Signatures: On' : 'Signatures: Off'}</span>
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>
              {transcriptMode === 'compact' ? 'Print 1-Page Summary PDF' : 'Print / Save as PDF'}
            </span>
          </button>

          <button
            onClick={() => setShowResetAllModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 text-xs font-semibold transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset All Marks</span>
          </button>
        </div>
      </div>

      {resetMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{resetMessage}</span>
        </div>
      )}

      {/* Official Academic Transcript Document Card (Formatted for Screen & A4 Print) */}
      <div
        className={`print-container bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 print:p-0 print:border-none print:shadow-none ${
          transcriptMode === 'compact' ? 'space-y-5 print:space-y-3' : 'space-y-7 print:space-y-5'
        }`}
      >
        {/* Document Official Header with KPRCAS Institutional Logo */}
        <div className="border-b-2 border-slate-900 pb-5 text-center sm:text-left flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div
              className="inline-flex items-center justify-center rounded-xl px-3 py-1.5 border border-slate-200 shadow-2xs print:border-none print:p-0 print:shadow-none flex-shrink-0"
              style={{ backgroundColor: '#ffffff' }}
            >
              <img
                src="/kprcas-logo.png"
                alt="KPR College of Arts Science and Research"
                className="h-12 sm:h-14 w-auto object-contain"
              />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">
                {transcriptMode === 'compact'
                  ? 'Compact Academic Summary Record'
                  : 'Academic Grade Transcript'}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-csda-800">
                Department of B.Sc. Computer Science with Data Analytics (CSDA)
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {transcriptMode === 'compact'
                  ? 'Consolidated 6-Semester Performance Summary (Internship & Placement Copy)'
                  : 'Official Credit-Weighted Semester Performance Record'}
              </p>
            </div>
          </div>

          <div className="text-right text-xs text-slate-500 font-mono">
            <p>Generated: {new Date().toLocaleDateString()}</p>
            <p>Status: {summary?.isFinalCGPA ? 'Final Degree' : 'Provisional Record'}</p>
          </div>
        </div>

        {/* Student Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs print:bg-slate-50/80">
          <div>
            <span className="text-slate-500 block uppercase font-bold text-[10px]">Student Name</span>
            <span className="text-sm font-bold text-slate-900">{user?.fullName}</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-bold text-[10px]">Roll Number</span>
            <span className="text-sm font-bold text-slate-900 font-mono">{user?.rollNumber}</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-bold text-[10px]">Username</span>
            <span className="text-sm font-medium text-slate-800 font-mono">@{user?.username}</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-bold text-[10px]">Email Address</span>
            <span className="text-sm font-medium text-slate-800 block print:whitespace-normal">
              {user?.email}
            </span>
          </div>
        </div>

        {/* Cumulative CGPA Summary Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-xl bg-csda-50/70 border border-csda-200 text-slate-900 print:bg-slate-50 print:border-slate-300">
          <div>
            <span className="text-xs font-bold uppercase text-csda-700">Cumulative CGPA</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-extrabold font-mono text-csda-900">
                {summary?.displayCgpa}
              </span>
              <span className="text-xs text-slate-500">/ 10.00</span>
            </div>
            <span className="text-[11px] font-semibold text-csda-700 block mt-0.5">
              {summary?.cgpaType}
            </span>
          </div>

          <div>
            <span className="text-xs font-bold uppercase text-slate-500">Overall Percentage</span>
            <div className="mt-1 text-2xl font-bold font-mono text-emerald-700">
              {summary?.displayOverallPercentage}
            </div>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              Total Marks: {summary?.totalMarksObtained} / {summary?.totalMaxMarks}
            </span>
          </div>

          <div>
            <span className="text-xs font-bold uppercase text-slate-500">Completed Credits</span>
            <div className="mt-1 text-2xl font-bold font-mono text-slate-800">
              {summary?.completedCredits} / {summary?.totalEligibleCredits}
            </div>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              Progress: {summary?.overallProgressPercentage}%
            </span>
          </div>

          <div>
            <span className="text-xs font-bold uppercase text-slate-500">Completed Semesters</span>
            <div className="mt-1 text-2xl font-bold font-mono text-slate-800">
              {summary?.completedSemestersCount} / 6
            </div>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              Total Weighted: {summary?.totalWeightedPoints.toFixed(2)} pts
            </span>
          </div>
        </div>

        {/* Passing-Minimum (RA < 40%) Alert Banner */}
        {(() => {
          const arrearList = semesterResults.flatMap((sem) =>
            sem.subjects
              .filter(
                (sub) =>
                  sub.isIncludedInGPA &&
                  sub.isValid &&
                  getSubjectGrade(sub.marksObtained, sub.maxMarks)?.isArrear
              )
              .map((sub) => ({ semester: sem.semester, name: sub.name, code: sub.code }))
          );

          if (arrearList.length === 0) return null;

          return (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Passing-Minimum Alert ({arrearList.length}{' '}
                  {arrearList.length === 1 ? 'subject' : 'subjects'} scored below 40% — RA)
                </p>
                <p className="text-[11px] text-rose-700 mt-0.5">
                  {arrearList.map((a) => `Sem ${a.semester}: ${a.name}`).join(' • ')}
                </p>
              </div>
            </div>
          );
        })()}

        {/* Semester-by-Semester Breakdown OR 1-Page Consolidated Summary */}
        {transcriptMode === 'compact' ? (
          <div key="compact-view" className="slide-panel-enter border border-slate-200 rounded-xl overflow-hidden print:overflow-visible print:border-slate-300 shadow-2xs">
            <div className="bg-slate-100/90 px-4 py-2.5 flex items-center justify-between border-b border-slate-200 print:bg-slate-100">
              <span className="font-bold text-slate-900 text-sm">
                Semester-Wise Consolidated Summary (Semesters I – VI)
              </span>
              <span className="text-[11px] font-mono font-semibold text-slate-600">
                Verified Drive Docs: {verifiedMarksheetsCount}/{marksheets.length}
              </span>
            </div>
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5">Semester</th>
                    <th className="px-3 py-2.5 text-center">Eligible Credits</th>
                    <th className="px-3 py-2.5 text-center">Marks Obtained</th>
                    <th className="px-3 py-2.5 text-center">Percentage</th>
                    <th className="px-3 py-2.5 text-center">Weighted Pts</th>
                    <th className="px-3 py-2.5 text-center">SGPA</th>
                    <th className="px-3 py-2.5 text-center">Standing / Seal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {semesterResults.map((sem) => {
                    const isLocked = lockedSemesters.includes(sem.semester);
                    const isDocVerified = marksheets.some(
                      (m) => m.semesterNumber === sem.semester && m.verificationStatus === 'verified'
                    );
                    const arrearCount = sem.subjects.filter(
                      (sub) =>
                        sub.isIncludedInGPA &&
                        sub.isValid &&
                        getSubjectGrade(sub.marksObtained, sub.maxMarks)?.isArrear
                    ).length;

                    return (
                      <tr key={sem.semester} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          Semester {sem.semester}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          {sem.completedCredits} / {sem.totalEligibleCredits}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          {sem.status === 'Not Started'
                            ? '—'
                            : `${sem.totalMarksObtained} / ${sem.totalMaxMarks}`}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-emerald-700">
                          {sem.displayPercentage}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          {sem.status === 'Not Started' ? '—' : sem.totalWeightedPoints.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-extrabold text-csda-800">
                          {sem.displaySgpa}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                sem.isCompleted
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : sem.status === 'In Progress'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {sem.status}
                            </span>
                            {(isLocked || isDocVerified) && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Verified</span>
                              </span>
                            )}
                            {arrearCount > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                {arrearCount} RA
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-csda-50/70 border-t-2 border-slate-300 font-bold text-slate-900">
                  <tr>
                    <td className="px-3 py-2.5">Overall Cumulative Standing</td>
                    <td className="px-3 py-2.5 text-center font-mono">
                      {summary?.completedCredits ?? 0} / {summary?.totalEligibleCredits ?? 84}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono">
                      {summary?.totalMarksObtained ?? 0} / {summary?.totalMaxMarks ?? 0}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-emerald-800">
                      {summary?.displayOverallPercentage ?? '--'}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono">
                      {(summary?.totalWeightedPoints ?? 0).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-base font-black text-csda-900">
                      {summary?.displayCgpa ?? '--'}
                    </td>
                    <td className="px-3 py-2.5 text-center text-[11px] font-extrabold text-csda-800">
                      {classification?.label ?? summary?.cgpaType}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        ) : (
        <div key="detailed-view" className="space-y-6 print:space-y-5 slide-panel-enter">
          {semesterResults.map((sem) => (
            <div
              key={sem.semester}
              className="print-semester-block border border-slate-200 rounded-xl overflow-hidden print:overflow-visible print:border-slate-300 shadow-2xs"
            >
              {/* Semester Header */}
              <div className="bg-slate-100/90 px-4 py-2.5 flex justify-between items-center border-b border-slate-200 print:bg-slate-100">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-900 text-sm">
                    Semester {sem.semester}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      sem.isCompleted
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : sem.status === 'In Progress'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-slate-200 text-slate-600 border-slate-300'
                    }`}
                  >
                    {sem.status}
                  </span>
                </div>

                <div className="flex items-center gap-3 sm:gap-4 text-xs font-mono flex-wrap">
                  <span>Marks: {sem.totalMarksObtained}/{sem.totalMaxMarks}</span>
                  <span className="font-bold text-emerald-700">
                    %: {sem.displayPercentage}
                  </span>
                  <span>Credits: {sem.completedCredits}/{sem.totalEligibleCredits}</span>
                  <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                    SGPA: {sem.displaySgpa}
                  </span>
                </div>
              </div>

              {/* Subject Table (Exact percentage columns to prevent horizontal clipping) */}
              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full text-left text-xs table-fixed">
                  <colgroup>
                    <col className="w-[17%]" />
                    <col className="w-[28%]" />
                    <col className="w-[15%]" />
                    <col className="w-[7%]" />
                    <col className="w-[7%]" />
                    <col className="w-[8%]" />
                    <col className="w-[10%]" />
                    <col className="w-[8%]" />
                  </colgroup>
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 print:bg-slate-50">
                    <tr>
                      <th className="px-2.5 py-2">Code</th>
                      <th className="px-2.5 py-2">Subject Title</th>
                      <th className="px-2 py-2 text-center">Category</th>
                      <th className="px-1.5 py-2 text-center">Max</th>
                      <th className="px-1.5 py-2 text-center">Credits</th>
                      <th className="px-1.5 py-2 text-center">Marks</th>
                      <th className="px-1.5 py-2 text-center">Grade Pt</th>
                      <th className="px-1.5 py-2 text-center">Wtd Pt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-mono text-[11px] print:text-[10px]">
                    {sem.subjects
                      .filter((sub) => sub.isIncludedInGPA)
                      .map((sub) => {
                      const gradeInfo = sub.isValid
                        ? getSubjectGrade(sub.marksObtained, sub.maxMarks)
                        : null;
                      return (
                      <tr
                        key={sub.subjectId}
                        className={
                          gradeInfo?.isArrear
                            ? 'bg-rose-50/70'
                            : 'hover:bg-slate-50/50'
                        }
                      >
                        <td className="px-2.5 py-2 font-bold text-slate-800 whitespace-nowrap">{sub.code}</td>
                        <td className="px-2.5 py-2 font-sans font-medium text-slate-900 leading-tight">
                          {sub.name}
                        </td>
                        <td className="px-2 py-2 text-center font-sans text-[10px] text-slate-500">
                          {sub.category}
                        </td>
                        <td className="px-1.5 py-2 text-center text-slate-600">{sub.maxMarks}</td>
                        <td className="px-1.5 py-2 text-center font-bold text-slate-800">{sub.credits}</td>
                        <td
                          className={`px-1.5 py-2 text-center font-bold ${
                            gradeInfo?.isArrear ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {sub.marksObtained !== null ? sub.marksObtained : '—'}
                        </td>
                        <td className="px-1.5 py-2 text-center font-bold whitespace-nowrap">
                          {sub.gradePoint !== null ? (
                            <span className="inline-flex items-center gap-1 justify-center">
                              <span className={gradeInfo?.isArrear ? 'text-rose-700' : 'text-csda-700'}>
                                {sub.gradePoint.toFixed(2)}
                              </span>
                              {gradeInfo && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                                    gradeInfo.isArrear
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : gradeInfo.letter === 'O'
                                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                                      : gradeInfo.letter === 'A+' || gradeInfo.letter === 'A'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {gradeInfo.letter}
                                </span>
                              )}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-1.5 py-2 text-center text-slate-900 font-bold">
                          {sub.weightedPoint !== null ? sub.weightedPoint.toFixed(2) : '—'}
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
        )}

        {/* Calculation Formula Footer & Verified QR Stamp */}
        <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-5 text-xs text-slate-500 print:text-[10px]">
          <div className="space-y-1">
            <p className="font-semibold text-slate-700">Official Evaluation Criteria:</p>
            <p>• Grade Point = (Marks Obtained / Maximum Marks) × 10</p>
            <p>• Weighted Point = Grade Point × Subject Credits</p>
            <p>• SGPA / CGPA = Σ(Eligible Weighted Points) / Σ(Eligible Credits)</p>
            {classification && (
              <p className="text-slate-700 font-semibold pt-1">
                Classification Standing: <span className="text-csda-800">{classification.label}</span>
              </p>
            )}
            <p className="text-[10px] text-slate-400 pt-1">
              Generated on {generatedAt} • KPRCAS Department of CSDA Academic Portal
            </p>
          </div>

          {qrDataUrl && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => setShowQrModal(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setShowQrModal(true);
                }
              }}
              title="Open Scannable Verification QR Code"
              className="cursor-pointer flex items-center gap-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-indigo-300 transition-colors self-start sm:self-center shrink-0 text-left"
            >
              <img
                src={qrDataUrl}
                alt="Transcript Verification QR Code"
                className="w-20 h-20 rounded-md border border-slate-200 bg-white p-1"
              />
              <div className="space-y-1 text-[10px] leading-tight">
                <div className="inline-flex items-center gap-1 font-bold text-emerald-700 uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Verified QR Stamp</span>
                </div>
                <p className="font-mono font-bold text-slate-800">{user?.rollNumber}</p>
                <p className="text-slate-600">
                  CGPA: <span className="font-mono font-bold text-slate-900">{summary?.displayCgpa}</span>
                </p>
                <p className="text-slate-600">
                  Credits: <span className="font-mono font-bold">{summary?.completedCredits ?? 0}/{summary?.totalEligibleCredits ?? 84}</span>
                </p>
                <p className="text-slate-600">
                  Drive Verified:{' '}
                  <span className="font-mono font-bold text-teal-700">
                    {verifiedMarksheetsCount}/{marksheets.length}
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Formal College Signature Block for Physical / PDF Submission */}
        {showSignatureBlock && (
          <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center break-inside-avoid print:grid-cols-3 print:pt-5 print:gap-4">
            <div className="pt-8">
              <div className="border-t border-slate-400 mx-4 pt-2">
                <p className="text-xs font-bold text-slate-900">Student Signature</p>
                <p className="text-[10px] text-slate-500 font-mono truncate">
                  {user?.fullName} {user?.rollNumber ? `(${user.rollNumber})` : ''}
                </p>
              </div>
            </div>
            <div className="pt-8">
              <div className="border-t border-slate-400 mx-4 pt-2">
                <p className="text-xs font-bold text-slate-900">Class Advisor</p>
                <p className="text-[10px] text-slate-500">Department of CSDA</p>
              </div>
            </div>
            <div className="pt-8">
              <div className="border-t border-slate-400 mx-4 pt-2">
                <p className="text-xs font-bold text-slate-900">Head of the Department</p>
                <p className="text-[10px] text-slate-500">B.Sc. CSDA • KPRCAS</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Scannable Verification QR Code Modal */}
      {showQrModal && qrDataUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5 modal-pop-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                Scannable Verification QR Code
              </h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="Close QR Modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-center">
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <img
                  src={qrDataUrl}
                  alt={`Verification QR Code for ${user?.rollNumber}`}
                  className="w-52 h-52 sm:w-56 sm:h-56"
                />
              </div>
            </div>

            <p className="text-center text-xs sm:text-sm text-slate-600 leading-relaxed px-2">
              Scan to open and verify{' '}
              <span className="font-bold text-slate-900">{user?.fullName}&apos;s</span> live official
              CSDA academic transcript.
            </p>

            <div className="rounded-xl bg-slate-100 border border-slate-200 px-3.5 py-2.5 text-center">
              <p className="font-mono text-xs text-slate-700 break-all select-all">
                {verificationUrl}
              </p>
            </div>

            {user?.publicQrEnabled === false && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-2">
                <span>
                  <strong>Privacy Active:</strong> Your public QR link is currently hidden.
                </span>
                <Link
                  to="/settings"
                  onClick={() => setShowQrModal(false)}
                  className="font-bold text-amber-800 underline shrink-0"
                >
                  Settings
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={async () => {
                if (!verificationUrl) return;
                try {
                  await navigator.clipboard.writeText(verificationUrl);
                  setCopiedVerifyUrl(true);
                  setTimeout(() => setCopiedVerifyUrl(false), 2500);
                } catch {
                  // ignore clipboard error
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-colors"
            >
              {copiedVerifyUrl ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied Verification URL!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Copy Verification URL</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Reset All */}
      {showResetAllModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Reset All Academic Marks?</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              This will permanently remove all entered marks across all semesters from your student account.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowResetAllModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleResetAll}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700 shadow-sm transition-colors"
              >
                Yes, Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
