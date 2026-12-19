import { prisma } from '@/lib/db/prisma-client';

export interface ChurchBrand {
  name: string;
  currency: string;
  logoKey: string | null;
  contactEmail: string;
}

export interface SedeSummary {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  pastorName: string;
  pastorEmail: string;
}

export interface AdminSummary {
  sedes: number;
  users: number;
}

export async function getChurchBrand(): Promise<ChurchBrand | null> {
  const settings = await prisma.churchSettings.findFirst({
    orderBy: { createdAt: 'asc' },
    select: { name: true, currency: true, logoKey: true, contactEmail: true },
  });
  return settings;
}

export async function getAdminSummary(): Promise<AdminSummary> {
  const [sedes, users] = await Promise.all([prisma.sede.count(), prisma.user.count()]);
  return { sedes, users };
}

export async function getSedeBySlug(slug: string): Promise<SedeSummary | null> {
  return prisma.sede.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      location: true,
      pastorName: true,
      pastorEmail: true,
    },
  });
}

export async function getFirstSedeSlug(): Promise<string | null> {
  const sede = await prisma.sede.findFirst({
    orderBy: { createdAt: 'asc' },
    select: { slug: true },
  });
  return sede?.slug ?? null;
}

export async function getSuperadminName(): Promise<string> {
  const user = await prisma.user.findFirst({
    where: { isSuperadmin: true },
    select: { name: true },
  });
  return user?.name ?? 'Administrador';
}
