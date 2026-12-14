import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bot,
  ChevronRight,
  LogOut,
  LucideIcon,
  Menu,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AppNotification, DemoUser } from '../../types';
import { Logo } from './Logo';
import { NotificationsPanel } from './NotificationsPanel';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
  section?: string;
}

interface AppShellProps {
  user: DemoUser;
  roleLabel: string;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenAssistant: () => void;
  onSwitchRole: () => void;
  onResetDemo: () => void;
  onLogout: () => void;
  storageWarning?: string | null;
  onDismissStorageWarning?: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  user,
  roleLabel,
  navItems,
  activeTab,
  onSelectTab,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onOpenAssistant,
  onSwitchRole,
  onResetDemo,
  onLogout,
  storageWarning,
  onDismissStorageWarning,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const activeNav = navItems.find((n) => n.id === activeTab);

  // Group nav items cleanly by section
  const groupedSections = navItems.reduce<{ section: string; items: NavItem[] }[]>(
    (acc, item) => {
      const sec = item.section ?? 'Workspace';
      const existing = acc.find((g) => g.section === sec);
      if (existing) {
        existing.items.push(item);
      } else {
        acc.push({ section: sec, items: [item] });
      }
      return acc;
    },
    []
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className="flex items-center justify-between border-b border-navy-800/90 px-5 py-4">
        <Logo dark />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Active Demo Account Card */}
      <div className="px-4 pt-4 pb-2">
        <div className="rounded-xl border border-navy-700/80 bg-navy-800/70 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-400">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
              {roleLabel}
            </span>
            <ShieldCheck className="h-3.5 w-3.5 text-teal-400/80" />
          </div>
          <div className="mt-1.5 truncate text-sm font-semibold text-white">{user.name}</div>
          <div className="truncate text-[11px] text-slate-300">{user.location}</div>
        </div>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
        {groupedSections.map((group) => (
          <div key={group.section}>
            <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-navy-300/80">
              {group.section}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                      active
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-navy-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-transform ${
                          active ? 'text-white' : 'text-slate-400 group-hover:text-teal-300'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && Number(item.badge) > 0 && (
                      <span
                        className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-rose-500 text-white shadow-sm'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Controls */}
      <div className="space-y-2 border-t border-navy-800/90 bg-navy-950/30 p-3.5">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onOpenAssistant();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-500/40 bg-teal-600/20 px-3 py-2.5 text-xs font-semibold text-teal-200 transition hover:bg-teal-600/35 hover:text-white"
        >
          <Bot className="h-4 w-4 text-teal-300" />
          MEDILINK AI Assistant
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onResetDemo();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-navy-700/80 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-navy-800 hover:text-white sm:hidden"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Demo Data
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSwitchRole}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-navy-700/80 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-navy-800 hover:text-white"
          >
            <Users className="h-3.5 w-3.5" />
            Switch Role
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-navy-700/80 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-navy-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f7fb]">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-navy-800 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] animate-fade-in shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <span className="hidden sm:inline">{roleLabel}</span>
                  <ChevronRight className="hidden h-3 w-3 text-slate-400 sm:inline" />
                  <span className="truncate font-semibold text-teal-700">
                    {activeNav?.label ?? 'Dashboard'}
                  </span>
                </div>
                <h1 className="truncate text-base font-bold tracking-tight text-navy-900 sm:text-lg">
                  {activeNav?.label ?? 'Dashboard'}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-[#f8fafc] px-2.5 py-1 text-[11px] font-medium text-slate-600 xl:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                Guntur Demo • LocalStorage
              </span>

              <button
                type="button"
                onClick={onResetDemo}
                title="Reset all demo data to initial seed state"
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                Reset Demo
              </button>

              <button
                type="button"
                onClick={onOpenAssistant}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700"
              >
                <Bot className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ask AI Assistant</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifDropdown((v) => !v)}
                  className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowNotifDropdown(false)}
                    />
                    <div className="absolute right-0 z-40 mt-2 w-[min(23rem,calc(100vw-2rem))] animate-slide-up">
                      <NotificationsPanel
                        notifications={notifications}
                        onMarkRead={onMarkRead}
                        onMarkAllRead={onMarkAllRead}
                      />
                    </div>
                  </>
                )}
              </div>

              <div
                title={`${user.name} (${roleLabel})`}
                className="hidden h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white ring-2 ring-teal-500/25 sm:flex"
              >
                {user.avatarInitials}
              </div>
            </div>
          </div>
        </header>

        <main key={activeTab} className="mx-auto w-full max-w-[1440px] flex-1 p-4 animate-fade-in sm:p-6">
          {storageWarning && (
            <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-sm">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{storageWarning}</span>
              </div>
              {onDismissStorageWarning && (
                <button
                  type="button"
                  onClick={onDismissStorageWarning}
                  className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
                  aria-label="Dismiss storage warning"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
};
