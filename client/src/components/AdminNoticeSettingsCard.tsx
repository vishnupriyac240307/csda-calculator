import React, { useEffect, useState } from 'react';
import { cohortService } from '../services/cohortService';
import {
  Megaphone,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  Trash2,
} from 'lucide-react';

export const AdminNoticeSettingsCard: React.FC = () => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [deadline, setDeadline] = useState('');
  const [active, setActive] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    cohortService
      .fetchDepartmentNotice()
      .then((n) => {
        if (!mounted) return;
        setTitle(n.title);
        setMessage(n.message);
        setDeadline(n.deadline || '');
        setActive(n.active);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      const saved = await cohortService.updateDepartmentNotice({
        title,
        message,
        deadline: deadline || null,
        active,
      });
      setSuccessMsg(
        saved.active
          ? 'Notice published! Students will now see this banner on their Dashboard and Marksheet Drive.'
          : 'Notice settings saved (banner hidden from students).'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save department notice.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearNotice = async () => {
    try {
      setSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      await cohortService.updateDepartmentNotice({
        title: '',
        message: '',
        deadline: null,
        active: false,
      });
      setTitle('');
      setMessage('');
      setDeadline('');
      setActive(false);
      setSuccessMsg('Department notice cleared.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to clear notice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200 bg-csda-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-csda-600" />
            <span>Department Notice &amp; Submission Deadline</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Broadcast an announcement or marksheet upload deadline banner to all students
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => {
              setActive(e.target.checked);
              setSuccessMsg(null);
              setErrorMsg(null);
            }}
            className="w-4 h-4 rounded border-slate-300 text-csda-600 focus:ring-csda-500"
          />
          <span className="text-xs font-bold text-slate-700">
            {active ? 'Active (Visible to Students)' : 'Hidden'}
          </span>
        </label>
      </div>

      <form onSubmit={handleSave} className="p-6 space-y-4">
        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="notice-title"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Announcement Title
            </label>
            <input
              id="notice-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Semester 5 Marks & Marksheet Upload Deadline"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500"
            />
          </div>

          <div>
            <label
              htmlFor="notice-deadline"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Deadline Date (Optional)
            </label>
            <input
              id="notice-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="notice-message"
            className="block text-xs font-bold text-slate-700 mb-1"
          >
            Notice Message
          </label>
          <textarea
            id="notice-message"
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g., Please update your Semester 5 marks and upload verified marksheet scans in Drive before the closing date."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-csda-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleClearNotice}
            disabled={loading || saving || (!active && !title && !message && !deadline)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-xs font-bold transition-colors disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Notice</span>
          </button>

          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-csda-600 hover:bg-csda-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{active ? 'Publish / Update Notice' : 'Save Notice Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
