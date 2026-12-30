import React from 'react';

interface SkeletonLoaderProps {
  variant: 'dashboard' | 'semester' | 'results' | 'drive' | 'admin';
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({ variant }) => {
  if (variant === 'dashboard') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" aria-busy="true">
        <div className="h-36 rounded-2xl skeleton-shimmer" />
        <div className="h-72 rounded-3xl skeleton-shimmer" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="h-3 w-24 rounded skeleton-shimmer" />
              <div className="h-8 w-20 rounded-lg skeleton-shimmer" />
              <div className="h-3 w-36 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="h-4 w-44 rounded skeleton-shimmer" />
            <div className="h-44 rounded-xl skeleton-shimmer" />
          </div>
          <div className="h-64 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="h-4 w-44 rounded skeleton-shimmer" />
            <div className="h-44 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'semester') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6" aria-busy="true">
        <div className="h-32 rounded-2xl skeleton-shimmer" />
        <div className="h-16 rounded-2xl bg-white border border-slate-200 p-3 flex items-center gap-2 overflow-hidden">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-10 w-28 rounded-xl skeleton-shimmer shrink-0" />
          ))}
        </div>
        <div className="h-40 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="h-6 w-52 rounded-lg skeleton-shimmer" />
          <div className="h-10 w-44 rounded-xl skeleton-shimmer" />
          <div className="h-2.5 w-full rounded-full skeleton-shimmer" />
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-5 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-28 rounded skeleton-shimmer" />
                <div className="h-5 w-56 rounded skeleton-shimmer" />
              </div>
              <div className="h-10 w-28 rounded-xl skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'drive') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6" aria-busy="true">
        <div className="h-36 rounded-2xl skeleton-shimmer" />
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 flex-1">
                <div className="w-12 h-12 rounded-xl skeleton-shimmer shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-44 rounded skeleton-shimmer" />
                  <div className="h-3 w-64 max-w-full rounded skeleton-shimmer" />
                </div>
              </div>
              <div className="h-9 w-28 rounded-xl skeleton-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'results') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6" aria-busy="true">
        <div className="h-12 w-full rounded-xl skeleton-shimmer" />
        <div className="rounded-2xl bg-white border border-slate-200 p-8 space-y-6">
          <div className="h-20 rounded-xl skeleton-shimmer" />
          <div className="h-28 rounded-xl skeleton-shimmer" />
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 'admin'
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" aria-busy="true">
      <div className="h-36 rounded-2xl skeleton-shimmer" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="h-3 w-28 rounded skeleton-shimmer" />
            <div className="h-8 w-20 rounded-lg skeleton-shimmer" />
            <div className="h-3 w-36 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-10 w-full rounded-lg skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
};
