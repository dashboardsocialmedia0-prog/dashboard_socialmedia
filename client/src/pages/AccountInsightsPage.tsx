import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Search, Youtube, Instagram, ExternalLink, Download } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch, API_BASE } from '../lib/api';
import { Account, MediaItem, User } from '../types';
import { Navbar } from '../components/Navbar';
import { formatCompact, formatDate } from '../lib/format';

interface AnalyticsResponse {
  snapshots: Array<{ date: string; followers: number; viewsOrReach: number; totalPosts: number }>;
  summary: {
    totalLikes: number;
    totalComments: number;
    totalViews: number;
    engagementRate: number;
    netGrowth: number;
    reelCount: number;
  };
  topPosts: MediaItem[];
  topReels: MediaItem[];
}

interface AccountInsightsPageProps {
  user: User;
  onLogout: () => void;
}

export function AccountInsightsPage({ user, onLogout }: AccountInsightsPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [sort, setSort] = useState<'latest' | 'views' | 'likes'>('latest');
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [tab, setTab] = useState<'all' | 'reels' | 'top_posts' | 'top_reels'>('all');

  const accountQuery = useQuery({
    queryKey: ['account', id],
    queryFn: () => apiFetch<{ account: Account }>(`/api/accounts/${id}`),
    enabled: !!id,
  });

  const itemsQuery = useQuery({
    queryKey: ['account-items', id, sort, search],
    queryFn: () =>
      apiFetch<{ items: MediaItem[] }>(
        `/api/accounts/${id}/items?sort=${sort}&search=${encodeURIComponent(search)}`
      ),
    enabled: !!id,
  });

  const analyticsQuery = useQuery({
    queryKey: ['account-analytics', id, range],
    queryFn: () => apiFetch<AnalyticsResponse>(`/api/accounts/${id}/analytics?range=${range}`),
    enabled: !!id,
  });

  const acct = accountQuery.data?.account;
  const items = itemsQuery.data?.items || [];
  const analytics = analyticsQuery.data;
  const isYT = acct?.platform === 'YOUTUBE';

  const displayedItems =
    tab === 'top_posts'
      ? analytics?.topPosts || []
      : tab === 'top_reels'
        ? analytics?.topReels || []
        : tab === 'reels'
          ? items.filter((i) => i.mediaType === 'REELS' || i.mediaType === 'VIDEO')
          : items;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar user={user} onLogout={onLogout} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 text-sm font-semibold text-black hover:bg-neutral-50 mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        {accountQuery.isLoading ? (
          <div className="py-12 text-center text-sm text-neutral-500">Loading account...</div>
        ) : accountQuery.isError || !acct ? (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
            Could not load account insights.
          </div>
        ) : (
          <>
            {/* Summary Header */}
            <div className="bg-white border border-neutral-200 rounded-3xl p-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center">
                    {isYT ? (
                      <Youtube className="w-6 h-6 text-black" />
                    ) : (
                      <Instagram className="w-6 h-6 text-black" />
                    )}
                  </div>
                  <div>
                    <h1 className="font-display font-extrabold text-2xl text-black">
                      {acct.name}
                    </h1>
                    <p className="text-xs text-neutral-500">
                      Managed by:{' '}
                      <span className="font-semibold text-black">
                        {acct.manager?.name || 'Unassigned'}
                      </span>
                    </p>
                  </div>
                </div>

                <span
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                    acct.targetStatus === 'GREEN'
                      ? 'bg-[#16a34a]/10 text-[#16a34a]'
                      : 'bg-red-50 text-red-600'
                  }`}
                >
                  {acct.targetStatus === 'GREEN'
                    ? `Completed: ${acct.postedToday}/${acct.dailyTarget}`
                    : `Pending: ${acct.postedToday}/${acct.dailyTarget}`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-4 pt-4 border-t border-neutral-100">
                <div>
                  <div className="text-xs text-neutral-500">{isYT ? 'Total Videos' : 'Total Posts'}</div>
                  <div className="font-display font-extrabold text-xl text-black">
                    {formatCompact(acct.totalPosts)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">{isYT ? 'Subscribers' : 'Followers'}</div>
                  <div className="font-display font-extrabold text-xl text-black">
                    {formatCompact(acct.subscribersOrFollowers)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">{isYT ? 'Total Views' : 'Total Reach'}</div>
                  <div className="font-display font-extrabold text-xl text-black">
                    {formatCompact(acct.totalViewsOrReach)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Posted Today</div>
                  <div className="font-display font-extrabold text-xl text-[#16a34a]">
                    +{acct.postedToday}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">{isYT ? 'New Subs' : 'New Followers'}</div>
                  <div className="font-display font-extrabold text-xl text-[#16a34a]">
                    +{formatCompact(acct.newSubscribersOrFollowersToday)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">New Views Today</div>
                  <div className="font-display font-extrabold text-xl text-[#16a34a]">
                    +{formatCompact(acct.newViewsToday)}
                  </div>
                </div>
              </div>
            </div>

            {/* Date Range & Export Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-1.5 bg-neutral-100 p-1 rounded-xl">
                {(['7d', '30d', '90d', 'all'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRange(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      range === r ? 'bg-[#16a34a] text-white' : 'text-black hover:bg-white'
                    }`}
                  >
                    {r === 'all' ? 'All time' : r.toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['posts', 'reels', 'followers', 'overall'] as const).map((type) => (
                  <a
                    key={type}
                    href={`${API_BASE}/api/accounts/${id}/export?type=${type}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-black hover:bg-neutral-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export {type.charAt(0).toUpperCase() + type.slice(1)} CSV
                  </a>
                ))}
              </div>
            </div>

            {/* Engagement & Growth Analytics */}
            {analytics && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
                <div className="bg-white border border-neutral-200 rounded-2xl p-4 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-neutral-500">Total Likes</div>
                    <div className="font-display font-extrabold text-xl text-black">
                      {formatCompact(analytics.summary.totalLikes)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Total Comments</div>
                    <div className="font-display font-extrabold text-xl text-black">
                      {formatCompact(analytics.summary.totalComments)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Engagement Rate</div>
                    <div className="font-display font-extrabold text-xl text-[#16a34a]">
                      {analytics.summary.engagementRate}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Net Growth ({range})</div>
                    <div className="font-display font-extrabold text-xl text-[#16a34a]">
                      {analytics.summary.netGrowth >= 0 ? '+' : ''}
                      {formatCompact(analytics.summary.netGrowth)}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-2xl p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
                    {isYT ? 'Subscriber' : 'Follower'} Growth ({range})
                  </div>
                  {analytics.snapshots.length === 0 ? (
                    <div className="h-24 flex items-center justify-center text-xs text-neutral-400">
                      No historical snapshots in this range yet.
                    </div>
                  ) : (
                    <div className="h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={analytics.snapshots}>
                          <XAxis dataKey="date" hide />
                          <YAxis hide domain={['auto', 'auto']} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="followers"
                            stroke="#16a34a"
                            fill="#16a34a"
                            fillOpacity={0.12}
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {[
                { key: 'all', label: isYT ? 'All Videos' : 'All Posts' },
                { key: 'reels', label: isYT ? 'Videos' : 'Reels' },
                { key: 'top_posts', label: 'Top 10 Posts' },
                { key: 'top_reels', label: 'Top 10 Reels' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    tab === t.key ? 'bg-[#16a34a] text-white' : 'bg-neutral-100 text-black hover:bg-neutral-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Filter / Sort Bar */}
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${isYT ? 'videos' : 'posts/reels'} by title...`}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-200 text-sm text-black focus:outline-none focus:border-[#16a34a]"
                />
              </div>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
                className="px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-semibold text-black bg-white focus:outline-none focus:border-[#16a34a]"
              >
                <option value="latest">Sort: Latest</option>
                <option value="views">Sort: Most Viewed</option>
                <option value="likes">Sort: Most Liked</option>
              </select>
            </div>

            {/* Items List */}
            {itemsQuery.isLoading ? (
              <div className="py-12 text-center text-sm text-neutral-500">Loading items...</div>
            ) : displayedItems.length === 0 ? (
              <div className="py-12 text-center text-sm text-neutral-500 border border-dashed border-neutral-200 rounded-2xl">
                No {isYT ? 'videos' : 'posts/reels'} found.
              </div>
            ) : (
              <div className="space-y-4">
                {displayedItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-neutral-200 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center gap-4"
                  >
                    <img
                      src={item.thumbnailUrl || 'https://picsum.photos/320/180'}
                      alt={item.title}
                      className="w-full md:w-44 h-28 object-cover rounded-xl bg-neutral-100 shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-black line-clamp-2">
                          {item.title}
                        </h3>
                        {item.permalink && (
                          <a
                            href={item.permalink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-neutral-400 hover:text-[#16a34a] shrink-0"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">
                        Published {formatDate(item.publishedAt)}
                      </p>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-3">
                        <div>
                          <div className="text-[11px] text-neutral-500">Views</div>
                          <div className="font-display font-bold text-sm text-black">
                            {formatCompact(item.views)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-neutral-500">Likes</div>
                          <div className="font-display font-bold text-sm text-black">
                            {formatCompact(item.likes)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-neutral-500">Comments</div>
                          <div className="font-display font-bold text-sm text-black">
                            {formatCompact(item.comments)}
                          </div>
                        </div>
                        {isYT ? (
                          <div>
                            <div className="text-[11px] text-neutral-500">Watch Time</div>
                            <div className="font-display font-bold text-sm text-black">
                              {formatCompact(item.watchTimeMinutes)}m
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <div className="text-[11px] text-neutral-500">Reach</div>
                              <div className="font-display font-bold text-sm text-black">
                                {item.reach !== null ? formatCompact(item.reach) : '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-neutral-500">Shares</div>
                              <div className="font-display font-bold text-sm text-black">
                                {item.shares !== null ? formatCompact(item.shares) : '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-neutral-500">Saves</div>
                              <div className="font-display font-bold text-sm text-black">
                                {item.saves !== null ? formatCompact(item.saves) : '—'}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Small Performance Chart */}
                    <div className="w-full md:w-44 h-20 shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={item.dailyStats}>
                          <Tooltip
                            contentStyle={{
                              fontSize: '11px',
                              borderRadius: '8px',
                              border: '1px solid #e5e5e5',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="views"
                            stroke="#16a34a"
                            fill="#16a34a"
                            fillOpacity={0.12}
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
