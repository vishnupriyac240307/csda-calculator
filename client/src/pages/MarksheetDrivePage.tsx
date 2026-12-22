import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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
  FolderOpen,
  MessageSquare,
  Send,
  Sparkles
} from 'lucide-react';
import { marksheetService, formatFileSize } from '../services/marksheetService';
import { academicService } from '../services/academicService';
import { curriculumService } from '../services/curriculumService';
import { getSemesterSubjects, initialCurriculum } from '../data/curriculum';
import { compressMarksheetImageIfNeeded } from '../utils/imageCompression';
import {
  extractMarksFromFile,
  extractMarksFromSignedUrl,
  OcrExtractionResult
} from '../utils/marksheetOcr';
import { CurriculumConfig, MarksheetRecord, SubjectDefinition, SubjectMarkEntry } from '../types';
import { MarksheetPreviewModal } from '../components/MarksheetPreviewModal';
import { OcrAutoFillModal } from '../components/OcrAutoFillModal';
import { DepartmentNoticeBanner } from '../components/DepartmentNoticeBanner';
import { useAuth } from '../context/AuthContext';

const SEMESTERS = [1, 2, 3, 4, 5, 6];

export const MarksheetDrivePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [curriculum, setCurriculum] = useState<CurriculumConfig>(initialCurriculum);
  const [marksheets, setMarksheets] = useState<Record<number, MarksheetRecord>>({});
  const [loading, setLoading] = useState(true);
  const [busySemester, setBusySemester] = useState<number | null>(null);
  const [previewLoadingSem, setPreviewLoadingSem] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deleteTargetSem, setDeleteTargetSem] = useState<number | null>(null);
  const [dragOverSem, setDragOverSem] = useState<number | null>(null);
  const [thumbnailUrls, setThumbnailUrls] = useState<Record<number, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [editingNoteSem, setEditingNoteSem] = useState<number | null>(null);
  const [savingNoteSem, setSavingNoteSem] = useState<number | null>(null);

  const [ocrModal, setOcrModal] = useState<{
    semester: number;
    fileName: string;
    isScanning: boolean;
    stage: string;
    percent: number;
    error: string | null;
    result: OcrExtractionResult | null;
    existingMarks: Record<string, number | null>;
  } | null>(null);

  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    mimeType: string;
    fileSize: number;
    semesterNumber: number;
    studentLabel?: string;
    signedUrl: string;
  } | null>(null);

  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const refreshImageThumbnails = async (records: MarksheetRecord[]) => {
    const imageDocs = records.filter((item) => item.mimeType.startsWith('image/'));
    if (imageDocs.length === 0) {
      setThumbnailUrls({});
      return;
    }

    const entries = await Promise.all(
      imageDocs.map(async (item) => {
        try {
          const url = await marksheetService.getSignedUrl(item.filePath);
          return [item.semesterNumber, url] as const;
        } catch {
          return [item.semesterNumber, ''] as const;
        }
      })
    );

    const nextThumbs: Record<number, string> = {};
    for (const [sem, url] of entries) {
      if (url) nextThumbs[sem] = url;
    }
    setThumbnailUrls(nextThumbs);
  };

  const fetchMarksheets = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const list = await marksheetService.getMyMarksheets();
      const bySem: Record<number, MarksheetRecord> = {};
      const notesBySem: Record<number, string> = {};
      for (const item of list) {
        bySem[item.semesterNumber] = item;
        notesBySem[item.semesterNumber] = item.studentNote || '';
      }
      setMarksheets(bySem);
      setNoteDrafts(notesBySem);
      void refreshImageThumbnails(list);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to load your Marksheet Drive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMarksheets();
    curriculumService
      .getCurriculum()
      .then((res) => {
        if (res.success && res.curriculum) {
          setCurriculum(res.curriculum);
        }
      })
      .catch(() => null);
  }, []);

  const runOcrAutoFill = async (
    semester: number,
    fileName: string,
    scanner: (
      subjects: SubjectDefinition[],
      onProgress: (stage: string, pct?: number) => void
    ) => Promise<OcrExtractionResult>
  ) => {
    const subjects = getSemesterSubjects(semester, curriculum);

    setOcrModal({
      semester,
      fileName,
      isScanning: true,
      stage: 'Preparing marksheet OCR scanner...',
      percent: 8,
      error: null,
      result: null,
      existingMarks: {}
    });

    try {
      const [semRes, result] = await Promise.all([
        academicService.getSemesterRecord(semester).catch(() => null),
        scanner(subjects, (stage, pct) => {
          setOcrModal((prev) =>
            prev
              ? {
                  ...prev,
                  stage,
                  percent: typeof pct === 'number' ? pct : prev.percent
                }
              : prev
          );
        })
      ]);

      const existingMap: Record<string, number | null> = {};
      if (semRes?.success && semRes.data?.record?.marks) {
        for (const m of semRes.data.record.marks as SubjectMarkEntry[]) {
          existingMap[m.subjectId] = m.marksObtained;
        }
      }

      setOcrModal((prev) =>
        prev
          ? {
              ...prev,
              isScanning: false,
              stage: 'Complete',
              percent: 100,
              result,
              existingMarks: existingMap
            }
          : prev
      );
    } catch (err: any) {
      setOcrModal((prev) =>
        prev
          ? {
              ...prev,
              isScanning: false,
              error: err?.message || 'Unable to scan this marksheet file.'
            }
          : prev
      );
    }
  };

  const handleScanExisting = async (semester: number) => {
    const doc = marksheets[semester];
    if (!doc) return;

    await runOcrAutoFill(semester, doc.fileName, async (subjects, onProgress) => {
      const signedUrl = await marksheetService.getSignedUrl(doc.filePath);
      return extractMarksFromSignedUrl(
        signedUrl,
        doc.mimeType,
        doc.fileName,
        semester,
        subjects,
        onProgress
      );
    });
  };

  const handleApplyOcrMarks = async (
    entries: SubjectMarkEntry[],
    openSemesterTable: boolean
  ) => {
    if (!ocrModal) return;
    const sem = ocrModal.semester;
    await academicService.saveSemesterMarks(sem, entries);
    setOcrModal(null);

    if (openSemesterTable) {
      navigate(`/semesters?sem=${sem}`);
      return;
    }

    setSuccessMsg(`Semester ${sem} marks auto-filled and saved from your marksheet!`);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const triggerFilePicker = (semester: number) => {
    const input = fileInputRefs.current[semester];
    if (input) {
      input.value = '';
      input.click();
    }
  };

  const isSupportedMarksheetFile = (file: File): boolean => {
    const allowedMime = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (allowedMime.includes(file.type)) return true;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    return ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext);
  };

  const uploadMarksheetFile = async (semester: number, file: File) => {
    if (!isSupportedMarksheetFile(file)) {
      setErrorMsg('Unsupported file format. Please drop or select a PDF, JPG, PNG, or WEBP file.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setBusySemester(semester);
      const isReupload = Boolean(marksheets[semester]);
      const outcome = await compressMarksheetImageIfNeeded(file);
      const existingNote = (marksheets[semester]?.studentNote || noteDrafts[semester] || '').trim();
      const saved = await marksheetService.uploadMarksheet(semester, outcome.file, existingNote);
      setMarksheets((prev) => ({ ...prev, [semester]: saved }));
      setNoteDrafts((prev) => ({ ...prev, [semester]: saved.studentNote || '' }));

      if (saved.mimeType.startsWith('image/')) {
        try {
          const thumbUrl = await marksheetService.getSignedUrl(saved.filePath);
          setThumbnailUrls((prev) => ({ ...prev, [semester]: thumbUrl }));
        } catch {
          // ignore thumbnail fetch failure
        }
      } else {
        setThumbnailUrls((prev) => {
          const next = { ...prev };
          delete next[semester];
          return next;
        });
      }

      const compressionNote = outcome.wasCompressed
        ? ` (auto-compressed ${formatFileSize(outcome.originalSize)} → ${formatFileSize(outcome.finalSize)})`
        : '';
      setSuccessMsg(
        isReupload
          ? `Semester ${semester} marksheet replaced successfully${compressionNote}.`
          : `Semester ${semester} marksheet uploaded successfully${compressionNote}.`
      );
      setTimeout(() => setSuccessMsg(null), 5000);

      // Automatically extract marks from the uploaded file so students can auto-fill with one click
      void runOcrAutoFill(semester, file.name, (subjects, onProgress) =>
        extractMarksFromFile(file, file.type, file.name, semester, subjects, onProgress)
      );
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Upload failed.');
    } finally {
      setBusySemester(null);
    }
  };

  const handleFileSelected = async (semester: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadMarksheetFile(semester, file);
  };

  const handleSaveStudentNote = async (semester: number) => {
    const doc = marksheets[semester];
    if (!doc) return;

    const noteText = (noteDrafts[semester] || '').trim();
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setSavingNoteSem(semester);
      const updated = await marksheetService.saveStudentNote(doc.id, noteText);
      setMarksheets((prev) => ({ ...prev, [semester]: updated }));
      setNoteDrafts((prev) => ({ ...prev, [semester]: updated.studentNote || '' }));
      setEditingNoteSem(null);
      setSuccessMsg(
        noteText
          ? `Clarification note saved for Semester ${semester} marksheet.`
          : `Clarification note cleared for Semester ${semester} marksheet.`
      );
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to save note.');
    } finally {
      setSavingNoteSem(null);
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
      setThumbnailUrls((prev) => {
        const next = { ...prev };
        delete next[semester];
        return next;
      });
      setNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[semester];
        return next;
      });
      if (editingNoteSem === semester) {
        setEditingNoteSem(null);
      }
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
          const thumbUrl = thumbnailUrls[sem];
          const isDragOver = dragOverSem === sem;
          const isEditingNote = editingNoteSem === sem;
          const isSavingNote = savingNoteSem === sem;

          return (
            <div
              key={sem}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isBusy && dragOverSem !== sem) {
                  setDragOverSem(sem);
                }
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                setDragOverSem((prev) => (prev === sem ? null : prev));
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOverSem(null);
                if (isBusy) return;
                const droppedFile = e.dataTransfer.files?.[0];
                if (droppedFile) {
                  void uploadMarksheetFile(sem, droppedFile);
                }
              }}
              className={`p-5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                isDragOver
                  ? 'bg-csda-50/70 ring-2 ring-inset ring-csda-500'
                  : 'hover:bg-slate-50/70'
              }`}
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
              <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
                {doc && !isPdf && thumbUrl ? (
                  <button
                    type="button"
                    onClick={() => handleView(sem)}
                    title={`Preview Semester ${sem} marksheet`}
                    className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 border border-emerald-200 bg-slate-100 shadow-xs hover:ring-2 hover:ring-csda-500 transition-all"
                  >
                    <img
                      src={thumbUrl}
                      alt={`Semester ${sem} marksheet thumbnail`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : (
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                      isDragOver
                        ? 'bg-csda-100 border-csda-400 text-csda-700'
                        : doc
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
                )}

                <div className="min-w-0 space-y-1 flex-1">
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
                    <div className="space-y-2">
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

                      {/* Student Clarification Note Display / Editor */}
                      {isEditingNote ? (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 max-w-xl">
                          <input
                            type="text"
                            maxLength={300}
                            value={noteDrafts[sem] ?? ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [sem]: e.target.value }))
                            }
                            placeholder="Add a brief note/clarification for Department Admin..."
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-csda-500"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveStudentNote(sem)}
                              disabled={isSavingNote}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-csda-600 hover:bg-csda-700 text-white text-[11px] font-bold disabled:opacity-50"
                            >
                              {isSavingNote ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Send className="w-3 h-3" />
                              )}
                              <span>Save Note</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [sem]: doc.studentNote || ''
                                }));
                                setEditingNoteSem(null);
                              }}
                              disabled={isSavingNote}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : doc.studentNote ? (
                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 max-w-xl">
                          <span className="truncate" title={doc.studentNote}>
                            <span className="font-bold">Your Note to Admin:</span> {doc.studentNote}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setNoteDrafts((prev) => ({
                                ...prev,
                                [sem]: doc.studentNote || ''
                              }));
                              setEditingNoteSem(sem);
                            }}
                            className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 whitespace-nowrap"
                          >
                            Edit
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setNoteDrafts((prev) => ({ ...prev, [sem]: '' }));
                            setEditingNoteSem(sem);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-csda-700 hover:text-csda-900 hover:underline"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>
                            {doc.verificationStatus === 'reupload_needed'
                              ? 'Reply / add clarification note for Admin'
                              : 'Add note for Admin'}
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {isDragOver
                        ? `Drop PDF or image here to upload Semester ${sem} marksheet.`
                        : `Drag & drop a PDF/image here or click Upload Marksheet for Semester ${sem}.`}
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
                      onClick={() => handleScanExisting(sem)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors disabled:opacity-50"
                      title="Extract subject marks with OCR and auto-fill Semester Marks"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Scan Marks</span>
                    </button>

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

      {/* OCR Auto-Fill Review Modal */}
      <OcrAutoFillModal
        isOpen={Boolean(ocrModal)}
        semester={ocrModal?.semester || 1}
        fileName={ocrModal?.fileName}
        isScanning={Boolean(ocrModal?.isScanning)}
        scanStage={ocrModal?.stage}
        scanPercent={ocrModal?.percent}
        scanError={ocrModal?.error}
        result={ocrModal?.result || null}
        existingMarks={ocrModal?.existingMarks || {}}
        onClose={() => setOcrModal(null)}
        onApply={handleApplyOcrMarks}
      />
    </div>
  );
};
