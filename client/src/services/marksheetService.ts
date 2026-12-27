import { supabase } from '../lib/supabase';
import { AdminStudentMarksheet, MarksheetRecord, MarksheetVerificationStatus } from '../types';
import { createServiceError, requireCurrentUserId } from './supabaseHelpers';
import { getYearFromRollNumber } from '../utils/yearCategory';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
]);

function mapMarksheetRow(row: any): MarksheetRecord {
  const statusRaw = row.verification_status;
  const verificationStatus: MarksheetVerificationStatus =
    statusRaw === 'verified' || statusRaw === 'reupload_needed' ? statusRaw : 'pending';
  return {
    id: row.id,
    studentId: row.student_id,
    semesterNumber: row.semester_number,
    fileName: row.file_name,
    filePath: row.file_path,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    uploadedAt: row.uploaded_at,
    updatedAt: row.updated_at,
    verificationStatus,
    adminRemark: row.admin_remark || '',
    studentNote: row.student_note || '',
    verifiedAt: row.verified_at || null
  };
}

async function extractFnErrorMessage(fnError: any, fallback: string): Promise<string> {
  let msg = fnError?.message || fallback;
  try {
    const ctx = fnError?.context;
    if (ctx && typeof ctx.json === 'function') {
      const errBody = await ctx.json();
      if (errBody?.message) msg = errBody.message;
    }
  } catch {
    // ignore parse fallback
  }
  return msg;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const marksheetService = {
  async getMyMarksheets(): Promise<MarksheetRecord[]> {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from('marksheets')
      .select('*')
      .eq('student_id', userId)
      .order('semester_number', { ascending: true });

    if (error) {
      throw createServiceError(error.message || 'Failed to load your marksheets.', 500);
    }

    return (data || []).map(mapMarksheetRow);
  },

  async uploadMarksheet(
    semesterNumber: number,
    file: File,
    studentNote = ''
  ): Promise<MarksheetRecord> {
    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      throw createServiceError('File size must be under 10 MB.', 400);
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      throw createServiceError('Only PDF, JPG, PNG, or WEBP files are supported.', 400);
    }

    const formData = new FormData();
    formData.append('semesterNumber', String(semesterNumber));
    formData.append('file', file);
    if (studentNote.trim()) {
      formData.append('studentNote', studentNote.trim());
    }

    const { data, error } = await supabase.functions.invoke('marksheet-drive', {
      body: formData
    });

    if (error) {
      const msg = await extractFnErrorMessage(error, 'Failed to upload marksheet.');
      throw createServiceError(msg, 400);
    }

    if (!data?.success || !data?.marksheet) {
      throw createServiceError(data?.message || 'Failed to upload marksheet.', 400);
    }

    return mapMarksheetRow(data.marksheet);
  },

  async saveStudentNote(marksheetId: string, studentNote: string): Promise<MarksheetRecord> {
    const { data, error } = await supabase.functions.invoke('marksheet-drive', {
      body: {
        action: 'student-note',
        marksheetId,
        studentNote
      }
    });

    if (error) {
      const msg = await extractFnErrorMessage(error, 'Failed to save student clarification note.');
      throw createServiceError(msg, 400);
    }

    if (!data?.success || !data?.marksheet) {
      throw createServiceError(data?.message || 'Failed to save student clarification note.', 400);
    }

    return mapMarksheetRow(data.marksheet);
  },

  async verifyMarksheet(
    marksheetId: string,
    status: MarksheetVerificationStatus,
    remark = ''
  ): Promise<MarksheetRecord> {
    const { data, error } = await supabase.functions.invoke('marksheet-drive', {
      body: {
        action: 'verify',
        marksheetId,
        status,
        remark
      }
    });

    if (error) {
      const msg = await extractFnErrorMessage(error, 'Failed to update marksheet verification.');
      throw createServiceError(msg, 400);
    }

    if (!data?.success || !data?.marksheet) {
      throw createServiceError(data?.message || 'Failed to update marksheet verification.', 400);
    }

    return mapMarksheetRow(data.marksheet);
  },

  async deleteMarksheet(semesterNumber: number): Promise<void> {
    const { data, error } = await supabase.functions.invoke('marksheet-drive', {
      body: {
        action: 'delete',
        semesterNumber
      }
    });

    if (error) {
      const msg = await extractFnErrorMessage(error, 'Failed to delete marksheet.');
      throw createServiceError(msg, 400);
    }

    if (!data?.success) {
      throw createServiceError(data?.message || 'Failed to delete marksheet.', 400);
    }
  },

  async getSignedUrl(filePath: string): Promise<string> {
    const { data, error } = await supabase.functions.invoke('marksheet-drive', {
      body: {
        action: 'signed-url',
        filePath
      }
    });

    if (error) {
      const msg = await extractFnErrorMessage(error, 'Unable to open document preview.');
      throw createServiceError(msg, 403);
    }

    if (!data?.success || !data?.signedUrl) {
      throw createServiceError(data?.message || 'Unable to generate secure document link.', 400);
    }

    return String(data.signedUrl);
  },

  async getAllStudentsMarksheets(): Promise<AdminStudentMarksheet[]> {
    const { data, error } = await supabase
      .from('marksheets')
      .select(
        'id, student_id, semester_number, file_name, file_path, mime_type, file_size, uploaded_at, updated_at, verification_status, admin_remark, student_note, verified_at, profiles:student_id (full_name, register_number, college_email)'
      )
      .order('uploaded_at', { ascending: false });

    if (error) {
      throw createServiceError(error.message || 'Failed to load uploaded student documents.', 403);
    }

    return (data || []).map((row: any) => {
      const base = mapMarksheetRow(row);
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const rollNumber = prof?.register_number || 'N/A';
      return {
        ...base,
        studentName: prof?.full_name || 'Student',
        rollNumber,
        yearCategory: getYearFromRollNumber(rollNumber),
        email: prof?.college_email || ''
      };
    });
  },

  async downloadMarksheetsZip(
    docs: AdminStudentMarksheet[],
    zipFileName: string,
    onProgress?: (completed: number, total: number) => void
  ): Promise<void> {
    if (docs.length === 0) {
      throw createServiceError('No marksheets available to export for this filter.', 400);
    }

    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    let completed = 0;

    for (const doc of docs) {
      const signedUrl = await this.getSignedUrl(doc.filePath);
      const response = await fetch(signedUrl);
      if (!response.ok) {
        throw createServiceError(`Failed to fetch ${doc.fileName}`, 500);
      }
      const blob = await response.blob();
      const safeYear = doc.yearCategory.replace(/\s+/g, '_');
      const safeName = doc.studentName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const extMatch = doc.fileName.match(/\.[a-zA-Z0-9]+$/);
      const ext = extMatch ? extMatch[0] : '.pdf';
      const entryPath = `${safeYear}/${doc.rollNumber}_${safeName}/Semester_${doc.semesterNumber}_${doc.rollNumber}${ext}`;
      zip.file(entryPath, blob);

      completed += 1;
      onProgress?.(completed, docs.length);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', zipFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
};
