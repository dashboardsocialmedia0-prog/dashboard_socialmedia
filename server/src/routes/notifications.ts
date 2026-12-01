import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { runScheduledCheck } from '../services/notificationService.js';

const router = Router();

// GET /api/notifications?managerName=...&date=YYYY-MM-DD
router.get('/', requireAuth, async (req, res) => {
  const managerName = typeof req.query.managerName === 'string' ? req.query.managerName.trim() : '';
  const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';

  const where: any = { recipientId: req.user!.id };
  if (managerName) where.managerName = managerName;
  if (date) where.date = date;

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.notification.count({
      where: { recipientId: req.user!.id, isRead: false },
    }),
  ]);

  return res.json({
    notifications: notifications.map((n) => ({
      ...n,
      lines: JSON.parse(n.body || '[]'),
    })),
    unreadCount,
  });
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', requireAuth, async (req, res) => {
  const n = await prisma.notification.findUnique({ where: { id: String(req.params.id) } });
  if (!n || n.recipientId !== req.user!.id) {
    return res.status(404).json({ error: 'Notification not found' });
  }
  await prisma.notification.update({
    where: { id: n.id },
    data: { isRead: true },
  });
  return res.json({ ok: true });
});

// POST /api/notifications/read-all
router.post('/read-all', requireAuth, async (req, res) => {
  await prisma.notification.updateMany({
    where: { recipientId: req.user!.id, isRead: false },
    data: { isRead: true },
  });
  return res.json({ ok: true });
});

// POST /api/notifications/trigger (Super Admin manual trigger for 12:00 or 18:00)
router.post('/trigger', requireAuth, requireSuperAdmin, async (req, res) => {
  const slot = req.body?.slot === '18:00' ? '18:00' : '12:00';
  const result = await runScheduledCheck(slot);
  return res.json(result);
});

export default router;
