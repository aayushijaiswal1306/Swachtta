import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { DEMO_PROFILES, INITIAL_COMPLAINTS, INITIAL_NOTIFICATIONS } from '../src/data/seedData';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath =
    process.env.SWACHTTA_DB_PATH ||
    path.resolve(process.cwd(), 'server', 'data', 'swachtta.db');

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  seedIfEmpty(db);

  dbInstance = db;
  return db;
}

export function resetTestDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS code_sequence (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      next_val INTEGER NOT NULL DEFAULT 1012
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'municipal_officer', 'field_officer'))
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SUBMITTED',
      priority TEXT NOT NULL DEFAULT 'medium',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      address TEXT NOT NULL,
      area TEXT NOT NULL DEFAULT 'Central Ward',
      citizen_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      officer_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      deadline TEXT,
      closed_at TEXT,
      local_uuid TEXT UNIQUE,
      rejection_reason TEXT
    );

    CREATE TABLE IF NOT EXISTS complaint_images (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('report', 'before', 'after')),
      uploaded_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_votes (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      UNIQUE (complaint_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS officer_assignments (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      field_officer_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      assigned_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      priority TEXT NOT NULL,
      deadline TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaint_updates (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      field_officer_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      complaint_id TEXT REFERENCES complaints(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS verification_records (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      citizen_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      level INTEGER NOT NULL CHECK (level IN (1, 2)),
      result TEXT NOT NULL CHECK (result IN ('fixed', 'not_fixed'))
    );

    CREATE TABLE IF NOT EXISTS complaint_drafts (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      payload TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_sync',
      local_uuid TEXT NOT NULL,
      UNIQUE (user_id, local_uuid)
    );

    CREATE TABLE IF NOT EXISTS escalation_records (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      escalated_at TEXT NOT NULL,
      reason TEXT NOT NULL,
      escalated_to TEXT REFERENCES profiles(id) ON DELETE SET NULL
    );

    CREATE VIEW IF NOT EXISTS v_area_complaint_totals AS
    SELECT
      area,
      COUNT(*) AS total_complaints,
      SUM(CASE WHEN status = 'CLOSED' THEN 1 ELSE 0 END) AS closed_complaints,
      SUM(CASE WHEN status NOT IN ('CLOSED', 'REJECTED') THEN 1 ELSE 0 END) AS active_complaints,
      SUM(CASE WHEN deadline IS NOT NULL AND deadline < datetime('now') AND status NOT IN ('CLOSED', 'REJECTED', 'AWAITING_VERIFICATION') THEN 1 ELSE 0 END) AS overdue_complaints
    FROM complaints
    GROUP BY area
    ORDER BY total_complaints DESC;

    CREATE VIEW IF NOT EXISTS v_category_complaint_totals AS
    SELECT
      category,
      COUNT(*) AS total_complaints,
      SUM(CASE WHEN status = 'CLOSED' THEN 1 ELSE 0 END) AS closed_complaints,
      ROUND(AVG((julianday(COALESCE(closed_at, datetime('now'))) - julianday(created_at)) * 24.0), 1) AS avg_hours
    FROM complaints
    GROUP BY category
    ORDER BY total_complaints DESC;

    CREATE VIEW IF NOT EXISTS v_monthly_complaint_totals AS
    SELECT
      substr(created_at, 1, 7) AS month,
      COUNT(*) AS submitted,
      SUM(CASE WHEN status = 'CLOSED' THEN 1 ELSE 0 END) AS resolved,
      SUM(CASE WHEN status = 'REOPENED' THEN 1 ELSE 0 END) AS reopened
    FROM complaints
    GROUP BY substr(created_at, 1, 7)
    ORDER BY month ASC;

    CREATE VIEW IF NOT EXISTS v_status_tallies AS
    SELECT status, COUNT(*) AS count
    FROM complaints
    GROUP BY status;

    CREATE VIEW IF NOT EXISTS v_recurring_problems AS
    SELECT
      ROUND(lat, 3) AS grid_lat,
      ROUND(lng, 3) AS grid_lng,
      area,
      category,
      COUNT(*) AS occurrence_count,
      MAX(created_at) AS last_reported_at,
      GROUP_CONCAT(code, ',') AS complaint_codes
    FROM complaints
    GROUP BY ROUND(lat, 3), ROUND(lng, 3), area, category
    HAVING COUNT(*) >= 2
    ORDER BY occurrence_count DESC, last_reported_at DESC;
  `);
}

function seedIfEmpty(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM profiles').get() as { cnt: number };
  if (row.cnt > 0) return;

  db.prepare('INSERT OR IGNORE INTO code_sequence (id, next_val) VALUES (1, 1012)').run();

  const defaultHash = bcrypt.hashSync('password123', 8);
  const insertProfile = db.prepare(
    'INSERT INTO profiles (id, created_at, name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  for (const p of DEMO_PROFILES) {
    insertProfile.run(p.id, p.created_at, p.name, p.email, p.phone ?? null, defaultHash, p.role);
  }

  const insertComplaint = db.prepare(`
    INSERT INTO complaints (
      id, created_at, code, title, description, category, status, priority,
      lat, lng, address, area, citizen_id, officer_id, deadline, closed_at, local_uuid, rejection_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertImage = db.prepare(
    'INSERT INTO complaint_images (id, created_at, complaint_id, url, type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertUpdate = db.prepare(
    'INSERT INTO complaint_updates (id, created_at, complaint_id, field_officer_id, status, note) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertVerification = db.prepare(
    'INSERT INTO verification_records (id, created_at, complaint_id, citizen_id, level, result) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertVote = db.prepare(
    'INSERT INTO community_votes (id, created_at, complaint_id, user_id) VALUES (?, ?, ?, ?)'
  );

  for (const c of INITIAL_COMPLAINTS) {
    insertComplaint.run(
      c.id,
      c.created_at,
      c.code,
      c.title,
      c.description,
      c.category,
      c.status,
      c.priority,
      c.lat,
      c.lng,
      c.address,
      c.area,
      c.citizen_id,
      c.officer_id ?? null,
      c.deadline ?? null,
      c.closed_at ?? null,
      c.local_uuid ?? null,
      c.rejection_reason ?? null
    );

    for (const img of c.images) {
      insertImage.run(img.id, img.created_at, c.id, img.url, img.type, img.uploaded_by);
    }
    for (const upd of c.updates) {
      insertUpdate.run(upd.id, upd.created_at, c.id, upd.field_officer_id, upd.status, upd.note);
    }
    for (const ver of c.verifications) {
      insertVerification.run(ver.id, ver.created_at, c.id, ver.citizen_id, ver.level, ver.result);
    }
    if (c.user_has_voted) {
      insertVote.run(`vote-seed-${c.id}`, c.created_at, c.id, 'user-citizen-1');
    }
  }

  const insertNotif = db.prepare(
    'INSERT INTO notifications (id, created_at, user_id, complaint_id, type, message, is_read) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const n of INITIAL_NOTIFICATIONS) {
    insertNotif.run(n.id, n.created_at, n.user_id, n.complaint_id ?? null, n.type, n.message, n.is_read ? 1 : 0);
  }
}

export function generateNextComplaintCode(db: DatabaseSync): string {
  const row = db.prepare('SELECT next_val FROM code_sequence WHERE id = 1').get() as { next_val: number };
  const val = row.next_val;
  db.prepare('UPDATE code_sequence SET next_val = ? WHERE id = 1').run(val + 1);
  return `SW-${String(val).padStart(4, '0')}`;
}
