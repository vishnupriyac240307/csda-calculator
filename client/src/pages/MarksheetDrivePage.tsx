import React, { useState, useEffect, useRef } from 'react';
import {
  HardDrive,
  Upload,
  RefreshCw,
  Trash2,
  Eye,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Loader2,
  FolderOpen
} from 'lucide-react';
import { marksheetService, formatFileSize } from '../services/marksheetService';
import { compressMarksheetImageIfNeeded } from '../utils/imageCompression';
import { MarksheetRecord } from '../types';
import { MarksheetPreviewModal } from '../components/MarksheetPreviewModal';
import { DepartmentNoticeBanner } from '../components/DepartmentNoticeBanner';
import { useAuth } from '../context/AuthContext';

const SEMESTERS = [1, 2, 3, 4, 5, 6];

export const MarksheetDrivePage: React.FC = () => {
  const { user } = useAuth();
  const [marksheets, setMarksheets] = useState<Record<number, MarksheetRecord>>({});
  const [loading, setLoading] = useState(true);
  const [busySemester, setBusySemester] = useState<number | null>(null);
  const [previewLoadingSem, setPreviewLoadingSem] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deleteTargetSem, setDeleteTargetSem] = useState<number | null>(null);

  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    mimeType: string;
    fileSize: number;
    semesterNumber: number;
    studentLabel?: string;
    signedUrl: string;
  } | null>(null);

  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const fetchMarksheets = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const list = await marksheetService.getMyMarksheets();
      const bySem: Record<number, MarksheetRecord> = {};
      for (const item of list) {
        bySem[item.semesterNumber] = item;
      }
      setMarksheets(bySem);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to load your Marksheet Drive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMarksheets();
  }, []);

  const triggerFilePicker = (semester: number) => {
    const input = fileInputRefs.current[semester];
    if (input) {
      input.value = '';
      input.click();
    }
  };

  const handleFileSelected = async (semester: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setBusySemester(semester);
      const isReupload = Boolean(marksheets[semester]);
      const outcome = await compressMarksheetImageIfNeeded(file);
      const saved = await marksheetService.uploadMarksheet(semester, outcome.file);
      setMarksheets((prev) => ({ ...prev, [semester]: saved }));
      const compressionNote = outcome.wasCompressed
        ? ` (auto-compressed ${formatFileSize(outcome.originalSize)} → ${formatFileSize(outcome.finalSize)})`
        : '';
      setSuccessMsg(
        isReupload
          ? `Semester ${semester} marksheet replaced successfully${compressionNote}.`
          : `Semester ${semester} marksheet uploaded successfully${compressionNote}.`
      );
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Upload failed.');
    } finally {
      setBusySemester(null);
    }
  };

  const handleView = async (semester: number) => {
    const doc = marksheets[semester];
    if (!doc) return;

    setErrorMsg(null);
    try {
      setPreviewLoadingSem(semester);
      const signedUrl = await marksheetService.getSignedUrl(doc.filePath);
      setPreviewDoc({
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        semesterNumber: doc.semesterNumber,
        studentLabel: user ? `${user.fullName} (${user.rollNumber})` : undefined,
        signedUrl
      });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Could not open marksheet preview.');
    } finally {
      setPreviewLoadingSem(null);
    }
  };

  const confirmDelete = async () => {
    if (deleteTargetSem === null) return;
    const semester = deleteTargetSem;
    setDeleteTargetSem(null);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setBusySemester(semester);
      await marksheetService.deleteMarksheet(semester);
      setMarksheets((prev) => {
        const next = { ...prev };
        delete next[semester];
        return next;
      });
      setSuccessMsg(`Semester ${semester} marksheet deleted.`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete marksheet.');
    } finally {
      setBusySemester(null);
    }
  };

  const uploadedCount = Object.keys(marksheets).length;

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-csda-600 animate-spin" />
        <p className="text-slate-600 text-sm font-medium mt-3">Loading your Marksheet Drive...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-csda-900 to-csda-800 text-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-csda-200 text-xs font-semibold border border-white/10">
            <HardDrive className="w-3.5 h-3.5 text-sky-300" />
            <span>Personal Academic Drive</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Semester Marksheets Drive
          </h1>
          <p className="text-xs sm:text-sm text-csda-200">
            Upload your official Semester 1 to 6 marksheets separately (PDF, JPG, PNG, or WEBP up to 10 MB). Administrators can view your uploaded documents for verification.
          </p>
        </div>

        <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-5 py-3.5 text-center flex-shrink-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-csda-200 block">
            Uploaded
          </span>
          <span className="text-2xl sm:text-3xl font-black font-mono text-white">
            {uploadedCount} / 6
          </span>
        </div>
      </div>

      {/* Department Notice Banner (if published by Admin) */}
      <DepartmentNoticeBanner />

      {/* Feedback Alerts */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 6 Semester Marksheet Slots */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden divide-y divide-slate-100">
        {SEMESTERS.map((sem) => {
          const doc = marksheets[sem];
          const isBusy = busySemester === sem;
          const isPreviewLoading = previewLoadingSem === sem;
          const isPdf = doc?.mimeType === 'application/pdf';

          return (
            <div
              key={sem}
              className="p-5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              {/* Hidden File Input per Semester */}
              <input
                ref={(el) => {
                  fileInputRefs.current[sem] = el;
                }}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => handleFileSelected(sem, e)}
              />

              {/* Left Info */}
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                    doc
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-100 border-slate-200 text-slate-400'
                  }`}
                >
                  {doc ? (
                    isPdf ? (
                      <FileText className="w-6 h-6" />
                    ) : (
                      <ImageIcon className="w-6 h-6" />
                    )
                  ) : (
                    <FolderOpen className="w-6 h-6" />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900">
                      Semester {sem} Marksheet
                    </h2>
                    {doc ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Uploaded</span>
                        </span>
                        {doc.verificationStatus === 'verified' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                            <ShieldCheck className="w-3 h-3 text-teal-600" />
                            <span>Verified by Admin</span>
                          </span>
                        )}
                        {doc.verificationStatus === 'pending' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Pending Review</span>
                          </span>
                        )}
                        {doc.verificationStatus === 'reupload_needed' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                            <AlertTriangle className="w-3 h-3 text-rose-600" />
                            <span>Re-upload Needed</span>
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                        Not Uploaded
                      </span>
                    )}
                  </div>

                  {doc && doc.verificationStatus === 'reupload_needed' && (
                    <div className="mt-1.5 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      <span className="font-bold">Admin Remark:</span>{' '}
                      {doc.adminRemark || 'Please re-upload a clearer marksheet copy.'}
                    </div>
                  )}

                  {doc ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap font-mono">
                      <span className="font-sans font-semibold text-slate-700 truncate max-w-[240px] sm:max-w-[340px]">
                        {doc.fileName}
                      </span>
                      <span>•</span>
                      <span>{formatFileSize(doc.fileSize)}</span>
                      <span>•</span>
                      <span>
                        {new Date(doc.uploadedAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No file uploaded yet for Semester {sem}. Upload PDF or clear photo/scan.
                    </p>
                  )}
                </div>
              </div>

              {/* Right Action Buttons on the Side */}
              <div className="flex items-center gap-2 flex-wrap md:flex-nowrap flex-shrink-0">
                {doc ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleView(sem)}
                      disabled={isBusy || isPreviewLoading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-csda-50 hover:bg-csda-100 text-csda-700 border border-csda-200 text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      {isPreviewLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>View</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerFilePicker(sem)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>{isBusy ? 'Updating...' : 'Reupload'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTargetSem(sem)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => triggerFilePicker(sem)}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Marksheet</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTargetSem !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Delete Semester {deleteTargetSem} Marksheet?
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              This will permanently remove{' '}
              <span className="font-semibold text-slate-800">
                {marksheets[deleteTargetSem]?.fileName}
              </span>{' '}
              from your drive. You can upload a new one anytime.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTargetSem(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-sm"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      <MarksheetPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
};
