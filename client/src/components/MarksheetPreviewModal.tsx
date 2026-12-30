import React from 'react';
import { X, ExternalLink, Download, FileText, Image as ImageIcon } from 'lucide-react';
import { formatFileSize } from '../services/marksheetService';

interface PreviewDocInfo {
  fileName: string;
  mimeType: string;
  fileSize: number;
  semesterNumber: number;
  studentLabel?: string;
  signedUrl: string;
}

interface MarksheetPreviewModalProps {
  doc: PreviewDocInfo | null;
  onClose: () => void;
  footerSlot?: React.ReactNode;
}

export const MarksheetPreviewModal: React.FC<MarksheetPreviewModalProps> = ({
  doc,
  onClose,
  footerSlot,
}) => {
  if (!doc) return null;

  const isPdf = doc.mimeType === 'application/pdf';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="modal-pop-enter bg-white rounded-2xl max-w-5xl w-full h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-csda-100 text-csda-700 flex items-center justify-center flex-shrink-0">
              {isPdf ? <FileText className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">{doc.fileName}</h3>
              <p className="text-xs text-slate-500 font-mono truncate">
                Semester {doc.semesterNumber}
                {doc.studentLabel ? ` • ${doc.studentLabel}` : ''} • {formatFileSize(doc.fileSize)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={doc.signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold btn-hover-slide"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open Tab</span>
            </a>

            <a
              href={doc.signedUrl}
              download={doc.fileName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-csda-600 hover:bg-csda-700 text-white text-xs font-semibold btn-hover-slide"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors"
              aria-label="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-2 sm:p-4">
          {isPdf ? (
            <iframe
              src={doc.signedUrl}
              title={doc.fileName}
              className="w-full h-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <img
              src={doc.signedUrl}
              alt={doc.fileName}
              className="max-w-full max-h-full object-contain rounded-lg shadow-md bg-white"
            />
          )}
        </div>

        {footerSlot && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-white">
            {footerSlot}
          </div>
        )}
      </div>
    </div>
  );
};
