import { prisma } from '../db.js';
import { getDateKeyInTimezone } from '../utils/metrics.js';
import { syncAllAccounts } from './syncService.js';

export type CheckSlot = '09:00' | '12:00' | '18:00';

export interface AccountCheckInput {
  id: string;
  name: string;
  platform: 'YOUTUBE' | 'INSTAGRAM';
  status: string; // 'CONNECTED' | 'RECONNECT_NEEDED'
  managerId: string | null;
  managerName: string | null;
  postedToday: number;
}

export interface NotificationLine {
  accountId: string;
  accountName: string;
  platform: 'YOUTUBE' | 'INSTAGRAM';
  postedToday: number;
  dailyTarget: number;
  text: string;
  isBroken: boolean;
}

export interface BuiltNotification {
  dedupeKey: string;
  recipientId: string;
  managerId: string | null;
  managerName: string;
  date: string;
  slot: CheckSlot;
  title: string;
  lines: NotificationLine[];
  status: 'PENDING' | 'COMPLETED' | 'UNASSIGNED';
  tag: string;
}

function formatPlatform(p: 'YOUTUBE' | 'INSTAGRAM'): string {
  return p === 'YOUTUBE' ? 'YouTube' : 'Instagram';
}

function formatAccountLine(acct: AccountCheckInput, dailyTarget: number): NotificationLine {
  const plat = formatPlatform(acct.platform);
  if (acct.status === 'RECONNECT_NEEDED') {
    return {
      accountId: acct.id,
      accountName: acct.name,
      platform: acct.platform,
      postedToday: acct.postedToday,
      dailyTarget,
      text: `${acct.name} (${plat}) — data not available`,
      isBroken: true,
    };
  }
  const needed = Math.max(0, dailyTarget - acct.postedToday);
  const detail = acct.postedToday === 0 ? 'nothing uploaded' : `${needed} more needed`;
  return {
    accountId: acct.id,
    accountName: acct.name,
    platform: acct.platform,
    postedToday: acct.postedToday,
    dailyTarget,
    text: `${acct.name} (${plat}) — ${acct.postedToday}/${dailyTarget} (${detail})`,
    isBroken: false,
  };
}

export function buildSuperAdminNotifications(params: {
  superAdminId: string;
  managers: { id: string; name: string }[];
  accounts: AccountCheckInput[];
  dailyTarget: number;
  date: string;
  slot: '12:00' | '18:00';
  notifyCompletedManagers: boolean;
  mode: 'SEPARATE' | 'COMBINED';
}): BuiltNotification[] {
  const {
    superAdminId,
    managers,
    accounts,
    dailyTarget,
    date,
    slot,
    notifyCompletedManagers,
    mode,
  } = params;

  const results: BuiltNotification[] = [];
  const timeLabel = slot === '12:00' ? '12:00 PM' : '6:00 PM';

  if (mode === 'COMBINED') {
    const incomplete = accounts.filter(
      (a) => a.status === 'RECONNECT_NEEDED' || a.postedToday < dailyTarget
    );
    if (incomplete.length === 0 && !notifyCompletedManagers) {
      return [];
    }
    const lines = incomplete.map((a) => formatAccountLine(a, dailyTarget));
    results.push({
      dedupeKey: `${superAdminId}:combined:${date}:${slot}`,
      recipientId: superAdminId,
      managerId: null,
      managerName: 'All Managers',
      date,
      slot,
      title:
        incomplete.length === 0
          ? `All accounts completed (${timeLabel})`
          : slot === '18:00'
          ? `Final check - ${incomplete.length} account${incomplete.length === 1 ? '' : 's'} not completed today`
          : `${incomplete.length} account${incomplete.length === 1 ? '' : 's'} pending (${timeLabel})`,
      lines,
      status: incomplete.length === 0 ? 'COMPLETED' : 'PENDING',
      tag: `sa-combined-${date}-${slot}`,
    });
    return results;
  }

  // SEPARATE mode: one notification per manager
  for (const mgr of managers) {
    const mgrAccounts = accounts.filter((a) => a.managerId === mgr.id);
    if (mgrAccounts.length === 0) {
      // Manager with no accounts: skip, no notification
      continue;
    }

    const incomplete = mgrAccounts.filter(
      (a) => a.status === 'RECONNECT_NEEDED' || a.postedToday < dailyTarget
    );

    if (incomplete.length === 0) {
      if (!notifyCompletedManagers) continue;
      results.push({
        dedupeKey: `${superAdminId}:${mgr.id}:${date}:${slot}`,
        recipientId: superAdminId,
        managerId: mgr.id,
        managerName: mgr.name,
        date,
        slot,
        title: `${mgr.name}: all accounts completed`,
        lines: [],
        status: 'COMPLETED',
        tag: `sa-${mgr.id}-${date}-${slot}`,
      });
      continue;
    }

    const count = incomplete.length;
    const noun = count === 1 ? 'account' : 'accounts';
    const title =
      slot === '18:00'
        ? `Final check - ${mgr.name}: ${count} ${noun} not completed today`
        : `${mgr.name}: ${count} ${noun} pending (${timeLabel})`;

    results.push({
      dedupeKey: `${superAdminId}:${mgr.id}:${date}:${slot}`,
      recipientId: superAdminId,
      managerId: mgr.id,
      managerName: mgr.name,
      date,
      slot,
      title,
      lines: incomplete.map((a) => formatAccountLine(a, dailyTarget)),
      status: 'PENDING',
      tag: `sa-${mgr.id}-${date}-${slot}`,
    });
  }

  // Unassigned accounts: one separate notification titled "Unassigned accounts"
  const unassigned = accounts.filter(
    (a) =>
      a.managerId === null &&
      (a.status === 'RECONNECT_NEEDED' || a.postedToday < dailyTarget)
  );
  if (unassigned.length > 0) {
    results.push({
      dedupeKey: `${superAdminId}:unassigned:${date}:${slot}`,
      recipientId: superAdminId,
      managerId: null,
      managerName: 'Unassigned',
      date,
      slot,
      title: 'Unassigned accounts',
      lines: unassigned.map((a) => formatAccountLine(a, dailyTarget)),
      status: 'UNASSIGNED',
      tag: `sa-unassigned-${date}-${slot}`,
    });
  }

  return results;
}

export function buildManagerNotification(params: {
  manager: { id: string; name: string };
  accounts: AccountCheckInput[];
  dailyTarget: number;
  date: string;
  slot: CheckSlot;
}): BuiltNotification | null {
  const { manager, accounts, dailyTarget, date, slot } = params;
  const mgrAccounts = accounts.filter((a) => a.managerId === manager.id);
  if (mgrAccounts.length === 0) return null;

  const incomplete = mgrAccounts.filter(
    (a) => a.status === 'RECONNECT_NEEDED' || a.postedToday < dailyTarget
  );

  if (incomplete.length === 0) {
    return {
      dedupeKey: `${manager.id}:${manager.id}:${date}:${slot}`,
      recipientId: manager.id,
      managerId: manager.id,
      managerName: manager.name,
      date,
      slot,
      title: 'All your accounts completed today',
      lines: [],
      status: 'COMPLETED',
      tag: `mgr-${manager.id}-${date}-${slot}`,
    };
  }

  const timeLabel = slot === '09:00' ? '9:00 AM' : slot === '12:00' ? '12:00 PM' : '6:00 PM';
  return {
    dedupeKey: `${manager.id}:${manager.id}:${date}:${slot}`,
    recipientId: manager.id,
    managerId: manager.id,
    managerName: manager.name,
    date,
    slot,
    title: `Reminder (${timeLabel}): ${incomplete.length} account${incomplete.length === 1 ? '' : 's'} pending`,
    lines: incomplete.map((a) => formatAccountLine(a, dailyTarget)),
    status: 'PENDING',
    tag: `mgr-${manager.id}-${date}-${slot}`,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runScheduledCheck(slot: CheckSlot): Promise<{ created: number }> {
  // Always run a fresh sync first
  await syncAllAccounts();

  const settings = await prisma.settings.findUnique({ where: { id: 'global' } });
  const dailyTarget = settings?.dailyTarget ?? 5;
  const timezone = settings?.timezone ?? 'Asia/Kolkata';
  const notifyCompletedManagers = settings?.notifyCompletedManagers ?? true;
  const mode = (settings?.superAdminNotifyMode as 'SEPARATE' | 'COMBINED') || 'SEPARATE';
  const date = getDateKeyInTimezone(new Date(), timezone);

  const [superAdmins, managers, rawAccounts] = await Promise.all([
    prisma.user.findMany({ where: { role: 'SUPER_ADMIN', isActive: true } }),
    prisma.user.findMany({ where: { role: 'MANAGER', isActive: true }, orderBy: { name: 'asc' } }),
    prisma.account.findMany({
      include: {
        manager: { select: { name: true } },
        items: { select: { publishedAt: true }, orderBy: { publishedAt: 'desc' }, take: 100 },
      },
    }),
  ]);

  const accounts: AccountCheckInput[] = rawAccounts.map((a) => ({
    id: a.id,
    name: a.name,
    platform: a.platform as 'YOUTUBE' | 'INSTAGRAM',
    status: a.status,
    managerId: a.managerId,
    managerName: a.manager?.name || null,
    postedToday: a.items.filter((it) => getDateKeyInTimezone(it.publishedAt, timezone) === date).length,
  }));

  const toCreate: BuiltNotification[] = [];

  // Manager reminders at 9:00 AM, 12:00 PM, 6:00 PM
  for (const mgr of managers) {
    const n = buildManagerNotification({ manager: mgr, accounts, dailyTarget, date, slot });
    if (n) toCreate.push(n);
  }

  // Super Admin notifications at 12:00 PM and 6:00 PM
  if (slot === '12:00' || slot === '18:00') {
    for (const sa of superAdmins) {
      const saNotifs = buildSuperAdminNotifications({
        superAdminId: sa.id,
        managers: managers.map((m) => ({ id: m.id, name: m.name })),
        accounts,
        dailyTarget,
        date,
        slot,
        notifyCompletedManagers,
        mode,
      });
      toCreate.push(...saNotifs);
    }
  }

  let created = 0;
  for (let i = 0; i < toCreate.length; i++) {
    const n = toCreate[i];
    const existing = await prisma.notification.findUnique({ where: { dedupeKey: n.dedupeKey } });
    if (existing) continue;

    await prisma.notification.create({
      data: {
        dedupeKey: n.dedupeKey,
        recipientId: n.recipientId,
        managerId: n.managerId,
        managerName: n.managerName,
        date: n.date,
        slot: n.slot,
        title: n.title,
        body: JSON.stringify(n.lines),
        status: n.status,
        tag: n.tag,
      },
    });
    created += 1;

    // 2-second gap between notifications so push messages don't merge
    if (i < toCreate.length - 1) {
      await sleep(2000);
    }
  }

  return { created };
}
