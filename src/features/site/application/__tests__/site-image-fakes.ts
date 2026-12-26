import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import type {
  SiteImageCreateData,
  SiteImageRepository,
} from '../../data/site-image-repository';
import type { SiteImage, SiteImageSlot } from '../../domain/site-image';
import type { SiteImageDependencies } from '../upload-site-image';

export const NOW = new Date('2026-12-19T10:00:00.000Z');

export function makeImage(overrides: Partial<SiteImage> = {}): SiteImage {
  return {
    id: 'img-1',
    settingsId: 'church-1',
    sedeId: null,
    slot: 'hero',
    objectKey: 'site/abc.png',
    mime: 'image/png',
    size: 8,
    alt: 'Comunidad reunida',
    position: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

export interface FakeSiteImageRepository extends SiteImageRepository {
  rows: SiteImage[];
  settingsId: string | null;
  createCalls: SiteImageCreateData[];
  reorderCalls: { slot: SiteImageSlot; ids: readonly string[]; scope: string | null }[];
  failCreate: boolean;
  failReorder: boolean;
  failDelete: boolean;
  failFind: boolean;
}

export function makeSiteImageRepository(
  rows: SiteImage[] = [],
  settingsId: string | null = 'church-1',
): FakeSiteImageRepository {
  const state = {
    rows: [...rows],
    settingsId,
    createCalls: [] as SiteImageCreateData[],
    reorderCalls: [] as { slot: SiteImageSlot; ids: readonly string[]; scope: string | null }[],
    failCreate: false,
    failReorder: false,
    failDelete: false,
    failFind: false,
  };

  const scoped = (id: string, scope: string | null) =>
    state.rows.find((image) => image.id === id && image.sedeId === scope);

  const repository: FakeSiteImageRepository = {
    get rows() {
      return state.rows;
    },
    get settingsId() {
      return state.settingsId;
    },
    get createCalls() {
      return state.createCalls;
    },
    get reorderCalls() {
      return state.reorderCalls;
    },
    get failCreate() {
      return state.failCreate;
    },
    set failCreate(value: boolean) {
      state.failCreate = value;
    },
    get failReorder() {
      return state.failReorder;
    },
    set failReorder(value: boolean) {
      state.failReorder = value;
    },
    get failDelete() {
      return state.failDelete;
    },
    set failDelete(value: boolean) {
      state.failDelete = value;
    },
    get failFind() {
      return state.failFind;
    },
    set failFind(value: boolean) {
      state.failFind = value;
    },
    findSettingsId: async () => state.settingsId,
    list: async (scope) =>
      state.rows.filter((row) => row.sedeId === scope).map((row) => ({ ...row })),
    listBySlot: async (slot, scope) =>
      state.rows
        .filter((row) => row.slot === slot && row.sedeId === scope)
        .map((row) => ({ ...row })),
    findById: async (id) => {
      if (state.failFind) throw new Error('BD caída');
      const row = state.rows.find((image) => image.id === id);
      return row ? { ...row } : null;
    },
    create: async (data) => {
      state.createCalls.push(data);
      if (state.failCreate) throw new Error('BD caída');
      const row: SiteImage = { ...data, id: `img-${state.rows.length + 1}`, createdAt: NOW, updatedAt: NOW };
      state.rows.push(row);
      return { ...row };
    },
    updateAlt: async (id, alt, scope) => {
      if (state.failFind) throw new Error('BD caída');
      const row = scoped(id, scope);
      if (!row) return null;
      row.alt = alt;
      return { ...row };
    },
    reorder: async (slot, ids, scope) => {
      state.reorderCalls.push({ slot, ids, scope });
      if (state.failReorder) throw new Error('BD caída');
      ids.forEach((id, index) => {
        const row = state.rows.find(
          (image) => image.id === id && image.slot === slot && image.sedeId === scope,
        );
        if (row) row.position = index;
      });
    },
    delete: async (id, scope) => {
      if (state.failDelete) throw new Error('BD caída');
      const index = state.rows.findIndex(
        (image) => image.id === id && image.sedeId === scope,
      );
      if (index < 0) return null;
      const [removed] = state.rows.splice(index, 1);
      return { ...removed };
    },
  };

  return repository;
}

export function makeDependencies(
  rows: SiteImage[] = [],
  settingsId: string | null = 'church-1',
) {
  const images = makeSiteImageRepository(rows, settingsId);
  const storage = new FakeFileStorageRepository();
  const dependencies: SiteImageDependencies = { images, storage };
  return { dependencies, images, storage };
}
