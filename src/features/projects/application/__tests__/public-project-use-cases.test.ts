import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicSiteRepository } from '@/features/site/data/public-site-repository';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { makeItem, makeProject, makePublicProjectRepository } from '../../__tests__/fixtures';
import { getPublicProject, getPublicProjectForSedeSlug } from '../get-public-project';
import { getPublicProjects, getPublicProjectsForSedeSlug } from '../get-public-projects';

vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(),
}));

const globalProject = makeProject({ id: 'p-global', slug: 'global', sedeId: null });
const sedeProject = makeProject({ id: 'p-sede', slug: 'de-sede', sedeId: 'sede-1' });

const sites: PublicSiteRepository = {
  findChurch: async () => null,
  findBySlug: async (slug) =>
    slug === 'templo'
      ? {
          id: 'sede-1',
          name: 'Templo',
          slug: 'templo',
          location: null,
          city: null,
          address: null,
          pastorName: 'Ana',
          pastorEmail: 'ana@gracia.org',
          logoKey: null,
          siteTitle: null,
          contactEmail: null,
          phone: null,
        }
      : null,
  listSedes: async () => [],
};

describe('getPublicProjects', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getChurchBrand).mockResolvedValue({
      name: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
      currency: 'COP',
      logoKey: null,
    });
  });

  it('global agrega todos los proyectos sin duplicar', async () => {
    const view = await getPublicProjects(null, {
      projects: makePublicProjectRepository([globalProject, sedeProject]),
      sites,
    });

    expect(view.projects.map((project) => project.slug)).toEqual(['global', 'de-sede']);
    expect(new Set(view.projects.map((project) => project.id)).size).toBe(view.projects.length);
    expect(view.currency).toBe('COP');
  });

  it('por sede devuelve solo los de esa sede', async () => {
    const view = await getPublicProjects('sede-1', {
      projects: makePublicProjectRepository([globalProject, sedeProject]),
      sites,
    });

    expect(view.projects.map((project) => project.slug)).toEqual(['de-sede']);
  });

  it('resuelve el slug de sede y da null si no existe', async () => {
    const deps = { projects: makePublicProjectRepository([sedeProject]), sites };

    await expect(getPublicProjectsForSedeSlug('templo', deps)).resolves.toMatchObject({
      sede: { slug: 'templo' },
      currency: 'COP',
      projects: [sedeProject],
    });
    await expect(getPublicProjectsForSedeSlug('inexistente', deps)).resolves.toBeNull();
  });
});

describe('getPublicProject', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getChurchBrand).mockResolvedValue({
      name: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
      currency: 'USD',
      logoKey: null,
    });
  });

  it('devuelve el detalle con checklist y moneda real', async () => {
    const project = makeProject({ checklistItems: [makeItem({ done: true })] });
    const result = await getPublicProject(project.slug, null, {
      projects: makePublicProjectRepository([project]),
      sites,
    });

    expect(result).toMatchObject({ currency: 'USD', project: { id: project.id } });
    expect(result?.project.checklistItems).toHaveLength(1);
  });

  it('rechaza slug inexistente y sede ajena', async () => {
    const deps = { projects: makePublicProjectRepository([sedeProject]), sites };

    await expect(getPublicProject('no-existe', null, deps)).resolves.toBeNull();
    await expect(getPublicProject(sedeProject.slug, 'sede-2', deps)).resolves.toBeNull();
    await expect(getPublicProjectForSedeSlug('templo', sedeProject.slug, deps)).resolves.toMatchObject({
      sede: { slug: 'templo' },
    });
    await expect(getPublicProjectForSedeSlug('inexistente', sedeProject.slug, deps)).resolves.toBeNull();
  });
});
