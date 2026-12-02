import { prisma } from '../db.js';
import { decryptToken, encryptToken } from '../utils/crypto.js';
import { getDateKeyInTimezone } from '../utils/metrics.js';
import { mapGoogleApiError } from '../utils/apiErrors.js';
import { YouTubeProvider } from '../providers/youtube.js';
import { InstagramProvider } from '../providers/instagram.js';
import { SocialPlatformProvider } from '../providers/types.js';

function getProvider(platform: 'YOUTUBE' | 'INSTAGRAM'): SocialPlatformProvider {
  return platform === 'YOUTUBE' ? new YouTubeProvider() : new InstagramProvider();
}

export async function syncAccountById(accountId: string): Promise<{ ok: boolean; error?: string }> {
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    include: { token: true },
  });

  if (!account) {
    return { ok: false, error: 'Account not found' };
  }

  const settings = await prisma.settings.findUnique({ where: { id: 'global' } });
  const timezone = settings?.timezone || 'Asia/Kolkata';

  try {
    if (!account.token) {
      await prisma.account.update({
        where: { id: account.id },
        data: { status: 'RECONNECT_NEEDED', lastError: 'No OAuth token stored. Please connect account.' },
      });
      return { ok: false, error: 'No OAuth token stored' };
    }

    const accessToken = decryptToken(account.token.accessTokenEncrypted);
    const refreshToken = account.token.refreshTokenEncrypted
      ? decryptToken(account.token.refreshTokenEncrypted)
      : null;

    const provider = getProvider(account.platform as 'YOUTUBE' | 'INSTAGRAM');
    const result = await provider.syncAccount({
      externalId: account.externalId,
      name: account.name,
      handle: account.handle,
      accessToken,
      refreshToken,
      expiresAt: account.token?.expiresAt,
    });

    if (result.newTokens && account.token) {
      await prisma.accountToken.update({
        where: { id: account.token.id },
        data: {
          accessTokenEncrypted: encryptToken(result.newTokens.accessToken),
          refreshTokenEncrypted: result.newTokens.refreshToken
            ? encryptToken(result.newTokens.refreshToken)
            : account.token.refreshTokenEncrypted,
          expiresAt: result.newTokens.expiresAt,
        },
      });
    }

    // Update account stats from live API
    await prisma.account.update({
      where: { id: account.id },
      data: {
        externalId: result.account.externalId,
        name: result.account.name,
        handle: result.account.handle ?? account.handle,
        avatarUrl: result.account.avatarUrl ?? account.avatarUrl,
        totalPosts: result.account.totalPosts,
        subscribersOrFollowers: result.account.subscribersOrFollowers,
        totalViewsOrReach: result.account.totalViewsOrReach,
        status: 'CONNECTED',
        lastError: null,
        lastErrorCode: null,
        lastErrorMessage: null,
        lastErrorAt: null,
        lastSyncedAt: new Date(),
      },
    });

    // Upsert items & daily stats
    for (const item of result.items) {
      const savedItem = await prisma.item.upsert({
        where: {
          accountId_externalId: {
            accountId: account.id,
            externalId: item.externalId,
          },
        },
        update: {
          title: item.title,
          thumbnailUrl: item.thumbnailUrl,
          permalink: item.permalink,
          mediaType: item.mediaType,
          publishedAt: item.publishedAt,
          views: item.views,
          likes: item.likes,
          comments: item.comments,
          watchTimeMinutes: item.watchTimeMinutes,
          shares: item.shares ?? null,
          saves: item.saves ?? null,
          reach: item.reach ?? null,
        },
        create: {
          accountId: account.id,
          externalId: item.externalId,
          title: item.title,
          thumbnailUrl: item.thumbnailUrl,
          permalink: item.permalink,
          mediaType: item.mediaType,
          publishedAt: item.publishedAt,
          views: item.views,
          likes: item.likes,
          comments: item.comments,
          watchTimeMinutes: item.watchTimeMinutes,
          shares: item.shares ?? null,
          saves: item.saves ?? null,
          reach: item.reach ?? null,
        },
      });

      for (const ds of item.dailyStats) {
        await prisma.itemDailyStat.upsert({
          where: {
            itemId_date: { itemId: savedItem.id, date: ds.date },
          },
          update: {
            views: ds.views,
            likes: ds.likes,
            watchTimeMinutes: ds.watchTimeMinutes,
            reach: ds.reach ?? null,
          },
          create: {
            itemId: savedItem.id,
            date: ds.date,
            views: ds.views,
            likes: ds.likes,
            watchTimeMinutes: ds.watchTimeMinutes,
            reach: ds.reach ?? null,
          },
        });
      }
    }

    // Write today's DailySnapshot
    const todayKey = getDateKeyInTimezone(new Date(), timezone);
    await prisma.dailySnapshot.upsert({
      where: {
        accountId_date: { accountId: account.id, date: todayKey },
      },
      update: {
        subscribersOrFollowers: result.account.subscribersOrFollowers,
        totalViewsOrReach: result.account.totalViewsOrReach,
        totalPosts: result.account.totalPosts,
      },
      create: {
        accountId: account.id,
        date: todayKey,
        subscribersOrFollowers: result.account.subscribersOrFollowers,
        totalViewsOrReach: result.account.totalViewsOrReach,
        totalPosts: result.account.totalPosts,
      },
    });

    return { ok: true };
  } catch (err: any) {
    const mapped = mapGoogleApiError({
      status: err?.status,
      reason: err?.reason,
      rawMessage: err?.rawMessage || err?.message,
      errorCode: err?.errorCode,
    });
    console.error(
      `[Sync] Account ${account.id} (${account.platform}) failed: code=${mapped.code} status=${err?.status || 'n/a'} reason=${err?.reason || 'n/a'} message=${mapped.message}`
    );
    await prisma.account.update({
      where: { id: account.id },
      data: {
        status: mapped.isTokenRevoked ? 'RECONNECT_NEEDED' : 'SYNC_FAILED',
        lastError: mapped.message,
        lastErrorCode: mapped.code,
        lastErrorMessage: mapped.message,
        lastErrorAt: new Date(),
      },
    });
    return { ok: false, error: mapped.message };
  }
}

export async function syncAllAccounts(): Promise<void> {
  const accounts = await prisma.account.findMany({ select: { id: true } });
  for (const acct of accounts) {
    await syncAccountById(acct.id);
  }
}
