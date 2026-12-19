import { prisma } from '@/lib/db/prisma-client';
import { isSessionActive, type SessionRecord, type SessionWrite } from '../domain/session';

export interface SessionRepository {
  create(session: SessionWrite): Promise<void>;
  findActiveByHash(tokenHash: string, now?: Date): Promise<SessionRecord | null>;
  deleteByHash(tokenHash: string): Promise<void>;
  purgeExpired(now?: Date): Promise<number>;
}

export class PrismaSessionRepository implements SessionRepository {
  async create(session: SessionWrite): Promise<void> {
    await prisma.session.create({
      data: {
        token: session.tokenHash,
        userId: session.userId,
        expiresAt: session.expiresAt,
      },
    });
  }

  async findActiveByHash(tokenHash: string, now: Date = new Date()): Promise<SessionRecord | null> {
    const row = await prisma.session.findUnique({ where: { token: tokenHash } });
    if (!row || !isSessionActive(row.expiresAt, now)) return null;
    return { tokenHash: row.token, userId: row.userId, expiresAt: row.expiresAt };
  }

  async deleteByHash(tokenHash: string): Promise<void> {
    await prisma.session.deleteMany({ where: { token: tokenHash } });
  }

  async purgeExpired(now: Date = new Date()): Promise<number> {
    const result = await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
    return result.count;
  }
}
