import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { getDegreeClassification } from '../utils/classification';
import {
  ShieldCheck,
  GraduationCap,
  Award,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MinusCircle,
  Loader2,
  ShieldAlert,
  ArrowLeft,
  Printer,
  Lock
} from 'lucide-react';

interface VerifiedSemesterItem {
  semester: number;
  status: 'Completed' | 'In Progress' | 'Not Started';
  completedCredits: number;
  totalEligibleCredits: number;
  marksObtained: number;
  maxMarks: number;
  sgpa: number | null;
  displaySgpa: string;
  percentage: number | null;
  displayPercentage: string;
  marksheetStatus: string;
  isLocked?: boolean;
}

interface VerifyTranscriptPayload {
  success: boolean;
  verifiedAt: string;
  academicYearLabel: string;
  student: {
    fullName: string;
    rollNumber: string;
    yearCategory: string;
    degree: string;
  };
  summary: {
    cgpa: number | null;
    displayCgpa: string;
    overallPercentage: number | null;
    displayOverallPercentage: string;
    completedCredits: number;
    totalEligibleCredits: number;
    totalMarksObtained: number;
    totalMaxMarks: number;
    completedSemestersCount: number;
    isFinalCGPA: boolean;
  };
  verifiedMarksheetsCount: number;
  totalMarksheetsCount: number;
  lockedSemesters?: number[];
  semesters: VerifiedSemesterItem[];
}

export const VerifyTranscriptPage: React.FC = () => {
  const { rollNumber } = useParams<{ rollNumber: string }>();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<VerifyTranscriptPayload | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const verify = async () => {
      if (!rollNumber) {
        setErrorMessage('Missing student roll number in verification link.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setErrorMessage(null);
        const { data, error } = await supabase.functions.invoke('verify-transcript', {
          body: { rollNumber },
        });

        if (error) {
          let msg = error.message || 'Unable to verify transcript record.';
          try {
            const ctx = (error as any)?.context;
            if (ctx && typeof ctx.json === 'function') {
              const errBody = await ctx.json();
              if (errBody?.message) msg = errBody.message;
            }
          } catch {
            // keep fallback message
          }
          setErrorMessage(msg);
          return;
        }

        if (!data?.success) {
          setErrorMessage(data?.message || 'Student transcript record not found.');
          return;
        }

        setRecord(data as VerifyTranscriptPayload);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to reach CSDA verification service.');
      } finally {
        setLoading(false);
      }
    };

    verify();
  }, [rollNumber]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-4">
        <Loader2 className="w-10 h-10 text-csda-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600 mt-3">
          Verifying live CSDA academic transcript...
        </p>
      </div>
    );
  }

  if (errorMessage || !record) {
    const isPrivate = errorMessage?.toLowerCase().includes('private') ?? false;
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div
          className={`bg-white rounded-2xl shadow-sm p-8 text-center space-y-4 border ${
            isPrivate ? 'border-amber-200' : 'border-rose-200'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto border ${
              isPrivate
                ? 'bg-amber-50 text-amber-600 border-amber-200'
                : 'bg-rose-50 text-rose-600 border-rose-200'
            }`}
          >
            {isPrivate ? <Lock className="w-7 h-7" /> : <ShieldAlert className="w-7 h-7" />}
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {isPrivate ? 'Verification Link Set to Private' : 'Transcript Verification Failed'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {errorMessage || 'No active student academic record matches this verification link.'}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to CSDA Portal</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const classification = getDegreeClassification(record.summary.cgpa);

  const handlePrintVerified = () => {
    const style = document.createElement('style');
    style.id = 'verify-print-portrait-style';
    style.innerHTML = `
      @page {
        size: A4 portrait !important;
        margin: 0.8cm !important;
      }
      @media print {
        body {
          font-size: 9.5pt !important;
        }
      }
    `;
    document.head.appendChild(style);
    window.print();
    setTimeout(() => {
      const el = document.getElementById('verify-print-portrait-style');
      if (el) el.remove();
    }, 1000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Live Verification Status Banner */}
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-extrabold text-emerald-950">
                Verified Live CSDA Academic Record
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white">
                Authentic
              </span>
            </div>
            <p className="text-xs text-emerald-800 mt-0.5">
              Verified directly against KPRCAS B.Sc. CSDA records on{' '}
              {new Date(record.verifiedAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-center">
          <span className="text-xs font-mono font-bold text-emerald-900 bg-white px-3 py-1.5 rounded-xl border border-emerald-200">
            Academic Year {record.academicYearLabel}
          </span>
          <button
            type="button"
            onClick={handlePrintVerified}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-sm transition-colors no-print"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save Verified PDF</span>
          </button>
        </div>
      </div>

      {/* Main Verified Transcript Summary Card */}
      <div className="print-container bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-csda-950 via-csda-900 to-navy-950 p-6 sm:p-8 text-white">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 flex-wrap">
                <div
                  className="inline-flex items-center justify-center rounded-xl px-2.5 py-1 border border-white/20 shadow-2xs"
                  style={{ backgroundColor: '#ffffff' }}
                >
                  <img
                    src="/kprcas-logo.png"
                    alt="KPR College of Arts Science and Research"
                    className="h-9 sm:h-10 w-auto object-contain"
                  />
                </div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-csda-200 text-xs font-semibold border border-white/10">
                  <GraduationCap className="w-4 h-4 text-sky-300" />
                  <span>{record.student.degree}</span>
                </div>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                {record.student.fullName}
              </h2>
              <div className="flex items-center gap-2.5 flex-wrap text-xs">
                <span className="font-mono font-bold bg-white/15 px-2.5 py-1 rounded-lg">
                  {record.student.rollNumber}
                </span>
                {record.student.yearCategory !== 'Other' && (
                  <span className="font-bold bg-sky-500/20 text-sky-100 border border-sky-300/30 px-2.5 py-1 rounded-full">
                    {record.student.yearCategory}
                  </span>
                )}
                {classification && (
                  <span className="inline-flex items-center gap-1 font-bold bg-amber-500/20 text-amber-200 border border-amber-400/30 px-2.5 py-1 rounded-full">
                    <Award className="w-3.5 h-3.5" />
                    <span>{classification.label}</span>
                  </span>
                )}
                {(record.lockedSemesters?.length ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 font-bold bg-teal-500/20 text-teal-100 border border-teal-300/30 px-2.5 py-1 rounded-full">
                    <Lock className="w-3 h-3" />
                    <span>
                      {record.lockedSemesters?.length} Department-Locked{' '}
                      {record.lockedSemesters?.length === 1 ? 'Sem' : 'Sems'}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-2xl px-6 py-4 text-center shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-csda-200 block">
                {record.summary.isFinalCGPA ? 'Final CGPA' : 'Current CGPA'}
              </span>
              <span className="text-4xl font-black font-mono text-white block my-1">
                {record.summary.displayCgpa}
              </span>
              <span className="text-xs font-bold text-emerald-300 font-mono">
                Overall: {record.summary.displayOverallPercentage}
              </span>
            </div>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70 text-center">
          <div className="p-4">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">
              Credits Completed
            </span>
            <span className="text-base font-black font-mono text-slate-900">
              {record.summary.completedCredits} / {record.summary.totalEligibleCredits}
            </span>
          </div>
          <div className="p-4">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">
              Total Marks
            </span>
            <span className="text-base font-black font-mono text-slate-900">
              {record.summary.totalMarksObtained} / {record.summary.totalMaxMarks}
            </span>
          </div>
          <div className="p-4">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">
              Semesters Completed
            </span>
            <span className="text-base font-black font-mono text-slate-900">
              {record.summary.completedSemestersCount} / 6
            </span>
          </div>
          <div className="p-4">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">
              Drive Marksheets
            </span>
            <span className="text-base font-black font-mono text-teal-700">
              {record.verifiedMarksheetsCount} Verified / {record.totalMarksheetsCount} Uploaded
            </span>
          </div>
        </div>

        {/* Semester Breakdown Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase font-extrabold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Semester</th>
                <th className="px-4 py-3.5 text-center">Credits</th>
                <th className="px-4 py-3.5 text-center">Marks</th>
                <th className="px-4 py-3.5 text-center">SGPA</th>
                <th className="px-4 py-3.5 text-center">Percentage</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-center">Marksheet Doc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-xs">
              {record.semesters.map((sem) => (
                <tr key={sem.semester} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-sans font-bold text-slate-900">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>Semester {sem.semester}</span>
                      {sem.isLocked && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200"
                          title="Verified & Locked by CSDA Department Admin"
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>Locked Seal</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center text-slate-700">
                    {sem.completedCredits} / {sem.totalEligibleCredits}
                  </td>
                  <td className="px-4 py-3.5 text-center font-bold text-slate-800">
                    {sem.maxMarks > 0 ? `${sem.marksObtained} / ${sem.maxMarks}` : '--'}
                  </td>
                  <td className="px-4 py-3.5 text-center font-black text-csda-700 text-sm">
                    {sem.displaySgpa}
                  </td>
                  <td className="px-4 py-3.5 text-center font-bold text-emerald-700">
                    {sem.displayPercentage}
                  </td>
                  <td className="px-4 py-3.5 text-center font-sans">
                    {sem.status === 'Completed' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed
                      </span>
                    )}
                    {sem.status === 'In Progress' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        <Clock className="w-3 h-3" />
                        In Progress
                      </span>
                    )}
                    {sem.status === 'Not Started' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                        <MinusCircle className="w-3 h-3" />
                        Not Started
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center font-sans">
                    {sem.marksheetStatus === 'verified' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                        <ShieldCheck className="w-3 h-3" />
                        Verified
                      </span>
                    )}
                    {sem.marksheetStatus === 'pending' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3 h-3" />
                        Pending
                      </span>
                    )}
                    {sem.marksheetStatus === 'reupload_needed' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        <AlertTriangle className="w-3 h-3" />
                        Re-upload
                      </span>
                    )}
                    {sem.marksheetStatus === 'missing' && (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-2 text-[11px] text-slate-500">
          <span>Formula: SGPA / CGPA = Σ(Eligible Weighted Points) / Σ(Eligible Credits)</span>
          <span className="font-mono">
            Verified at {new Date(record.verifiedAt).toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
};
