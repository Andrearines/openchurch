import { createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'openchurch_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type AuthRole = 'SUPERADMIN' | 'ADMIN' | 'PASTOR' | 'VIEWER';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  isSuperadmin: boolean;
  sedeId: string | null;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
}

export type SessionWrite = SessionRecord;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + SESSION_TTL_MS);
}

export function isSessionActive(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() > now.getTime();
}
