import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoUser } from '../types';
import { Logo } from './common/Logo';

interface DemoLoginPageProps {
  onBack: () => void;
  onLoginSuccess: () => void;
}

export const DemoLoginPage: React.FC<DemoLoginPageProps> = ({ onBack, onLoginSuccess }) => {
  const { db, loginAsUser } = useApp();

  const handleSelectUser = (user: DemoUser) => {
    loginAsUser(user.id);
    onLoginSuccess();
  };

  const roleMeta = {
    patient: {
      title: 'Patient Portal',
      badge: 'Patient Role',
      icon: User,
      accent: 'border-teal-200 bg-teal-50 text-teal-700',
      topBorder: 'border-t-teal-600',
      desc: 'Search live medicine stock across Guntur pharmacies, inspect verification timestamps, and submit pickup reservation requests.',
      highlights: ['Medicine Search & Filters', 'Pickup Reservations', 'Live Status Alerts'],
    },
    pharmacy: {
      title: 'Pharmacy Operations',
      badge: 'Pharmacy Role',
      icon: Building2,
      accent: 'border-navy-200 bg-navy-50 text-navy-800',
      topBorder: 'border-t-navy-800',
      desc: 'Manage batch inventory, record FEFO sales, review patient reservations, monitor shortages, and confirm purchase orders.',
      highlights: ['FEFO Batch Ledger', 'Shortage & ROP Engine', 'Human-Confirmed POs'],
    },
    admin: {
      title: 'Healthcare Administrator',
      badge: 'Administrator Role',
      icon: ShieldCheck,
      accent: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      topBorder: 'border-t-emerald-600',
      desc: 'Monitor district-wide medicine availability, regional Guntur coverage, demand forecasts, and network shortage risk.',
      highlights: ['Guntur Regional Analytics', 'Demand Trends', 'Network Expiry Audit'],
    },
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl animate-fade-in">
        <div className="flex items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 shadow-sm transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Overview
          </button>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Judge &amp; Evaluator Access
              </span>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy-900">
                Role-Based Demo Login
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Select any pre-configured demo account below to enter its live dashboard and test
                connected end-to-end workflows.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-[#f8fafc] px-3 py-1 text-xs font-medium text-slate-600">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              4 Demo Accounts Ready
            </span>
          </div>

          {/* Demo-Mode Disclaimer */}
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-amber-950">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-xs leading-relaxed">
              <span className="font-bold">Demo-Mode Disclaimer:</span> This is a prototype role
              switcher for hackathon evaluation, not production authentication. All user accounts,
              Guntur pharmacy profiles, inventory batches, and forecasts are simulated locally and
              persisted in browser LocalStorage.
            </div>
          </div>

          {/* Demo Account Cards */}
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {db.users.map((user) => {
              const meta = roleMeta[user.role];
              const Icon = meta.icon;
              const pharmacy = user.pharmacyId
                ? db.pharmacies.find((p) => p.id === user.pharmacyId)
                : null;

              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => handleSelectUser(user)}
                  className={`group flex flex-col justify-between rounded-2xl border border-slate-200 border-t-[3px] ${meta.topBorder} bg-[#f8fafc] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-500 hover:bg-white hover:shadow-card-hover`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.accent}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {meta.badge}
                      </span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white ring-2 ring-slate-200 group-hover:ring-teal-200">
                        {user.avatarInitials}
                      </span>
                    </div>

                    <h2 className="mt-3.5 text-base font-bold text-navy-900">{user.name}</h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-teal-700">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>
                        {pharmacy ? `${pharmacy.name} • ${pharmacy.area}, Guntur` : user.location}
                      </span>
                    </p>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{meta.desc}</p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {meta.highlights.map((h) => (
                        <span
                          key={h}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          <CheckCircle2 className="h-2.5 w-2.5 text-teal-600" />
                          {h}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 text-xs font-semibold text-navy-900 group-hover:text-teal-700">
                    <span>Enter {meta.title}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
