import React, { useEffect, useMemo, useState } from 'react';
import { adminService } from '../services/adminService';
import type { AdminAuditLogEntry, StudentAdminData } from '../types';
import { History, RefreshCw, Loader2, Search } from 'lucide-react';

interface AdminAuditLogsTabProps {
  students: StudentAdminData[];
}

export const AdminAuditLogsTab: React.FC<AdminAuditLogsTabProps> = ({ students }) => {
  const [logs, setLogs] = useState<AdminAuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');

  const studentById = useMemo(() => {
    const map = new Map<string, StudentAdminData>();
    for (const s of students) {
      map.set(s.id, s);
    }
    return map;
  }, [students]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminService.getAuditLogs(150);
      setLogs(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) {
        return false;
      }
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase().trim();
      const targetUser = entry.studentId ? studentById.get(entry.studentId) : undefined;
      return (
        entry.action.toLowerCase().includes(term) ||
        entry.subjectName.toLowerCase().includes(term) ||
        entry.subjectCode.toLowerCase().includes(term) ||
        (targetUser?.fullName || entry.studentName).toLowerCase().includes(term) ||
        (targetUser?.rollNumber || entry.rollNumber).toLowerCase().includes(term)
      );
    });
  }, [logs, actionFilter, searchTerm, studentById]);

  const actionTypes = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.action) set.add(l.action);
    }
    return Array.from(set).sort();
  }, [logs]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden no-print">
      <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <History className="w-5 h-5 text-csda-600" />
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Mark Change Audit Trail
            </h3>
            <p className="text-xs text-slate-500">
              Chronological history of mark inserts and updates recorded in Supabase
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search student, roll no, or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-csda-500"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
          >
            <option value="all">All Actions</option>
            {actionTypes.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error ? (
        <div className="p-6 text-center text-xs text-rose-600 font-medium">{error}</div>
      ) : loading ? (
        <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-csda-600" />
          <span>Loading audit trail...</span>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
          No audit log entries found matching your filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-700 uppercase font-extrabold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-3 py-3 text-center">Semester</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3 text-center">Marks Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((entry) => {
                const target = entry.studentId ? studentById.get(entry.studentId) : undefined;
                const displayName = target?.fullName || entry.studentName || 'Unknown Student';
                const displayRoll = target?.rollNumber || entry.rollNumber || '';
                const oldMark = entry.oldMarks !== null ? String(entry.oldMarks) : '—';
                const newMark = entry.newMarks !== null ? String(entry.newMarks) : '—';

                return (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(entry.changedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{displayName}</div>
                      {displayRoll && (
                        <div className="text-[11px] font-mono text-slate-400">{displayRoll}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          entry.action.includes('INSERT')
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : entry.action.includes('UPDATE')
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center font-mono font-bold text-slate-700">
                      {entry.semesterNumber ? `Sem ${entry.semesterNumber}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{entry.subjectName}</div>
                      {entry.subjectCode && (
                        <div className="text-[10px] font-mono text-slate-400">
                          {entry.subjectCode}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold">
                      <span className="text-slate-400">{oldMark}</span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="text-csda-700">{newMark}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
