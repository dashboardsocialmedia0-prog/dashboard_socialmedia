import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Link2, Trash2, Plus, Send } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Account, ManagerTeamItem, User } from '../types';
import { Navbar } from '../components/Navbar';

interface SettingsPageProps {
  user: User;
  onLogout: () => void;
}

export function SettingsPage({ user, onLogout }: SettingsPageProps) {
  const qc = useQueryClient();
  const [dailyTarget, setDailyTarget] = useState(5);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [notifyCompletedManagers, setNotifyCompletedManagers] = useState(true);
  const [superAdminNotifyMode, setSuperAdminNotifyMode] = useState<'SEPARATE' | 'COMBINED'>('SEPARATE');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add account form
  const [platform, setPlatform] = useState<'YOUTUBE' | 'INSTAGRAM'>('YOUTUBE');
  const [name, setName] = useState('');
  const [externalId, setExternalId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: () =>
      apiFetch<{
        settings: {
          dailyTarget: number;
          timezone: string;
          notifyCompletedManagers: boolean;
          superAdminNotifyMode: 'SEPARATE' | 'COMBINED';
        };
      }>('/api/settings'),
  });

  useEffect(() => {
    if (settingsQuery.data?.settings) {
      setDailyTarget(settingsQuery.data.settings.dailyTarget);
      setTimezone(settingsQuery.data.settings.timezone);
      setNotifyCompletedManagers(settingsQuery.data.settings.notifyCompletedManagers ?? true);
      setSuperAdminNotifyMode(settingsQuery.data.settings.superAdminNotifyMode || 'SEPARATE');
    }
  }, [settingsQuery.data]);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<{ accounts: Account[] }>('/api/accounts'),
  });

  const teamQuery = useQuery({
    queryKey: ['team'],
    queryFn: () => apiFetch<{ managers: ManagerTeamItem[] }>('/api/team'),
  });

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          dailyTarget: Number(dailyTarget),
          timezone,
          notifyCompletedManagers,
          superAdminNotifyMode,
        }),
      }),
    onSuccess: () => {
      showToast('success', 'Settings saved');
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
    },
    onError: (err: any) => showToast('error', err.message || 'Failed to save settings'),
  });

  const createAccountMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/accounts', {
        method: 'POST',
        body: JSON.stringify({
          platform,
          name: name.trim(),
          externalId: externalId.trim() || undefined,
          managerId: managerId || null,
        }),
      }),
    onSuccess: () => {
      setName('');
      setExternalId('');
      setManagerId('');
      setAddError('');
      setAddSuccess('Account added');
      setTimeout(() => setAddSuccess(''), 4000);
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
      qc.invalidateQueries({ queryKey: ['team'] });
    },
    onError: (err: any) => {
      setAddSuccess('');
      setAddError(err.message || 'Failed to add account');
    },
  });

  const assignMutation = useMutation({
    mutationFn: ({ id, mgrId }: { id: string; mgrId: string | null }) =>
      apiFetch(`/api/accounts/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ managerId: mgrId }),
      }),
    onSuccess: () => {
      showToast('success', 'Manager assignment updated');
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['team'] });
    },
    onError: (err: any) => showToast('error', err.message || 'Failed to assign manager'),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/accounts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      showToast('success', 'Account removed');
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
      qc.invalidateQueries({ queryKey: ['team'] });
    },
    onError: (err: any) => showToast('error', err.message || 'Failed to delete account'),
  });

  const syncMutation = useMutation({
    mutationFn: (id: string) => apiFetch<{ ok: boolean; error?: string }>(`/api/accounts/${id}/sync-now`, { method: 'POST' }),
    onSuccess: (res) => {
      if (res.ok) showToast('success', 'Account synced');
      else showToast('error', res.error || 'Sync failed');
      qc.invalidateQueries({ queryKey: ['accounts'] });
    },
    onError: (err: any) => showToast('error', err.message || 'Sync failed'),
  });

  const triggerNotifMutation = useMutation({
    mutationFn: (slot: '12:00' | '18:00') =>
      apiFetch<{ created: number }>('/api/notifications/trigger', {
        method: 'POST',
        body: JSON.stringify({ slot }),
      }),
    onSuccess: (res) => {
      showToast('success', `Sent ${res.created} notification(s)`);
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: any) => showToast('error', err.message || 'Failed to send notifications'),
  });

  const handleConnectOAuth = async (acct: Account) => {
    try {
      const res = await apiFetch<{ url: string }>(
        `/api/accounts/connect/${acct.platform.toLowerCase()}/start?accountId=${acct.id}`
      );
      window.location.href = res.url;
    } catch (err: any) {
      showToast('error', err.message || 'OAuth not configured in .env');
    }
  };

  const managers = teamQuery.data?.managers || [];
  const accounts = accountsQuery.data?.accounts || [];

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar user={user} onLogout={onLogout} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-2xl text-black">Settings</h1>
            <p className="text-sm text-neutral-500 mt-1">
              Configure daily posting targets, timezone, and connected social accounts.
            </p>
          </div>

          {toast && (
            <div
              role="status"
              className={`px-4 py-2 rounded-xl text-xs font-bold border ${
                toast.type === 'success'
                  ? 'bg-[#16a34a]/10 border-[#16a34a]/30 text-[#16a34a]'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {toast.text}
            </div>
          )}
        </div>

        {/* Daily Target & Timezone */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5">
          <h2 className="font-display font-bold text-base text-black mb-4">
            Daily Target &amp; Notifications
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                Daily Target (posts/day)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-black focus:outline-none focus:border-[#16a34a]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                Timezone
              </label>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-black focus:outline-none focus:border-[#16a34a]"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => saveSettingsMutation.mutate()}
                disabled={saveSettingsMutation.isPending}
                className="px-5 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {saveSettingsMutation.isPending ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <label className="flex items-center gap-2.5 text-sm font-medium text-black cursor-pointer">
              <input
                type="checkbox"
                checked={notifyCompletedManagers}
                onChange={(e) => setNotifyCompletedManagers(e.target.checked)}
                className="accent-[#16a34a] w-4 h-4"
              />
              Send notifications for completed managers
            </label>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Super Admin Notification Mode
              </label>
              <select
                value={superAdminNotifyMode}
                onChange={(e) => setSuperAdminNotifyMode(e.target.value as 'SEPARATE' | 'COMBINED')}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-sm font-semibold text-black bg-white"
              >
                <option value="SEPARATE">Separate per manager (default)</option>
                <option value="COMBINED">One combined summary</option>
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-neutral-100 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerNotifMutation.mutate('12:00')}
              disabled={triggerNotifMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-black hover:bg-neutral-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#16a34a]" />
              Send 12:00 PM check now
            </button>
            <button
              type="button"
              onClick={() => triggerNotifMutation.mutate('18:00')}
              disabled={triggerNotifMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-black hover:bg-neutral-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#16a34a]" />
              Send 6:00 PM check now
            </button>
          </div>
        </div>

        {/* Add Account */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5">
          <h2 className="font-display font-bold text-base text-black mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#16a34a]" />
            Add Account
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAddError('');
              setAddSuccess('');
              if (!name.trim()) {
                setAddError('Account name is required');
                return;
              }
              createAccountMutation.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <select
              aria-label="Platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-neutral-200 text-sm font-semibold text-black bg-white"
            >
              <option value="YOUTUBE">YouTube</option>
              <option value="INSTAGRAM">Instagram</option>
            </select>
            <input
              type="text"
              required
              placeholder="Account Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-black"
            />
            <input
              type="text"
              placeholder="Channel ID / IG ID (optional)"
              value={externalId}
              onChange={(e) => setExternalId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-black"
            />
            <select
              aria-label="Assign Manager"
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-200 text-sm font-semibold text-black bg-white"
            >
              <option value="">Unassigned</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={createAccountMutation.isPending}
              className="px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {createAccountMutation.isPending ? 'Adding...' : 'Add Account'}
            </button>
          </form>

          {addError && (
            <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {addError}
            </div>
          )}
          {addSuccess && (
            <div className="mt-3 p-3 rounded-xl bg-[#16a34a]/10 border border-[#16a34a]/30 text-xs font-semibold text-[#16a34a]">
              {addSuccess}
            </div>
          )}
        </div>

        {/* Manage Accounts */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5">
          <h2 className="font-display font-bold text-base text-black mb-4">
            Accounts ({accounts.length})
          </h2>
          {accounts.length === 0 ? (
            <div className="py-8 text-center text-sm text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
              No accounts added yet. Use the form above to add a YouTube or Instagram account.
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map((acct) => (
                <div
                  key={acct.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-neutral-200"
                >
                  <div className="min-w-[180px]">
                    <div className="font-display font-bold text-sm text-black">{acct.name}</div>
                    <div className="text-xs text-neutral-500">
                      {acct.platform} • {acct.externalId}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        acct.status === 'CONNECTED'
                          ? 'bg-[#16a34a]/10 text-[#16a34a]'
                          : acct.status === 'NOT_CONNECTED'
                          ? 'bg-neutral-100 text-neutral-700'
                          : acct.status === 'CONNECTING' || acct.status === 'SYNCING'
                          ? 'bg-[#16a34a]/10 text-[#16a34a]'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {acct.status === 'CONNECTED' && 'Connected'}
                      {acct.status === 'NOT_CONNECTED' && 'Not connected'}
                      {acct.status === 'CONNECTING' && 'Connecting...'}
                      {acct.status === 'SYNCING' && 'Syncing first data...'}
                      {acct.status === 'RECONNECT_NEEDED' && 'Reconnect needed'}
                      {acct.status === 'SYNC_FAILED' && 'Sync failed'}
                    </span>

                    <select
                      aria-label={`Assign manager for ${acct.name}`}
                      value={acct.managerId || ''}
                      onChange={(e) =>
                        assignMutation.mutate({
                          id: acct.id,
                          mgrId: e.target.value || null,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-black bg-white"
                    >
                      <option value="">Unassigned</option>
                      {managers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => handleConnectOAuth(acct)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-black hover:bg-neutral-50 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      {acct.status === 'RECONNECT_NEEDED'
                        ? 'Reconnect'
                        : acct.platform === 'YOUTUBE'
                        ? 'Connect YouTube'
                        : 'Connect Instagram'}
                    </button>

                    <button
                      type="button"
                      onClick={() => syncMutation.mutate(acct.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-black hover:bg-neutral-50 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {acct.status === 'SYNC_FAILED' ? 'Retry sync' : 'Sync'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove ${acct.name}?`)) {
                          deleteAccountMutation.mutate(acct.id);
                        }
                      }}
                      className="p-1.5 rounded-xl border border-neutral-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete account"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Setup Instructions for All Users */}
        <div className="bg-white border border-neutral-200 rounded-3xl p-6 mt-6">
          <h2 className="font-display font-bold text-lg text-black mb-1">
            How to Connect YouTube & Instagram (All Users)
          </h2>
          <p className="text-xs text-neutral-500 mb-4">
            All users can add and connect their own YouTube channels or Instagram accounts using the steps below.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-neutral-200 rounded-2xl p-4">
              <h3 className="font-display font-bold text-sm text-black mb-2">
                YouTube Channel (4 Steps)
              </h3>
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-neutral-700">
                <li>In <strong>Add Account</strong> above, select <strong>YouTube</strong>, enter the channel name (leave ID blank), and click <strong>Add Account</strong>.</li>
                <li>Click <strong>Connect YouTube</strong> on the new row.</li>
                <li>Sign in with the <strong>Google account</strong> that owns that YouTube channel and click <strong>Allow</strong>.</li>
                <li>Wait a few seconds for the first sync to load subscribers, videos, and views.</li>
              </ol>
            </div>

            <div className="border border-neutral-200 rounded-2xl p-4">
              <h3 className="font-display font-bold text-sm text-black mb-2">
                Instagram Account (5 Steps)
              </h3>
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-neutral-700">
                <li>In the Instagram app, switch your account to <strong>Professional</strong> (Business or Creator).</li>
                <li>Link it to a Facebook Page (<strong>Edit profile → Page → Create a new Facebook Page</strong>).</li>
                <li>In <strong>Add Account</strong> above, select <strong>Instagram</strong>, enter your exact <strong>@username</strong> (leave IG ID blank), and click <strong>Add Account</strong>.</li>
                <li>Click <strong>Connect Instagram</strong> and log in with the Facebook account that owns that Page.</li>
                <li>Keep <strong>Opt in to all current and future Pages</strong> selected → <strong>Continue</strong> → <strong>Save</strong> to sync your stats.</li>
              </ol>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
