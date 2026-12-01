import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db';
import { requireAuth, signToken, type AuthenticatedRequest } from '../middleware/auth';
import type { Profile, UserRole } from '../../src/types';

export const authRouter = Router();

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ profile: req.user });
});

authRouter.get('/field-officers', requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT id, created_at, name, email, phone, role FROM profiles WHERE role = 'field_officer'")
    .all() as unknown as Profile[];
  res.json({ officers: rows });
});

authRouter.post('/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT * FROM profiles WHERE lower(email) = lower(?)')
    .get(String(email).trim()) as (Profile & { password_hash: string }) | undefined;

  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const profile: Profile = {
    id: row.id,
    created_at: row.created_at,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
  };
  res.json({ token: signToken(profile), profile });
});

authRouter.post('/demo-login', (req, res) => {
  const { role } = (req.body ?? {}) as { role?: UserRole };
  if (!role || !['citizen', 'municipal_officer', 'field_officer'].includes(role)) {
    res.status(400).json({ error: 'Valid role is required.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT id, created_at, name, email, phone, role FROM profiles WHERE role = ? LIMIT 1')
    .get(role) as Profile | undefined;

  if (!row) {
    res.status(404).json({ error: `No account found for role ${role}` });
    return;
  }

  res.json({ token: signToken(row), profile: row });
});

authRouter.post('/register', (req, res) => {
  const { name, email, password, phone } = req.body ?? {};
  if (!name || !email || !password || String(password).length < 6) {
    res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
    return;
  }

  const db = getDb();
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db
    .prepare('SELECT id FROM profiles WHERE lower(email) = ?')
    .get(normalizedEmail);

  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  // Security: self-registration ALWAYS creates a 'citizen' role
  const profile: Profile = {
    id: `user-citizen-${crypto.randomUUID()}`,
    created_at: new Date().toISOString(),
    name: String(name).trim(),
    email: normalizedEmail,
    phone: phone ? String(phone).trim() : null,
    role: 'citizen',
  };
  const passwordHash = bcrypt.hashSync(String(password), 8);

  db.prepare(
    'INSERT INTO profiles (id, created_at, name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    profile.id,
    profile.created_at,
    profile.name,
    profile.email,
    profile.phone ?? null,
    passwordHash,
    'citizen'
  );

  res.status(201).json({ token: signToken(profile), profile });
});
