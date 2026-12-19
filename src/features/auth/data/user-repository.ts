import { prisma } from '@/lib/db/prisma-client';
import type { SessionUser } from '../domain/session';

export interface UserRecord extends SessionUser {
  passwordHash: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
}

const select = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
  role: true,
  isSuperadmin: true,
  sedeId: true,
} as const;

export class PrismaUserRepository implements UserRepository {
  async findByEmail(email: string): Promise<UserRecord | null> {
    return prisma.user.findUnique({ where: { email }, select });
  }

  async findById(id: string): Promise<UserRecord | null> {
    return prisma.user.findUnique({ where: { id }, select });
  }
}
