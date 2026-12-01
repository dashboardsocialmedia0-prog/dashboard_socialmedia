import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (_req, res) => {
  const settings = await prisma.settings.upsert({
    where: { id: 'global' },
    update: {},
    create: { id: 'global', dailyTarget: 5, timezone: 'Asia/Kolkata' },
  });
  return res.json({ settings });
});

const updateSettingsSchema = z.object({
  dailyTarget: z.number().int().min(1).max(100),
  timezone: z.string().min(1).max(80),
  notifyCompletedManagers: z.boolean().optional(),
  superAdminNotifyMode: z.enum(['SEPARATE', 'COMBINED']).optional(),
});

router.put('/', requireAuth, requireSuperAdmin, async (req, res) => {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid settings payload' });
  }
  const settings = await prisma.settings.upsert({
    where: { id: 'global' },
    update: parsed.data,
    create: { id: 'global', ...parsed.data },
  });
  return res.json({ settings });
});

export default router;
