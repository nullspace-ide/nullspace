import React from 'react';
import { X, Info, AlertTriangle, AlertCircle } from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';

export const Notifications: React.FC = () => {
  const notifications = useIdeStore((s) => s.notifications);
  const dismissNotification = useIdeStore((s) => s.dismissNotification);

  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-8 right-3 z-50 flex flex-col gap-2 w-80 pointer-events-none">
      {notifications.slice(0, 4).map((n) => (
        <div
          key={n.id}
          className="pointer-events-auto bg-[#16161c] border border-[#2c2c38] rounded-md shadow-xl p-3 flex items-start gap-2.5 text-xs"
        >
          {n.level === 'error' ? (
            <AlertCircle className="w-4 h-4 text-white shrink-0 mt-0.5" />
          ) : n.level === 'warn' ? (
            <AlertTriangle className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <div className="text-white leading-snug break-words">{n.message}</div>
            {n.detail && <div className="text-zinc-500 text-[11px] mt-0.5">{n.detail}</div>}
          </div>
          <button
            onClick={() => dismissNotification(n.id)}
            className="text-zinc-500 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
