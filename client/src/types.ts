export type Role = 'SUPER_ADMIN' | 'MANAGER';
export type Platform = 'YOUTUBE' | 'INSTAGRAM';
export type TargetStatus = 'GREEN' | 'RED';

export interface User {
  id: string;
  username: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
}

export interface Account {
  id: string;
  platform: Platform;
  externalId: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  status: 'NOT_CONNECTED' | 'CONNECTING' | 'SYNCING' | 'CONNECTED' | 'RECONNECT_NEEDED' | 'SYNC_FAILED';
  lastError: string | null;
  lastSyncedAt: string | null;
  managerId: string | null;
  manager: { id: string; name: string; username: string } | null;
  totalPosts: number;
  subscribersOrFollowers: number;
  totalViewsOrReach: number;
  postedToday: number;
  newSubscribersOrFollowersToday: number;
  newViewsToday: number;
  dailyTarget: number;
  targetStatus: TargetStatus;
}

export interface ItemDailyStat {
  date: string;
  views: number;
  likes: number;
  watchTimeMinutes: number;
  reach: number | null;
}

export interface MediaItem {
  id: string;
  externalId: string;
  title: string;
  thumbnailUrl: string | null;
  permalink: string | null;
  mediaType: string | null;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
  watchTimeMinutes: number;
  shares: number | null;
  saves: number | null;
  reach: number | null;
  dailyStats: ItemDailyStat[];
}

export interface Summary {
  dailyTarget: number;
  timezone: string;
  youtube: { green: number; red: number; noData: number; total: number };
  instagram: { green: number; red: number; noData: number; total: number };
}

export interface ManagerTeamItem {
  id: string;
  username: string;
  name: string;
  isActive: boolean;
  accountCount: number;
  totalPostedToday: number;
  pendingCount: number;
  accounts: {
    id: string;
    name: string;
    platform: Platform;
    postedToday: number;
    dailyTarget: number;
    targetStatus: TargetStatus;
  }[];
}
