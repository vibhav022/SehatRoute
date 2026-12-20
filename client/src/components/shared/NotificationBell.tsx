import { Bell, Check } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../contexts/NotificationContext';
import { useI18n } from '../../i18n/I18nContext';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t.common.notifications}
        className="relative inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-semibold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-lg z-50">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <span className="text-sm font-semibold text-slate-900">{t.common.notifications}</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                <Check className="w-3 h-3" />
                {t.common.markAllRead}
              </button>
            )}
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                {t.common.noNotifications}
              </p>
            ) : (
              notifications.map((item) => {
                const isRead = Boolean(item.is_read ?? item.isRead);
                const timeStr = item.created_at
                  ? new Date(item.created_at).toLocaleDateString()
                  : item.createdAt ?? '';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      void markRead(item.id);
                      if (item.link_route) {
                        navigate(item.link_route);
                        setOpen(false);
                      }
                    }}
                    className={`w-full text-left px-4 py-3 text-xs hover:bg-slate-50 ${
                      isRead ? 'bg-white' : 'bg-teal-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <span className="text-[11px] text-slate-400 shrink-0">{timeStr}</span>
                    </div>
                    <p className="mt-1 text-slate-600 leading-relaxed">{item.body}</p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
