import React from 'react';
import { Bell, CheckCheck, AlertTriangle, Info, CheckCircle2, AlertOctagon } from 'lucide-react';
import { AppNotification } from '../../types';
import { formatDateTime } from '../../utils/dateUtils';

interface NotificationsPanelProps {
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  notifications,
  onMarkRead,
  onMarkAllRead,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  const iconFor = (severity: AppNotification['severity']) => {
    switch (severity) {
      case 'critical':
        return <AlertOctagon className="h-4 w-4 text-rose-600" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-amber-600" />;
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
      default:
        return <Info className="h-4 w-4 text-teal-600" />;
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-teal-600" />
          <h3 className="text-sm font-semibold text-navy-900">Notifications</h3>
          {unreadCount > 0 && (
            <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[11px] font-semibold text-white">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">No notifications yet.</div>
        ) : (
          notifications.slice(0, 12).map((n) => (
            <div
              key={n.id}
              onClick={() => !n.read && onMarkRead(n.id)}
              className={`flex cursor-pointer items-start gap-3 px-5 py-3.5 transition hover:bg-slate-50 ${
                n.read ? 'opacity-70' : 'bg-teal-50/25'
              }`}
            >
              <div className="mt-0.5 shrink-0">{iconFor(n.severity)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-navy-900">{n.title}</p>
                  {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-teal-500" />}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
