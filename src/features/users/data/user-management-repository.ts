import type { ActionScope } from '@/features/auth/domain/permission-matrix';
import type { SessionUser } from '@/features/auth/domain/session';
import { prisma } from '@/lib/db/prisma-client';

export type AssignableRole = Exclude<SessionUser['role'], 'SUPERADMIN'>;

export type DeleteUserOutcome = 'deleted' | 'notfound' | 'protected' | 'hasHistory';

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: SessionUser['role'];
  isSuperadmin: boolean;
  sedeId: string | null;
  sedeName: string | null;
}

export interface UserManagementRepository {
  listForScope(scope: ActionScope): Promise<ManagedUser[]>;
  findById(id: string): Promise<ManagedUser | null>;
  updateRole(id: string, role: AssignableRole): Promise<void>;
  deleteEligible(id: string): Promise<DeleteUserOutcome>;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: SessionUser['role'];
  isSuperadmin: boolean;
  sedeId: string | null;
  sede?: { name: string } | null;
}

function toManagedUser(row: UserRow): ManagedUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isSuperadmin: row.isSuperadmin,
    sedeId: row.sedeId,
    sedeName: row.sede?.name ?? null,
  };
}

const select = {
  id: true,
  name: true,
  email: true,
  role: true,
  isSuperadmin: true,
  sedeId: true,
  sede: { select: { name: true } },
} as const;

export class PrismaUserManagementRepository implements UserManagementRepository {
  async listForScope(scope: ActionScope): Promise<ManagedUser[]> {
    const rows = await prisma.user.findMany({
      where: scope === null ? undefined : { sedeId: scope },
      select,
      orderBy: [{ isSuperadmin: 'desc' }, { name: 'asc' }],
    });
    return rows.map(toManagedUser);
  }

  async findById(id: string): Promise<ManagedUser | null> {
    const row = await prisma.user.findUnique({ where: { id }, select });
    return row ? toManagedUser(row) : null;
  }

  async updateRole(id: string, role: AssignableRole): Promise<void> {
    const result = await prisma.user.updateMany({
      where: { id, isSuperadmin: false },
      data: { role },
    });
    if (result.count !== 1) throw new Error('No se puede modificar el superadministrador.');
  }

  async deleteEligible(id: string): Promise<DeleteUserOutcome> {
    return prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id },
        select: { id: true, isSuperadmin: true },
      });
      if (!target) return 'notfound';
      if (target.isSuperadmin) return 'protected';

      const posts = await tx.post.count({ where: { authorId: id } });
      const sermons = await tx.sermon.count({ where: { authorId: id } });
      const events = await tx.event.count({ where: { authorId: id } });
      const projects = await tx.project.count({ where: { authorId: id } });
      const checklistItems = await tx.projectChecklistItem.count({ where: { doneById: id } });
      const confirmedDonations = await tx.donation.count({ where: { confirmedById: id } });
      if (posts + sermons + events + projects + checklistItems + confirmedDonations > 0) {
        return 'hasHistory';
      }

      const deleted = await tx.user.deleteMany({ where: { id, isSuperadmin: false } });
      if (deleted.count !== 1) return 'notfound';
      await tx.session.deleteMany({ where: { userId: id } });
      return 'deleted';
    });
  }
}
