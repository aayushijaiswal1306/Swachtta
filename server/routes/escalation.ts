import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb } from '../db';
import { createNotification } from '../helpers';
import { requireRole } from '../middleware/auth';
import type { ComplaintPriority } from '../../src/types';

const NEXT_PRIORITY: Record<ComplaintPriority, ComplaintPriority> = {
  low: 'medium',
  medium: 'high',
  high: 'critical',
  critical: 'critical',
};

export function runEscalationSweep(): { checked: number; escalated: number } {
  const db = getDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const overdue = db
    .prepare(
      `SELECT id, code, title, priority, officer_id, deadline
       FROM complaints
       WHERE status IN ('ASSIGNED', 'IN_PROGRESS', 'REOPENED')
         AND deadline IS NOT NULL
         AND closed_at IS NULL`
    )
    .all() as {
    id: string;
    code: string;
    title: string;
    priority: ComplaintPriority;
    officer_id: string | null;
    deadline: string;
  }[];

  const pastDeadline = overdue.filter((c) => new Date(c.deadline).getTime() < nowMs);
  const municipalOfficers = db
    .prepare("SELECT id FROM profiles WHERE role = 'municipal_officer'")
    .all() as { id: string }[];

  let escalated = 0;
  for (const c of pastDeadline) {
    const twelveHoursAgo = new Date(nowMs - 12 * 3600 * 1000).toISOString();
    const recent = db
      .prepare(
        'SELECT id FROM escalation_records WHERE complaint_id = ? AND escalated_at >= ? LIMIT 1'
      )
      .get(c.id, twelveHoursAgo);
    if (recent) continue;

    const newPriority = NEXT_PRIORITY[c.priority] ?? 'critical';
    db.prepare('UPDATE complaints SET priority = ? WHERE id = ?').run(newPriority, c.id);

    db.prepare(
      'INSERT INTO escalation_records (id, created_at, complaint_id, escalated_at, reason, escalated_to) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      `esc-${crypto.randomUUID()}`,
      nowIso,
      c.id,
      nowIso,
      `Deadline (${new Date(c.deadline).toLocaleString()}) exceeded without resolution. Priority escalated to ${newPriority.toUpperCase()}.`,
      municipalOfficers[0]?.id ?? null
    );

    for (const mo of municipalOfficers) {
      createNotification(
        db,
        mo.id,
        c.id,
        'overdue',
        `OVERDUE ESCALATION: Complaint ${c.code} passed its deadline. Priority raised to ${newPriority.toUpperCase()}.`
      );
    }

    if (c.officer_id) {
      createNotification(
        db,
        c.officer_id,
        c.id,
        'overdue',
        `OVERDUE ALERT: Task ${c.code} exceeded its deadline and was escalated to ${newPriority.toUpperCase()} priority.`
      );
    }

    escalated++;
  }

  return { checked: pastDeadline.length, escalated };
}

export const escalationRouter = Router();

escalationRouter.post('/run', requireRole('municipal_officer'), (_req, res) => {
  const result = runEscalationSweep();
  res.json(result);
});
