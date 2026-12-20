import React, { useEffect, useState } from 'react';
import {
  cohortService,
  DepartmentNotice,
  NOTICE_UPDATED_EVENT,
} from '../services/cohortService';
import { Megaphone, CalendarClock } from 'lucide-react';

function getDeadlineCountdown(deadline: string | null): {
  label: string;
  tone: 'urgent' | 'soon' | 'normal' | 'passed';
} | null {
  if (!deadline) return null;
  const parts = deadline.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;

  const targetDate = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { label: 'Deadline Passed', tone: 'passed' };
  }
  if (diffDays === 0) {
    return { label: 'Due Today', tone: 'urgent' };
  }
  if (diffDays === 1) {
    return { label: '1 day left', tone: 'urgent' };
  }
  if (diffDays <= 4) {
    return { label: `${diffDays} days left`, tone: 'soon' };
  }
  return { label: `${diffDays} days left`, tone: 'normal' };
}

export const DepartmentNoticeBanner: React.FC = () => {
  const [notice, setNotice] = useState<DepartmentNotice | null>(null);

  useEffect(() => {
    cohortService.fetchDepartmentNotice().then(setNotice).catch(() => null);
    const onNoticeUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<DepartmentNotice>).detail;
      if (detail) setNotice(detail);
    };
    window.addEventListener(NOTICE_UPDATED_EVENT, onNoticeUpdate);
    return () => window.removeEventListener(NOTICE_UPDATED_EVENT, onNoticeUpdate);
  }, []);

  if (!notice || !notice.active || (!notice.title && !notice.message)) {
    return null;
  }

  const countdown = getDeadlineCountdown(notice.deadline);

  return (
    <div className="rounded-2xl border border-csda-200 bg-csda-50 px-5 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-csda-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
          <Megaphone className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-csda-600 text-white">
              Department Notice
            </span>
            {notice.title && (
              <h3 className="text-sm font-bold text-slate-900">{notice.title}</h3>
            )}
          </div>
          {notice.message && (
            <p className="text-xs text-slate-700 leading-relaxed">{notice.message}</p>
          )}
        </div>
      </div>

      {countdown && (
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
              countdown.tone === 'passed' || countdown.tone === 'urgent'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : countdown.tone === 'soon'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-white text-csda-800 border-csda-200'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{countdown.label}</span>
          </span>
        </div>
      )}
    </div>
  );
};
