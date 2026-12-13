import { Bell, CheckCheck, Headphones, Heart, HeartHandshake, MessageCircle, ShieldCheck } from 'lucide-react';
import { formatRelativeTime } from '../lib/safety';
import { UserNotification } from '../types/vybemate';

interface NotificationsViewProps {
  notifications: UserNotification[];
  onNotificationClick: (notif: UserNotification) => void;
  onMarkAllRead: () => void;
}

export function NotificationsView({
  notifications,
  onNotificationClick,
  onMarkAllRead,
}: NotificationsViewProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  const iconForType = (type: UserNotification['type']) => {
    switch (type) {
      case 'match':
        return <HeartHandshake className="w-5 h-5 text-[#7047EB]" />;
      case 'like':
        return <Heart className="w-5 h-5 text-[#7047EB]" />;
      case 'message':
        return <MessageCircle className="w-5 h-5 text-[#7047EB]" />;
      case 'support':
        return <Headphones className="w-5 h-5 text-[#7047EB]" />;
      default:
        return <ShieldCheck className="w-5 h-5 text-[#7047EB]" />;
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141122]">
            Notifications
          </h1>
          <p className="text-sm text-[#5B5675] mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F1ECFF] text-[#4E2BC4] text-xs font-semibold hover:bg-[#E7DFFF] transition-colors cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EAE6F5] p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mx-auto mb-4">
            <Bell className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#141122] mb-1">
            No notifications yet
          </h2>
          <p className="text-sm text-[#5B5675]">
            Mutual matches, incoming likes, and new chat messages will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#EAE6F5] overflow-hidden divide-y divide-[#F4F1FA]">
          {notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNotificationClick(item)}
              className={`w-full px-5 sm:px-6 py-4 flex items-start gap-4 text-left transition-colors cursor-pointer ${
                item.read ? 'bg-white hover:bg-[#FAFAFC]' : 'bg-[#F7F4FF]/70 hover:bg-[#F7F4FF]'
              }`}
            >
              <div className="w-11 h-11 rounded-2xl bg-[#F1ECFF] flex items-center justify-center shrink-0">
                {iconForType(item.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-[#141122] truncate">
                    {item.title}
                  </p>
                  <span className="text-[11px] text-[#8A84A3] font-mono-tabular shrink-0">
                    {formatRelativeTime(item.localTimestampMs)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#5B5675] mt-0.5 leading-relaxed">
                  {item.body}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
