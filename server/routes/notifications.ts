import { Router } from 'express';
import { getDb } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';

export const notificationsRouter = Router();

notificationsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as Record<string, any>[];
  res.json({
    notifications: rows.map((r) => ({ ...r, is_read: Boolean(r.is_read) })),
  });
});

notificationsRouter.post('/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    String(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

notificationsRouter.post('/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});
