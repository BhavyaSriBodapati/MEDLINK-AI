import React from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CalendarClock,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from './common/Logo';

interface LandingPageProps {
  onGetStarted: () => void;
  onLoginClick: () => void;
  onQuickRole: (role: 'patient' | 'pharmacy' | 'admin') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onGetStarted,
  onLoginClick,
  onQuickRole,
}) => {
  const { db, shortageAnalyses, expiryRecords } = useApp();
  const criticalCount = shortageAnalyses.filter((a) => a.riskLevel === 'CRITICAL').length;
  const expiring30 = expiryRecords.filter(
    (e) => e.bucket === 'EXPIRING_7D' || e.bucket === 'EXPIRING_30D'
  ).length;
  const availableCount = shortageAnalyses.filter((a) => a.usableStock > 0).length;

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-navy-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Logo />

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#modules" className="transition hover:text-navy-900">
              Modules
            </a>
            <a href="#features" className="transition hover:text-navy-900">
              Platform Capabilities
            </a>
            <a href="#engine" className="transition hover:text-navy-900">
              Shortage Engine
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onLoginClick}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy-900 transition hover:bg-slate-50"
            >
              Login
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              Healthcare Supply Intelligence Prototype • Guntur District Demo
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl lg:text-[40px] lg:leading-[1.15]">
              MEDILINK AI — Intelligent Medicine Availability &amp; Predictive Supply Network
            </h1>

            <p className="mt-3 text-base font-semibold text-teal-700 sm:text-lg">
              &ldquo;Smarter Medicine Access. Predictive Healthcare. Zero Avoidable Delays.&rdquo;
            </p>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              A centralized healthcare supply platform connecting patients, local pharmacies, and
              district healthcare administrators. Verify real-time usable stock, reserve essential
              medicines, forecast demand with deterministic baselines, prevent stockouts before
              supplier lead-time windows close, and eliminate expired-batch dispensing via FEFO.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800"
              >
                Launch Demo Portal
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onLoginClick}
                className="inline-flex items-center gap-2 rounded-xl border border-teal-600 bg-teal-50 px-5 py-3 text-sm font-semibold text-teal-800 transition hover:bg-teal-100"
              >
                Role-Based Demo Login
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                Zero expired stock in usable counts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                Human-confirmed purchase orders
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                Persistent LocalStorage demo state
              </span>
            </div>
          </div>

          {/* Live Network Telemetry Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6 shadow-card">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                    Live Prototype Snapshot
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-navy-900">
                    <MapPin className="h-3.5 w-3.5 text-teal-600" />
                    Guntur District Demo Network
                  </p>
                </div>
                <span className="rounded-md bg-navy-900 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                  Simulated Data
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <div className="text-xs font-medium text-slate-500">Participating Pharmacies</div>
                  <div className="mt-1 text-2xl font-bold text-navy-900 tabular-nums">
                    {db.pharmacies.length}
                  </div>
                  <div className="text-[11px] font-medium text-teal-700">
                    {availableCount} in-stock SKU listings
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <div className="text-xs font-medium text-slate-500">Medicines Tracked</div>
                  <div className="mt-1 text-2xl font-bold text-navy-900 tabular-nums">
                    {db.medicines.length}
                  </div>
                  <div className="text-[11px] text-slate-500">90-Day Sales Seeded</div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 shadow-sm">
                  <div className="text-xs font-semibold text-rose-800">Critical Shortages</div>
                  <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
                    {criticalCount}
                  </div>
                  <div className="text-[11px] text-rose-700">Lead-time stockout risk</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 shadow-sm">
                  <div className="text-xs font-semibold text-amber-800">Expiring ≤ 30 Days</div>
                  <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
                    {expiring30}
                  </div>
                  <div className="text-[11px] text-amber-700">FEFO action recommended</div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-semibold text-navy-900">Instant Judge Entry:</p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickRole('patient')}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-800"
                  >
                    Patient
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickRole('pharmacy')}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-800"
                  >
                    Pharmacy
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickRole('admin')}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-800"
                  >
                    Admin
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Connected Modules */}
      <section id="modules" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            End-to-End Supply Network
          </p>
          <h2 className="mt-1 text-2xl font-bold text-navy-900">
            Three Connected Healthcare Modules
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Every inventory edit, POS sale, reservation acceptance, or purchase order dynamically
            updates analytics across all three portals.
          </p>
        </div>

        <div className="mt-7 grid gap-6 md:grid-cols-3">
          <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 border-t-[3px] border-t-teal-600 bg-white p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-4 ring-teal-50">
                <UserCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-navy-900">Patient Portal</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Search medicines by generic name, brand, or strength across participating Guntur
                pharmacies. View verified usable stock, verification timestamps, and submit pickup
                reservation requests.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickRole('patient')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 group-hover:text-teal-800"
            >
              Open Patient Dashboard <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>

          <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 border-t-[3px] border-t-navy-800 bg-white p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-800 ring-4 ring-navy-50">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-navy-900">Pharmacy Operations</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Manage batch-level inventory, record POS sales with automatic FEFO deduction,
                accept or reject patient reservations, monitor expiring batches, and confirm
                replenishment purchase orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickRole('pharmacy')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 group-hover:text-teal-800"
            >
              Open Pharmacy Dashboard <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>

          <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 border-t-[3px] border-t-emerald-600 bg-white p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-4 ring-emerald-50">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-navy-900">Healthcare Administrator</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Monitor network-wide stock availability, critical shortage concentrations, regional
                coverage across Guntur areas, and 90-day demand trends without overclaiming on
                unreported locations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickRole('admin')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 group-hover:text-teal-800"
            >
              Open Admin Dashboard <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Key Features & Shortage Engine */}
      <section id="features" className="border-t border-slate-200/80 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Clinical Safety &amp; Forecasting
          </p>
          <h2 className="mt-1 text-2xl font-bold text-navy-900">Key Platform Capabilities</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 transition hover:border-teal-300">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-navy-900">
                Deterministic AI Forecasting
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                7, 15, and 30-day demand baselines computed deterministically from 90-day seeded
                historical sales—zero random fluctuation.
              </p>
            </div>
            <div id="engine" className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 transition hover:border-rose-300">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-navy-900">Shortage Risk Engine</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Calculates ROP = (ADD × Lead Time) + Safety Stock, accounting for reservations,
                confirmed POs, and expired-batch exclusions.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 transition hover:border-amber-300">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <CalendarClock className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-navy-900">FEFO Expiry Management</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Monitors expired, ≤ 7 day, and ≤ 30 day batches with First-Expiry-First-Out dispatch
                suggestions. Expired stock is never usable.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 transition hover:border-navy-300">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                <Bot className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-navy-900">MEDILINK AI Assistant</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Answers restocking, expiry, and availability questions directly from live state—never
                fabricating numbers or giving clinical advice.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-navy-800 bg-navy-900 px-6 py-6 text-white shadow-card sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-400" />
              <div>
                <p className="text-sm font-semibold">
                  Human-in-the-Loop Replenishment &amp; Persistent LocalStorage State
                </p>
                <p className="mt-0.5 text-xs text-slate-300">
                  Every Purchase Order requires explicit human confirmation, and all workflow changes
                  persist across browser refreshes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGetStarted}
              className="shrink-0 rounded-xl bg-teal-500 px-4 py-2.5 text-sm font-semibold text-navy-950 transition hover:bg-teal-400"
            >
              Enter Demo Login
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#f4f7fb] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-teal-600" />
            <span>MEDILINK AI — Hackathon Prototype (Simulated Guntur District Healthcare Network)</span>
          </div>
          <span>Not for clinical use or production authentication.</span>
        </div>
      </footer>
    </div>
  );
};
