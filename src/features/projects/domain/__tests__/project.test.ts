import { describe, expect, it } from 'vitest';
import { projectInput } from '../../__tests__/fixtures';
import { formatGoal, projectCoverUrl, validateProjectInput } from '../project';

describe('dominio de proyectos', () => {
  it('normaliza slug y valida meta y fecha', () => {
    expect(validateProjectInput(projectInput)).toMatchObject({
      fields: { slug: 'nuevo-proyecto', goalAmount: 5000, targetDate: null },
    });
    expect(validateProjectInput({ ...projectInput, goalAmount: '0' })).toMatchObject({
      error: /meta válida/,
    });
    expect(validateProjectInput({ ...projectInput, targetDate: 'no-fecha' })).toMatchObject({
      error: /fecha objetivo/,
    });
  });

  it('muestra la meta en la moneda configurada', () => {
    expect(formatGoal(5000, 'USD')).toMatch(/5000.*US\$/);
    expect(projectCoverUrl({ coverKey: 'projects/a.png' })).toBe('/api/assets/projects/a.png');
    expect(projectCoverUrl({ coverKey: null })).toBeNull();
  });
});
