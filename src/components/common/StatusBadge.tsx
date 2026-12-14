import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AvailabilityStatus, ExpiryBucket, ReservationStatus, RiskLevel } from '../../types';

export const AvailabilityBadge: React.FC<{ status: AvailabilityStatus }> = ({ status }) => {
  const styles: Record<AvailabilityStatus, string> = {
    Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Low Stock': 'bg-amber-50 text-amber-800 border-amber-200',
    'Out of Stock': 'bg-rose-50 text-rose-700 border-rose-200',
    'Verification Pending': 'bg-slate-100 text-slate-700 border-slate-300',
  };

  const icons: Record<AvailabilityStatus, React.ReactNode> = {
    Available: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />,
    'Low Stock': <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />,
    'Out of Stock': <XCircle className="h-3.5 w-3.5 text-rose-600" />,
    'Verification Pending': <Clock className="h-3.5 w-3.5 text-slate-500" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {icons[status]}
      {status}
    </span>
  );
};

export const RiskBadge: React.FC<{ level: RiskLevel }> = ({ level }) => {
  const styles: Record<RiskLevel, string> = {
    CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300',
    HIGH: 'bg-orange-100 text-orange-800 border-orange-300',
    MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
    LOW: 'bg-teal-50 text-teal-800 border-teal-200',
  };

  const icons: Record<RiskLevel, React.ReactNode> = {
    CRITICAL: <AlertOctagon className="h-3 w-3 text-rose-700" />,
    HIGH: <AlertTriangle className="h-3 w-3 text-orange-700" />,
    MEDIUM: <Clock className="h-3 w-3 text-amber-700" />,
    LOW: <ShieldCheck className="h-3 w-3 text-teal-700" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide ${styles[level]}`}
    >
      {icons[level]}
      {level}
    </span>
  );
};

export const ReservationBadge: React.FC<{ status: ReservationStatus }> = ({ status }) => {
  const styles: Record<ReservationStatus, string> = {
    Pending: 'bg-amber-50 text-amber-800 border-amber-200',
    Accepted: 'bg-teal-50 text-teal-800 border-teal-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Fulfilled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  const icons: Record<ReservationStatus, React.ReactNode> = {
    Pending: <Clock className="h-3 w-3 text-amber-600" />,
    Accepted: <CheckCircle2 className="h-3 w-3 text-teal-600" />,
    Rejected: <XCircle className="h-3 w-3 text-rose-600" />,
    Fulfilled: <ShieldCheck className="h-3 w-3 text-emerald-600" />,
    Cancelled: <XCircle className="h-3 w-3 text-slate-400" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {icons[status]}
      {status}
    </span>
  );
};

export const ExpiryBadge: React.FC<{ bucket: ExpiryBucket; days: number }> = ({ bucket, days }) => {
  if (bucket === 'EXPIRED') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-rose-300 bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
        <AlertOctagon className="h-3 w-3" />
        Expired ({Math.abs(days)}d ago)
      </span>
    );
  }
  if (bucket === 'EXPIRING_7D') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-orange-300 bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">
        <AlertTriangle className="h-3 w-3" />
        {days}d left (≤ 7d)
      </span>
    );
  }
  if (bucket === 'EXPIRING_30D') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
        <Clock className="h-3 w-3" />
        {days}d left (≤ 30d)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="h-3 w-3" />
      {days}d left
    </span>
  );
};
