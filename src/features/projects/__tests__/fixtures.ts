import type { ChecklistItemRepository } from '../data/checklist-item-repository';
import type { PublicProjectRepository } from '../data/public-project-repository';
import type { ProjectRepository, ProjectWriteData } from '../data/project-repository';
import type { Project, ProjectChecklistItem } from '../domain/project';

export const NOW = new Date('2026-12-18T12:00:00.000Z');

export function makeItem(overrides: Partial<ProjectChecklistItem> = {}): ProjectChecklistItem {
  return {
    id: 'item-1',
    label: 'Primera tarea',
    done: false,
    doneById: null,
    doneAt: null,
    order: 0,
    projectId: 'project-1',
    ...overrides,
  };
}

export function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'project-1',
    slug: 'proyecto-uno',
    title: 'Proyecto uno',
    description: 'Descripción del proyecto',
    goalAmount: 1000,
    targetDate: null,
    coverKey: null,
    coverMime: null,
    coverSize: null,
    sedeId: 'sede-1',
    authorId: 'user-1',
    createdAt: NOW,
    updatedAt: NOW,
    checklistItems: [],
    ...overrides,
  };
}

export function makeProjectRepository(initial: Project[] = []) {
  const rows: Project[] = initial.map((project) => ({ ...project }));
  const repository: ProjectRepository = {
    list: async (scope) => rows.filter((project) => project.sedeId === scope),
    findById: async (id) => rows.find((project) => project.id === id) ?? null,
    findBySlug: async (slug, scope) =>
      rows.find((project) => project.slug === slug && project.sedeId === scope) ?? null,
    create: async (data: ProjectWriteData) => {
      const project: Project = {
        ...data,
        id: `project-${rows.length + 1}`,
        checklistItems: [],
        createdAt: NOW,
        updatedAt: NOW,
      };
      rows.push(project);
      return { ...project };
    },
    update: async (id, data) => {
      const index = rows.findIndex((project) => project.id === id);
      if (index < 0) return null;
      rows[index] = { ...rows[index], ...data };
      return { ...rows[index] };
    },
    delete: async (id, scope) => {
      const index = rows.findIndex((project) => project.id === id && project.sedeId === scope);
      if (index < 0) return null;
      const [removed] = rows.splice(index, 1);
      return { ...removed };
    },
  };
  return { rows, repository };
}

export function makeChecklistRepository(initial: ProjectChecklistItem[] = []) {
  const rows: ProjectChecklistItem[] = initial.map((item) => ({ ...item }));
  const repository: ChecklistItemRepository = {
    list: async (projectId) => rows.filter((item) => item.projectId === projectId),
    findById: async (id) => rows.find((item) => item.id === id) ?? null,
    create: async (projectId, label, order) => {
      const item = makeItem({
        id: `item-${rows.length + 1}`,
        projectId,
        label,
        order,
      });
      rows.push(item);
      return { ...item };
    },
    update: async (id, label, order) => {
      const item = rows.find((row) => row.id === id);
      if (!item) return null;
      item.label = label;
      item.order = order;
      return { ...item };
    },
    toggle: async (id, done, doneById, doneAt) => {
      const item = rows.find((row) => row.id === id);
      if (!item) return null;
      item.done = done;
      item.doneById = done ? doneById : null;
      item.doneAt = done ? doneAt : null;
      return { ...item };
    },
  };
  return { rows, repository };
}

export function makePublicProjectRepository(projects: Project[] = []) {
  const repository: PublicProjectRepository = {
    list: async (scope) =>
      projects.filter((project) => scope === null || project.sedeId === scope),
    findBySlug: async (slug, scope) =>
      projects.find(
        (project) => project.slug === slug && (scope === null || project.sedeId === scope),
      ) ?? null,
  };
  return repository;
}

export const projectInput = {
  title: 'Nuevo proyecto',
  slug: 'Nuevo Proyecto!',
  description: 'Descripción del proyecto',
  goalAmount: '5000',
  targetDate: '',
};

export function cover(mime = 'image/png', size = 1024) {
  return { fileName: 'cover.png', mime, size, bytes: new Uint8Array(size) };
}
