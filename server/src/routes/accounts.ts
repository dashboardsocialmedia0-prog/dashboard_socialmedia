import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { encryptToken } from '../utils/crypto.js';
import {
  calculateNewToday,
  calculateNewTodayBigInt,
  evaluateTargetStatus,
  getDateKeyInTimezone,
  getYesterdayDateKeyInTimezone,
} from '../utils/metrics.js';
import { syncAccountById } from '../services/syncService.js';

const router = Router();

async function getSettings() {
  const s = await prisma.settings.findUnique({ where: { id: 'global' } });
  return {
    dailyTarget: s?.dailyTarget ?? 5,
    timezone: s?.timezone ?? 'Asia/Kolkata',
  };
}

function serializeAccount(
  acct: any,
  dailyTarget: number,
  timezone: string,
  postedToday: number,
  todaySnap: any,
  yesterdaySnap: any
) {
  const subsToday = todaySnap
    ? calculateNewToday(todaySnap.subscribersOrFollowers, yesterdaySnap?.subscribersOrFollowers)
    : 0;
  const viewsToday = todaySnap
    ? calculateNewTodayBigInt(todaySnap.totalViewsOrReach, yesterdaySnap?.totalViewsOrReach)
    : 0;
  const targetStatus = evaluateTargetStatus(postedToday, dailyTarget);

  return {
    id: acct.id,
    platform: acct.platform,
    externalId: acct.externalId,
    name: acct.name,
    handle: acct.handle,
    avatarUrl: acct.avatarUrl,
    status: acct.status,
    lastError: acct.lastError,
    lastErrorCode: acct.lastErrorCode,
    lastErrorMessage: acct.lastErrorMessage,
    lastErrorAt: acct.lastErrorAt,
    lastSyncedAt: acct.lastSyncedAt,
    managerId: acct.managerId,
    manager: acct.manager ? { id: acct.manager.id, name: acct.manager.name, username: acct.manager.username } : null,
    totalPosts: acct.totalPosts,
    subscribersOrFollowers: acct.subscribersOrFollowers,
    totalViewsOrReach: Number(acct.totalViewsOrReach),
    postedToday,
    newSubscribersOrFollowersToday: subsToday,
    newViewsToday: viewsToday,
    dailyTarget,
    targetStatus,
  };
}

// GET /api/accounts
router.get('/', requireAuth, async (req, res) => {
  const { dailyTarget, timezone } = await getSettings();
  const now = new Date();
  const todayKey = getDateKeyInTimezone(now, timezone);
  const yesterdayKey = getYesterdayDateKeyInTimezone(now, timezone);

  const platform = typeof req.query.platform === 'string' ? req.query.platform.toUpperCase() : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
  const managerIdParam = typeof req.query.managerId === 'string' ? req.query.managerId : undefined;
  const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'subscribers';
  const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc';

  const where: any = {};
  if (platform === 'YOUTUBE' || platform === 'INSTAGRAM') {
    where.platform = platform;
  }
  // Enforce server-side role isolation
  if (req.user!.role === 'MANAGER') {
    where.managerId = req.user!.id;
  } else if (managerIdParam && managerIdParam !== 'ALL') {
    where.managerId = managerIdParam;
  }

  const accounts = await prisma.account.findMany({
    where,
    include: {
      manager: { select: { id: true, name: true, username: true } },
      snapshots: {
        where: { date: { in: [todayKey, yesterdayKey] } },
      },
      items: {
        select: { id: true, publishedAt: true },
        orderBy: { publishedAt: 'desc' },
        take: 100,
      },
    },
  });

  let enriched = accounts.map((acct) => {
    const postedToday = acct.items.filter(
      (it) => getDateKeyInTimezone(it.publishedAt, timezone) === todayKey
    ).length;
    const todaySnap = acct.snapshots.find((s) => s.date === todayKey);
    const yesterdaySnap = acct.snapshots.find((s) => s.date === yesterdayKey);
    return serializeAccount(acct, dailyTarget, timezone, postedToday, todaySnap, yesterdaySnap);
  });

  if (search) {
    enriched = enriched.filter(
      (a) =>
        a.name.toLowerCase().includes(search) ||
        (a.handle && a.handle.toLowerCase().includes(search)) ||
        (a.manager?.name.toLowerCase().includes(search) ?? false)
    );
  }

  if (statusFilter === 'GREEN' || statusFilter === 'RED') {
    enriched = enriched.filter((a) => a.targetStatus === statusFilter);
  }

  enriched.sort((a, b) => {
    let valA = 0;
    let valB = 0;
    switch (sortBy) {
      case 'views':
        valA = a.totalViewsOrReach;
        valB = b.totalViewsOrReach;
        break;
      case 'posts':
        valA = a.totalPosts;
        valB = b.totalPosts;
        break;
      case 'postedToday':
        valA = a.postedToday;
        valB = b.postedToday;
        break;
      case 'subscribers':
      default:
        valA = a.subscribersOrFollowers;
        valB = b.subscribersOrFollowers;
        break;
    }
    return sortDir === 'asc' ? valA - valB : valB - valA;
  });

  return res.json({ accounts: enriched, dailyTarget, timezone });
});

// GET /api/accounts/:id
router.get('/:id', requireAuth, async (req, res) => {
  const { dailyTarget, timezone } = await getSettings();
  const now = new Date();
  const todayKey = getDateKeyInTimezone(now, timezone);
  const yesterdayKey = getYesterdayDateKeyInTimezone(now, timezone);

  const acct = await prisma.account.findUnique({
    where: { id: String(req.params.id) },
    include: {
      manager: { select: { id: true, name: true, username: true } },
      snapshots: { where: { date: { in: [todayKey, yesterdayKey] } } },
      items: { select: { id: true, publishedAt: true } },
    },
  });

  if (!acct) {
    return res.status(404).json({ error: 'Account not found' });
  }
  if (req.user!.role === 'MANAGER' && acct.managerId !== req.user!.id) {
    return res.status(403).json({ error: 'You do not have access to this account' });
  }

  const postedToday = acct.items.filter(
    (it) => getDateKeyInTimezone(it.publishedAt, timezone) === todayKey
  ).length;
  const todaySnap = acct.snapshots.find((s) => s.date === todayKey);
  const yesterdaySnap = acct.snapshots.find((s) => s.date === yesterdayKey);

  return res.json({
    account: serializeAccount(acct, dailyTarget, timezone, postedToday, todaySnap, yesterdaySnap),
  });
});

// GET /api/accounts/:id/items
router.get('/:id/items', requireAuth, async (req, res) => {
  const acct = await prisma.account.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, managerId: true },
  });
  if (!acct) {
    return res.status(404).json({ error: 'Account not found' });
  }
  if (req.user!.role === 'MANAGER' && acct.managerId !== req.user!.id) {
    return res.status(403).json({ error: 'You do not have access to this account' });
  }

  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'latest';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  let orderBy: any = { publishedAt: 'desc' };
  if (sort === 'views') orderBy = { views: 'desc' };
  if (sort === 'likes') orderBy = { likes: 'desc' };

  const items = await prisma.item.findMany({
    where: { accountId: acct.id },
    orderBy,
    include: {
      dailyStats: {
        orderBy: { date: 'asc' },
        take: 14,
      },
    },
  });

  const filtered = search
    ? items.filter((i) => i.title.toLowerCase().includes(search))
    : items;

  return res.json({
    items: filtered.map((i) => ({
      id: i.id,
      externalId: i.externalId,
      title: i.title,
      thumbnailUrl: i.thumbnailUrl,
      permalink: i.permalink,
      mediaType: i.mediaType,
      publishedAt: i.publishedAt,
      views: Number(i.views),
      likes: i.likes,
      comments: i.comments,
      watchTimeMinutes: i.watchTimeMinutes,
      shares: i.shares,
      saves: i.saves,
      reach: i.reach !== null ? Number(i.reach) : null,
      dailyStats: i.dailyStats.map((ds) => ({
        date: ds.date,
        views: Number(ds.views),
        likes: ds.likes,
        watchTimeMinutes: ds.watchTimeMinutes,
        reach: ds.reach !== null ? Number(ds.reach) : null,
      })),
    })),
  });
});

// GET /api/accounts/:id/analytics?range=7d|30d|90d|all&from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/:id/analytics', requireAuth, async (req, res) => {
  const acct = await prisma.account.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, managerId: true, subscribersOrFollowers: true, totalPosts: true, totalViewsOrReach: true },
  });
  if (!acct) return res.status(404).json({ error: 'Account not found' });
  if (req.user!.role === 'MANAGER' && acct.managerId !== req.user!.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const range = typeof req.query.range === 'string' ? req.query.range : '30d';
  const fromParam = typeof req.query.from === 'string' ? req.query.from : undefined;
  const toParam = typeof req.query.to === 'string' ? req.query.to : undefined;

  let sinceDate: Date | null = null;
  if (fromParam) {
    sinceDate = new Date(fromParam);
  } else if (range === '7d') {
    sinceDate = new Date(Date.now() - 7 * 86400_000);
  } else if (range === '30d') {
    sinceDate = new Date(Date.now() - 30 * 86400_000);
  } else if (range === '90d') {
    sinceDate = new Date(Date.now() - 90 * 86400_000);
  }

  const untilDate = toParam ? new Date(toParam + 'T23:59:59Z') : null;

  const snapshots = await prisma.dailySnapshot.findMany({
    where: { accountId: acct.id },
    orderBy: { date: 'asc' },
    take: 90,
  });

  const filteredSnaps = snapshots.filter((s) => {
    const d = new Date(s.date);
    if (sinceDate && d < sinceDate) return false;
    if (untilDate && d > untilDate) return false;
    return true;
  });

  const allItems = await prisma.item.findMany({
    where: {
      accountId: acct.id,
      ...(sinceDate || untilDate
        ? {
            publishedAt: {
              ...(sinceDate ? { gte: sinceDate } : {}),
              ...(untilDate ? { lte: untilDate } : {}),
            },
          }
        : {}),
    },
    orderBy: { publishedAt: 'desc' },
  });

  const totalLikes = allItems.reduce((sum, i) => sum + i.likes, 0);
  const totalComments = allItems.reduce((sum, i) => sum + i.comments, 0);
  const totalViews = allItems.reduce((sum, i) => sum + Number(i.views), 0);
  const engagementRate =
    acct.subscribersOrFollowers > 0 && allItems.length > 0
      ? Number((((totalLikes + totalComments) / allItems.length / acct.subscribersOrFollowers) * 100).toFixed(2))
      : 0;

  const serializeItem = (i: any) => ({
    id: i.id,
    externalId: i.externalId,
    title: i.title,
    thumbnailUrl: i.thumbnailUrl,
    permalink: i.permalink,
    mediaType: i.mediaType,
    publishedAt: i.publishedAt,
    views: Number(i.views),
    likes: i.likes,
    comments: i.comments,
    shares: i.shares,
    saves: i.saves,
    reach: i.reach !== null ? Number(i.reach) : null,
  });

  const topPosts = [...allItems].sort((a, b) => b.likes + b.comments - (a.likes + a.comments)).slice(0, 10).map(serializeItem);
  const reels = allItems.filter((i) => i.mediaType === 'REELS' || i.mediaType === 'VIDEO');
  const topReels = [...reels].sort((a, b) => Number(b.views) - Number(a.views)).slice(0, 10).map(serializeItem);

  const firstSnap = filteredSnaps[0];
  const lastSnap = filteredSnaps[filteredSnaps.length - 1];
  const netGrowth = firstSnap && lastSnap ? lastSnap.subscribersOrFollowers - firstSnap.subscribersOrFollowers : 0;

  return res.json({
    snapshots: filteredSnaps.map((s) => ({
      date: s.date,
      followers: s.subscribersOrFollowers,
      viewsOrReach: Number(s.totalViewsOrReach),
      totalPosts: s.totalPosts,
    })),
    summary: {
      totalLikes,
      totalComments,
      totalViews,
      engagementRate,
      netGrowth,
      reelCount: reels.length,
    },
    topPosts,
    topReels,
  });
});

// GET /api/accounts/:id/export?type=posts|reels|followers|overall
router.get('/:id/export', requireAuth, async (req, res) => {
  const acct = await prisma.account.findUnique({ where: { id: String(req.params.id) } });
  if (!acct) return res.status(404).json({ error: 'Account not found' });
  if (req.user!.role === 'MANAGER' && acct.managerId !== req.user!.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const type = typeof req.query.type === 'string' ? req.query.type : 'posts';
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  let csv = '';
  if (type === 'followers') {
    const snaps = await prisma.dailySnapshot.findMany({ where: { accountId: acct.id }, orderBy: { date: 'asc' } });
    csv = ['Date,Followers/Subscribers,Views/Reach,Total Posts', ...snaps.map((s) => `${esc(s.date)},${s.subscribersOrFollowers},${s.totalViewsOrReach},${s.totalPosts}`)].join('\n');
  } else if (type === 'overall') {
    const items = await prisma.item.findMany({ where: { accountId: acct.id } });
    const totalLikes = items.reduce((s, i) => s + i.likes, 0);
    const totalComments = items.reduce((s, i) => s + i.comments, 0);
    const totalViews = items.reduce((s, i) => s + Number(i.views), 0);
    csv = [
      'Account,Platform,Followers/Subscribers,Total Posts,Total Views/Reach,Total Likes,Total Comments,Last Synced',
      `${esc(acct.name)},${esc(acct.platform)},${acct.subscribersOrFollowers},${acct.totalPosts},${totalViews},${totalLikes},${totalComments},${esc(acct.lastSyncedAt?.toISOString() ?? '')}`,
    ].join('\n');
  } else {
    const items = await prisma.item.findMany({ where: { accountId: acct.id }, orderBy: { publishedAt: 'desc' } });
    const filtered = type === 'reels' ? items.filter((i) => i.mediaType === 'REELS' || i.mediaType === 'VIDEO') : items;
    csv = [
      'ID,Title/Caption,Type,Published At,Views,Likes,Comments,Shares,Saves,Reach,URL',
      ...filtered.map((i) => `${esc(i.externalId)},${esc(i.title)},${esc(i.mediaType)},${esc(i.publishedAt.toISOString())},${i.views},${i.likes},${i.comments},${i.shares ?? ''},${i.saves ?? ''},${i.reach ?? ''},${esc(i.permalink ?? '')}`),
    ].join('\n');
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${acct.name.replace(/[^a-z0-9]/gi, '_')}_${type}.csv"`);
  return res.send(csv);
});

// POST /api/accounts (All authenticated users)
const createAccountSchema = z.object({
  platform: z.enum(['YOUTUBE', 'INSTAGRAM']),
  externalId: z.string().optional(),
  name: z.string().min(1, 'Account name is required').max(120),
  handle: z.string().optional(),
  managerId: z.string().nullable().optional(),
});

router.post('/', requireAuth, async (req, res) => {
  const parsed = createAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid account payload' });
  }

  const cleanName = parsed.data.name.trim();
  const cleanExtId =
    parsed.data.externalId?.trim() ||
    `${parsed.data.platform.toLowerCase()}-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;

  const existing = await prisma.account.findUnique({
    where: { platform_externalId: { platform: parsed.data.platform, externalId: cleanExtId } },
  });
  if (existing) {
    return res.status(409).json({ error: `This ${parsed.data.platform} account is already added.` });
  }

  const mgrId =
    parsed.data.managerId
      ? parsed.data.managerId
      : req.user!.role === 'MANAGER'
        ? req.user!.id
        : null;
  if (mgrId) {
    const mgr = await prisma.user.findUnique({ where: { id: mgrId } });
    if (!mgr) {
      return res.status(400).json({ error: 'Selected manager does not exist.' });
    }
  }

  const acct = await prisma.account.create({
    data: {
      platform: parsed.data.platform,
      externalId: cleanExtId,
      name: cleanName,
      handle: parsed.data.handle?.trim() || null,
      managerId: mgrId,
      status: 'NOT_CONNECTED',
    },
  });

  return res.status(201).json({
    account: {
      ...acct,
      totalViewsOrReach: Number(acct.totalViewsOrReach),
    },
  });
});

// PATCH /api/accounts/:id (Super Admin)
const updateAccountSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  handle: z.string().nullable().optional(),
  managerId: z.string().nullable().optional(),
});

router.patch('/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const parsed = updateAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid update payload' });
  }
  const acct = await prisma.account.update({
    where: { id: String(req.params.id) },
    data: parsed.data,
  });
  return res.json({ account: acct });
});

// POST /api/accounts/:id/assign (Super Admin)
router.post('/:id/assign', requireAuth, requireSuperAdmin, async (req, res) => {
  const managerId = typeof req.body?.managerId === 'string' ? req.body.managerId : null;
  const acct = await prisma.account.update({
    where: { id: String(req.params.id) },
    data: { managerId },
  });
  return res.json({ account: acct });
});

// DELETE /api/accounts/:id (Super Admin)
router.delete('/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  await prisma.account.delete({ where: { id: String(req.params.id) } });
  return res.json({ ok: true });
});

// POST /api/accounts/:id/sync-now
router.post('/:id/sync-now', requireAuth, async (req, res) => {
  const acct = await prisma.account.findUnique({ where: { id: String(req.params.id) } });
  if (!acct) return res.status(404).json({ error: 'Account not found' });
  if (req.user!.role === 'MANAGER' && acct.managerId !== req.user!.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const result = await syncAccountById(acct.id);
  return res.json(result);
});

// OAuth Start: GET /api/accounts/connect/:platform/start?accountId=...
router.get('/connect/:platform/start', requireAuth, (req, res) => {
  const platform = String(req.params.platform).toLowerCase();
  const accountId = typeof req.query.accountId === 'string' ? req.query.accountId : '';
  const state = Buffer.from(JSON.stringify({ accountId, platform })).toString('base64url');

  if (platform === 'youtube') {
    if (!config.youtube.clientId) {
      return res.status(400).json({ error: 'YOUTUBE_CLIENT_ID is not configured in .env' });
    }
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', config.youtube.clientId);
    url.searchParams.set('redirect_uri', config.youtube.redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set(
      'scope',
      'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly'
    );
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'consent');
    url.searchParams.set('include_granted_scopes', 'true');
    url.searchParams.set('state', state);
    return res.json({ url: url.toString() });
  }

  if (platform === 'instagram') {
    if (!config.instagram.clientId) {
      return res.status(400).json({ error: 'INSTAGRAM_CLIENT_ID is not configured in .env' });
    }
    const url = new URL(`https://www.facebook.com/${config.instagram.graphVersion}/dialog/oauth`);
    url.searchParams.set('client_id', config.instagram.clientId);
    url.searchParams.set('redirect_uri', config.instagram.redirectUri);
    url.searchParams.set('scope', 'instagram_basic,instagram_manage_insights,pages_show_list,pages_read_engagement,business_management');
    url.searchParams.set('auth_type', 'rerequest');
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('state', state);
    return res.json({ url: url.toString() });
  }

  return res.status(400).json({ error: 'Unsupported platform' });
});

// OAuth Callback: GET /api/accounts/connect/:platform/callback
router.get('/connect/:platform/callback', async (req, res) => {
  const platform = String(req.params.platform).toLowerCase();
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const stateRaw = typeof req.query.state === 'string' ? req.query.state : '';

  if (!code || !stateRaw) {
    return res.redirect(`${config.clientUrl}/settings?oauth=error`);
  }

  try {
    const state = JSON.parse(Buffer.from(stateRaw, 'base64url').toString('utf8')) as {
      accountId?: string;
    };
    if (!state.accountId) {
      return res.redirect(`${config.clientUrl}/settings?oauth=missing_account`);
    }

    if (platform === 'youtube') {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: config.youtube.clientId,
          client_secret: config.youtube.clientSecret,
          redirect_uri: config.youtube.redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = (await tokenRes.json()) as any;
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error('YouTube OAuth exchange failed');
      }

      await prisma.accountToken.upsert({
        where: { accountId: state.accountId },
        update: {
          accessTokenEncrypted: encryptToken(tokenData.access_token),
          refreshTokenEncrypted: tokenData.refresh_token
            ? encryptToken(tokenData.refresh_token)
            : undefined,
          expiresAt: tokenData.expires_in
            ? new Date(Date.now() + tokenData.expires_in * 1000)
            : null,
          scopes: tokenData.scope || null,
        },
        create: {
          accountId: state.accountId,
          accessTokenEncrypted: encryptToken(tokenData.access_token),
          refreshTokenEncrypted: tokenData.refresh_token
            ? encryptToken(tokenData.refresh_token)
            : null,
          expiresAt: tokenData.expires_in
            ? new Date(Date.now() + tokenData.expires_in * 1000)
            : null,
          scopes: tokenData.scope || null,
        },
      });

      await syncAccountById(state.accountId);
      return res.redirect(`${config.clientUrl}/settings?oauth=success`);
    }

    if (platform === 'instagram') {
      const tokenUrl = new URL(
        `https://graph.facebook.com/${config.instagram.graphVersion}/oauth/access_token`
      );
      tokenUrl.searchParams.set('client_id', config.instagram.clientId);
      tokenUrl.searchParams.set('client_secret', config.instagram.clientSecret);
      tokenUrl.searchParams.set('redirect_uri', config.instagram.redirectUri);
      tokenUrl.searchParams.set('code', code);

      const tokenRes = await fetch(tokenUrl);
      const tokenData = (await tokenRes.json()) as any;
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error('Instagram OAuth exchange failed');
      }

      await prisma.accountToken.upsert({
        where: { accountId: state.accountId },
        update: {
          accessTokenEncrypted: encryptToken(tokenData.access_token),
          expiresAt: tokenData.expires_in
            ? new Date(Date.now() + tokenData.expires_in * 1000)
            : null,
        },
        create: {
          accountId: state.accountId,
          accessTokenEncrypted: encryptToken(tokenData.access_token),
          expiresAt: tokenData.expires_in
            ? new Date(Date.now() + tokenData.expires_in * 1000)
            : null,
        },
      });

      await syncAccountById(state.accountId);
      return res.redirect(`${config.clientUrl}/settings?oauth=success`);
    }

    return res.redirect(`${config.clientUrl}/settings?oauth=error`);
  } catch (err) {
    console.error('[OAuth Callback] Error:', err);
    return res.redirect(`${config.clientUrl}/settings?oauth=error`);
  }
});

export default router;
