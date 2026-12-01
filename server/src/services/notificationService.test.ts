import { describe, it, expect } from 'vitest';
import {
  AccountCheckInput,
  buildSuperAdminNotifications,
} from './notificationService.js';

const managers = [
  { id: 'm1', name: 'Giri' },
  { id: 'm2', name: 'Akash' },
  { id: 'm3', name: 'Sadhana' },
];

const sampleAccounts: AccountCheckInput[] = [
  {
    id: 'a1',
    name: 'TechPulse Daily',
    platform: 'YOUTUBE',
    status: 'CONNECTED',
    managerId: 'm1',
    managerName: 'Giri',
    postedToday: 0,
  },
  {
    id: 'a2',
    name: 'TechPulse Reels',
    platform: 'INSTAGRAM',
    status: 'CONNECTED',
    managerId: 'm1',
    managerName: 'Giri',
    postedToday: 3,
  },
  {
    id: 'a3',
    name: 'FinSight India',
    platform: 'YOUTUBE',
    status: 'CONNECTED',
    managerId: 'm2',
    managerName: 'Akash',
    postedToday: 5,
  },
  {
    id: 'a4',
    name: 'Orphan Channel',
    platform: 'YOUTUBE',
    status: 'CONNECTED',
    managerId: null,
    managerName: null,
    postedToday: 1,
  },
  {
    id: 'a5',
    name: 'Broken IG',
    platform: 'INSTAGRAM',
    status: 'RECONNECT_NEEDED',
    managerId: 'm1',
    managerName: 'Giri',
    postedToday: 0,
  },
];

describe('Super Admin Notifications', () => {
  it('creates one separate notification per manager, skips empty manager, and separates unassigned', () => {
    const notifs = buildSuperAdminNotifications({
      superAdminId: 'sa1',
      managers,
      accounts: sampleAccounts,
      dailyTarget: 5,
      date: '2026-11-30',
      slot: '12:00',
      notifyCompletedManagers: true,
      mode: 'SEPARATE',
    });

    // Giri (pending), Akash (completed), Unassigned (1); Sadhana has 0 accounts -> skipped
    expect(notifs).toHaveLength(3);

    const giri = notifs.find((n) => n.managerId === 'm1')!;
    expect(giri.title).toBe('Giri: 3 accounts pending (12:00 PM)');
    expect(giri.lines).toHaveLength(3);
    expect(giri.lines[0].text).toBe('TechPulse Daily (YouTube) — 0/5 (nothing uploaded)');
    expect(giri.lines[1].text).toBe('TechPulse Reels (Instagram) — 3/5 (2 more needed)');
    expect(giri.lines[2].text).toBe('Broken IG (Instagram) — data not available');

    const akash = notifs.find((n) => n.managerId === 'm2')!;
    expect(akash.title).toBe('Akash: all accounts completed');
    expect(akash.status).toBe('COMPLETED');

    const unassigned = notifs.find((n) => n.status === 'UNASSIGNED')!;
    expect(unassigned.title).toBe('Unassigned accounts');
    expect(unassigned.lines[0].text).toBe('Orphan Channel (YouTube) — 1/5 (4 more needed)');
  });

  it('uses firmer wording at 6:00 PM (18:00)', () => {
    const notifs = buildSuperAdminNotifications({
      superAdminId: 'sa1',
      managers: [{ id: 'm1', name: 'Giri' }],
      accounts: sampleAccounts,
      dailyTarget: 5,
      date: '2026-11-30',
      slot: '18:00',
      notifyCompletedManagers: true,
      mode: 'SEPARATE',
    });

    const giri = notifs.find((n) => n.managerId === 'm1')!;
    expect(giri.title).toBe('Final check - Giri: 3 accounts not completed today');
  });

  it('respects notifyCompletedManagers = false', () => {
    const notifs = buildSuperAdminNotifications({
      superAdminId: 'sa1',
      managers: [{ id: 'm2', name: 'Akash' }],
      accounts: sampleAccounts,
      dailyTarget: 5,
      date: '2026-11-30',
      slot: '12:00',
      notifyCompletedManagers: false,
      mode: 'SEPARATE',
    });

    expect(notifs.find((n) => n.managerId === 'm2')).toBeUndefined();
  });

  it('generates unique dedupeKeys and tags per manager/date/slot', () => {
    const notifs = buildSuperAdminNotifications({
      superAdminId: 'sa1',
      managers,
      accounts: sampleAccounts,
      dailyTarget: 5,
      date: '2026-11-30',
      slot: '12:00',
      notifyCompletedManagers: true,
      mode: 'SEPARATE',
    });

    const keys = new Set(notifs.map((n) => n.dedupeKey));
    const tags = new Set(notifs.map((n) => n.tag));
    expect(keys.size).toBe(notifs.length);
    expect(tags.size).toBe(notifs.length);
  });
});
