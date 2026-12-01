import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, KeyRound, Trash2, Power } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ManagerTeamItem, User } from '../types';
import { Navbar } from '../components/Navbar';

interface TeamMembersPageProps {
  user: User;
  onLogout: () => void;
}

export function TeamMembersPage({ user, onLogout }: TeamMembersPageProps) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const teamQuery = useQuery({
    queryKey: ['team'],
    queryFn: () => apiFetch<{ managers: ManagerTeamItem[]; dailyTarget: number }>('/api/team'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/team', {
        method: 'POST',
        body: JSON.stringify({ name, username, password }),
      }),
    onSuccess: () => {
      setName('');
      setUsername('');
      setPassword('');
      setError('');
      qc.invalidateQueries({ queryKey: ['team'] });
    },
    onError: (err: any) => setError(err.message),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/api/team/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['team'] }),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      apiFetch(`/api/team/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/team/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['team'] }),
  });

  const managers = teamQuery.data?.managers || [];

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar user={user} onLogout={onLogout} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-black">
            Team Members
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Create manager logins, track daily posting performance, and manage access.
          </p>
        </div>

        {/* Add Manager Form */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5">
          <h2 className="font-display font-bold text-base text-black mb-3 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#16a34a]" />
            Add Manager
          </h2>
          {error && (
            <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-black focus:outline-none focus:border-[#16a34a]"
            />
            <input
              type="text"
              required
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-black focus:outline-none focus:border-[#16a34a]"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-black focus:outline-none focus:border-[#16a34a]"
            />
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-display font-bold text-sm cursor-pointer"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Manager'}
            </button>
          </form>
        </div>

        {/* Managers List */}
        {teamQuery.isLoading ? (
          <div className="py-12 text-center text-sm text-neutral-500">Loading team...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {managers.map((m) => (
              <div
                key={m.id}
                className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-bold text-lg text-black">{m.name}</h3>
                      {!m.isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-600 text-[11px] font-bold">
                          Disabled
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-neutral-500">@{m.username}</p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        toggleActiveMutation.mutate({ id: m.id, isActive: !m.isActive })
                      }
                      className="p-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-black cursor-pointer"
                      title={m.isActive ? 'Disable' : 'Enable'}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        const pw = window.prompt(`Enter new password for ${m.name} (min 6 chars):`);
                        if (pw && pw.length >= 6) {
                          resetPasswordMutation.mutate({ id: m.id, newPassword: pw });
                        }
                      }}
                      className="p-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-black cursor-pointer"
                      title="Reset Password"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Delete manager ${m.name}?`)) {
                          deleteMutation.mutate(m.id);
                        }
                      }}
                      className="p-2 rounded-xl border border-neutral-200 hover:bg-red-50 text-red-600 cursor-pointer"
                      title="Delete Manager"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div>
                    <div className="text-xs text-neutral-500">Accounts</div>
                    <div className="font-display font-extrabold text-lg text-black">
                      {m.accountCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Posted Today</div>
                    <div className="font-display font-extrabold text-lg text-[#16a34a]">
                      {m.totalPostedToday}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Pending</div>
                    <div
                      className={`font-display font-extrabold text-lg ${
                        m.pendingCount > 0 ? 'text-red-600' : 'text-[#16a34a]'
                      }`}
                    >
                      {m.pendingCount}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {m.accounts.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded-xl border border-neutral-100"
                    >
                      <span className="font-semibold text-black">{a.name}</span>
                      <span
                        className={`font-bold ${
                          a.targetStatus === 'GREEN' ? 'text-[#16a34a]' : 'text-red-600'
                        }`}
                      >
                        {a.postedToday}/{a.dailyTarget}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
