import { ProviderItem, ProviderSyncResult, SocialPlatformProvider } from './types.js';

export class MockProvider implements SocialPlatformProvider {
  constructor(private platform: 'YOUTUBE' | 'INSTAGRAM') {}

  async syncAccount(params: { externalId: string }): Promise<ProviderSyncResult> {
    const now = new Date();
    const seedNum = params.externalId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const baseSubs = (seedNum % 40) * 12500 + 45000;
    const baseViews = BigInt((seedNum % 50) * 420000 + 1200000);

    const items: ProviderItem[] = Array.from({ length: 6 }).map((_, idx) => {
      const publishedAt = new Date(now.getTime() - idx * 3 * 60 * 60 * 1000);
      const views = BigInt(Math.max(1200, (seedNum * (idx + 2) * 317) % 185000));
      const likes = Math.max(85, Number(views / 18n));
      const comments = Math.max(12, Math.floor(likes / 14));

      const dailyStats = Array.from({ length: 7 }).map((__, dIdx) => {
        const d = new Date(now.getTime() - (6 - dIdx) * 24 * 60 * 60 * 1000);
        return {
          date: d.toISOString().slice(0, 10),
          views: BigInt(Math.floor(Number(views) / 7) + dIdx * 120),
          likes: Math.floor(likes / 7) + dIdx * 5,
          watchTimeMinutes: this.platform === 'YOUTUBE' ? Math.floor(Number(views) / 25) : 0,
          reach: this.platform === 'INSTAGRAM' ? BigInt(Math.floor(Number(views) * 0.82)) : null,
        };
      });

      return {
        externalId: `${params.externalId}-item-${idx + 1}`,
        title:
          this.platform === 'YOUTUBE'
            ? `Episode #${idx + 1}: Growth Strategy & Breakdown`
            : `Reel #${idx + 1}: Quick Tips & Behind the Scenes`,
        thumbnailUrl: `https://picsum.photos/seed/${params.externalId}-${idx}/480/270`,
        permalink:
          this.platform === 'YOUTUBE'
            ? `https://youtube.com/watch?v=${params.externalId}-${idx}`
            : `https://instagram.com/p/${params.externalId}-${idx}`,
        mediaType: this.platform === 'YOUTUBE' ? 'VIDEO' : idx % 2 === 0 ? 'REEL' : 'IMAGE',
        publishedAt,
        views,
        likes,
        comments,
        watchTimeMinutes: this.platform === 'YOUTUBE' ? Math.floor(Number(views) * 2.4) : 0,
        shares: this.platform === 'INSTAGRAM' ? Math.floor(likes * 0.18) : null,
        saves: this.platform === 'INSTAGRAM' ? Math.floor(likes * 0.25) : null,
        reach: this.platform === 'INSTAGRAM' ? BigInt(Math.floor(Number(views) * 0.85)) : null,
        dailyStats,
      };
    });

    return {
      account: {
        externalId: params.externalId,
        name: `Synced ${this.platform === 'YOUTUBE' ? 'Channel' : 'Account'} ${params.externalId.slice(0, 6)}`,
        totalPosts: 120 + (seedNum % 80),
        subscribersOrFollowers: baseSubs + 140,
        totalViewsOrReach: baseViews + 18500n,
      },
      items,
    };
  }
}
