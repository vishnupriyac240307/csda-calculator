import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Lock,
  Edit3,
  ChevronRight
} from 'lucide-react';
import type { StudentActivityItem } from '../utils/semesterMomentum';

interface StudentActivityFeedProps {
  items: StudentActivityItem[];
}

type FeedFilter = 'all' | 'verification' | 'marks';

function formatRelativeOrDate(iso: string | null): string {
  if (!iso) return 'Active';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Active';
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const StudentActivityFeed: React.FC<StudentActivityFeedProps> = ({ items }) => {
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [showAll, setShowAll] = useState(false);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'verification') {
      return items.filter((i) => i.category === 'verification' || i.category === 'lock');
    }
    return items.filter((i) => i.category === 'marks');
  }, [items, filter]);

  const visibleItems = showAll ? filteredItems.slice(0, 15) : filteredItems.slice(0, 5);

  const renderIcon = (item: StudentActivityItem) => {
    if (item.category === 'lock') return <Lock className="w-4 h-4 text-teal-600" />;
    if (item.tone === 'emerald') return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
    if (item.tone === 'rose') return <AlertTriangle className="w-4 h-4 text-rose-600" />;
    if (item.tone === 'amber') return <Clock className="w-4 h-4 text-amber-600" />;
    return <Edit3 className="w-4 h-4 text-csda-600" />;
  };

  const iconBgClass: Record<StudentActivityItem['tone'], string> = {
    emerald: 'bg-emerald-50 border-emerald-200',
    rose: 'bg-rose-50 border-rose-200',
    amber: 'bg-amber-50 border-amber-200',
    teal: 'bg-teal-50 border-teal-200',
    sky: 'bg-csda-50 border-csda-200'
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-csda-50 border border-csda-200 text-csda-700 flex items-center justify-center flex-shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Verification &amp; Academic Activity Timeline
            </h2>
            <p className="text-xs text-slate-500">
              Recent marksheet reviews, semester locks, and mark updates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all' as FeedFilter, label: `All (${items.length})` },
            { id: 'verification' as FeedFilter, label: 'Verifications' },
            { id: 'marks' as FeedFilter, label: 'Mark Updates' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                filter === tab.id
                  ? 'bg-csda-600 text-white border-csda-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center space-y-2">
          <p className="text-xs font-semibold text-slate-600">
            No recent activity in this category yet.
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <Link
              to="/semesters"
              className="inline-flex items-center gap-1 text-xs font-bold text-csda-600 hover:underline"
            >
              <span>Enter Semester Marks</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/drive"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
            >
              <span>Upload Marksheets</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 overflow-hidden">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex items-start sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0 ${iconBgClass[item.tone]}`}
                >
                  {renderIcon(item)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{item.detail}</p>
                </div>
              </div>

              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap flex-shrink-0">
                {formatRelativeOrDate(item.timestamp)}
              </span>
            </div>
          ))}
        </div>
      )}

      {filteredItems.length > 5 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-xs font-bold text-csda-600 hover:text-csda-800 hover:underline"
          >
            {showAll
              ? 'Show less'
              : `View ${Math.min(15, filteredItems.length) - 5} more recent updates`}
          </button>
        </div>
      )}
    </div>
  );
};
