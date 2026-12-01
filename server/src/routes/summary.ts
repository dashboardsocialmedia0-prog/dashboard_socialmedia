import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { evaluateTargetStatus, getDateKeyInTimezone } from '../utils/metrics.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const settings = await prisma.settings.findUnique({ where: { id: 'global' } });
  const dailyTarget = settings?.dailyTarget ?? 5;
  const timezone = settings?.timezone ?? 'Asia/Kolkata';
  const todayKey = getDateKeyInTimezone(new Date(), timezone);

  const where = req.user!.role === 'MANAGER' ? { managerId: req.user!.id } : {};
  const accounts = await prisma.account.findMany({
    where,
    include: {
      items: {
        select: { publishedAt: true },
        orderBy: { publishedAt: 'desc' },
        take: 100,
      },
    },
  });

  const summary = {
    dailyTarget,
    timezone,
    youtube: { green: 0, red: 0, noData: 0, total: 0 },
    instagram: { green: 0, red: 0, noData: 0, total: 0 },
  };

  for (const acct of accounts) {
    const bucket = acct.platform === 'YOUTUBE' ? summary.youtube : summary.instagram;
    bucket.total += 1;

    if (acct.status !== 'CONNECTED') {
      bucket.noData += 1;
      continue;
    }

    const postedToday = acct.items.filter(
      (it) => getDateKeyInTimezone(it.publishedAt, timezone) === todayKey
    ).length;
    const status = evaluateTargetStatus(postedToday, dailyTarget);
    if (status === 'GREEN') bucket.green += 1;
    else bucket.red += 1;
  }

  return res.json(summary);
});

export default router;
