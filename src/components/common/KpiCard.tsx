import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'teal' | 'amber' | 'rose' | 'emerald';
  tag?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'teal',
  tag,
}) => {
  const toneClasses = {
    navy: 'bg-navy-50 text-navy-800 border-navy-100 ring-navy-100/60',
    teal: 'bg-teal-50 text-teal-700 border-teal-100 ring-teal-100/60',
    amber: 'bg-amber-50 text-amber-700 border-amber-100 ring-amber-100/60',
    rose: 'bg-rose-50 text-rose-700 border-rose-100 ring-rose-100/60',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100 ring-emerald-100/60',
  };

  const accentBorder = {
    navy: 'border-t-navy-800',
    teal: 'border-t-teal-600',
    amber: 'border-t-amber-500',
    rose: 'border-t-rose-600',
    emerald: 'border-t-emerald-600',
  };

  return (
    <div
      className={`group rounded-2xl border border-slate-200/90 border-t-[3px] ${accentBorder[tone]} bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {title}
            </p>
            {tag && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {tag}
              </span>
            )}
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-navy-900 tabular-nums sm:text-[26px]">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 truncate text-xs text-slate-500" title={subtitle}>
              {subtitle}
            </p>
          )}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ring-4 transition-transform duration-200 group-hover:scale-105 ${toneClasses[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
};
