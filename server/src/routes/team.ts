import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { evaluateTargetStatus, getDateKeyInTimezone } from '../utils/metrics.js';

const router = Router();

// GET /api/team (Super Admin)
router.get('/', requireAuth, requireSuperAdmin, async (_req, res) => {
  const settings = await prisma.settings.findUnique({ where: { id: 'global' } });
  const dailyTarget = settings?.dailyTarget ?? 5;
  const timezone = settings?.timezone ?? 'Asia/Kolkata';
  const todayKey = getDateKeyInTimezone(new Date(), timezone);

  const managers = await prisma.user.findMany({
    where: { role: 'MANAGER' },
    orderBy: { name: 'asc' },
    include: {
      accounts: {
        include: {
          items: {
            select: { publishedAt: true },
            orderBy: { publishedAt: 'desc' },
            take: 50,
          },
        },
      },
    },
  });

  const data = managers.map((m) => {
    let totalPostedToday = 0;
    let pendingCount = 0;

    const accounts = m.accounts.map((acct) => {
      const postedToday = acct.items.filter(
        (it) => getDateKeyInTimezone(it.publishedAt, timezone) === todayKey
      ).length;
      totalPostedToday += postedToday;
      const status = evaluateTargetStatus(postedToday, dailyTarget);
      if (status === 'RED') pendingCount += 1;

      return {
        id: acct.id,
        name: acct.name,
        platform: acct.platform,
        postedToday,
        dailyTarget,
        targetStatus: status,
      };
    });

    return {
      id: m.id,
      username: m.username,
      name: m.name,
      isActive: m.isActive,
      createdAt: m.createdAt,
      accountCount: accounts.length,
      totalPostedToday,
      pendingCount,
      accounts,
    };
  });

  return res.json({ managers: data, dailyTarget });
});

const createManagerSchema = z.object({
  username: z.string().min(2).max(60),
  name: z.string().min(1).max(100),
  password: z.string().min(6).max(200),
});

router.post('/', requireAuth, requireSuperAdmin, async (req, res) => {
  const parsed = createManagerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid manager data (password min 6 chars)' });
  }

  const existing = await prisma.user.findUnique({ where: { username: parsed.data.username } });
  if (existing) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const manager = await prisma.user.create({
    data: {
      username: parsed.data.username,
      name: parsed.data.name,
      passwordHash,
      role: 'MANAGER',
      isActive: true,
    },
    select: { id: true, username: true, name: true, isActive: true },
  });

  return res.status(201).json({ manager });
});

const updateManagerSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

router.patch('/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const parsed = updateManagerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid update payload' });
  }
  const manager = await prisma.user.update({
    where: { id: String(req.params.id) },
    data: parsed.data,
    select: { id: true, username: true, name: true, isActive: true },
  });
  return res.json({ manager });
});

router.post('/:id/reset-password', requireAuth, requireSuperAdmin, async (req, res) => {
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: String(req.params.id) },
    data: { passwordHash },
  });
  return res.json({ ok: true });
});

router.delete('/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  await prisma.user.delete({ where: { id: String(req.params.id) } });
  return res.json({ ok: true });
});

export default router;
