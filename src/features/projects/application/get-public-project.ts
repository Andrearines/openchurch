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

export async function getPublicProject(
  slug: string,
  scope: string | null,
  dependencies: Dependencies = defaultDependencies,
): Promise<{ project: PublicProject; currency: string } | null> {
  const project = await dependencies.projects.findBySlug(slug, scope);
  if (!project) return null;

  const church = await getChurchBrand();
  return { project, currency: church?.currency ?? 'USD' };
}

export async function getPublicProjectForSedeSlug(
  sedeSlug: string,
  projectSlug: string,
  dependencies: Dependencies = defaultDependencies,
): Promise<{ sede: PublicSede; project: PublicProject; currency: string } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  const result = await getPublicProject(projectSlug, sede.id, dependencies);
  if (!result) return null;

  return { sede, ...result };
}
