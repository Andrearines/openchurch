import { prisma } from '@/lib/db/prisma-client';
import {
  scopeUserFilter,
  type PanelAdmin,
  type PanelChurchIdentity,
  type PanelDonationAmount,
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
  countPosts(scope: PanelScope): Promise<number>;
  countSermons(scope: PanelScope): Promise<number>;
  countEvents(scope: PanelScope): Promise<number>;
  countProjects(scope: PanelScope): Promise<number>;
  listConfirmedDonations(scope: PanelScope): Promise<PanelDonationAmount[]>;
  findAdmins(scope: PanelScope): Promise<PanelAdmin[]>;
}

function contentSedeFilter(scope: PanelScope): { sedeId: string | null } {
  return scope.kind === 'global' ? { sedeId: null } : { sedeId: scope.sedeId };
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

  async countPosts(scope: PanelScope): Promise<number> {
    return prisma.post.count({ where: contentSedeFilter(scope) });
  }

  async countSermons(scope: PanelScope): Promise<number> {
    return prisma.sermon.count({ where: contentSedeFilter(scope) });
  }

  async countEvents(scope: PanelScope): Promise<number> {
    return prisma.event.count({
      where:
        scope.kind === 'global'
          ? { sedes: { none: {} } }
          : { sedes: { some: { id: scope.sedeId } } },
    });
  }

  async countProjects(scope: PanelScope): Promise<number> {
    return prisma.project.count({ where: contentSedeFilter(scope) });
  }

  async listConfirmedDonations(scope: PanelScope): Promise<PanelDonationAmount[]> {
    return prisma.donation.findMany({
      where:
        scope.kind === 'global'
          ? { status: 'confirmed' }
          : { status: 'confirmed', sedeId: scope.sedeId },
      select: { amount: true, confirmedAt: true },
    });
  }

  async findAdmins(scope: PanelScope): Promise<PanelAdmin[]> {
    return prisma.user.findMany({
      where: scopeUserFilter(scope),
      select: { id: true, name: true, email: true, role: true, isSuperadmin: true },
      orderBy: { createdAt: 'asc' },
    });
  }
}
