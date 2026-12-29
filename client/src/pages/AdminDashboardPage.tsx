import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../services/adminService';
import { marksheetService, formatFileSize } from '../services/marksheetService';
import { cohortService } from '../services/cohortService';
import {
  CohortConfig,
  getActiveCohortConfig,
  getYearFromRollNumber
} from '../utils/yearCategory';
import {
  StudentAdminData,
  AdminStats,
  AdminStudentMarksheet,
  StudentYearCategory,
  MarksheetVerificationStatus
} from '../types';
import { MarksheetPreviewModal } from '../components/MarksheetPreviewModal';
import { AdminStudentMarksModal } from '../components/AdminStudentMarksModal';
import { AdminBatchAnalyticsChart } from '../components/AdminBatchAnalyticsChart';
import { AdminBatchComparisonCard } from '../components/AdminBatchComparisonCard';
import { AdminMeritCertificateModal } from '../components/AdminMeritCertificateModal';
import {
  Users,
  Award,
  TrendingUp,
  FileSpreadsheet,
  Printer,
  Search,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  MinusCircle,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  GraduationCap,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  Eye,
  X,
  Download,
  BookOpen,
  AlertTriangle,
  Ban,
  UserCheck,
  Trash2,
  Trophy,
  ArrowRight,
  MessageSquare,
  Lock,
  Unlock
} from 'lucide-react';

type SortOption = 'gpa-desc' | 'gpa-asc' | 'alpha-asc' | 'roll-asc';
type AdminTab = 'rankings' | 'documents';
type YearFilter = 'all' | StudentYearCategory;
type ComplianceFilter = 'all' | 'low-gpa' | 'missing-marksheets' | 'suspended';
type DocStatusFilter = 'all' | MarksheetVerificationStatus;

export const AdminDashboardPage: React.FC = () => {
  const [cohort, setCohort] = useState<CohortConfig>(getActiveCohortConfig());
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<StudentAdminData[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [allMarksheets, setAllMarksheets] = useState<AdminStudentMarksheet[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('rankings');
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [complianceFilter, setComplianceFilter] = useState<ComplianceFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('gpa-desc');

  // Documents filter & preview state
  const [docSearchTerm, setDocSearchTerm] = useState('');
  const [docSemesterFilter, setDocSemesterFilter] = useState<number | 'all'>('all');
  const [docYearFilter, setDocYearFilter] = useState<YearFilter>('all');
  const [docStatusFilter, setDocStatusFilter] = useState<DocStatusFilter>('all');
  const [exportingZip, setExportingZip] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
  const [selectedStudentForDocs, setSelectedStudentForDocs] = useState<StudentAdminData | null>(null);
  const [selectedStudentForMarks, setSelectedStudentForMarks] = useState<StudentAdminData | null>(null);
  const [selectedStudentForCertificate, setSelectedStudentForCertificate] = useState<StudentAdminData | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [previewSourceDoc, setPreviewSourceDoc] = useState<AdminStudentMarksheet | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    mimeType: string;
    fileSize: number;
    semesterNumber: number;
    studentLabel?: string;
    signedUrl: string;
  } | null>(null);

  // Verification & Account management state
  const [verifyingDocId, setVerifyingDocId] = useState<string | null>(null);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [bulkVerifying, setBulkVerifying] = useState(false);
  const [reuploadModalDoc, setReuploadModalDoc] = useState<AdminStudentMarksheet | null>(null);
  const [reuploadRemark, setReuploadRemark] = useState('');
  const [busyStudentActionId, setBusyStudentActionId] = useState<string | null>(null);
  const [lockingSemesterKey, setLockingSemesterKey] = useState<string | null>(null);
  const [deleteConfirmStudent, setDeleteConfirmStudent] = useState<StudentAdminData | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const yearOptions = useMemo<{ value: YearFilter; label: string; hint?: string }[]>(
    () => [
      { value: 'all', label: 'All Years' },
      { value: '1st Year', label: '1st Year', hint: `${cohort.firstYearPrefix}CSD` },
      { value: '2nd Year', label: '2nd Year', hint: `${cohort.secondYearPrefix}CSD` },
      { value: '3rd Year', label: '3rd Year', hint: `${cohort.thirdYearPrefix}CSD` }
    ],
    [cohort]
  );

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        setLoading(true);
        setError(null);
        const cfg = await cohortService.fetchCohortConfig().catch(() => getActiveCohortConfig());
        setCohort(cfg);
        const [data, docs] = await Promise.all([
          adminService.getStudentsPerformance(),
          marksheetService.getAllStudentsMarksheets().catch(() => [] as AdminStudentMarksheet[])
        ]);
        if (data.success) {
          setStudents(
            data.students.map((s) => ({
              ...s,
              yearCategory: getYearFromRollNumber(s.rollNumber, cfg)
            }))
          );
          setStats(data.stats);
        }
        setAllMarksheets(
          docs.map((d) => ({
            ...d,
            yearCategory: getYearFromRollNumber(d.rollNumber, cfg)
          }))
        );
      } catch (err: any) {
        console.error('Failed to load admin data', err);
        setError(err.response?.data?.message || 'Failed to load administrator portal data.');
      } finally {
        setLoading(false);
      }
    };

    fetchAdminData();
  }, []);

  const marksheetsByStudent = useMemo(() => {
    const map = new Map<string, AdminStudentMarksheet[]>();
    for (const doc of allMarksheets) {
      const list = map.get(doc.studentId) || [];
      list.push(doc);
      map.set(doc.studentId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.semesterNumber - b.semesterNumber);
    }
    return map;
  }, [allMarksheets]);

  const yearCounts = useMemo(() => {
    const counts: Record<YearFilter, number> = {
      all: students.length,
      '1st Year': 0,
      '2nd Year': 0,
      '3rd Year': 0,
      Other: 0
    };
    for (const s of students) {
      counts[s.yearCategory] = (counts[s.yearCategory] || 0) + 1;
    }
    return counts;
  }, [students]);

  // Year-Specific KPI Cards stats
  const activeKpiYear: YearFilter = activeTab === 'documents' ? docYearFilter : yearFilter;
  const displayedStats = useMemo<AdminStats | null>(() => {
    if (!stats) return null;
    if (activeKpiYear === 'all') return stats;

    const batch = students.filter((s) => s.yearCategory === activeKpiYear);
    const withCgpa = batch.filter((s) => s.cgpa !== null).map((s) => s.cgpa as number);
    return {
      totalStudents: batch.length,
      studentsWithCgpaCount: withCgpa.length,
      departmentAverageCGPA:
        withCgpa.length > 0 ? Number((withCgpa.reduce((a, b) => a + b, 0) / withCgpa.length).toFixed(2)) : null,
      highestCGPA: withCgpa.length > 0 ? Math.max(...withCgpa) : null,
      lowestCGPA: withCgpa.length > 0 ? Math.min(...withCgpa) : null,
      completedDegreeCount: batch.filter((s) => s.isFinalCGPA).length
    };
  }, [stats, students, activeKpiYear]);

  const handleBulkExportZip = async () => {
    if (filteredDocuments.length === 0 || exportingZip) return;
    try {
      setExportingZip(true);
      setZipProgress({ done: 0, total: filteredDocuments.length });
      const yearPart = docYearFilter === 'all' ? 'All_Years' : docYearFilter.replace(/\s+/g, '_');
      const semPart = docSemesterFilter === 'all' ? 'All_Semesters' : `Sem_${docSemesterFilter}`;
      const filename = `CSDA_Marksheets_${yearPart}_${semPart}_${new Date().toISOString().slice(0, 10)}.zip`;

      await marksheetService.downloadMarksheetsZip(filteredDocuments, filename, (done, total) => {
        setZipProgress({ done, total });
      });
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Failed to export marksheets ZIP.');
    } finally {
      setExportingZip(false);
      setZipProgress(null);
    }
  };

  const filteredDocuments = useMemo(() => {
    return allMarksheets.filter((doc) => {
      if (docYearFilter !== 'all' && doc.yearCategory !== docYearFilter) {
        return false;
      }
      if (docSemesterFilter !== 'all' && doc.semesterNumber !== docSemesterFilter) {
        return false;
      }
      if (docStatusFilter !== 'all' && doc.verificationStatus !== docStatusFilter) {
        return false;
      }
      if (docSearchTerm.trim()) {
        const term = docSearchTerm.toLowerCase().trim();
        return (
          doc.studentName.toLowerCase().includes(term) ||
          doc.rollNumber.toLowerCase().includes(term) ||
          doc.fileName.toLowerCase().includes(term) ||
          doc.email.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [allMarksheets, docSearchTerm, docSemesterFilter, docYearFilter, docStatusFilter]);

  const pendingDocsCount = useMemo(
    () => allMarksheets.filter((d) => d.verificationStatus === 'pending').length,
    [allMarksheets]
  );

  const visibleUnverifiedIds = useMemo(
    () =>
      filteredDocuments
        .filter((d) => d.verificationStatus !== 'verified')
        .map((d) => d.id),
    [filteredDocuments]
  );

  const allVisibleUnverifiedSelected =
    visibleUnverifiedIds.length > 0 &&
    visibleUnverifiedIds.every((id) => selectedDocIds.includes(id));

  const handleToggleSelectDoc = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleToggleSelectAllVisible = () => {
    if (allVisibleUnverifiedSelected) {
      setSelectedDocIds((prev) => prev.filter((id) => !visibleUnverifiedIds.includes(id)));
    } else {
      setSelectedDocIds((prev) => Array.from(new Set([...prev, ...visibleUnverifiedIds])));
    }
  };

  const handleBulkVerifySelected = async () => {
    if (selectedDocIds.length === 0 || bulkVerifying) return;
    const targetDocs = allMarksheets.filter(
      (d) => selectedDocIds.includes(d.id) && d.verificationStatus !== 'verified'
    );
    if (targetDocs.length === 0) {
      setSelectedDocIds([]);
      return;
    }

    try {
      setBulkVerifying(true);
      setActionFeedback(null);
      const updatedMap = new Map<string, AdminStudentMarksheet>();

      for (const doc of targetDocs) {
        const updated = await marksheetService.verifyMarksheet(doc.id, 'verified', '');
        updatedMap.set(doc.id, {
          ...doc,
          verificationStatus: updated.verificationStatus,
          adminRemark: updated.adminRemark,
          verifiedAt: updated.verifiedAt
        });
      }

      setAllMarksheets((prev) => prev.map((m) => updatedMap.get(m.id) || m));
      setSelectedDocIds([]);
      setActionFeedback({
        type: 'success',
        text: `Bulk verified ${updatedMap.size} selected marksheet${updatedMap.size === 1 ? '' : 's'}.`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err.message || 'Bulk verification encountered an error.'
      });
    } finally {
      setBulkVerifying(false);
    }
  };

  const podiumStudents = useMemo(() => {
    const pool =
      yearFilter === 'all'
        ? students
        : students.filter((s) => s.yearCategory === yearFilter);

    return [...pool]
      .filter((s) => s.cgpa !== null && s.accountStatus !== 'suspended')
      .sort((a, b) => {
        const diff = (b.cgpa ?? -1) - (a.cgpa ?? -1);
        if (diff !== 0) return diff;
        return a.rollNumber.localeCompare(b.rollNumber);
      })
      .slice(0, 3);
  }, [students, yearFilter]);

  const handleVerifyDoc = async (
    doc: AdminStudentMarksheet,
    status: MarksheetVerificationStatus,
    remark = ''
  ) => {
    try {
      setVerifyingDocId(doc.id);
      setActionFeedback(null);
      const updated = await marksheetService.verifyMarksheet(doc.id, status, remark);
      setAllMarksheets((prev) =>
        prev.map((m) =>
          m.id === doc.id
            ? {
                ...m,
                verificationStatus: updated.verificationStatus,
                adminRemark: updated.adminRemark,
                verifiedAt: updated.verifiedAt
              }
            : m
        )
      );
      setPreviewSourceDoc((prev) =>
        prev && prev.id === doc.id
          ? {
              ...prev,
              verificationStatus: updated.verificationStatus,
              adminRemark: updated.adminRemark,
              verifiedAt: updated.verifiedAt
            }
          : prev
      );
      setReuploadModalDoc(null);
      setReuploadRemark('');
      setSelectedDocIds((prev) => prev.filter((id) => id !== doc.id));
      setActionFeedback({
        type: 'success',
        text:
          status === 'verified'
            ? `Verified Semester ${doc.semesterNumber} marksheet for ${doc.rollNumber}.`
            : `Flagged Semester ${doc.semesterNumber} marksheet (${doc.rollNumber}) for re-upload.`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err.message || 'Failed to update marksheet verification status.'
      });
    } finally {
      setVerifyingDocId(null);
    }
  };

  const handleToggleStudentStatus = async (student: StudentAdminData) => {
    const nextStatus = student.accountStatus === 'suspended' ? 'active' : 'suspended';
    try {
      setBusyStudentActionId(student.id);
      setActionFeedback(null);
      await adminService.toggleStudentStatus(student.id, nextStatus);
      setStudents((prev) =>
        prev.map((s) => (s.id === student.id ? { ...s, accountStatus: nextStatus } : s))
      );
      setActionFeedback({
        type: 'success',
        text:
          nextStatus === 'suspended'
            ? `${student.fullName} (${student.rollNumber}) has been suspended.`
            : `${student.fullName} (${student.rollNumber}) has been reactivated.`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err.message || 'Failed to update student account status.'
      });
    } finally {
      setBusyStudentActionId(null);
    }
  };

  const handleToggleSemesterLock = async (
    studentId: string,
    semester: number,
    shouldLock: boolean
  ) => {
    const key = `${studentId}:${semester}`;
    try {
      setLockingSemesterKey(key);
      setActionFeedback(null);
      const nextLocked = await adminService.toggleSemesterLock(studentId, semester, shouldLock);

      setStudents((prev) =>
        prev.map((s) => (s.id === studentId ? { ...s, lockedSemesters: nextLocked } : s))
      );
      setSelectedStudentForMarks((prev) =>
        prev && prev.id === studentId ? { ...prev, lockedSemesters: nextLocked } : prev
      );
      setSelectedStudentForDocs((prev) =>
        prev && prev.id === studentId ? { ...prev, lockedSemesters: nextLocked } : prev
      );

      setActionFeedback({
        type: 'success',
        text: shouldLock
          ? `Semester ${semester} marks verified and locked.`
          : `Semester ${semester} marks unlocked for student editing.`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err.message || 'Failed to update semester lock status.'
      });
    } finally {
      setLockingSemesterKey(null);
    }
  };

  const handleConfirmDeleteStudent = async () => {
    if (!deleteConfirmStudent) return;
    const target = deleteConfirmStudent;
    try {
      setBusyStudentActionId(target.id);
      setActionFeedback(null);
      await adminService.deleteStudentAccount(target.id);
      setStudents((prev) => prev.filter((s) => s.id !== target.id));
      setAllMarksheets((prev) => prev.filter((m) => m.studentId !== target.id));
      setDeleteConfirmStudent(null);
      setActionFeedback({
        type: 'success',
        text: `Deleted student account for ${target.fullName} (${target.rollNumber}).`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err.message || 'Failed to delete student account.'
      });
    } finally {
      setBusyStudentActionId(null);
    }
  };

  const handleOpenDocument = async (doc: AdminStudentMarksheet) => {
    try {
      setPreviewLoadingId(doc.id);
      const signedUrl = await marksheetService.getSignedUrl(doc.filePath);
      setPreviewSourceDoc(doc);
      setPreviewDoc({
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        semesterNumber: doc.semesterNumber,
        studentLabel: `${doc.studentName} (${doc.rollNumber})`,
        signedUrl
      });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Unable to open document preview.');
    } finally {
      setPreviewLoadingId(null);
    }
  };

  // Filtered and Sorted list
  const processedStudents = useMemo(() => {
    let result = [...students];

    // Year filter (24CSD = 3rd Year, 25CSD = 2nd Year, 26CSD = 1st Year)
    if (yearFilter !== 'all') {
      result = result.filter((s) => s.yearCategory === yearFilter);
    }

    // Compliance filter
    if (complianceFilter === 'low-gpa') {
      result = result.filter((s) => s.cgpa !== null && s.cgpa < 6.5);
    } else if (complianceFilter === 'missing-marksheets') {
      result = result.filter((s) => {
        const docs = marksheetsByStudent.get(s.id) || [];
        const docSems = new Set(docs.map((d) => d.semesterNumber));
        return s.semesterDetails.some(
          (sem) => sem.status === 'Completed' && !docSems.has(sem.semester)
        );
      });
    } else if (complianceFilter === 'suspended') {
      result = result.filter((s) => s.accountStatus === 'suspended');
    }

    // Search filter
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      result = result.filter(
        (s) =>
          s.fullName.toLowerCase().includes(term) ||
          s.rollNumber.toLowerCase().includes(term) ||
          s.email.toLowerCase().includes(term) ||
          s.username.toLowerCase().includes(term)
      );
    }

    // Sorting
    result.sort((a, b) => {
      if (sortOption === 'gpa-desc') {
        const aVal = a.cgpa ?? -1;
        const bVal = b.cgpa ?? -1;
        if (bVal !== aVal) return bVal - aVal;
        return a.rollNumber.localeCompare(b.rollNumber);
      }
      if (sortOption === 'gpa-asc') {
        const aVal = a.cgpa ?? 999;
        const bVal = b.cgpa ?? 999;
        if (aVal !== bVal) return aVal - bVal;
        return a.rollNumber.localeCompare(b.rollNumber);
      }
      if (sortOption === 'alpha-asc') {
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortOption === 'roll-asc') {
        return a.rollNumber.localeCompare(b.rollNumber);
      }
      return 0;
    });

    return result;
  }, [students, yearFilter, complianceFilter, marksheetsByStudent, searchTerm, sortOption]);

  const isRankMode = sortOption === 'gpa-desc';
  const hasActiveFilter =
    yearFilter !== 'all' || complianceFilter !== 'all' || searchTerm.trim().length > 0;

  // Export currently filtered/sorted view to Excel (CSV with UTF-8 BOM)
  const handleExportExcel = () => {
    if (processedStudents.length === 0) return;

    const headers = [
      isRankMode ? 'Rank' : 'S.No',
      'Roll Number',
      'Year',
      'Account Status',
      'Student Name',
      'Email Address',
      'Username',
      'Sem 1 SGPA',
      'Sem 1 %',
      'Sem 2 SGPA',
      'Sem 2 %',
      'Sem 3 SGPA',
      'Sem 3 %',
      'Sem 4 SGPA',
      'Sem 4 %',
      'Sem 5 SGPA',
      'Sem 5 %',
      'Sem 6 SGPA',
      'Sem 6 %',
      'Cumulative CGPA',
      'Overall %',
      'Total Marks Obtained',
      'Total Max Marks',
      'Completed Credits',
      'Total Eligible Credits',
      'Completion Status',
      'Marksheets Uploaded',
      'Missing Completed Marksheets'
    ];

    const rows = processedStudents.map((s, idx) => {
      const docs = marksheetsByStudent.get(s.id) || [];
      const docSems = new Set(docs.map((d) => d.semesterNumber));
      const missingCompleted = s.semesterDetails
        .filter((sem) => sem.status === 'Completed' && !docSems.has(sem.semester))
        .map((sem) => `Sem ${sem.semester}`)
        .join('; ');

      return [
        idx + 1,
        `"${s.rollNumber}"`,
        `"${s.yearCategory}"`,
        `"${s.accountStatus === 'suspended' ? 'Suspended' : 'Active'}"`,
        `"${s.fullName}"`,
        `"${s.email}"`,
        `"${s.username}"`,
        s.semesters[1]?.sgpa !== null ? s.semesters[1]?.sgpa?.toFixed(2) : 'N/A',
        s.semesters[1]?.displayPercentage || 'N/A',
        s.semesters[2]?.sgpa !== null ? s.semesters[2]?.sgpa?.toFixed(2) : 'N/A',
        s.semesters[2]?.displayPercentage || 'N/A',
        s.semesters[3]?.sgpa !== null ? s.semesters[3]?.sgpa?.toFixed(2) : 'N/A',
        s.semesters[3]?.displayPercentage || 'N/A',
        s.semesters[4]?.sgpa !== null ? s.semesters[4]?.sgpa?.toFixed(2) : 'N/A',
        s.semesters[4]?.displayPercentage || 'N/A',
        s.semesters[5]?.sgpa !== null ? s.semesters[5]?.sgpa?.toFixed(2) : 'N/A',
        s.semesters[5]?.displayPercentage || 'N/A',
        s.semesters[6]?.sgpa !== null ? s.semesters[6]?.sgpa?.toFixed(2) : 'N/A',
        s.semesters[6]?.displayPercentage || 'N/A',
        s.cgpa !== null ? s.cgpa.toFixed(2) : 'N/A',
        s.displayOverallPercentage || 'N/A',
        s.totalMarksObtained ?? 0,
        s.totalMaxMarks ?? 0,
        s.completedCredits,
        s.totalEligibleCredits,
        `"${s.status}"`,
        `"${docs.length}/6"`,
        `"${missingCompleted || 'None'}"`
      ].join(',');
    });

    const yearPart = yearFilter === 'all' ? 'All_Years' : yearFilter.replace(/\s+/g, '_');
    const compliancePart =
      complianceFilter === 'low-gpa'
        ? 'CGPA_Below_6.50'
        : complianceFilter === 'missing-marksheets'
        ? 'Missing_Marksheets'
        : complianceFilter === 'suspended'
        ? 'Suspended'
        : 'All';
    const csvFilename = hasActiveFilter
      ? `CSDA_Filtered_${yearPart}_${compliancePart}_${new Date().toISOString().slice(0, 10)}.csv`
      : `CSDA_Student_Academic_Report_${new Date().toISOString().slice(0, 10)}.csv`;

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', csvFilename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export as PDF / Print in Full A4 Landscape
  const handlePrintPDF = () => {
    const style = document.createElement('style');
    style.id = 'admin-print-landscape-style';
    style.innerHTML = `
      @page {
        size: A4 landscape !important;
        margin: 0.6cm !important;
      }
      @media print {
        body {
          font-size: 8pt !important;
        }
        .admin-table-container {
          overflow: visible !important;
          border: none !important;
          box-shadow: none !important;
          padding: 0 !important;
          margin: 0 !important;
        }
        .admin-print-table {
          width: 100% !important;
          table-layout: fixed !important;
        }
        .admin-print-table th,
        .admin-print-table td {
          padding: 4px 3px !important;
          font-size: 7.5pt !important;
        }
      }
    `;
    document.head.appendChild(style);

    window.print();

    setTimeout(() => {
      const el = document.getElementById('admin-print-landscape-style');
      if (el) el.remove();
    }, 1000);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-csda-600 animate-spin" />
        <p className="text-slate-600 text-sm font-medium mt-3">
          Loading CSDA Department Academic Records...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto p-8">
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-red-800 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" />
          <h2 className="text-lg font-bold">Access Restricted</h2>
          <p className="text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard-shell max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner (Hidden in Print) */}
      <div className="bg-gradient-to-r from-csda-950 via-csda-900 to-navy-950 text-white rounded-2xl p-6 sm:p-8 shadow-xl no-print relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 text-csda-200 text-xs font-semibold mb-3 border border-white/10">
              <GraduationCap className="w-4 h-4 text-csda-300" />
              <span>Department Administrator Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              CSDA Student Academic Performance & Rankings
            </h1>
            <p className="text-xs sm:text-sm text-csda-200 mt-1">
              B.Sc. Computer Science with Data Analytics — Comprehensive Semester-wise SGPA & CGPA Ledger
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={handleExportExcel}
              disabled={processedStudents.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>
                {hasActiveFilter
                  ? `Export Filtered CSV (${processedStudents.length})`
                  : `Export Excel CSV (${processedStudents.length})`}
              </span>
            </button>

            <button
              onClick={handlePrintPDF}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-csda-600 hover:bg-csda-500 text-white text-xs font-bold shadow-md transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </div>

        {/* Decorative Grid */}
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-[radial-gradient(#38a5f6_1.5px,transparent_1.5px)] [background-size:20px_20px] opacity-15 pointer-events-none" />
      </div>

      {/* Official Print Header (Only visible when printing A4) */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6 text-center">
        <h1 className="text-xl font-black uppercase tracking-tight text-slate-900">
          Department of B.Sc. Computer Science with Data Analytics (CSDA)
        </h1>
        <p className="text-xs font-bold text-slate-700 mt-0.5">
          Official Student Performance, Semester-wise SGPA & CGPA Ranking Ledger
        </p>
        <p className="text-[10px] text-slate-500 mt-1 font-mono">
          Report Generated: {new Date().toLocaleDateString()} | Filter: {yearFilter === 'all' ? 'All Years' : yearFilter} | Students: {processedStudents.length} | Rule: Core + Allied + Skill Based
        </p>
      </div>

      {/* Year-Specific Department Statistics Cards (Hidden in Print) */}
      {displayedStats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 no-print">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm card-hover-lift">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {activeKpiYear === 'all' ? 'Total Registered Students' : `${activeKpiYear} Students`}
              </span>
              <Users className="w-5 h-5 text-csda-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono">
                {displayedStats.totalStudents}
              </span>
              <span className="text-xs text-slate-400">Students</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {activeKpiYear === 'all' ? 'All CSDA Batches' : `${activeKpiYear} Batch`}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm card-hover-lift">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {activeKpiYear === 'all' ? 'Department Average CGPA' : `${activeKpiYear} Average CGPA`}
              </span>
              <TrendingUp className="w-5 h-5 text-purple-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono">
                {displayedStats.departmentAverageCGPA !== null ? displayedStats.departmentAverageCGPA.toFixed(2) : 'N/A'}
              </span>
              <span className="text-xs text-slate-400">/ 10.00</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Across {displayedStats.studentsWithCgpaCount} students with active marks
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm card-hover-lift">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {activeKpiYear === 'all' ? 'Highest Cumulative CGPA' : `${activeKpiYear} Top CGPA`}
              </span>
              <Award className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-emerald-700 font-mono">
                {displayedStats.highestCGPA !== null ? displayedStats.highestCGPA.toFixed(2) : 'N/A'}
              </span>
              <span className="text-xs text-slate-400">/ 10.00</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {activeKpiYear === 'all' ? 'Top Department Performer' : `Top Performer in ${activeKpiYear}`}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm card-hover-lift">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Completed All 6 Semesters
              </span>
              <CheckCircle2 className="w-5 h-5 text-csda-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono">
                {displayedStats.completedDegreeCount}
              </span>
              <span className="text-xs text-slate-400">Graduates</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {activeKpiYear === 'all' ? 'Degree Completion Status' : `${activeKpiYear} Completion`}
            </p>
          </div>
        </div>
      )}

      {/* Pending Verification Jump Banner */}
      {pendingDocsCount > 0 && activeTab !== 'documents' && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm no-print">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-xs sm:text-sm font-bold text-amber-950">
                {pendingDocsCount} uploaded {pendingDocsCount === 1 ? 'marksheet awaits' : 'marksheets await'} verification
              </p>
              <p className="text-[11px] text-amber-800">
                Review pending documents or approve multiple selections in one click.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('documents');
              setDocStatusFilter('pending');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors self-start sm:self-center whitespace-nowrap"
          >
            <span>Review Pending ({pendingDocsCount})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter and Sorting Controls / Tab Switcher (Hidden in Print) */}
      <div className="flex items-center gap-2 flex-wrap border-b border-slate-200 pb-3 no-print">
        <button
          onClick={() => setActiveTab('rankings')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'rankings'
              ? 'bg-csda-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Rankings & Grades</span>
        </button>

        <button
          onClick={() => setActiveTab('documents')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'documents'
              ? 'bg-csda-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FolderOpen className="w-4 h-4" />
          <span>Uploaded Documents</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
              activeTab === 'documents' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {allMarksheets.length}
          </span>
          {pendingDocsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
              {pendingDocsCount} pending
            </span>
          )}
        </button>
      </div>

      {actionFeedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 no-print ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'rankings' ? (
        <div key="tab-rankings" className="space-y-8 slide-panel-enter">
          {/* Top-3 Podium Banner per Selected Year Batch */}
          {podiumStudents.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm no-print">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-800">
                    {yearFilter === 'all' ? 'Department Top 3 Podium' : `${yearFilter} Top 3 Podium`}
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">
                  Ranked by Cumulative CGPA
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {podiumStudents.map((st, idx) => {
                  const styleMap = [
                    {
                      badge: '1st • Gold',
                      wrapper: 'bg-gradient-to-br from-amber-50 to-yellow-50/70 border-amber-300',
                      pill: 'bg-amber-500 text-white',
                      cgpaText: 'text-amber-900'
                    },
                    {
                      badge: '2nd • Silver',
                      wrapper: 'bg-gradient-to-br from-slate-50 to-slate-100/80 border-slate-300',
                      pill: 'bg-slate-600 text-white',
                      cgpaText: 'text-slate-900'
                    },
                    {
                      badge: '3rd • Bronze',
                      wrapper: 'bg-gradient-to-br from-orange-50 to-amber-50/60 border-orange-300',
                      pill: 'bg-orange-600 text-white',
                      cgpaText: 'text-orange-900'
                    }
                  ][idx];

                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStudentForMarks(st)}
                      className={`text-left rounded-xl border p-4 card-hover-lift ${styleMap.wrapper}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${styleMap.pill}`}>
                          {styleMap.badge}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-600">
                          {st.rollNumber} · {st.yearCategory}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">{st.fullName}</p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {st.displayOverallPercentage} overall
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`text-2xl font-black font-mono ${styleMap.cgpaText}`}>
                            {st.cgpa?.toFixed(2)}
                          </span>
                          <span className="block text-[10px] text-slate-500 font-bold">CGPA</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Batch CGPA Distribution & Semester Class Average Analytics */}
          <AdminBatchAnalyticsChart
            students={
              yearFilter === 'all'
                ? students
                : students.filter((s) => s.yearCategory === yearFilter)
            }
            scopeLabel={yearFilter === 'all' ? 'Department' : yearFilter}
          />

          {/* Side-by-Side 1st / 2nd / 3rd Year Batch Comparison & Topper Certificates */}
          <AdminBatchComparisonCard
            students={students}
            cohort={cohort}
            activeYearFilter={yearFilter}
            onSelectYear={(yr) => setYearFilter(yr)}
            onOpenMeritCertificate={(st) => setSelectedStudentForCertificate(st)}
          />

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 no-print">
            {/* Year Category Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-csda-600" />
                <span>Filter by Year:</span>
              </span>

              <div className="flex items-center gap-2 flex-wrap">
                {yearOptions.map((opt) => {
                  const active = yearFilter === opt.value;
                  const count = yearCounts[opt.value] || 0;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setYearFilter(opt.value)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        active
                          ? 'bg-csda-600 text-white border-csda-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.hint && (
                        <span
                          className={`text-[10px] font-mono ${
                            active ? 'text-csda-100' : 'text-slate-400'
                          }`}
                        >
                          ({opt.hint})
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                          active ? 'bg-white/20 text-white' : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-500 mr-1">Compliance:</span>
                {[
                  { id: 'all' as ComplianceFilter, label: 'All Students' },
                  { id: 'low-gpa' as ComplianceFilter, label: 'CGPA < 6.50 Alert' },
                  { id: 'missing-marksheets' as ComplianceFilter, label: 'Missing Completed Marksheets' },
                  { id: 'suspended' as ComplianceFilter, label: 'Suspended Accounts' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setComplianceFilter(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
                      complianceFilter === opt.id
                        ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={processedStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 self-start sm:self-center whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>
                  {hasActiveFilter
                    ? `Export Filtered CSV (${processedStudents.length})`
                    : `Export All CSV (${processedStudents.length})`}
                </span>
              </button>
            </div>

            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by student name, roll number, or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
          />
        </div>

        {/* Sorting Dropdown & Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Arrange Rank:</span>
          </span>

          <button
            onClick={() => setSortOption('gpa-desc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              sortOption === 'gpa-desc'
                ? 'bg-csda-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Highest to Lowest GPA
          </button>

          <button
            onClick={() => setSortOption('gpa-asc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              sortOption === 'gpa-asc'
                ? 'bg-csda-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Lowest to Highest GPA
          </button>

          <button
            onClick={() => setSortOption('alpha-asc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              sortOption === 'alpha-asc'
                ? 'bg-csda-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Alphabetical (A - Z)
          </button>

          <button
            onClick={() => setSortOption('roll-asc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              sortOption === 'roll-asc'
                ? 'bg-csda-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Roll Number Wise
          </button>
        </div>
            </div>
      </div>

      {/* Mobile APK-Friendly Student Cards View (Hidden on md+ & Print) */}
      <div className="md:hidden space-y-3 no-print">
        {processedStudents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">
            No student records found matching your search.
          </div>
        ) : (
          processedStudents.map((student, idx) => {
            const rankNumber = idx + 1;
            const docs = marksheetsByStudent.get(student.id) || [];
            const docSems = new Set(docs.map((d) => d.semesterNumber));
            const missingCompleted = student.semesterDetails.some(
              (sem) => sem.status === 'Completed' && !docSems.has(sem.semester)
            );

            return (
              <div
                key={`mobile-card-${student.id}`}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-xs shrink-0 font-mono ${
                        isRankMode && rankNumber === 1
                          ? 'bg-amber-100 text-amber-900 border border-amber-300 font-black'
                          : isRankMode && rankNumber === 2
                          ? 'bg-slate-200 text-slate-800 font-black'
                          : isRankMode && rankNumber === 3
                          ? 'bg-amber-50 text-amber-700 font-bold border border-amber-200'
                          : 'bg-slate-100 text-slate-700 font-bold'
                      }`}
                    >
                      {isRankMode ? `#${rankNumber}` : rankNumber}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-extrabold text-slate-900">
                          {student.rollNumber}
                        </span>
                        {student.yearCategory !== 'Other' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                            {student.yearCategory}
                          </span>
                        )}
                        {student.accountStatus === 'suspended' && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 border border-rose-200">
                            Suspended
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-sm text-slate-900 truncate mt-0.5">
                        {student.fullName}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        {student.email}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg font-mono text-sm font-black ${
                        student.cgpa !== null && student.cgpa >= 8.5
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          : student.cgpa !== null && student.cgpa >= 7.0
                          ? 'bg-csda-50 text-csda-900 border border-csda-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {student.cgpa !== null ? student.cgpa.toFixed(2) : '--'}
                    </span>
                    <span className="block text-[10px] font-mono font-bold text-emerald-700 mt-0.5">
                      {student.displayOverallPercentage}
                    </span>
                  </div>
                </div>

                {/* Compact Semesters 1-6 Grid */}
                <div className="grid grid-cols-6 gap-1.5 bg-slate-50 rounded-xl p-2 border border-slate-100 text-center">
                  {[1, 2, 3, 4, 5, 6].map((sem) => {
                    const semData = student.semesters[sem];
                    const hasSgpa = semData && semData.sgpa !== null;
                    return (
                      <div key={sem} className="rounded-lg bg-white border border-slate-200/70 py-1 px-0.5">
                        <span className="block text-[9px] font-bold text-slate-400">S{sem}</span>
                        <span className="block text-[11px] font-mono font-extrabold text-slate-800">
                          {hasSgpa ? semData.sgpa?.toFixed(2) : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span className="font-mono font-semibold">
                    Credits: {student.completedCredits}/{student.totalEligibleCredits}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span>Docs: {docs.length}/6</span>
                    {missingCompleted && (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        Missing Doc
                      </span>
                    )}
                  </div>
                </div>

                {/* Touch-Friendly Mobile Action Buttons */}
                <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setSelectedStudentForMarks(student)}
                    className="min-h-[40px] flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-csda-50 hover:bg-csda-100 text-csda-700 border border-csda-200 text-xs font-bold active:scale-95 transition-all"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Marks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentForDocs(student)}
                    className="min-h-[40px] flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold active:scale-95 transition-all"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Docs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentForCertificate(student)}
                    disabled={student.cgpa === null}
                    className="min-h-[40px] flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold active:scale-95 transition-all disabled:opacity-35"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>Cert</span>
                  </button>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleStudentStatus(student)}
                      disabled={busyStudentActionId === student.id}
                      aria-label={
                        student.accountStatus === 'suspended'
                          ? 'Reactivate Student Account'
                          : 'Suspend Student Account'
                      }
                      className={`min-h-[40px] flex items-center justify-center rounded-xl active:scale-95 transition-all disabled:opacity-50 ${
                        student.accountStatus === 'suspended'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {student.accountStatus === 'suspended' ? (
                        <UserCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Ban className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmStudent(student)}
                      disabled={busyStudentActionId === student.id}
                      aria-label="Delete Student Account"
                      className="min-h-[40px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-700 border border-rose-200 active:scale-95 transition-all disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Main Students Table (Desktop + Always Printed A4 Landscape) */}
      <div className="hidden md:block print:block admin-table-container bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:overflow-visible print:border-none print:shadow-none">
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full text-left text-xs sm:text-sm admin-print-table print:table-fixed">
            <colgroup className="hidden print:table-column-group">
              <col className="w-[4%]" />
              <col className="w-[9%]" />
              <col className="w-[20%]" />
              <col className="w-[7%]" />
              <col className="w-[7%]" />
              <col className="w-[7%]" />
              <col className="w-[7%]" />
              <col className="w-[7%]" />
              <col className="w-[7%]" />
              <col className="w-[9%]" />
              <col className="w-[8%]" />
              <col className="w-[8%]" />
            </colgroup>
            <thead className="bg-slate-50 text-slate-700 text-[11px] sm:text-xs uppercase font-extrabold tracking-wider border-b border-slate-200 print:bg-slate-100">
              <tr>
                <th className="px-2.5 sm:px-3 py-3 sm:py-3.5 text-center">
                  {isRankMode ? 'Rank' : 'S.No'}
                </th>
                <th className="px-2.5 sm:px-3 py-3 sm:py-3.5">Roll No</th>
                <th className="px-2.5 sm:px-3 py-3 sm:py-3.5">Student Name</th>
                <th className="px-1.5 sm:px-2 py-3 sm:py-3.5 text-center">Sem 1</th>
                <th className="px-1.5 sm:px-2 py-3 sm:py-3.5 text-center">Sem 2</th>
                <th className="px-1.5 sm:px-2 py-3 sm:py-3.5 text-center">Sem 3</th>
                <th className="px-1.5 sm:px-2 py-3 sm:py-3.5 text-center">Sem 4</th>
                <th className="px-1.5 sm:px-2 py-3 sm:py-3.5 text-center">Sem 5</th>
                <th className="px-1.5 sm:px-2 py-3 sm:py-3.5 text-center">Sem 6</th>
                <th className="px-2 sm:px-3 py-3 sm:py-3.5 text-center">CGPA</th>
                <th className="px-2 sm:px-3 py-3 sm:py-3.5 text-center">Credits</th>
                <th className="px-2 sm:px-3 py-3 sm:py-3.5 text-center">Status</th>
                <th className="px-2 sm:px-3 py-3 sm:py-3.5 text-center no-print">Marksheets</th>
                <th className="px-2 sm:px-3 py-3 sm:py-3.5 text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-xs">
              {processedStudents.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-6 py-8 text-center text-slate-400 font-sans">
                    No student records found matching your search.
                  </td>
                </tr>
              ) : (
                processedStudents.map((student, idx) => {
                  const rankNumber = idx + 1;
                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      {/* Rank or S.No */}
                      <td className="px-2.5 sm:px-3 py-3 text-center font-bold font-mono">
                        {isRankMode ? (
                          <span
                            className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs ${
                              rankNumber === 1
                                ? 'bg-amber-100 text-amber-900 border border-amber-300 font-black'
                                : rankNumber === 2
                                ? 'bg-slate-200 text-slate-800 font-black'
                                : rankNumber === 3
                                ? 'bg-amber-50 text-amber-700 font-bold'
                                : 'text-slate-500'
                            }`}
                          >
                            {rankNumber}
                          </span>
                        ) : (
                          <span className="text-slate-600 font-semibold">{rankNumber}</span>
                        )}
                      </td>

                      {/* Roll Number & Year Badge */}
                      <td className="px-2.5 sm:px-3 py-3 font-bold text-slate-900">
                        <div>{student.rollNumber}</div>
                        {student.yearCategory !== 'Other' && (
                          <span className="inline-block mt-0.5 text-[10px] font-sans font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                            {student.yearCategory}
                          </span>
                        )}
                      </td>

                      {/* Student Name & Email (Click to View Marks) */}
                      <td className="px-2.5 sm:px-3 py-3 font-sans">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentForMarks(student)}
                            title="Click to view subject-wise marks"
                            className="font-bold text-slate-900 hover:text-csda-700 hover:underline text-xs sm:text-sm text-left transition-colors"
                          >
                            {student.fullName}
                          </button>
                          {student.accountStatus === 'suspended' && (
                            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                              Suspended
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono truncate max-w-[155px] print:max-w-none print:whitespace-normal print:break-all">
                          {student.email}
                        </div>
                      </td>

                      {/* Sem 1 - 6 SGPAs & Percentages */}
                      {[1, 2, 3, 4, 5, 6].map((sem) => {
                        const semData = student.semesters[sem];
                        const hasSgpa = semData && semData.sgpa !== null;
                        return (
                          <td key={sem} className="px-1.5 sm:px-2 py-3 text-center">
                            {hasSgpa ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-bold ${
                                    semData.status === 'Completed'
                                      ? 'bg-slate-100 text-slate-800'
                                      : 'bg-amber-50 text-amber-700 text-[10px]'
                                  }`}
                                >
                                  {semData.sgpa?.toFixed(2)}
                                </span>
                                {semData.percentage !== null && (
                                  <span className="text-[10px] text-emerald-600 font-bold font-mono">
                                    {semData.displayPercentage}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}

                      {/* Cumulative CGPA & Overall Percentage */}
                      <td className="px-2 sm:px-3 py-3 text-center">
                        {student.cgpa !== null ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span
                              className={`px-2.5 py-1 rounded-md font-bold text-xs ${
                                student.cgpa >= 8.5
                                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 font-black'
                                  : student.cgpa >= 7.0
                                  ? 'bg-csda-50 text-csda-900 border border-csda-200'
                                  : 'bg-slate-100 text-slate-800'
                              }`}
                            >
                              {student.cgpa.toFixed(2)}
                            </span>
                            {student.overallPercentage !== null && (
                              <span className="text-[10px] text-emerald-700 font-bold font-mono">
                                {student.displayOverallPercentage}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      {/* Completed Credits */}
                      <td className="px-2 sm:px-3 py-3 text-center text-slate-600 whitespace-nowrap">
                        {student.completedCredits} / {student.totalEligibleCredits}
                      </td>

                      {/* Status */}
                      <td className="px-2 sm:px-3 py-3 text-center font-sans">
                        {student.status === 'Completed' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Completed
                          </span>
                        )}
                        {student.status === 'In Progress' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-600" />
                            In Progress
                          </span>
                        )}
                        {student.status === 'Not Started' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                            <MinusCircle className="w-3 h-3 text-slate-400" />
                            Not Started
                          </span>
                        )}
                      </td>

                      {/* Uploaded Marksheets Count & Quick View */}
                      <td className="px-2 sm:px-2.5 py-3 text-center font-sans no-print">
                        {(() => {
                          const docs = marksheetsByStudent.get(student.id) || [];
                          const docSems = new Set(docs.map((d) => d.semesterNumber));
                          const missingCompleted = student.semesterDetails.some(
                            (sem) => sem.status === 'Completed' && !docSems.has(sem.semester)
                          );
                          return (
                            <div className="inline-flex flex-col items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedStudentForDocs(student)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                  docs.length > 0
                                    ? 'bg-csda-50 text-csda-700 border-csda-200 hover:bg-csda-100'
                                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                <FolderOpen className="w-3 h-3" />
                                <span>{docs.length}/6</span>
                              </button>
                              {missingCompleted && (
                                <span
                                  className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200"
                                  title="Completed semester without uploaded marksheet"
                                >
                                  Missing Doc
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Read-only Marks View & Account Controls (NO Mark Editing) */}
                      <td className="px-2 sm:px-2.5 py-3 text-center font-sans no-print">
                        <div className="inline-flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentForMarks(student)}
                            title="View Subject Marks (Read-Only)"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-csda-50 hover:bg-csda-100 text-csda-700 border border-csda-200 text-[11px] font-bold transition-colors"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>Marks</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedStudentForCertificate(student)}
                            disabled={student.cgpa === null}
                            title={
                              student.cgpa !== null
                                ? 'Generate KPRCAS Merit / Rank Certificate'
                                : 'Merit Certificate requires entered marks'
                            }
                            className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors disabled:opacity-35 disabled:pointer-events-none"
                          >
                            <Award className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStudentStatus(student)}
                            disabled={busyStudentActionId === student.id}
                            title={
                              student.accountStatus === 'suspended'
                                ? 'Reactivate Student Account'
                                : 'Suspend Student Account'
                            }
                            className={`p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                              student.accountStatus === 'suspended'
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                : 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                            }`}
                          >
                            {student.accountStatus === 'suspended' ? (
                              <UserCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmStudent(student)}
                            disabled={busyStudentActionId === student.id}
                            title="Delete Student Account"
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </div>
      ) : (
        /* Admin Uploaded Marksheets Document Explorer */
        <div key="tab-documents" className="space-y-4 no-print slide-panel-enter">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-csda-600" />
                <span>Filter by Year:</span>
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {yearOptions.map((opt) => {
                  const active = docYearFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDocYearFilter(opt.value)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        active
                          ? 'bg-csda-600 text-white border-csda-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.hint && (
                        <span
                          className={`text-[10px] font-mono ${
                            active ? 'text-csda-100' : 'text-slate-400'
                          }`}
                        >
                          ({opt.hint})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Search by student name, roll no, or file name..."
                  value={docSearchTerm}
                  onChange={(e) => setDocSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-csda-500 focus:border-csda-500"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setDocSemesterFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    docSemesterFilter === 'all'
                      ? 'bg-csda-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  All Semesters
                </button>
                {[1, 2, 3, 4, 5, 6].map((sem) => (
                  <button
                    key={sem}
                    onClick={() => setDocSemesterFilter(sem)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      docSemesterFilter === sem
                        ? 'bg-csda-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Sem {sem}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleBulkExportZip}
                  disabled={filteredDocuments.length === 0 || exportingZip}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 ml-1"
                >
                  {exportingZip ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        Exporting {zipProgress ? `${zipProgress.done}/${zipProgress.total}` : '...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Bulk Export ZIP ({filteredDocuments.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-500 mr-1">Verification Status:</span>
                {[
                  { value: 'all' as DocStatusFilter, label: 'All Docs' },
                  { value: 'pending' as DocStatusFilter, label: 'Pending Review' },
                  { value: 'verified' as DocStatusFilter, label: 'Verified' },
                  { value: 'reupload_needed' as DocStatusFilter, label: 'Re-upload Needed' }
                ].map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => setDocStatusFilter(st.value)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
                      docStatusFilter === st.value
                        ? 'bg-csda-600 text-white border-csda-600 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {selectedDocIds.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    {selectedDocIds.length} selected
                  </span>
                  <button
                    type="button"
                    onClick={handleBulkVerifySelected}
                    disabled={bulkVerifying}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                  >
                    {bulkVerifying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>Verify Selected ({selectedDocIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDocIds([])}
                    disabled={bulkVerifying}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-700 text-[11px] sm:text-xs uppercase font-extrabold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-3.5 text-center w-10">
                      <input
                        type="checkbox"
                        checked={allVisibleUnverifiedSelected}
                        onChange={handleToggleSelectAllVisible}
                        disabled={visibleUnverifiedIds.length === 0}
                        title="Select all visible unverified marksheets"
                        className="w-4 h-4 rounded border-slate-300 text-csda-600 focus:ring-csda-500 cursor-pointer disabled:opacity-40"
                      />
                    </th>
                    <th className="px-4 py-3.5">Roll No</th>
                    <th className="px-4 py-3.5">Student Name</th>
                    <th className="px-4 py-3.5 text-center">Semester</th>
                    <th className="px-4 py-3.5">Uploaded File</th>
                    <th className="px-4 py-3.5 text-center">Size</th>
                    <th className="px-4 py-3.5 text-center">Verification</th>
                    <th className="px-4 py-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredDocuments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                        No uploaded marksheets found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredDocuments.map((doc) => {
                      const isPdf = doc.mimeType === 'application/pdf';
                      const isOpening = previewLoadingId === doc.id;
                      const isVerifying = verifyingDocId === doc.id;
                      const isUnverified = doc.verificationStatus !== 'verified';
                      const isSelected = selectedDocIds.includes(doc.id);
                      return (
                        <tr
                          key={doc.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="px-3 py-3 text-center">
                            {isUnverified ? (
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectDoc(doc.id)}
                                disabled={bulkVerifying}
                                aria-label={`Select ${doc.rollNumber} Semester ${doc.semesterNumber}`}
                                className="w-4 h-4 rounded border-slate-300 text-csda-600 focus:ring-csda-500 cursor-pointer"
                              />
                            ) : (
                              <span className="text-teal-600 text-[11px] font-bold" title="Verified">
                                ✓
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-slate-900">
                            {doc.rollNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{doc.studentName}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{doc.email}</div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="px-2.5 py-1 rounded-full bg-csda-50 text-csda-800 border border-csda-200 font-bold text-[11px]">
                              Semester {doc.semesterNumber}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2 font-medium text-slate-800">
                              {isPdf ? (
                                <FileText className="w-4 h-4 text-red-500 flex-shrink-0" />
                              ) : (
                                <ImageIcon className="w-4 h-4 text-blue-500 flex-shrink-0" />
                              )}
                              <span className="truncate max-w-[220px]" title={doc.fileName}>
                                {doc.fileName}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
                            </div>
                            {doc.studentNote && (
                              <div
                                className="mt-1 inline-flex items-start gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-800 max-w-[260px]"
                                title={doc.studentNote}
                              >
                                <MessageSquare className="w-3 h-3 text-indigo-600 flex-shrink-0 mt-0.5" />
                                <span className="truncate">Note: {doc.studentNote}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center font-mono text-slate-600">
                            {formatFileSize(doc.fileSize)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="inline-flex flex-col items-center gap-1">
                              {doc.verificationStatus === 'verified' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                                  <ShieldCheck className="w-3 h-3 text-teal-600" />
                                  Verified
                                </span>
                              )}
                              {doc.verificationStatus === 'pending' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  Pending
                                </span>
                              )}
                              {doc.verificationStatus === 'reupload_needed' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  <AlertTriangle className="w-3 h-3 text-rose-600" />
                                  Re-upload
                                </span>
                              )}
                              {doc.verificationStatus === 'reupload_needed' && doc.adminRemark && (
                                <span
                                  className="text-[10px] text-rose-600 max-w-[160px] truncate"
                                  title={doc.adminRemark}
                                >
                                  {doc.adminRemark}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="inline-flex items-center gap-1.5 justify-center">
                              <button
                                type="button"
                                onClick={() => handleOpenDocument(doc)}
                                disabled={isOpening}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                              >
                                {isOpening ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                                <span>View</span>
                              </button>

                              {doc.verificationStatus !== 'verified' && (
                                <button
                                  type="button"
                                  onClick={() => handleVerifyDoc(doc, 'verified')}
                                  disabled={isVerifying}
                                  title="Approve / Verify Marksheet"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                                >
                                  {isVerifying ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  )}
                                  <span>Verify</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setReuploadModalDoc(doc);
                                  setReuploadRemark(doc.adminRemark || '');
                                }}
                                disabled={isVerifying}
                                title="Request Student Re-upload"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors disabled:opacity-50"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Flag</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Per-Student Marksheets Modal */}
      {selectedStudentForDocs && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedStudentForDocs.fullName} — Uploaded Marksheets
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedStudentForDocs.rollNumber} • {selectedStudentForDocs.email}
                </p>
              </div>
              <button
                onClick={() => setSelectedStudentForDocs(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
              {[1, 2, 3, 4, 5, 6].map((sem) => {
                const studentDocs = marksheetsByStudent.get(selectedStudentForDocs.id) || [];
                const doc = studentDocs.find((d) => d.semesterNumber === sem);
                const isOpening = doc && previewLoadingId === doc.id;

                return (
                  <div key={sem} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900">Semester {sem}</p>
                        {doc?.verificationStatus === 'verified' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                            Verified
                          </span>
                        )}
                        {doc?.verificationStatus === 'pending' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Pending
                          </span>
                        )}
                        {doc?.verificationStatus === 'reupload_needed' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Re-upload Needed
                          </span>
                        )}
                      </div>
                      {doc ? (
                        <div>
                          <p className="text-xs text-slate-500 truncate font-mono">
                            {doc.fileName} • {formatFileSize(doc.fileSize)}
                          </p>
                          {doc.studentNote && (
                            <p className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-800">
                              <MessageSquare className="w-3 h-3 text-indigo-600 flex-shrink-0" />
                              <span>Student Note: {doc.studentNote}</span>
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">Not uploaded</p>
                      )}
                    </div>

                    {doc ? (
                      <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => handleOpenDocument(doc)}
                          disabled={Boolean(isOpening)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold"
                        >
                          {isOpening ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>View</span>
                        </button>
                        {doc.verificationStatus !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyDoc(doc, 'verified')}
                            disabled={verifyingDocId === doc.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setReuploadModalDoc(doc);
                            setReuploadRemark(doc.adminRemark || '');
                          }}
                          disabled={verifyingDocId === doc.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold disabled:opacity-50"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Flag</span>
                        </button>
                        {(() => {
                          const isSemLocked = Boolean(
                            selectedStudentForDocs.lockedSemesters?.includes(sem)
                          );
                          const isLocking = lockingSemesterKey === `${selectedStudentForDocs.id}:${sem}`;
                          return (
                            <button
                              type="button"
                              disabled={isLocking}
                              onClick={() =>
                                handleToggleSemesterLock(
                                  selectedStudentForDocs.id,
                                  sem,
                                  !isSemLocked
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors disabled:opacity-50 ${
                                isSemLocked
                                  ? 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-300'
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                              title={
                                isSemLocked
                                  ? 'Unlock Semester Marks'
                                  : 'Lock Verified Semester Marks'
                              }
                            >
                              {isLocking ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : isSemLocked ? (
                                <Unlock className="w-3.5 h-3.5 text-teal-700" />
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{isSemLocked ? 'Unlock' : 'Lock'}</span>
                            </button>
                          );
                        })()}
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-slate-400 px-2.5 py-1 rounded-full bg-slate-100">
                        Missing
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Student Subject Marks Modal (NO Edit for Admin) */}
      <AdminStudentMarksModal
        student={selectedStudentForMarks}
        studentsList={processedStudents}
        onSelectStudent={setSelectedStudentForMarks}
        onToggleSemesterLock={handleToggleSemesterLock}
        lockingSemesterKey={lockingSemesterKey}
        onClose={() => setSelectedStudentForMarks(null)}
      />

      {/* Printable KPRCAS Merit / Rank Certificate Modal */}
      <AdminMeritCertificateModal
        student={selectedStudentForCertificate}
        allStudents={students}
        onClose={() => setSelectedStudentForCertificate(null)}
      />

      {/* Re-upload Remark Modal */}
      {reuploadModalDoc && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Request Marksheet Re-upload
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {reuploadModalDoc.studentName} ({reuploadModalDoc.rollNumber}) • Semester{' '}
                  {reuploadModalDoc.semesterNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReuploadModalDoc(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label
                htmlFor="reupload-remark"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Reason / Admin Remark (shown to student)
              </label>
              <textarea
                id="reupload-remark"
                rows={3}
                value={reuploadRemark}
                onChange={(e) => setReuploadRemark(e.target.value)}
                placeholder="e.g., Image is blurry / Semester 3 marks not clearly visible."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReuploadModalDoc(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  handleVerifyDoc(reuploadModalDoc, 'reupload_needed', reuploadRemark.trim())
                }
                disabled={verifyingDocId === reuploadModalDoc.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {verifyingDocId === reuploadModalDoc.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Send Re-upload Request</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Student Confirmation Modal */}
      {deleteConfirmStudent && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Student Account?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  This permanently deletes{' '}
                  <strong>
                    {deleteConfirmStudent.fullName} ({deleteConfirmStudent.rollNumber})
                  </strong>
                  , all saved marks, and uploaded marksheets. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmStudent(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudent}
                disabled={busyStudentActionId === deleteConfirmStudent.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {busyStudentActionId === deleteConfirmStudent.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Preview Modal with Admin Verification Bar */}
      <MarksheetPreviewModal
        doc={previewDoc}
        onClose={() => {
          setPreviewDoc(null);
          setPreviewSourceDoc(null);
        }}
        footerSlot={
          previewSourceDoc ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs flex-wrap">
                  <span className="font-bold text-slate-600">Verification Status:</span>
                  {previewSourceDoc.verificationStatus === 'verified' && (
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-teal-50 text-teal-800 border border-teal-200">
                      Verified
                    </span>
                  )}
                  {previewSourceDoc.verificationStatus === 'pending' && (
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      Pending Review
                    </span>
                  )}
                  {previewSourceDoc.verificationStatus === 'reupload_needed' && (
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      Re-upload Needed
                      {previewSourceDoc.adminRemark ? `: ${previewSourceDoc.adminRemark}` : ''}
                    </span>
                  )}
                </div>
                {previewSourceDoc.studentNote && (
                  <div className="inline-flex items-start gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
                    <MessageSquare className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0 mt-0.5" />
                    <span>
                      <span className="font-bold">Student Note:</span>{' '}
                      {previewSourceDoc.studentNote}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {previewSourceDoc.verificationStatus !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => handleVerifyDoc(previewSourceDoc, 'verified')}
                    disabled={verifyingDocId === previewSourceDoc.id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {verifyingDocId === previewSourceDoc.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>Approve / Verify</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setReuploadModalDoc(previewSourceDoc);
                    setReuploadRemark(previewSourceDoc.adminRemark || '');
                  }}
                  disabled={verifyingDocId === previewSourceDoc.id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold disabled:opacity-50"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Request Re-upload</span>
                </button>
              </div>
            </div>
          ) : undefined
        }
      />

      {/* Official Footnote Note for PDF/Print */}
      <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2">
        <p>Formula: SGPA/CGPA = Σ(Eligible Weighted Points) / Σ(Eligible Credits)</p>
        <p className="font-semibold text-slate-700">Official CSDA Department Portal</p>
      </div>
    </div>
  );
};
