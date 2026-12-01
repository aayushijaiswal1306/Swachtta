import crypto from 'node:crypto';
import { Router } from 'express';
import { generateNextComplaintCode, getDb } from '../db';
import { createNotification, hydrateComplaintRow } from '../helpers';
import {
  optionalAuth,
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth';

export const complaintsRouter = Router();

complaintsRouter.get('/', optionalAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const viewer = req.user;
  let rows: Record<string, any>[];

  if (!viewer || viewer.role === 'citizen') {
    const publicStatuses = [
      'APPROVED',
      'ASSIGNED',
      'IN_PROGRESS',
      'AWAITING_VERIFICATION',
      'REOPENED',
      'CLOSED',
    ];
    const placeholders = publicStatuses.map(() => '?').join(',');
    if (viewer) {
      rows = db
        .prepare(
          `SELECT * FROM complaints WHERE citizen_id = ? OR status IN (${placeholders}) ORDER BY created_at DESC`
        )
        .all(viewer.id, ...publicStatuses) as Record<string, any>[];
    } else {
      rows = db
        .prepare(`SELECT * FROM complaints WHERE status IN (${placeholders}) ORDER BY created_at DESC`)
        .all(...publicStatuses) as Record<string, any>[];
    }
  } else if (viewer.role === 'field_officer') {
    rows = db
      .prepare('SELECT * FROM complaints WHERE officer_id = ? ORDER BY created_at DESC')
      .all(viewer.id) as Record<string, any>[];
  } else {
    rows = db
      .prepare('SELECT * FROM complaints ORDER BY created_at DESC')
      .all() as Record<string, any>[];
  }

  res.json({
    complaints: rows.map((r) => hydrateComplaintRow(db, r, viewer?.id)),
  });
});

complaintsRouter.get('/:idOrCode', optionalAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const param = String(req.params.idOrCode).trim();
  const row = db
    .prepare('SELECT * FROM complaints WHERE id = ? OR upper(code) = upper(?)')
    .get(param, param) as Record<string, any> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  if (req.user?.role === 'field_officer' && row.officer_id !== req.user.id) {
    res.status(403).json({
      error: 'Access denied: Field Officers can only view complaints assigned to them.',
    });
    return;
  }

  res.json({ complaint: hydrateComplaintRow(db, row, req.user?.id) });
});

complaintsRouter.post('/', requireRole('citizen'), (req: AuthenticatedRequest, res) => {
  const citizen = req.user!;
  const { title, description, category, lat, lng, address, area, photoDataUrl, local_uuid } =
    req.body ?? {};

  if (!title || !description || !category || !address) {
    res.status(400).json({ error: 'Title, description, category, and address are required.' });
    return;
  }

  const db = getDb();

  if (local_uuid) {
    const existing = db
      .prepare('SELECT * FROM complaints WHERE local_uuid = ?')
      .get(String(local_uuid)) as Record<string, any> | undefined;
    if (existing) {
      res.json({ complaint: hydrateComplaintRow(db, existing, citizen.id) });
      return;
    }
  }

  const id = `cmp-${crypto.randomUUID()}`;
  const code = generateNextComplaintCode(db);
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO complaints (
      id, created_at, code, title, description, category, status, priority,
      lat, lng, address, area, citizen_id, local_uuid
    ) VALUES (?, ?, ?, ?, ?, ?, 'SUBMITTED', 'medium', ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    nowIso,
    code,
    String(title).trim(),
    String(description).trim(),
    String(category),
    Number(lat ?? 28.6139),
    Number(lng ?? 77.209),
    String(address).trim(),
    String(area || 'Central Ward').trim(),
    citizen.id,
    local_uuid ? String(local_uuid) : null
  );

  if (photoDataUrl) {
    db.prepare(
      'INSERT INTO complaint_images (id, created_at, complaint_id, url, type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(`img-${crypto.randomUUID()}`, nowIso, id, String(photoDataUrl), 'report', citizen.id);
  }

  createNotification(
    db,
    citizen.id,
    id,
    'submitted',
    `Complaint ${code} ("${String(title).trim()}") has been submitted and is awaiting Municipal Officer review.`
  );

  const mos = db
    .prepare("SELECT id FROM profiles WHERE role = 'municipal_officer'")
    .all() as { id: string }[];
  for (const mo of mos) {
    createNotification(
      db,
      mo.id,
      id,
      'submitted',
      `New complaint ${code} submitted in ${String(area || 'Central Ward')}: "${String(title).trim()}".`
    );
  }

  const created = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id) as Record<string, any>;
  res.status(201).json({ complaint: hydrateComplaintRow(db, created, citizen.id) });
});

complaintsRouter.post(
  '/:id/approve',
  requireRole('municipal_officer'),
  (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const cmp = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(String(req.params.id)) as Record<string, any> | undefined;
    if (!cmp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    db.prepare("UPDATE complaints SET status = 'APPROVED' WHERE id = ?").run(cmp.id);
    createNotification(
      db,
      cmp.citizen_id,
      cmp.id,
      'approved',
      `Your complaint ${cmp.code} was approved by the Municipal Officer.`
    );

    const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
      string,
      any
    >;
    res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
  }
);

complaintsRouter.post(
  '/:id/reject',
  requireRole('municipal_officer'),
  (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const cmp = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(String(req.params.id)) as Record<string, any> | undefined;
    if (!cmp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const reason =
      String(req.body?.reason || '').trim() || 'Does not meet municipal criteria.';
    db.prepare("UPDATE complaints SET status = 'REJECTED', rejection_reason = ? WHERE id = ?").run(
      reason,
      cmp.id
    );
    createNotification(
      db,
      cmp.citizen_id,
      cmp.id,
      'rejected',
      `Your complaint ${cmp.code} was rejected: ${reason}`
    );

    const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
      string,
      any
    >;
    res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
  }
);

complaintsRouter.post(
  '/:id/assign',
  requireRole('municipal_officer'),
  (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const cmp = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(String(req.params.id)) as Record<string, any> | undefined;
    if (!cmp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const { fieldOfficerId, priority, deadline } = req.body ?? {};
    const fo = db
      .prepare("SELECT * FROM profiles WHERE id = ? AND role = 'field_officer'")
      .get(fieldOfficerId) as Record<string, any> | undefined;
    if (!fo) {
      res.status(404).json({ error: 'Selected Field Officer not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const prio = priority || 'medium';
    const dl = deadline || new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    db.prepare(
      "UPDATE complaints SET status = 'ASSIGNED', officer_id = ?, priority = ?, deadline = ? WHERE id = ?"
    ).run(fo.id, prio, dl, cmp.id);

    db.prepare(
      'INSERT INTO officer_assignments (id, created_at, complaint_id, field_officer_id, assigned_by, priority, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(`asg-${crypto.randomUUID()}`, nowIso, cmp.id, fo.id, req.user!.id, prio, dl);

    db.prepare(
      'INSERT INTO complaint_updates (id, created_at, complaint_id, field_officer_id, status, note) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      `upd-${crypto.randomUUID()}`,
      nowIso,
      cmp.id,
      fo.id,
      'ASSIGNED',
      `Assigned to ${fo.name} by ${req.user!.name} with ${prio} priority.`
    );

    createNotification(
      db,
      cmp.citizen_id,
      cmp.id,
      'assigned',
      `Complaint ${cmp.code} has been assigned to Field Officer ${fo.name}.`
    );
    createNotification(
      db,
      fo.id,
      cmp.id,
      'assigned',
      `You have been assigned complaint ${cmp.code} ("${cmp.title}") with ${prio} priority.`
    );

    const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
      string,
      any
    >;
    res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
  }
);

complaintsRouter.post(
  '/:id/status',
  requireRole('field_officer'),
  (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const cmp = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(String(req.params.id)) as Record<string, any> | undefined;
    if (!cmp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (cmp.officer_id !== req.user!.id) {
      res.status(403).json({ error: 'Access denied: You are not assigned to this complaint.' });
      return;
    }

    const { status, note } = req.body ?? {};
    if (!['IN_PROGRESS', 'AWAITING_VERIFICATION'].includes(status)) {
      res.status(400).json({ error: 'Invalid status update for Field Officer.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE complaints SET status = ? WHERE id = ?').run(status, cmp.id);
    db.prepare(
      'INSERT INTO complaint_updates (id, created_at, complaint_id, field_officer_id, status, note) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      `upd-${crypto.randomUUID()}`,
      nowIso,
      cmp.id,
      req.user!.id,
      status,
      String(note || `Status updated to ${status}.`).trim()
    );

    if (status === 'AWAITING_VERIFICATION') {
      createNotification(
        db,
        cmp.citizen_id,
        cmp.id,
        'resolved',
        `Complaint ${cmp.code} has been resolved by ${req.user!.name}. Please verify the fix.`
      );
    }

    const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
      string,
      any
    >;
    res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
  }
);

complaintsRouter.post('/:id/photos', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const cmp = db
    .prepare('SELECT * FROM complaints WHERE id = ?')
    .get(String(req.params.id)) as Record<string, any> | undefined;
  if (!cmp) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  const { url, type } = req.body ?? {};
  if (
    type !== 'report' &&
    (req.user!.role !== 'field_officer' || cmp.officer_id !== req.user!.id)
  ) {
    res.status(403).json({
      error: 'Unauthorized: Only the assigned Field Officer can upload before/after photos.',
    });
    return;
  }

  db.prepare(
    'INSERT INTO complaint_images (id, created_at, complaint_id, url, type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    `img-${crypto.randomUUID()}`,
    new Date().toISOString(),
    cmp.id,
    String(url),
    String(type),
    req.user!.id
  );

  const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
    string,
    any
  >;
  res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
});

complaintsRouter.post(
  '/:id/resolve',
  requireRole('field_officer'),
  (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const cmp = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(String(req.params.id)) as Record<string, any> | undefined;
    if (!cmp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (cmp.officer_id !== req.user!.id) {
      res.status(403).json({ error: 'Access denied: You are not assigned to this complaint.' });
      return;
    }

    const { note, beforePhotoUrl, afterPhotoUrl } = req.body ?? {};
    if (!afterPhotoUrl || !note) {
      res.status(400).json({ error: 'After-work photo and resolution note are required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    if (beforePhotoUrl) {
      db.prepare(
        'INSERT INTO complaint_images (id, created_at, complaint_id, url, type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        `img-${crypto.randomUUID()}`,
        nowIso,
        cmp.id,
        String(beforePhotoUrl),
        'before',
        req.user!.id
      );
    }

    db.prepare(
      'INSERT INTO complaint_images (id, created_at, complaint_id, url, type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      `img-${crypto.randomUUID()}`,
      nowIso,
      cmp.id,
      String(afterPhotoUrl),
      'after',
      req.user!.id
    );

    db.prepare("UPDATE complaints SET status = 'AWAITING_VERIFICATION' WHERE id = ?").run(cmp.id);

    db.prepare(
      'INSERT INTO complaint_updates (id, created_at, complaint_id, field_officer_id, status, note) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      `upd-${crypto.randomUUID()}`,
      nowIso,
      cmp.id,
      req.user!.id,
      'AWAITING_VERIFICATION',
      String(note).trim()
    );

    db.prepare(
      'INSERT INTO verification_records (id, created_at, complaint_id, citizen_id, level, result) VALUES (?, ?, ?, ?, 1, ?)'
    ).run(`ver-${crypto.randomUUID()}`, nowIso, cmp.id, cmp.citizen_id, 'fixed');

    createNotification(
      db,
      cmp.citizen_id,
      cmp.id,
      'resolved',
      `Complaint ${cmp.code} has been resolved by ${req.user!.name}. Please verify the before/after photos.`
    );

    const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
      string,
      any
    >;
    res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
  }
);

complaintsRouter.post('/:id/vote', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const cmp = db
    .prepare('SELECT * FROM complaints WHERE id = ?')
    .get(String(req.params.id)) as Record<string, any> | undefined;
  if (!cmp) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT 1 FROM community_votes WHERE complaint_id = ? AND user_id = ?')
    .get(cmp.id, req.user!.id);
  if (existing) {
    res.status(409).json({ error: 'You have already voted on this complaint.' });
    return;
  }

  db.prepare(
    'INSERT INTO community_votes (id, created_at, complaint_id, user_id) VALUES (?, ?, ?, ?)'
  ).run(`vote-${crypto.randomUUID()}`, new Date().toISOString(), cmp.id, req.user!.id);

  const voteRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM community_votes WHERE complaint_id = ?')
    .get(cmp.id) as { cnt: number };

  if (voteRow.cnt >= 25 && cmp.priority !== 'critical') {
    db.prepare("UPDATE complaints SET priority = 'critical' WHERE id = ?").run(cmp.id);
  } else if (voteRow.cnt >= 10 && ['low', 'medium'].includes(cmp.priority)) {
    db.prepare("UPDATE complaints SET priority = 'high' WHERE id = ?").run(cmp.id);
  }

  const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
    string,
    any
  >;
  res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
});

complaintsRouter.post(
  '/:id/verify',
  requireRole('citizen'),
  (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const cmp = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(String(req.params.id)) as Record<string, any> | undefined;
    if (!cmp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (cmp.citizen_id !== req.user!.id) {
      res.status(403).json({ error: 'Unauthorized: Only the reporting citizen can verify.' });
      return;
    }
    if (cmp.status !== 'AWAITING_VERIFICATION') {
      res.status(400).json({ error: 'This complaint is not awaiting verification.' });
      return;
    }

    const result = req.body?.result;
    if (!['fixed', 'not_fixed'].includes(result)) {
      res.status(400).json({ error: 'Verification result must be fixed or not_fixed.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      'INSERT INTO verification_records (id, created_at, complaint_id, citizen_id, level, result) VALUES (?, ?, ?, ?, 2, ?)'
    ).run(`ver-${crypto.randomUUID()}`, nowIso, cmp.id, req.user!.id, result);

    if (result === 'fixed') {
      db.prepare("UPDATE complaints SET status = 'CLOSED', closed_at = ? WHERE id = ?").run(
        nowIso,
        cmp.id
      );
      db.prepare(
        'INSERT INTO complaint_updates (id, created_at, complaint_id, field_officer_id, status, note) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        `upd-${crypto.randomUUID()}`,
        nowIso,
        cmp.id,
        cmp.officer_id ?? req.user!.id,
        'CLOSED',
        'Citizen verified resolution as "Yes, fixed". Complaint closed.'
      );
      createNotification(
        db,
        cmp.citizen_id,
        cmp.id,
        'closed',
        `Complaint ${cmp.code} is now CLOSED. Thank you for verifying!`
      );
      if (cmp.officer_id) {
        createNotification(
          db,
          cmp.officer_id,
          cmp.id,
          'closed',
          `Citizen verified and closed complaint ${cmp.code}.`
        );
      }
    } else {
      db.prepare("UPDATE complaints SET status = 'REOPENED' WHERE id = ?").run(cmp.id);
      db.prepare(
        'INSERT INTO complaint_updates (id, created_at, complaint_id, field_officer_id, status, note) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        `upd-${crypto.randomUUID()}`,
        nowIso,
        cmp.id,
        cmp.officer_id ?? req.user!.id,
        'REOPENED',
        'Citizen reported "No, still exists". Complaint reopened and returned to Field Officer.'
      );
      createNotification(
        db,
        cmp.citizen_id,
        cmp.id,
        'reopened',
        `Complaint ${cmp.code} was reopened and returned to the Field Officer.`
      );
      if (cmp.officer_id) {
        createNotification(
          db,
          cmp.officer_id,
          cmp.id,
          'reopened',
          `Complaint ${cmp.code} was marked "Not Fixed" by the citizen and reopened.`
        );
      }
    }

    const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(cmp.id) as Record<
      string,
      any
    >;
    res.json({ complaint: hydrateComplaintRow(db, updated, req.user!.id) });
  }
);
