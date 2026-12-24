import React, {useState} from 'react';
import {Bell, CheckCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {cloudApi} from '../repositories/cloudApiRepo';

export const NotificationsPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {user, notifications, unreadCount, toast, t} = useApp();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!user) {
    navigate('/login?next=/notifications');
    return null;
  }

  const shown = filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const markRead = async (id: string) => {
    await cloudApi.notifications.markRead(id);
  };

  const markAllRead = async () => {
    await cloudApi.notifications.markAllRead();
    toast(t.common.done);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-accent">{t.notifications.kicker}</p>
          <h1 className="text-3xl font-bold text-ink mt-1">{t.notifications.title}</h1>
          <p className="text-sm text-ink-muted mt-1">{t.notifications.subtitle}</p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[38px] self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-accent" />
            <span>{t.notifications.markAllRead}</span>
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px] ${
            filter === 'all' ? 'bg-accent' : 'bg-surface border border-token text-ink-muted hover:text-ink'
          }`}
        >
          {t.common.all} ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px] ${
            filter === 'unread' ? 'bg-accent' : 'bg-surface border border-token text-ink-muted hover:text-ink'
          }`}
        >
          {t.common.unread} ({unreadCount})
        </button>
      </div>

      {shown.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-ink-muted mx-auto opacity-70" />
          <p className="text-sm font-medium text-ink">{t.notifications.allCaughtUp}</p>
          <p className="text-xs text-ink-muted">
            {filter === 'unread' ? t.notifications.noUnreadNotifs : t.notifications.noNotifs}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] card-surface overflow-hidden">
          {shown.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markRead(n.id);
                if (n.relatedBookingId) {
                  navigate(user.role === 'admin' ? '/admin' : '/bookings');
                }
              }}
              className={`w-full text-left p-5 transition-colors hover:bg-elevated flex items-start justify-between gap-4 ${
                !n.read ? 'bg-accent-soft/40' : ''
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-sm font-bold text-ink">{n.title}</span>
                  {!n.read && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                      {t.notifications.newBadge}
                    </span>
                  )}
                </div>
                <p className="text-sm text-ink-muted leading-relaxed">{n.message}</p>
                <p className="text-[11px] font-mono-num text-ink-muted">
                  {new Date(n.createdAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    day: 'numeric',
                    month: 'short',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <span className="text-[11px] capitalize text-ink-muted shrink-0">{n.type}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
