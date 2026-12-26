import type { SedeInput } from '../application/create-sede';
import type { SedeRepository } from '../data/sede-repository';
import type { Sede, SedeWriteData } from '../domain/sede';

export function makeSede(overrides: Partial<Sede> = {}): Sede {
  return {
    id: 'sede-1',
    name: 'Templo Principal',
    slug: 'templo-principal',
    location: 'Bogotá',
    city: 'Bogotá',
    address: 'Calle 1 # 2-3',
    pastorName: 'Ana Pérez',
    pastorEmail: 'pastor@gracia.org',
    logoKey: null,
    logoMime: null,
    logoSize: null,
    isMain: true,
    ...overrides,
  };
}

export function makeRepository(
  initial: Sede[] = [],
  options: { blocked?: Iterable<string> } = {},
) {
  const rows: Sede[] = initial.map((row) => ({ ...row }));
  const blocked = new Set(options.blocked ?? []);
  const repo: SedeRepository = {
    list: async () => rows.map((row) => ({ ...row })),
    findBySlug: async (slug) => rows.find((row) => row.slug === slug) ?? null,
    findById: async (id) => rows.find((row) => row.id === id) ?? null,
    create: async (data: SedeWriteData) => {
      const row: Sede = { ...data, id: `sede-${rows.length + 1}` };
      rows.push(row);
      return { ...row };
    },
    update: async (id, data) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index < 0) throw new Error('Sede no encontrada');
      rows[index] = { ...rows[index], ...data };
      return { ...rows[index] };
    },
    clearMain: async () => {
      rows.forEach((row) => {
        row.isMain = false;
      });
    },
    deleteEligible: async (id) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index < 0) return 'notfound';
      if (blocked.has(id)) return 'hasDependencies';
      const [removed] = rows.splice(index, 1);
      if (removed.isMain && rows.length > 0) {
        rows[0].isMain = true;
      }
      return 'deleted';
    },
    transaction: async (callback) => {
      const snapshot = rows.map((row) => ({ ...row }));
      try {
        return await callback(repo);
      } catch (error) {
        rows.length = 0;
        rows.push(...snapshot);
        throw error;
      }
    },
  };
  return { rows, repo, blocked };
}

export function makeLogo(mime = 'image/png', size = 1024) {
  return {
    fileName: 'logo.png',
    mime,
    size,
    bytes: new Uint8Array(size),
  };
}

export function sedeInput(overrides: Partial<SedeInput> = {}): SedeInput {
  return {
    name: 'Sede Norte',
    slug: 'Sede Norte!',
    location: 'Medellín',
    city: 'Medellín',
    address: '',
    pastorName: 'David Ruiz',
    pastorEmail: 'david@gracia.org',
    isMain: false,
    ...overrides,
  };
}
