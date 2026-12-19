import { prisma } from '@/lib/db/prisma-client';
import type { PublicSede, PublicSite } from '../domain/public-site';

type PublicChurch = Omit<PublicSite, 'sedes'>;

export interface PublicSiteRepository {
  findChurch(): Promise<PublicChurch | null>;
  findBySlug(slug: string): Promise<PublicSede | null>;
  listSedes(): Promise<PublicSede[]>;
}

const churchSelect = {
  name: true,
  contactEmail: true,
  phone: true,
  currency: true,
  timezone: true,
  logoKey: true,
} as const;

const sedeSelect = {
  id: true,
  name: true,
  slug: true,
  location: true,
  city: true,
  address: true,
  pastorName: true,
  pastorEmail: true,
  logoKey: true,
} as const;

export class PrismaPublicSiteRepository implements PublicSiteRepository {
  async findChurch(): Promise<PublicChurch | null> {
    return prisma.churchSettings.findFirst({
      orderBy: { createdAt: 'asc' },
      select: churchSelect,
    });
  }

  async findBySlug(slug: string): Promise<PublicSede | null> {
    return prisma.sede.findUnique({ where: { slug }, select: sedeSelect });
  }

  async listSedes(): Promise<PublicSede[]> {
    return prisma.sede.findMany({ orderBy: { createdAt: 'asc' }, select: sedeSelect });
  }
}
