import { config } from '../config.js';
import { ProviderItem, ProviderSyncResult, SocialPlatformProvider } from './types.js';

async function refreshInstagramLongLivedToken(accessToken: string) {
  const url = new URL(`https://graph.instagram.com/${config.instagram.graphVersion}/refresh_access_token`);
  url.searchParams.set('grant_type', 'ig_refresh_token');
  url.searchParams.set('access_token', accessToken);

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Instagram token refresh failed (${res.status})`);
  }
  const data = (await res.json()) as { access_token: string; expires_in?: number };
  return {
    accessToken: data.access_token,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : undefined,
  };
}

export class InstagramProvider implements SocialPlatformProvider {
  async syncAccount(params: {
    externalId: string;
    name?: string;
    handle?: string | null;
    accessToken: string;
    refreshToken?: string | null;
    expiresAt?: Date | null;
  }): Promise<ProviderSyncResult> {
    let accessToken = params.accessToken;
    let newTokens: ProviderSyncResult['newTokens'] | undefined;

    // Refresh long-lived token if within 7 days of expiry
    if (params.expiresAt && params.expiresAt.getTime() < Date.now() + 7 * 24 * 60 * 60 * 1000) {
      try {
        const refreshed = await refreshInstagramLongLivedToken(accessToken);
        accessToken = refreshed.accessToken;
        newTokens = {
          accessToken: refreshed.accessToken,
          expiresAt: refreshed.expiresAt,
        };
      } catch {
        // Proceed with existing token if refresh fails
      }
    }

    const base = `https://graph.facebook.com/${config.instagram.graphVersion}`;

    // Resolve real Instagram Business Account ID if externalId is a placeholder
    let igAccountId = params.externalId;
    if (!/^\d+$/.test(igAccountId)) {
      const targetUsername = (params.handle || params.name || '')
        .replace(/^@/, '')
        .trim()
        .toLowerCase();

      const pagesUrl = new URL(`${base}/me/accounts`);
      pagesUrl.searchParams.set('fields', 'id,name,instagram_business_account{id,username}');
      pagesUrl.searchParams.set('access_token', accessToken);
      const pagesRes = await fetch(pagesUrl);
      const pagesData = (await pagesRes.json()) as any;
      if (!pagesRes.ok) {
        const msg = pagesData?.error?.message || `HTTP ${pagesRes.status}`;
        throw new Error(`Facebook Pages fetch failed: ${msg}`);
      }
      const candidates: Array<{ id: string; username?: string }> = (pagesData.data || [])
        .map((p: any) => p.instagram_business_account)
        .filter((ig: any) => ig?.id);

      if (candidates.length === 0) {
        // Fallback: check Business Portfolio owned_pages / client_pages
        const bizUrl = new URL(`${base}/me/businesses`);
        bizUrl.searchParams.set(
          'fields',
          'id,name,owned_pages{id,name,instagram_business_account{id,username}},client_pages{id,name,instagram_business_account{id,username}}'
        );
        bizUrl.searchParams.set('access_token', accessToken);
        const bizRes = await fetch(bizUrl);
        if (bizRes.ok) {
          const bizData = (await bizRes.json()) as any;
          for (const b of bizData.data || []) {
            const allBizPages = [...(b.owned_pages?.data || []), ...(b.client_pages?.data || [])];
            for (const p of allBizPages) {
              if (p.instagram_business_account?.id) {
                candidates.push(p.instagram_business_account);
              }
            }
          }
        }
      }
      if (candidates.length === 0) {
        throw new Error(
          'No Instagram Professional account linked to your Facebook Page. Link your Instagram Business/Creator account to a Facebook Page and try again.'
        );
      }
      const matched = targetUsername
        ? candidates.find((c) => c.username?.toLowerCase() === targetUsername)
        : undefined;
      if (targetUsername && !matched && candidates.length > 0) {
        const foundNames = candidates.map((c) => (c.username ? `@${c.username}` : c.id)).join(', ');
        throw new Error(
          `No Page linked to @${targetUsername} under this Facebook login (found: ${foundNames}). Log in with the Facebook account that owns @${targetUsername}'s Page.`
        );
      }
      igAccountId = (matched || candidates[0]).id;
    }

    // 1. Account profile & counts
    const acctUrl = new URL(`${base}/${igAccountId}`);
    acctUrl.searchParams.set('fields', 'id,username,name,followers_count,media_count,profile_picture_url');
    acctUrl.searchParams.set('access_token', accessToken);

    const acctRes = await fetch(acctUrl);
    if (!acctRes.ok) {
      const errBody = (await acctRes.json().catch(() => ({}))) as any;
      const msg = errBody?.error?.message || `HTTP ${acctRes.status}`;
      throw new Error(`Instagram account fetch failed: ${msg}`);
    }
    const acctData = (await acctRes.json()) as any;

    // 2. Account-level reach (28-day or day metric)
    let totalReach = 0n;
    try {
      const insUrl = new URL(`${base}/${igAccountId}/insights`);
      insUrl.searchParams.set('metric', 'reach');
      insUrl.searchParams.set('period', 'days_28');
      insUrl.searchParams.set('access_token', accessToken);
      const insRes = await fetch(insUrl);
      if (insRes.ok) {
        const insData = (await insRes.json()) as any;
        const val = insData.data?.[0]?.values?.[0]?.value;
        if (typeof val === 'number') {
          totalReach = BigInt(val);
        }
      }
    } catch {
      // Ignore if unavailable
    }

    // 3. Media list
    const mediaUrl = new URL(`${base}/${igAccountId}/media`);
    mediaUrl.searchParams.set(
      'fields',
      'id,caption,media_type,timestamp,like_count,comments_count,permalink,thumbnail_url,media_url'
    );
    mediaUrl.searchParams.set('limit', '50');
    mediaUrl.searchParams.set('access_token', accessToken);

    const mediaRes = await fetch(mediaUrl);
    if (!mediaRes.ok) {
      throw new Error(`Instagram media fetch failed (${mediaRes.status})`);
    }
    const mediaData = (await mediaRes.json()) as any;

    const items: ProviderItem[] = [];
    for (const m of mediaData.data || []) {
      let views = 0n;
      let reach: bigint | null = null;
      let shares: number | null = null;
      let saves: number | null = null;

      // 4. Media insights (views, reach, saved, shares, total_interactions)
      // Empty { data: [] } is treated as missing (null), NOT zero
      try {
        const mInsUrl = new URL(`${base}/${m.id}/insights`);
        mInsUrl.searchParams.set('metric', 'views,reach,saved,shares,total_interactions');
        mInsUrl.searchParams.set('access_token', accessToken);
        const mInsRes = await fetch(mInsUrl);
        if (mInsRes.ok) {
          const mInsData = (await mInsRes.json()) as any;
          for (const metric of mInsData.data || []) {
            const val = metric.values?.[0]?.value;
            if (val === undefined || val === null) continue;
            if (metric.name === 'views') views = BigInt(val);
            if (metric.name === 'reach') reach = BigInt(val);
            if (metric.name === 'shares') shares = Number(val);
            if (metric.name === 'saved') saves = Number(val);
          }
        }
      } catch {
        // Data delays up to 48h or unsupported media types return empty
      }

      items.push({
        externalId: m.id,
        title: (m.caption || 'Instagram Post').slice(0, 140),
        thumbnailUrl: m.thumbnail_url || m.media_url || undefined,
        permalink: m.permalink || undefined,
        mediaType: m.media_type || 'IMAGE',
        publishedAt: new Date(m.timestamp || Date.now()),
        views,
        likes: Number(m.like_count || 0),
        comments: Number(m.comments_count || 0),
        watchTimeMinutes: 0,
        shares,
        saves,
        reach,
        dailyStats: [],
      });
    }

    return {
      account: {
        externalId: acctData.id || params.externalId,
        name: acctData.name || acctData.username || 'Instagram Account',
        handle: acctData.username ? `@${acctData.username}` : undefined,
        avatarUrl: acctData.profile_picture_url || undefined,
        totalPosts: Number(acctData.media_count || items.length),
        subscribersOrFollowers: Number(acctData.followers_count || 0),
        totalViewsOrReach: totalReach,
      },
      items,
      newTokens,
    };
  }
}
