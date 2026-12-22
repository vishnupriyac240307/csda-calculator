import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  FileSearch,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Save
} from 'lucide-react';
import type { OcrExtractionResult } from '../utils/marksheetOcr';
import type { SubjectMarkEntry } from '../types';
import { validateMarks } from '../utils/calculation';

interface OcrAutoFillModalProps {
  isOpen: boolean;
  semester: number;
  fileName?: string;
  isScanning: boolean;
  scanStage?: string;
  scanPercent?: number;
  scanError?: string | null;
  result: OcrExtractionResult | null;
  existingMarks: Record<string, number | null>;
  onClose: () => void;
  onApply: (entries: SubjectMarkEntry[], openSemesterTable: boolean) => Promise<void>;
}

export const OcrAutoFillModal: React.FC<OcrAutoFillModalProps> = ({
  isOpen,
  semester,
  fileName,
  isScanning,
  scanStage,
  scanPercent,
  scanError,
  result,
  existingMarks,
  onClose,
  onApply
}) => {
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);

  useEffect(() => {
    if (!result) return;
    const initial: Record<string, string> = {};
    for (const m of result.matches) {
      if (m.extractedMark !== null && m.extractedMark !== undefined) {
        initial[m.subjectId] = String(m.extractedMark);
      } else if (existingMarks[m.subjectId] !== null && existingMarks[m.subjectId] !== undefined) {
        initial[m.subjectId] = String(existingMarks[m.subjectId]);
      } else {
        initial[m.subjectId] = '';
      }
    }
    setDraftValues(initial);
    setSaveError(null);
    setShowRawText(false);
  }, [result, existingMarks]);

  if (!isOpen) return null;

  const hasValidationErrors = Boolean(
    result?.matches.some((m) => {
      const raw = draftValues[m.subjectId] ?? '';
      return !validateMarks(raw, m.maxMarks).isValid;
    })
  );

  const handleConfirm = async (openSemesterTable: boolean) => {
    if (!result || hasValidationErrors) return;

    const entries: SubjectMarkEntry[] = result.matches.map((m) => {
      const raw = draftValues[m.subjectId] ?? '';
      const val = validateMarks(raw, m.maxMarks);
      return {
        subjectId: m.subjectId,
        marksObtained: val.numericValue
      };
    });

    try {
      setSaving(true);
      setSaveError(null);
      await onApply(entries, openSemesterTable);
    } catch (err: any) {
      setSaveError(err?.response?.data?.message || err?.message || 'Failed to save marks.');
    } finally {
      setSaving(false);
    }
  };

  const methodLabel =
    result?.sourceMethod === 'pdf-text'
      ? 'PDF Text Extraction'
      : result?.sourceMethod === 'pdf-ocr'
      ? 'Scanned PDF OCR'
      : 'Image OCR Scan';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-csda-900 to-csda-800 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold tracking-tight">
                OCR Marksheet Auto-Fill — Semester {semester}
              </h3>
              {fileName && (
                <p className="text-xs text-csda-200 font-mono truncate">{fileName}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-2 rounded-lg text-csda-200 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close OCR Auto-Fill"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {isScanning ? (
            <div className="py-10 flex flex-col items-center text-center space-y-4">
              <Loader2 className="w-10 h-10 text-csda-600 animate-spin" />
              <div className="space-y-1 max-w-sm w-full">
                <p className="text-sm font-bold text-slate-900">
                  {scanStage || 'Scanning marksheet for subject marks...'}
                </p>
                <p className="text-xs text-slate-500">
                  Reading text cleanly in your browser so your marksheet stays private.
                </p>
                {typeof scanPercent === 'number' && (
                  <div className="pt-2">
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-csda-600 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(5, scanPercent))}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 mt-1">{scanPercent}%</p>
                  </div>
                )}
              </div>
            </div>
          ) : scanError ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Could not scan this marksheet</p>
                <p className="mt-0.5">{scanError}</p>
              </div>
            </div>
          ) : result ? (
            <>
              {/* Match Summary Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <FileSearch className="w-4 h-4 text-csda-600" />
                  <span>{methodLabel}:</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold ${
                      result.matchedCount > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    Matched {result.matchedCount} of {result.totalEligibleSubjects} subjects
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">
                  Review or edit any mark below before saving.
                </span>
              </div>

              {saveError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}

              {/* Subject Rows */}
              <div className="rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
                {result.matches.map((match) => {
                  const raw = draftValues[match.subjectId] ?? '';
                  const val = validateMarks(raw, match.maxMarks);
                  const hadExisting =
                    existingMarks[match.subjectId] !== null &&
                    existingMarks[match.subjectId] !== undefined;
                  const diffFromExisting =
                    match.extractedMark !== null &&
                    hadExisting &&
                    Number(existingMarks[match.subjectId]) !== match.extractedMark;

                  return (
                    <div
                      key={match.subjectId}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-slate-50/60"
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {match.code}
                          </span>
                          <p className="text-xs sm:text-sm font-bold text-slate-900">
                            {match.name}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          <span className="text-slate-500">
                            Max: <strong>{match.maxMarks}</strong> • Credits:{' '}
                            <strong>{match.credits}</strong>
                          </span>

                          {match.extractedMark !== null ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              OCR Detected
                            </span>
                          ) : hadExisting ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-semibold">
                              Saved Mark Preserved
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                              Not Auto-Detected
                            </span>
                          )}

                          {diffFromExisting && (
                            <span className="text-[10px] text-slate-500 font-mono">
                              (Previous: {existingMarks[match.subjectId]})
                            </span>
                          )}
                        </div>

                        {match.matchedLine && (
                          <p
                            className="text-[10px] text-slate-400 font-mono truncate max-w-md"
                            title={match.matchedLine}
                          >
                            Matched line: “{match.matchedLine}”
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className="w-28">
                          <input
                            type="number"
                            step="any"
                            min={0}
                            max={match.maxMarks}
                            value={raw}
                            onChange={(e) =>
                              setDraftValues((prev) => ({
                                ...prev,
                                [match.subjectId]: e.target.value
                              }))
                            }
                            placeholder={`0 - ${match.maxMarks}`}
                            className={`w-full px-3 py-1.5 rounded-lg border text-sm font-mono font-bold text-center focus:outline-none focus:ring-2 ${
                              val.isValid
                                ? 'border-slate-300 focus:ring-csda-500 text-slate-900'
                                : 'border-rose-400 focus:ring-rose-500 text-rose-700 bg-rose-50'
                            }`}
                          />
                          {!val.isValid && (
                            <p className="text-[10px] text-rose-600 mt-0.5 text-center">
                              0 – {match.maxMarks}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Raw Text Accordion for verification */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600"
                >
                  <span>Inspect raw extracted OCR text</span>
                  {showRawText ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showRawText && (
                  <pre className="p-3 bg-slate-900 text-slate-100 text-[11px] font-mono max-h-40 overflow-auto whitespace-pre-wrap">
                    {result.rawText.trim() || '(No text extracted)'}
                  </pre>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            {isScanning || scanError ? 'Close' : 'Skip Auto-Fill'}
          </button>

          {result && !isScanning && (
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                disabled={saving || hasValidationErrors}
                onClick={() => handleConfirm(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:border-csda-400 text-slate-800 text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-csda-600" />
                )}
                <span>Save to Semester {semester}</span>
              </button>

              <button
                type="button"
                disabled={saving || hasValidationErrors}
                onClick={() => handleConfirm(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
                <span>Save &amp; Open Semester {semester} Table</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
