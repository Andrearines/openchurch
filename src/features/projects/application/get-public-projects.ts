import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { PrismaPublicSiteRepository, type PublicSiteRepository } from '@/features/site/data/public-site-repository';
import type { PublicSede } from '@/features/site/domain/public-site';
import {
  PrismaPublicProjectRepository,
  type PublicProject,
  type PublicProjectRepository,
} from '../data/public-project-repository';

interface Dependencies {
  projects: PublicProjectRepository;
  sites: PublicSiteRepository;
}

const defaultDependencies: Dependencies = {
  projects: new PrismaPublicProjectRepository(),
  sites: new PrismaPublicSiteRepository(),
};

export async function getPublicProjects(
  scope: string | null,
  dependencies: Dependencies = defaultDependencies,
): Promise<{ projects: PublicProject[]; currency: string }> {
  const [projects, church] = await Promise.all([
    dependencies.projects.list(scope),
    getChurchBrand(),
  ]);

  return { projects, currency: church?.currency ?? 'USD' };
}

export async function getPublicProjectsForSedeSlug(
  sedeSlug: string,
  dependencies: Dependencies = defaultDependencies,
): Promise<{ sede: PublicSede; projects: PublicProject[]; currency: string } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  const view = await getPublicProjects(sede.id, dependencies);
  return { sede, ...view };
}
