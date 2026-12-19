import { slugify } from '@/features/setup/domain/install-input';

export interface ProjectChecklistItem {
  id: string;
  label: string;
  done: boolean;
  doneById: string | null;
  doneAt: Date | null;
  order: number;
  projectId: string;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  description: string;
  goalAmount: number;
  targetDate: Date | null;
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  sedeId: string | null;
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
  checklistItems: ProjectChecklistItem[];
}

export interface ProjectInput {
  title: string;
  slug: string;
  description: string;
  goalAmount: string;
  targetDate: string;
}

export function projectCoverUrl(project: Pick<Project, 'coverKey'>): string | null {
  return project.coverKey ? `/api/assets/${project.coverKey}` : null;
}

export function formatGoal(amount: number, currency: string): string {
  return new Intl.NumberFormat('es', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function validateProjectInput(
  input: ProjectInput,
): { fields: Omit<ProjectInput, 'goalAmount' | 'targetDate'> & { goalAmount: number; targetDate: Date | null } } | { error: string } {
  const fields = {
    title: input.title.trim(),
    slug: slugify(input.slug || input.title).toLowerCase(),
    description: input.description.trim(),
    goalAmount: Number(input.goalAmount),
    targetDate: input.targetDate ? new Date(input.targetDate) : null,
  };

  if (!fields.title) return { error: 'Escribe el título del proyecto.' };
  if (!fields.slug) return { error: 'El identificador no es válido.' };
  if (!Number.isFinite(fields.goalAmount) || fields.goalAmount <= 0) {
    return { error: 'Escribe una meta válida.' };
  }
  if (fields.targetDate && Number.isNaN(fields.targetDate.getTime())) {
    return { error: 'La fecha objetivo no es válida.' };
  }

  return { fields };
}
