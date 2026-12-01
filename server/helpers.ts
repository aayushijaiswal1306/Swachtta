import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  Complaint,
  ComplaintImage,
  ComplaintUpdate,
  EscalationRecord,
  VerificationRecord,
} from '../src/types';

export function createNotification(
  db: DatabaseSync,
  userId: string,
  complaintId: string | null,
  type: string,
  message: string
): void {
  db.prepare(
    'INSERT INTO notifications (id, created_at, user_id, complaint_id, type, message, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)'
  ).run(`notif-${crypto.randomUUID()}`, new Date().toISOString(), userId, complaintId, type, message);
}

export function hydrateComplaintRow(
  db: DatabaseSync,
  row: Record<string, any>,
  viewerId?: string
): Complaint {
  const images = db
    .prepare('SELECT * FROM complaint_images WHERE complaint_id = ? ORDER BY created_at ASC')
    .all(row.id) as unknown as ComplaintImage[];

  const updates = db
    .prepare('SELECT * FROM complaint_updates WHERE complaint_id = ? ORDER BY created_at ASC')
    .all(row.id) as unknown as ComplaintUpdate[];

  const verifications = db
    .prepare('SELECT * FROM verification_records WHERE complaint_id = ? ORDER BY created_at ASC')
    .all(row.id) as unknown as VerificationRecord[];

  const escalations = db
    .prepare('SELECT * FROM escalation_records WHERE complaint_id = ? ORDER BY escalated_at ASC')
    .all(row.id) as unknown as EscalationRecord[];

  const voteRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM community_votes WHERE complaint_id = ?')
    .get(row.id) as { cnt: number };

  let userHasVoted = false;
  if (viewerId) {
    const v = db
      .prepare('SELECT 1 FROM community_votes WHERE complaint_id = ? AND user_id = ?')
      .get(row.id, viewerId);
    userHasVoted = Boolean(v);
  }

  const citizen = db
    .prepare('SELECT name FROM profiles WHERE id = ?')
    .get(row.citizen_id) as { name: string } | undefined;

  const officer = row.officer_id
    ? (db.prepare('SELECT name FROM profiles WHERE id = ?').get(row.officer_id) as
        | { name: string }
        | undefined)
    : undefined;

  return {
    id: row.id,
    created_at: row.created_at,
    code: row.code,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    priority: row.priority,
    lat: row.lat,
    lng: row.lng,
    address: row.address,
    area: row.area,
    citizen_id: row.citizen_id,
    officer_id: row.officer_id,
    deadline: row.deadline,
    closed_at: row.closed_at,
    local_uuid: row.local_uuid,
    rejection_reason: row.rejection_reason,
    citizen_name: citizen?.name ?? 'Citizen',
    officer_name: officer?.name,
    vote_count: voteRow.cnt,
    user_has_voted: userHasVoted,
    images,
    updates,
    verifications,
    escalations,
  };
}
