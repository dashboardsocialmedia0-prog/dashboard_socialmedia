export interface ProviderAccountSummary {
  externalId: string;
  name: string;
  handle?: string;
  avatarUrl?: string;
  totalPosts: number;
  subscribersOrFollowers: number;
  totalViewsOrReach: bigint;
}

export interface ProviderItemDailyStat {
  date: string; // YYYY-MM-DD
  views: bigint;
  likes: number;
  watchTimeMinutes: number;
  reach?: bigint | null;
}

export interface ProviderItem {
  externalId: string;
  title: string;
  thumbnailUrl?: string;
  permalink?: string;
  mediaType: string;
  publishedAt: Date;
  views: bigint;
  likes: number;
  comments: number;
  watchTimeMinutes: number;
  shares?: number | null;
  saves?: number | null;
  reach?: bigint | null;
  dailyStats: ProviderItemDailyStat[];
}

export interface ProviderSyncResult {
  account: ProviderAccountSummary;
  items: ProviderItem[];
  newTokens?: {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: Date;
  };
}

export interface SocialPlatformProvider {
  syncAccount(params: {
    externalId: string;
    name?: string;
    handle?: string | null;
    accessToken: string;
    refreshToken?: string | null;
    expiresAt?: Date | null;
  }): Promise<ProviderSyncResult>;
}
