import React from 'react';

export const CardGridSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid gap-4 md:grid-cols-2">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-44 rounded-md bg-slate-200" />
            <div className="h-3 w-28 rounded-md bg-slate-100" />
          </div>
          <div className="h-6 w-20 rounded-full bg-slate-200" />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="h-10 rounded-xl bg-slate-100" />
          <div className="h-10 rounded-xl bg-slate-100" />
          <div className="h-10 rounded-xl bg-slate-100" />
        </div>
        <div className="mt-4 h-9 w-full rounded-xl bg-slate-100" />
      </div>
    ))}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
    <div className="mb-4 h-4 w-48 rounded bg-slate-200" />
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="grid grid-cols-6 gap-4">
          <div className="col-span-2 h-5 rounded bg-slate-100" />
          <div className="h-5 rounded bg-slate-100" />
          <div className="h-5 rounded bg-slate-100" />
          <div className="h-5 rounded bg-slate-100" />
          <div className="h-5 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  </div>
);

export const ChartSkeleton: React.FC = () => (
  <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <div className="h-4 w-56 rounded bg-slate-200" />
        <div className="h-3 w-36 rounded bg-slate-100" />
      </div>
      <div className="h-7 w-44 rounded-lg bg-slate-100" />
    </div>
    <div className="mt-6 h-64 w-full rounded-xl bg-slate-100" />
  </div>
);
