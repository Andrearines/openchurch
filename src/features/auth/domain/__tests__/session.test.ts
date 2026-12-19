import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  generateSessionToken,
  hashSessionToken,
  isSessionActive,
  normalizeEmail,
  SESSION_TTL_MS,
  sessionExpiry,
} from '../session';

describe('sesión opaca', () => {
  it('normaliza el correo', () => {
    expect(normalizeEmail('  Admin@Gracia.ORG  ')).toBe('admin@gracia.org');
  });

  it('genera tokens aleatorios de 32 bytes en base64url', () => {
    const first = generateSessionToken();
    const second = generateSessionToken();
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('guarda SHA-256 del token, nunca el token en claro', () => {
    const token = 'token-opaco';
    expect(hashSessionToken(token)).toBe(
      createHash('sha256').update(token).digest('hex'),
    );
    expect(hashSessionToken(token)).not.toBe(token);
  });

  it('fija una validez absoluta de 30 días y comprueba la expiración', () => {
    const now = new Date('2026-12-18T12:00:00.000Z');
    const expiresAt = sessionExpiry(now);
    expect(expiresAt.getTime() - now.getTime()).toBe(SESSION_TTL_MS);
    expect(isSessionActive(expiresAt, now)).toBe(true);
    expect(isSessionActive(expiresAt, new Date(expiresAt.getTime()))).toBe(false);
    expect(isSessionActive(expiresAt, new Date(expiresAt.getTime() + 1000))).toBe(false);
  });
});
