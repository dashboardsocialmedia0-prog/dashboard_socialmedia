import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface NotificationLine {
  accountId: string;
  accountName: string;
  platform: 'YOUTUBE' | 'INSTAGRAM';
  text: string;
}

interface NotificationItem {
  id: string;
  managerId: string | null;
  managerName: string;
  date: string;
  slot: string;
  title: string;
  status: 'PENDING' | 'COMPLETED' | 'UNASSIGNED';
  isRead: boolean;
  lines: NotificationLine[];
}

export function NotificationBell({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [managerFilter, setManagerFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const query = useQuery({
    queryKey: ['notifications', managerFilter, dateFilter],
    queryFn: () =>
      apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>(
        `/api/notifications?managerName=${encodeURIComponent(managerFilter)}&date=${encodeURIComponent(dateFilter)}`
      ),
    refetchInterval: 60_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiFetch('/api/notifications/read-all', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = query.data?.unreadCount ?? 0;
  const items = query.data?.notifications ?? [];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-xl text-black hover:bg-neutral-100 transition-colors cursor-pointer"
        title="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-neutral-200 rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="p-3.5 border-b border-neutral-100 flex items-center justify-between">
            <span className="font-display font-bold text-sm text-black">Notifications</span>
            {unread > 0 && (
              <button
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#16a34a] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {isSuperAdmin && (
            <div className="p-2.5 border-b border-neutral-100 grid grid-cols-2 gap-2 bg-neutral-50">
              <input
                type="text"
                placeholder="Filter by manager..."
                value={managerFilter}
                onChange={(e) => setManagerFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs text-black bg-white"
              />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs text-black bg-white"
              />
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-neutral-100">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                No notifications yet.
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.isRead) markReadMutation.mutate(n.id);
                    setOpen(false);
                    navigate(isSuperAdmin ? '/team' : '/manager');
                  }}
                  className={`p-3.5 cursor-pointer hover:bg-neutral-50 transition-colors ${
                    !n.isRead ? 'bg-[#16a34a]/5' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-xs font-bold ${
                        n.status === 'COMPLETED' ? 'text-[#16a34a]' : 'text-black'
                      }`}
                    >
                      {n.title}
                    </span>
                    <span className="text-[10px] text-neutral-400 shrink-0">{n.date}</span>
                  </div>

                  {n.lines.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {n.lines.map((line) => (
                        <li key={line.accountId}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!n.isRead) markReadMutation.mutate(n.id);
                              setOpen(false);
                              navigate(
                                line.platform === 'YOUTUBE'
                                  ? `/youtube/${line.accountId}`
                                  : `/instagram/${line.accountId}`
                              );
                            }}
                            className="text-left text-xs text-neutral-600 hover:text-[#16a34a] hover:underline cursor-pointer"
                          >
                            • {line.text}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
