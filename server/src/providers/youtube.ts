import { config } from '../config.js';
import { ProviderItem, ProviderSyncResult, SocialPlatformProvider } from './types.js';

async function refreshGoogleToken(refreshToken: string) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.youtube.clientId,
      client_secret: config.youtube.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) {
    throw new Error(`Google token refresh failed (${res.status})`);
  }
  const data = (await res.json()) as { access_token: string; expires_in?: number };
  return {
    accessToken: data.access_token,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : undefined,
  };
}

export class YouTubeProvider implements SocialPlatformProvider {
  async syncAccount(params: {
    externalId: string;
    accessToken: string;
    refreshToken?: string | null;
    expiresAt?: Date | null;
  }): Promise<ProviderSyncResult> {
    let accessToken = params.accessToken;
    let newTokens: ProviderSyncResult['newTokens'] | undefined;

    if (params.expiresAt && params.expiresAt.getTime() < Date.now() + 5 * 60 * 1000 && params.refreshToken) {
      const refreshed = await refreshGoogleToken(params.refreshToken);
      accessToken = refreshed.accessToken;
      newTokens = {
        accessToken: refreshed.accessToken,
        refreshToken: params.refreshToken,
        expiresAt: refreshed.expiresAt,
      };
    }

    const headers = { Authorization: `Bearer ${accessToken}` };

    // 1. channels.list (snippet, statistics, contentDetails)
    const chUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
    chUrl.searchParams.set('part', 'snippet,statistics,contentDetails');
    if (params.externalId && params.externalId !== 'mine' && !params.externalId.startsWith('youtube-')) {
      chUrl.searchParams.set('id', params.externalId);
    } else {
      chUrl.searchParams.set('mine', 'true');
    }

    const chRes = await fetch(chUrl, { headers });
    const chData = (await chRes.json().catch(() => ({}))) as any;
    if (!chRes.ok) {
      const err: any = new Error(chData?.error?.message || `YouTube channels.list failed (${chRes.status})`);
      err.status = chRes.status;
      err.reason = chData?.error?.errors?.[0]?.reason;
      err.rawMessage = chData?.error?.message;
      throw err;
    }
    const channel = chData.items?.[0];
    if (!channel) {
      const err: any = new Error('Signed-in Google account has no YouTube channel');
      err.errorCode = 'no_youtube_channel';
      throw err;
    }

    const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;
    const videoIds: string[] = [];

    // 2. playlistItems.list (paginated up to 100 recent videos to respect quota)
    if (uploadsPlaylistId) {
      let pageToken: string | undefined;
      for (let page = 0; page < 2; page++) {
        const plUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
        plUrl.searchParams.set('part', 'contentDetails');
        plUrl.searchParams.set('playlistId', uploadsPlaylistId);
        plUrl.searchParams.set('maxResults', '50');
        if (pageToken) plUrl.searchParams.set('pageToken', pageToken);

        const plRes = await fetch(plUrl, { headers });
        if (!plRes.ok) break;
        const plData = (await plRes.json()) as any;
        for (const item of plData.items || []) {
          if (item.contentDetails?.videoId) {
            videoIds.push(item.contentDetails.videoId);
          }
        }
        pageToken = plData.nextPageToken;
        if (!pageToken) break;
      }
    }

    // 3. videos.list in batches of 50
    const items: ProviderItem[] = [];
    for (let i = 0; i < videoIds.length; i += 50) {
      const batch = videoIds.slice(i, i + 50);
      const vidUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
      vidUrl.searchParams.set('part', 'snippet,statistics');
      vidUrl.searchParams.set('id', batch.join(','));

      const vidRes = await fetch(vidUrl, { headers });
      if (!vidRes.ok) continue;
      const vidData = (await vidRes.json()) as any;

      for (const v of vidData.items || []) {
        items.push({
          externalId: v.id,
          title: v.snippet?.title || 'Untitled Video',
          thumbnailUrl:
            v.snippet?.thumbnails?.medium?.url || v.snippet?.thumbnails?.default?.url || undefined,
          permalink: `https://www.youtube.com/watch?v=${v.id}`,
          mediaType: 'VIDEO',
          publishedAt: new Date(v.snippet?.publishedAt || Date.now()),
          views: BigInt(v.statistics?.viewCount || '0'),
          likes: parseInt(v.statistics?.likeCount || '0', 10),
          comments: parseInt(v.statistics?.commentCount || '0', 10),
          watchTimeMinutes: 0,
          dailyStats: [],
        });
      }
    }

    // 4. YouTube Analytics API reports.query for watch time (last 14 days)
    try {
      const endDate = new Date().toISOString().slice(0, 10);
      const startDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const anaUrl = new URL('https://youtubeanalytics.googleapis.com/v2/reports');
      anaUrl.searchParams.set('ids', `channel==${channel.id}`);
      anaUrl.searchParams.set('startDate', startDate);
      anaUrl.searchParams.set('endDate', endDate);
      anaUrl.searchParams.set('metrics', 'estimatedMinutesWatched,views');
      anaUrl.searchParams.set('dimensions', 'video');
      anaUrl.searchParams.set('maxResults', '100');
      anaUrl.searchParams.set('sort', '-views');

      const anaRes = await fetch(anaUrl, { headers });
      if (anaRes.ok) {
        const anaData = (await anaRes.json()) as any;
        const watchMap = new Map<string, number>();
        for (const row of anaData.rows || []) {
          watchMap.set(String(row[0]), Math.round(Number(row[1] || 0)));
        }
        for (const item of items) {
          const wt = watchMap.get(item.externalId);
          if (wt !== undefined) item.watchTimeMinutes = wt;
        }
      }
    } catch {
      // Analytics API is optional if quota/scope is limited; continue with Data API stats
    }

    return {
      account: {
        externalId: channel.id,
        name: channel.snippet?.title || 'YouTube Channel',
        handle: channel.snippet?.customUrl || undefined,
        avatarUrl: channel.snippet?.thumbnails?.default?.url || undefined,
        totalPosts: parseInt(channel.statistics?.videoCount || String(items.length), 10),
        subscribersOrFollowers: parseInt(channel.statistics?.subscriberCount || '0', 10),
        totalViewsOrReach: BigInt(channel.statistics?.viewCount || '0'),
      },
      items,
      newTokens,
    };
  }
}
