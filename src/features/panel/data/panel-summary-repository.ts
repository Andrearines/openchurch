import { prisma } from '@/lib/db/prisma-client';
import {
  scopeUserFilter,
  type PanelAdmin,
  type PanelChurchIdentity,
  type PanelSedeIdentity,
  type PanelScope,
} from '../domain/panel-summary';

export interface PanelSummaryRepository {
  findChurchSettings(): Promise<PanelChurchIdentity | null>;
  findSedeBySlug(slug: string): Promise<PanelSedeIdentity | null>;
  findSedeById(sedeId: string): Promise<PanelSedeIdentity | null>;
  listSedes(scope?: PanelScope): Promise<PanelSedeIdentity[]>;
  countSedes(): Promise<number>;
  countUsers(scope: PanelScope): Promise<number>;
  findAdmins(scope: PanelScope): Promise<PanelAdmin[]>;
}

const sedeSelect = {
  id: true,
  name: true,
  slug: true,
  location: true,
  city: true,
  address: true,
  pastorName: true,
  pastorEmail: true,
} as const;

export class PrismaPanelSummaryRepository implements PanelSummaryRepository {
  async findChurchSettings(): Promise<PanelChurchIdentity | null> {
    return prisma.churchSettings.findFirst({
      orderBy: { createdAt: 'asc' },
      select: {
        name: true,
        currency: true,
        timezone: true,
        contactEmail: true,
        phone: true,
        logoKey: true,
      },
    });
  }

  async findSedeBySlug(slug: string): Promise<PanelSedeIdentity | null> {
    return prisma.sede.findUnique({ where: { slug }, select: sedeSelect });
  }

  async findSedeById(sedeId: string): Promise<PanelSedeIdentity | null> {
    return prisma.sede.findUnique({ where: { id: sedeId }, select: sedeSelect });
  }

  async listSedes(scope: PanelScope = { kind: 'global' }): Promise<PanelSedeIdentity[]> {
    return prisma.sede.findMany({
      where: scope.kind === 'global' ? undefined : { id: scope.sedeId },
      orderBy: { createdAt: 'asc' },
      select: sedeSelect,
    });
  }

  async countSedes(): Promise<number> {
    return prisma.sede.count();
  }

  async countUsers(scope: PanelScope): Promise<number> {
    return prisma.user.count({ where: scopeUserFilter(scope) });
  }

  async findAdmins(scope: PanelScope): Promise<PanelAdmin[]> {
    return prisma.user.findMany({
      where: scopeUserFilter(scope),
      select: { id: true, name: true, email: true, role: true, isSuperadmin: true },
      orderBy: { createdAt: 'asc' },
    });
  }
}
