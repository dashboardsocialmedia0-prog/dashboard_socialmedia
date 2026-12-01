import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Youtube, Instagram, ArrowUpDown, RotateCcw, RefreshCw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Account, ManagerTeamItem, Summary, User } from '../types';
import { Navbar } from '../components/Navbar';
import { AccountCard } from '../components/AccountCard';

interface PanelFilter {
  search: string;
  sortBy: 'subscribers' | 'views' | 'posts' | 'postedToday';
  sortDir: 'desc' | 'asc';
  status: 'ALL' | 'GREEN' | 'RED';
  managerId: string;
  groupByManager: boolean;
}

const defaultFilter: PanelFilter = {
  search: '',
  sortBy: 'subscribers',
  sortDir: 'desc',
  status: 'ALL',
  managerId: 'ALL',
  groupByManager: false,
};

interface SuperAdminDashboardProps {
  user: User;
  onLogout: () => void;
}

export function SuperAdminDashboard({ user, onLogout }: SuperAdminDashboardProps) {
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileTab, setMobileTab] = useState<'YOUTUBE' | 'INSTAGRAM'>('YOUTUBE');
  const [ytFilter, setYtFilter] = useState<PanelFilter>(defaultFilter);
  const [igFilter, setIgFilter] = useState<PanelFilter>(defaultFilter);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const summaryQuery = useQuery({
    queryKey: ['summary'],
    queryFn: () => apiFetch<Summary>('/api/summary'),
    refetchInterval: 60_000,
  });

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<{ accounts: Account[]; dailyTarget: number }>('/api/accounts'),
    refetchInterval: 60_000,
  });

  const teamQuery = useQuery({
    queryKey: ['team'],
    queryFn: () => apiFetch<{ managers: ManagerTeamItem[] }>('/api/team'),
  });

  // Sync all connected accounts then refresh UI
  const handleSyncAll = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const allAccounts = accountsQuery.data?.accounts || [];
      const connected = allAccounts.filter(
        (a) => a.status === 'CONNECTED' || a.status === 'RECONNECT_NEEDED' || a.status === 'SYNC_FAILED'
      );
      if (connected.length === 0) {
        setSyncMsg('No connected accounts to sync.');
        setSyncing(false);
        return;
      }
      const results = await Promise.allSettled(
        connected.map((a) =>
          apiFetch<{ ok: boolean; error?: string }>(`/api/accounts/${a.id}/sync-now`, { method: 'POST' })
        )
      );
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
      const succeeded = results.filter((r) => r.status === 'fulfilled' && r.value.ok).length;
      const failed = connected.length - succeeded;
      if (failed === 0) {
        setSyncMsg(`✓ Synced ${succeeded} account${succeeded === 1 ? '' : 's'} — data updated`);
      } else {
        setSyncMsg(`Synced ${succeeded}/${connected.length} accounts (${failed} failed)`);
      }
    } catch {
      setSyncMsg('Sync failed. Try again.');
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMsg(null), 4000);
    }
  };

  // Refresh UI data only (no API sync)
  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
    queryClient.invalidateQueries({ queryKey: ['summary'] });
  };

  const managers = teamQuery.data?.managers || [];

  const filterAndSort = (items: Account[], f: PanelFilter) => {
    const q = (f.search || globalSearch).trim().toLowerCase();
    let list = items.filter((a) => {
      if (q) {
        const match =
          a.name.toLowerCase().includes(q) ||
          (a.handle && a.handle.toLowerCase().includes(q)) ||
          (a.manager?.name.toLowerCase().includes(q) ?? false);
        if (!match) return false;
      }
      if (f.status !== 'ALL' && a.targetStatus !== f.status) return false;
      if (f.managerId !== 'ALL' && a.managerId !== f.managerId) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      let va = 0;
      let vb = 0;
      if (f.sortBy === 'views') {
        va = a.totalViewsOrReach;
        vb = b.totalViewsOrReach;
      } else if (f.sortBy === 'posts') {
        va = a.totalPosts;
        vb = b.totalPosts;
      } else if (f.sortBy === 'postedToday') {
        va = a.postedToday;
        vb = b.postedToday;
      } else {
        va = a.subscribersOrFollowers;
        vb = b.subscribersOrFollowers;
      }
      return f.sortDir === 'asc' ? va - vb : vb - va;
    });

    return list;
  };

  const ytAccounts = useMemo(
    () =>
      filterAndSort(
        (accountsQuery.data?.accounts || []).filter((a) => a.platform === 'YOUTUBE'),
        ytFilter
      ),
    [accountsQuery.data, ytFilter, globalSearch]
  );

  const igAccounts = useMemo(
    () =>
      filterAndSort(
        (accountsQuery.data?.accounts || []).filter((a) => a.platform === 'INSTAGRAM'),
        igFilter
      ),
    [accountsQuery.data, igFilter, globalSearch]
  );

  const renderFilterBar = (
    f: PanelFilter,
    setF: React.Dispatch<React.SetStateAction<PanelFilter>>,
    platformLabel: string
  ) => (
    <div className="bg-white border border-neutral-200 rounded-2xl p-3 mb-4 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={f.search}
          onChange={(e) => setF((p) => ({ ...p, search: e.target.value }))}
          placeholder={`Search ${platformLabel}...`}
          className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs text-black focus:outline-none focus:border-[#16a34a]"
        />
        <select
          value={f.sortBy}
          onChange={(e) => setF((p) => ({ ...p, sortBy: e.target.value as any }))}
          className="px-2.5 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-black bg-white focus:outline-none focus:border-[#16a34a]"
        >
          <option value="subscribers">Highest Subs/Followers</option>
          <option value="views">Highest Views/Reach</option>
          <option value="posts">Most Videos/Posts</option>
          <option value="postedToday">Most Posted Today</option>
        </select>
        <button
          onClick={() => setF((p) => ({ ...p, sortDir: p.sortDir === 'desc' ? 'asc' : 'desc' }))}
          className="px-2.5 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-black hover:bg-neutral-50 inline-flex items-center gap-1 cursor-pointer"
          title="Toggle sort direction"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {f.sortDir === 'desc' ? 'Desc' : 'Asc'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={f.status}
          onChange={(e) => setF((p) => ({ ...p, status: e.target.value as any }))}
          className="px-2.5 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-black bg-white"
        >
          <option value="ALL">All Status</option>
          <option value="GREEN">Green (Completed)</option>
          <option value="RED">Red (Pending)</option>
        </select>

        <select
          value={f.managerId}
          onChange={(e) => setF((p) => ({ ...p, managerId: e.target.value }))}
          className="px-2.5 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-black bg-white"
        >
          <option value="ALL">All Managers</option>
          {managers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-black cursor-pointer px-2">
          <input
            type="checkbox"
            checked={f.groupByManager}
            onChange={(e) => setF((p) => ({ ...p, groupByManager: e.target.checked }))}
            className="accent-[#16a34a]"
          />
          Group by manager
        </label>

        <button
          onClick={() => setF(defaultFilter)}
          className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-600 hover:text-black hover:bg-neutral-100 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Clear filters
        </button>
      </div>
    </div>
  );

  const renderAccountList = (list: Account[], groupByManager: boolean) => {
    if (accountsQuery.isLoading) {
      return <div className="py-12 text-center text-sm text-neutral-500">Loading accounts...</div>;
    }
    if (accountsQuery.isError) {
      return (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
          Failed to load accounts. Please try again.
        </div>
      );
    }
    if (list.length === 0) {
      return (
        <div className="py-12 text-center text-sm text-neutral-500 border border-dashed border-neutral-200 rounded-2xl">
          No accounts match your filters.
        </div>
      );
    }

    if (!groupByManager) {
      return (
        <div className="space-y-4">
          {list.map((acct) => (
            <AccountCard key={acct.id} account={acct} />
          ))}
        </div>
      );
    }

    const groups = new Map<string, Account[]>();
    for (const acct of list) {
      const key = acct.manager?.name || 'Unassigned';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(acct);
    }

    return (
      <div className="space-y-6">
        {Array.from(groups.entries()).map(([mgrName, accts]) => (
          <div key={mgrName}>
            <div className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2.5 px-1">
              {mgrName} ({accts.length})
            </div>
            <div className="space-y-4">
              {accts.map((acct) => (
                <AccountCard key={acct.id} account={acct} />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const summary = summaryQuery.data;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar
        user={user}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        onLogout={onLogout}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* Sync All bar */}
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={handleSyncAll}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-bold hover:bg-[#15803d] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync All Accounts'}
          </button>
          <button
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-200 text-sm font-bold text-black hover:bg-neutral-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Refresh
          </button>
          {syncMsg && (
            <span className={`text-sm font-semibold ${syncMsg.startsWith('✓') ? 'text-[#16a34a]' : 'text-red-600'}`}>
              {syncMsg}
            </span>
          )}
        </div>

        {/* Summary Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-neutral-200 rounded-2xl p-4 flex items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                YouTube Channels
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                <span className="font-display font-extrabold text-xl text-[#16a34a]">
                  {summary?.youtube.green ?? 0} Green
                </span>
                <span className="font-display font-extrabold text-xl text-red-600">
                  {summary?.youtube.red ?? 0} Red
                </span>
                <span className="font-display font-bold text-sm text-neutral-500">
                  {summary?.youtube.noData ?? 0} No data
                </span>
              </div>
            </div>
            <Youtube className="w-7 h-7 text-black shrink-0" />
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-4 flex items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                Instagram Accounts
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                <span className="font-display font-extrabold text-xl text-[#16a34a]">
                  {summary?.instagram.green ?? 0} Green
                </span>
                <span className="font-display font-extrabold text-xl text-red-600">
                  {summary?.instagram.red ?? 0} Red
                </span>
                <span className="font-display font-bold text-sm text-neutral-500">
                  {summary?.instagram.noData ?? 0} No data
                </span>
              </div>
            </div>
            <Instagram className="w-7 h-7 text-black shrink-0" />
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-4 flex items-center justify-between gap-3 min-w-0 sm:col-span-2 xl:col-span-1">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                Daily Target
              </div>
              <div className="font-display font-extrabold text-xl text-black mt-1">
                {summary?.dailyTarget ?? 5} Posts / Day
              </div>
            </div>
            <div className="px-3 py-1 rounded-full bg-[#16a34a]/10 text-[#16a34a] text-xs font-bold shrink-0">
              {summary?.timezone ?? 'Asia/Kolkata'}
            </div>
          </div>
        </div>

        {/* Mobile Tabs */}
        <div className="flex lg:hidden gap-2 mb-4">
          <button
            onClick={() => setMobileTab('YOUTUBE')}
            className={`flex-1 py-2.5 rounded-xl font-display font-bold text-sm ${
              mobileTab === 'YOUTUBE'
                ? 'bg-[#16a34a] text-white'
                : 'bg-neutral-100 text-black'
            }`}
          >
            YouTube Channels ({ytAccounts.length})
          </button>
          <button
            onClick={() => setMobileTab('INSTAGRAM')}
            className={`flex-1 py-2.5 rounded-xl font-display font-bold text-sm ${
              mobileTab === 'INSTAGRAM'
                ? 'bg-[#16a34a] text-white'
                : 'bg-neutral-100 text-black'
            }`}
          >
            Instagram Accounts ({igAccounts.length})
          </button>
        </div>

        {/* Two Independent Scrolling Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-[repeat(2,minmax(0,1fr))] gap-6 min-w-0">
          {/* LEFT: YouTube Channels */}
          <section
            className={`${
              mobileTab === 'YOUTUBE' ? 'block' : 'hidden'
            } lg:block border border-neutral-200 rounded-3xl p-4 sm:p-5 bg-white lg:h-[calc(100vh-260px)] lg:overflow-y-auto min-w-0`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Youtube className="w-5 h-5 text-black" />
                <h2 className="font-display font-extrabold text-xl text-black">
                  YouTube Channels
                </h2>
              </div>
              <span className="text-xs font-bold text-neutral-500">
                {ytAccounts.length} {ytAccounts.length === 1 ? 'channel' : 'channels'}
              </span>
            </div>

            {renderFilterBar(ytFilter, setYtFilter, 'YouTube')}
            {renderAccountList(ytAccounts, ytFilter.groupByManager)}
          </section>

          {/* RIGHT: Instagram Accounts */}
          <section
            className={`${
              mobileTab === 'INSTAGRAM' ? 'block' : 'hidden'
            } lg:block border border-neutral-200 rounded-3xl p-4 sm:p-5 bg-white lg:h-[calc(100vh-260px)] lg:overflow-y-auto min-w-0`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Instagram className="w-5 h-5 text-black" />
                <h2 className="font-display font-extrabold text-xl text-black">
                  Instagram Accounts
                </h2>
              </div>
              <span className="text-xs font-bold text-neutral-500">
                {igAccounts.length} {igAccounts.length === 1 ? 'account' : 'accounts'}
              </span>
            </div>

            {renderFilterBar(igFilter, setIgFilter, 'Instagram')}
            {renderAccountList(igAccounts, igFilter.groupByManager)}
          </section>
        </div>
      </main>
    </div>
  );
}
