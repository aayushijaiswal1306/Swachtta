import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getDb } from '../db';
import type { Profile, UserRole } from '../../src/types';

const JWT_SECRET = process.env.JWT_SECRET || 'swachtta_dev_jwt_secret_change_in_prod';

export interface AuthenticatedRequest extends Request {
  user?: Profile;
}

export function signToken(profile: Profile): string {
  return jwt.sign({ sub: profile.id, role: profile.role }, JWT_SECRET, { expiresIn: '7d' });
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const token = header.slice(7);
      const decoded = jwt.verify(token, JWT_SECRET) as { sub: string };
      const db = getDb();
      const row = db
        .prepare('SELECT id, created_at, name, email, phone, role FROM profiles WHERE id = ?')
        .get(decoded.sub) as Profile | undefined;
      if (row) req.user = row;
    } catch {
      // Invalid token treated as anonymous
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    next();
  });
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    requireAuth(req, res, () => {
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ error: 'Forbidden: insufficient role permissions' });
        return;
      }
      next();
    });
  };
}
