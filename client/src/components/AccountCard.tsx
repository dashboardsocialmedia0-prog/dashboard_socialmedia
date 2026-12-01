import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Youtube, Instagram, Loader2, Link2, RefreshCw } from 'lucide-react';
import { Account } from '../types';
import { apiFetch } from '../lib/api';
import { dedupeDisplayName, formatCompact } from '../lib/format';

interface AccountCardProps {
  account: Account;
}

export function AccountCard({ account }: AccountCardProps) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const isConnected = account.status === 'CONNECTED';
  const isDone = isConnected && account.targetStatus === 'GREEN';
  const progressPct = isConnected
    ? Math.min(100, Math.round((account.postedToday / account.dailyTarget) * 100))
    : 0;
  const isYT = account.platform === 'YOUTUBE';
  const displayName = dedupeDisplayName(account.name);

  const handleOpen = () => {
    navigate(isYT ? `/youtube/${account.id}` : `/instagram/${account.id}`);
  };

  const handleConnect = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await apiFetch<{ url: string }>(
        `/api/accounts/connect/${account.platform.toLowerCase()}/start?accountId=${account.id}`
      );
      window.location.href = res.url;
    } catch (err: any) {
      setActionMsg(err.message || 'OAuth not configured');
      setBusy(false);
    }
  };

  const handleSync = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; error?: string }>(`/api/accounts/${account.id}/sync-now`, {
        method: 'POST',
      });
      if (!res.ok && res.error) setActionMsg(res.error);
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
    } catch (err: any) {
      setActionMsg(err.message || 'Sync failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={handleOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleOpen()}
      className="bg-white border border-neutral-200 rounded-2xl p-5 hover:border-[#16a34a] transition-all cursor-pointer shadow-xs hover:shadow-md min-w-0"
    >
      {/* Header: Name + Status Badge */}
      <div className="flex items-start justify-between gap-3 mb-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-neutral-100 flex items-center justify-center shrink-0">
            {isYT ? (
              <Youtube className="w-5 h-5 text-black" />
            ) : (
              <Instagram className="w-5 h-5 text-black" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-base text-black truncate">{displayName}</h3>
            <p className="text-xs text-neutral-500 truncate">
              Managed by:{' '}
              <span className="font-semibold text-black">
                {account.manager?.name || 'Unassigned'}
              </span>
            </p>
          </div>
        </div>

        {isConnected ? (
          <span
            className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${
              isDone ? 'bg-[#16a34a]/10 text-[#16a34a]' : 'bg-red-50 text-red-600'
            }`}
          >
            {isDone
              ? `Completed: ${account.postedToday}/${account.dailyTarget}`
              : `Pending: ${account.postedToday}/${account.dailyTarget}`}
          </span>
        ) : (
          <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-neutral-100 text-neutral-600">
            No data
          </span>
        )}
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden mb-3">
        <div
          className={`h-full rounded-full transition-all ${
            !isConnected ? 'bg-neutral-300' : isDone ? 'bg-[#16a34a]' : 'bg-red-600'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Connection / Sync State Banner */}
      {!isConnected ? (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex flex-col gap-2 ${
            account.status === 'SYNC_FAILED' || account.status === 'RECONNECT_NEEDED'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-neutral-50 border-neutral-200 text-neutral-600'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {account.status === 'SYNCING' || account.status === 'CONNECTING' || busy ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#16a34a]" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="break-words">
              {account.status === 'NOT_CONNECTED' && 'Waiting for first sync'}
              {account.status === 'CONNECTING' && 'Connecting...'}
              {account.status === 'SYNCING' && 'Syncing first data...'}
              {account.status === 'RECONNECT_NEEDED' &&
                (account.lastError || 'Reconnect needed — Token expired or revoked')}
              {account.status === 'SYNC_FAILED' &&
                (account.lastError || 'Sync failed — Retry sync')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {(account.status === 'NOT_CONNECTED' || account.status === 'RECONNECT_NEEDED') && (
              <button
                type="button"
                disabled={busy}
                onClick={handleConnect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-semibold text-xs cursor-pointer disabled:opacity-60"
              >
                <Link2 className="w-3.5 h-3.5" />
                {account.status === 'RECONNECT_NEEDED'
                  ? 'Reconnect'
                  : isYT
                  ? 'Connect YouTube'
                  : 'Connect Instagram'}
              </button>
            )}
            {account.status === 'SYNC_FAILED' && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSync}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black hover:bg-neutral-800 text-white font-semibold text-xs cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry sync
              </button>
            )}
          </div>

          {actionMsg && <div className="text-[11px] font-semibold text-red-700">{actionMsg}</div>}
        </div>
      ) : (
        <>
          {/* Box 1: OVERALL */}
          <div className="rounded-xl border border-neutral-200 p-3 mb-2.5 bg-white">
            <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
              Overall
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <div className="text-xs text-neutral-500 truncate">{isYT ? 'Videos' : 'Posts'}</div>
                <div className="font-display font-extrabold text-lg text-black truncate">
                  {formatCompact(account.totalPosts)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-neutral-500 truncate">{isYT ? 'Subscribers' : 'Followers'}</div>
                <div className="font-display font-extrabold text-lg text-black truncate">
                  {formatCompact(account.subscribersOrFollowers)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-neutral-500 truncate">{isYT ? 'Total Views' : 'Reach'}</div>
                <div className="font-display font-extrabold text-lg text-black truncate">
                  {formatCompact(account.totalViewsOrReach)}
                </div>
              </div>
            </div>
          </div>

          {/* Box 2: TODAY */}
          <div className="rounded-xl border border-neutral-200 p-3 bg-neutral-50/60">
            <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
              Today
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <div className="text-xs text-neutral-500 truncate">{isYT ? 'Videos' : 'Posts'}</div>
                <div className="font-display font-extrabold text-lg text-[#16a34a]">
                  +{account.postedToday}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-neutral-500 truncate">{isYT ? 'New Subs' : 'New Followers'}</div>
                <div className="font-display font-extrabold text-lg text-[#16a34a]">
                  +{formatCompact(account.newSubscribersOrFollowersToday)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-neutral-500 truncate">New Views</div>
                <div className="font-display font-extrabold text-lg text-[#16a34a]">
                  +{formatCompact(account.newViewsToday)}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
