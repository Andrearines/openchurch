import type { ActionScope } from '@/features/auth/domain/permission-matrix';
import { prisma } from '@/lib/db/prisma-client';
import type {
  Invitation,
  InvitationCreate,
  InvitationRole,
  InvitationStatus,
} from '../domain/invitation';

export interface AcceptedUser {
  id: string;
  name: string;
  email: string;
  role: InvitationRole;
  isSuperadmin: boolean;
  sedeId: string | null;
}

export interface AcceptWithUserInput {
  invitationId: string;
  acceptedAt: Date;
  user: {
    email: string;
    name: string;
    passwordHash: string;
    role: InvitationRole;
    sedeId: string;
  };
}

export interface InvitationRepository {
  create(data: InvitationCreate): Promise<Invitation>;
  findPendingByEmail(email: string, now: Date): Promise<Invitation | null>;
  findByTokenHash(tokenHash: string): Promise<Invitation | null>;
  findById(id: string): Promise<Invitation | null>;
  list(scope: ActionScope): Promise<Invitation[]>;
  acceptWithUser(input: AcceptWithUserInput): Promise<AcceptedUser | null>;
  delete(id: string, sedeId: string): Promise<boolean>;
}

interface InvitationRow {
  id: string;
  tokenHash: string;
  email: string;
  name: string;
  sedeId: string;
  role: string;
  status: string;
  expiresAt: Date;
  createdAt: Date;
  acceptedAt: Date | null;
  sede?: { name: string } | null;
}

function toInvitation(row: InvitationRow): Invitation {
  return {
    id: row.id,
    tokenHash: row.tokenHash,
    email: row.email,
    name: row.name,
    sedeId: row.sedeId,
    role: row.role as InvitationRole,
    status: row.status as InvitationStatus,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    acceptedAt: row.acceptedAt,
    sedeName: row.sede?.name,
  };
}

const includeSede = { sede: { select: { name: true } } } as const;

export class PrismaInvitationRepository implements InvitationRepository {
  async create(data: InvitationCreate): Promise<Invitation> {
    const row = await prisma.invitation.create({
      data: {
        tokenHash: data.tokenHash,
        email: data.email,
        name: data.name,
        sedeId: data.sedeId,
        role: data.role,
        expiresAt: data.expiresAt,
      },
      include: includeSede,
    });
    return toInvitation(row);
  }

  async findPendingByEmail(email: string, now: Date): Promise<Invitation | null> {
    const row = await prisma.invitation.findFirst({
      where: { email, status: 'pending', expiresAt: { gt: now } },
      include: includeSede,
    });
    return row ? toInvitation(row) : null;
  }

  async findByTokenHash(tokenHash: string): Promise<Invitation | null> {
    const row = await prisma.invitation.findUnique({
      where: { tokenHash },
      include: includeSede,
    });
    return row ? toInvitation(row) : null;
  }

  async findById(id: string): Promise<Invitation | null> {
    const row = await prisma.invitation.findUnique({
      where: { id },
      include: includeSede,
    });
    return row ? toInvitation(row) : null;
  }

  async delete(id: string, sedeId: string): Promise<boolean> {
    const result = await prisma.invitation.deleteMany({ where: { id, sedeId } });
    return result.count === 1;
  }

  async list(scope: ActionScope): Promise<Invitation[]> {
    const rows = await prisma.invitation.findMany({
      where: scope === null ? undefined : { sedeId: scope },
      orderBy: { createdAt: 'desc' },
      include: includeSede,
    });
    return rows.map(toInvitation);
  }

  async acceptWithUser(input: AcceptWithUserInput): Promise<AcceptedUser | null> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.invitation.updateMany({
        where: {
          id: input.invitationId,
          status: 'pending',
          expiresAt: { gt: input.acceptedAt },
        },
        data: { status: 'accepted', acceptedAt: input.acceptedAt },
      });
      if (updated.count !== 1) return null;

      const user = await tx.user.create({
        data: input.user,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isSuperadmin: true,
          sedeId: true,
        },
      });
      return { ...user, role: user.role as InvitationRole };
    });
  }
}
