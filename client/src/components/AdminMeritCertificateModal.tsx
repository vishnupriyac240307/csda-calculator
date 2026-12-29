import React, { useMemo, useState } from 'react';
import { Award, Printer, ShieldCheck, X } from 'lucide-react';
import type { StudentAdminData } from '../types';
import { getDegreeClassification } from '../utils/classification';

interface AdminMeritCertificateModalProps {
  student: StudentAdminData | null;
  allStudents: StudentAdminData[];
  onClose: () => void;
}

type CertificateTitlePreset =
  | 'Certificate of Academic Merit'
  | 'Department Rank Holder Citation'
  | 'Academic Excellence & Distinction Award';

export const AdminMeritCertificateModal: React.FC<AdminMeritCertificateModalProps> = ({
  student,
  allStudents,
  onClose
}) => {
  const [titlePreset, setTitlePreset] = useState<CertificateTitlePreset>(
    'Certificate of Academic Merit'
  );
  const [scopeChoice, setScopeChoice] = useState<'batch' | 'department'>('batch');

  const rankDetails = useMemo(() => {
    if (!student || student.cgpa === null) {
      return { batchRank: null, batchTotal: 0, deptRank: null, deptTotal: 0 };
    }

    const deptRanked = allStudents
      .filter((s) => s.cgpa !== null)
      .sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0) || a.rollNumber.localeCompare(b.rollNumber));

    const batchRanked = deptRanked.filter((s) => s.yearCategory === student.yearCategory);

    const deptIdx = deptRanked.findIndex((s) => s.id === student.id);
    const batchIdx = batchRanked.findIndex((s) => s.id === student.id);

    return {
      deptRank: deptIdx >= 0 ? deptIdx + 1 : null,
      deptTotal: deptRanked.length,
      batchRank: batchIdx >= 0 ? batchIdx + 1 : null,
      batchTotal: batchRanked.length
    };
  }, [student, allStudents]);

  if (!student) return null;

  const classification = getDegreeClassification(student.cgpa);
  const selectedRank =
    scopeChoice === 'batch' && student.yearCategory !== 'Other'
      ? rankDetails.batchRank
      : rankDetails.deptRank;
  const selectedTotal =
    scopeChoice === 'batch' && student.yearCategory !== 'Other'
      ? rankDetails.batchTotal
      : rankDetails.deptTotal;
  const scopeLabel =
    scopeChoice === 'batch' && student.yearCategory !== 'Other'
      ? `${student.yearCategory} CSDA Cohort`
      : 'Department of B.Sc. CSDA';

  const formatOrdinal = (n: number | null) => {
    if (n === null) return 'Merit';
    const rem100 = n % 100;
    if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
    const rem10 = n % 10;
    if (rem10 === 1) return `${n}st`;
    if (rem10 === 2) return `${n}nd`;
    if (rem10 === 3) return `${n}rd`;
    return `${n}th`;
  };

  const handlePrintCertificate = () => {
    const style = document.createElement('style');
    style.id = 'admin-certificate-print-style';
    style.innerHTML = `
      @page {
        size: A4 landscape !important;
        margin: 0.6cm !important;
      }
      @media print {
        body.printing-merit-certificate header,
        body.printing-merit-certificate footer {
          display: none !important;
        }
        body.printing-merit-certificate .admin-dashboard-shell > :not(.merit-certificate-print-root) {
          display: none !important;
        }
        body.printing-merit-certificate .merit-certificate-print-root {
          position: static !important;
          inset: auto !important;
          background: white !important;
          padding: 0 !important;
          margin: 0 !important;
          display: block !important;
          width: 100% !important;
        }
        body.printing-merit-certificate .merit-certificate-sheet {
          box-shadow: none !important;
          max-height: none !important;
          overflow: visible !important;
          width: 100% !important;
        }
      }
    `;
    document.head.appendChild(style);
    document.body.classList.add('printing-merit-certificate');

    window.print();

    setTimeout(() => {
      document.body.classList.remove('printing-merit-certificate');
      const el = document.getElementById('admin-certificate-print-style');
      if (el) el.remove();
    }, 1000);
  };

  return (
    <div className="merit-certificate-print-root fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="modal-pop-enter bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-5xl w-full overflow-hidden flex flex-col max-h-[94vh] print:max-h-none print:border-none print:shadow-none print:rounded-none">
        {/* Toolbar (hidden in print) */}
        <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                KPRCAS Merit &amp; Rank Certificate Preview
              </h3>
              <p className="text-[11px] text-slate-500">
                {student.fullName} ({student.rollNumber}) • Formatted for 1-Page A4 Landscape PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={titlePreset}
              onChange={(e) => setTitlePreset(e.target.value as CertificateTitlePreset)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="Certificate of Academic Merit">Certificate of Academic Merit</option>
              <option value="Department Rank Holder Citation">Department Rank Holder Citation</option>
              <option value="Academic Excellence & Distinction Award">
                Academic Excellence &amp; Distinction Award
              </option>
            </select>

            {student.yearCategory !== 'Other' && (
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setScopeChoice('batch')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    scopeChoice === 'batch'
                      ? 'bg-csda-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {student.yearCategory} Rank
                </button>
                <button
                  type="button"
                  onClick={() => setScopeChoice('department')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    scopeChoice === 'department'
                      ? 'bg-csda-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Dept Rank
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handlePrintCertificate}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save Certificate PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition-colors"
              title="Close Certificate Preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Formal Certificate Body */}
        <div className="merit-certificate-sheet p-5 sm:p-8 overflow-y-auto bg-white text-slate-900">
          <div className="border-[6px] border-double border-csda-900 rounded-xl p-6 sm:p-10 relative bg-gradient-to-br from-white via-amber-50/20 to-csda-50/25 print:bg-white">
            <div className="border border-amber-400/70 rounded-lg p-5 sm:p-8 space-y-6">
              {/* Institutional Header */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="flex items-center gap-4">
                  <div
                    className="inline-flex items-center justify-center rounded-xl px-3 py-1.5 border border-slate-200"
                    style={{ backgroundColor: '#ffffff' }}
                  >
                    <img
                      src="/kprcas-logo.png"
                      alt="KPR College of Arts Science and Research"
                      className="h-12 sm:h-14 w-auto object-contain"
                    />
                  </div>
                  <div className="text-center sm:text-left">
                    <p className="text-xs font-extrabold uppercase tracking-widest text-csda-800">
                      KPR College of Arts Science and Research
                    </p>
                    <p className="text-sm font-bold text-slate-800">
                      Department of B.Sc. Computer Science with Data Analytics (CSDA)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Arasur, Coimbatore • Official Academic Recognition Ledger
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900">
                  <Award className="w-5 h-5 text-amber-600" />
                  <div className="text-left">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700">
                      Rank Standing
                    </span>
                    <span className="text-sm font-black font-mono">
                      {formatOrdinal(selectedRank)}
                      {selectedTotal > 0 ? ` / ${selectedTotal}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Certificate Proclamation */}
              <div className="text-center space-y-3 py-2">
                <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-amber-700">
                  Honors &amp; Academic Recognition
                </p>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 uppercase">
                  {titlePreset}
                </h1>
                <p className="text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed pt-2">
                  This is to certify that
                </p>
                <p className="text-2xl sm:text-3xl font-black text-csda-900 tracking-tight">
                  {student.fullName}
                </p>
                <p className="text-xs sm:text-sm font-mono font-bold text-slate-600">
                  Roll No: <span className="text-slate-900">{student.rollNumber}</span>
                  {student.yearCategory !== 'Other' ? ` • ${student.yearCategory}` : ''}
                </p>
                <p className="text-sm text-slate-700 max-w-2xl mx-auto leading-relaxed pt-1">
                  has demonstrated exemplary academic performance in the{' '}
                  <span className="font-bold text-slate-900">{scopeLabel}</span> under the{' '}
                  <span className="font-semibold">Core + Allied + Skill Based</span> CSDA curriculum,
                  achieving{' '}
                  <span className="font-extrabold text-csda-900">
                    {formatOrdinal(selectedRank)} Rank
                  </span>{' '}
                  with a cumulative{' '}
                  <span className="font-extrabold text-emerald-700">
                    CGPA of {student.displayCgpa}
                  </span>{' '}
                  ({student.displayOverallPercentage} overall).
                </p>
              </div>

              {/* Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Cumulative CGPA
                  </span>
                  <span className="text-lg font-black font-mono text-csda-900">
                    {student.displayCgpa} / 10.00
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Overall Percentage
                  </span>
                  <span className="text-lg font-black font-mono text-emerald-700">
                    {student.displayOverallPercentage}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Credits Earned
                  </span>
                  <span className="text-lg font-black font-mono text-slate-800">
                    {student.completedCredits} / {student.totalEligibleCredits}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Classification Standing
                  </span>
                  <span className="text-xs font-extrabold text-slate-900 block mt-1">
                    {classification?.label ?? 'Active Academic Record'}
                  </span>
                </div>
              </div>

              {/* Verification Metadata & Signature Block */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-t border-slate-200">
                <div className="text-[11px] text-slate-500 space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Department Portal Verified Citation</span>
                  </div>
                  <p className="font-mono">
                    Date of Issue: {new Date().toLocaleDateString()} • Semesters Completed:{' '}
                    {student.completedSemestersCount}/6
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-8 text-center min-w-[280px]">
                  <div className="pt-6">
                    <div className="border-t border-slate-400 pt-1.5">
                      <p className="text-xs font-bold text-slate-900">Class Advisor</p>
                      <p className="text-[10px] text-slate-500">Department of CSDA</p>
                    </div>
                  </div>
                  <div className="pt-6">
                    <div className="border-t border-slate-400 pt-1.5">
                      <p className="text-xs font-bold text-slate-900">Head of Department</p>
                      <p className="text-[10px] text-slate-500">B.Sc. CSDA — KPRCAS</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
