import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Youtube, Instagram } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Account, User } from '../types';
import { Navbar } from '../components/Navbar';
import { formatCompact } from '../lib/format';

interface ManagerDashboardProps {
  user: User;
  onLogout: () => void;
}

export function ManagerDashboard({ user, onLogout }: ManagerDashboardProps) {
  const navigate = useNavigate();

  const accountsQuery = useQuery({
    queryKey: ['manager-accounts'],
    queryFn: () => apiFetch<{ accounts: Account[]; dailyTarget: number }>('/api/accounts'),
  });

  const accounts = accountsQuery.data?.accounts || [];

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar user={user} onLogout={onLogout} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <div className="mb-6">
          <h1 className="font-display font-extrabold text-2xl text-black">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Your assigned channels &amp; daily posting targets
          </p>
        </div>

        {accountsQuery.isLoading ? (
          <div className="py-12 text-center text-sm text-neutral-500">Loading your accounts...</div>
        ) : accountsQuery.isError ? (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
            Could not load your assigned accounts.
          </div>
        ) : accounts.length === 0 ? (
          <div className="py-12 text-center text-sm text-neutral-500 border border-dashed border-neutral-200 rounded-2xl">
            No accounts assigned to you yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {accounts.map((acct) => {
              const isDone = acct.targetStatus === 'GREEN';
              const needed = Math.max(0, acct.dailyTarget - acct.postedToday);
              const isYT = acct.platform === 'YOUTUBE';
              const progressPct = Math.min(100, Math.round((acct.postedToday / acct.dailyTarget) * 100));

              return (
                <div
                  key={acct.id}
                  onClick={() => navigate(isYT ? `/youtube/${acct.id}` : `/instagram/${acct.id}`)}
                  className="bg-white border border-neutral-200 rounded-2xl p-5 hover:border-[#16a34a] transition-all cursor-pointer shadow-xs hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-neutral-100 flex items-center justify-center">
                        {isYT ? (
                          <Youtube className="w-5 h-5 text-black" />
                        ) : (
                          <Instagram className="w-5 h-5 text-black" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-display font-bold text-base text-black">
                          {acct.name}
                        </h3>
                        <p className="text-xs text-neutral-500">
                          {isDone
                            ? 'Daily target completed'
                            : `${needed} more ${isYT ? 'video' : 'post'}${needed === 1 ? '' : 's'} needed`}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        isDone ? 'bg-[#16a34a]/10 text-[#16a34a]' : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {acct.postedToday}/{acct.dailyTarget}
                    </span>
                  </div>

                  <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden mb-4">
                    <div
                      className={`h-full rounded-full ${isDone ? 'bg-[#16a34a]' : 'bg-red-600'}`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-3 border-t border-neutral-100">
                    <div>
                      <div className="text-xs text-neutral-500">Posted Today</div>
                      <div className="font-display font-extrabold text-lg text-black">
                        {acct.postedToday}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-neutral-500">
                        {isYT ? 'New Subs Today' : 'New Followers'}
                      </div>
                      <div className="font-display font-extrabold text-lg text-[#16a34a]">
                        +{formatCompact(acct.newSubscribersOrFollowersToday)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-neutral-500">
                        {isYT ? 'Total Subs' : 'Total Followers'}
                      </div>
                      <div className="font-display font-extrabold text-lg text-black">
                        {formatCompact(acct.subscribersOrFollowers)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
