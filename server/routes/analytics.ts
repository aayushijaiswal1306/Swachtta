import { Router } from 'express';
import { getDb } from '../db';
import type { ComplaintStatus } from '../../src/types';

export const analyticsRouter = Router();

analyticsRouter.get('/areas', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM v_area_complaint_totals').all();
  res.json({ areas: rows });
});

analyticsRouter.get('/categories', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM v_category_complaint_totals').all();
  res.json({ categories: rows });
});

analyticsRouter.get('/monthly', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM v_monthly_complaint_totals').all();
  res.json({ monthly: rows });
});

analyticsRouter.get('/status-tallies', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM v_status_tallies').all() as {
    status: ComplaintStatus;
    count: number;
  }[];
  const tallies: Record<ComplaintStatus, number> = {
    SUBMITTED: 0,
    UNDER_REVIEW: 0,
    APPROVED: 0,
    REJECTED: 0,
    ASSIGNED: 0,
    IN_PROGRESS: 0,
    AWAITING_VERIFICATION: 0,
    REOPENED: 0,
    CLOSED: 0,
  };
  for (const r of rows) {
    tallies[r.status] = r.count;
  }
  res.json({ tallies });
});

analyticsRouter.get('/recurring', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM v_recurring_problems').all() as Record<string, any>[];
  res.json({
    recurring: rows.map((r) => ({
      grid_lat: r.grid_lat,
      grid_lng: r.grid_lng,
      area: r.area,
      category: r.category,
      occurrence_count: r.occurrence_count,
      last_reported_at: r.last_reported_at,
      complaint_codes: String(r.complaint_codes || '').split(',').filter(Boolean),
    })),
  });
});
