import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db';
import type { UserRole, UserSession } from '../src/types/matrimonial';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
export const AUTH_COOKIE_NAME = 'aurelia_session';

export interface JwtPayload {
  userId: number;
  role: UserRole;
}

export interface AuthedRequest extends Request {
  user?: UserSession;
}

export function signSessionToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifySessionToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    if (!decoded || typeof decoded.userId !== 'number') return null;
    return decoded;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string) {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(res: Response) {
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    'Max-Age=0',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

export function verifyCsrfIfCookieAuth(req: Request, res: Response, next: NextFunction) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  if (hasBearer) return next();

  const hasCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  if (!hasCookie) return next();

  const xRequestedWith = req.headers['x-requested-with'];
  if (xRequestedWith === 'XMLHttpRequest' || xRequestedWith === 'fetch') {
    return next();
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.host === host) {
        return next();
      }
    } catch {
      // fall through
    }
  }
  return res.status(403).json({ error: 'Cross-site request check failed.' });
}

export function loadUserById(userId: number): UserSession | null {
  const row = db
    .prepare(
      `SELECT id, full_name, email, mobile, role, gender, dob, account_status, created_at
       FROM users WHERE id = ?`
    )
    .get(userId) as
    | {
        id: number;
        full_name: string;
        email: string;
        mobile: string;
        role: UserRole;
        gender: 'Bride' | 'Groom' | 'Admin';
        dob: string;
        account_status: UserSession['accountStatus'];
        created_at: string;
      }
    | undefined;

  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    mobile: row.mobile,
    role: row.role,
    gender: row.gender,
    dob: row.dob,
    accountStatus: row.account_status,
    createdAt: row.created_at,
  };
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const user = loadUserById(payload.userId);
      if (user && user.accountStatus === 'ACTIVE') {
        req.user = user;
      }
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  const user = loadUserById(payload.userId);
  if (!user) {
    return res.status(401).json({ error: 'Account not found.' });
  }
  if (user.accountStatus === 'SUSPENDED') {
    return res.status(403).json({ error: 'Account is currently suspended.' });
  }
  if (user.accountStatus === 'DELETED') {
    return res.status(403).json({ error: 'Account has been deleted.' });
  }
  req.user = user;
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Administrator privileges required.' });
    }
    next();
  });
}

// Simple in-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const entries = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (entries.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    }
    entries.push(now);
    rateBuckets.set(key, entries);
    next();
  };
}
