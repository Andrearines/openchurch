import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSummary } from '@/features/panel/__tests__/fixtures';
import type { ActiveScope } from '@/features/shell/domain/active-scope';

const navigation = vi.hoisted(() => ({ redirect: vi.fn() }));
const summaryUseCase = vi.hoisted(() => ({ getPanelSummaryForActiveScope: vi.fn() }));
const scope = vi.hoisted(() => ({ scope: { kind: 'global' } as ActiveScope }));

vi.mock('next/navigation', () => ({ redirect: navigation.redirect }));
vi.mock('@/features/panel/application/get-panel-summary', () => ({
  getPanelSummaryForActiveScope: summaryUseCase.getPanelSummaryForActiveScope,
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope: scope.scope,
    allowed: [scope.scope],
    error: null,
  })),
}));

import AdminPanelPage from './page';

describe('AdminPanelPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    scope.scope = { kind: 'global' };
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_SETUP');
    });
  });

  it('compone el panel global a partir del caso de uso', async () => {
    summaryUseCase.getPanelSummaryForActiveScope.mockResolvedValue(makeSummary());

    render(await AdminPanelPage());

    expect(summaryUseCase.getPanelSummaryForActiveScope).toHaveBeenCalledWith({ kind: 'global' });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Panel de Iglesia Gracia' }),
    ).toBeVisible();
  });

  it('compone el panel de la sede activa', async () => {
    scope.scope = { kind: 'sede', slug: 'templo', sedeId: 'sede-1', name: 'Templo' };
    summaryUseCase.getPanelSummaryForActiveScope.mockResolvedValue(
      makeSummary({ scope: { kind: 'sede', sedeId: 'sede-1' } }),
    );

    render(await AdminPanelPage());

    expect(summaryUseCase.getPanelSummaryForActiveScope).toHaveBeenCalledWith(scope.scope);
  });

  it('redirige a /setup cuando todavía no hay configuración de iglesia', async () => {
    summaryUseCase.getPanelSummaryForActiveScope.mockResolvedValue(null);

    await expect(AdminPanelPage()).rejects.toThrow('REDIRECT_SETUP');
    expect(navigation.redirect).toHaveBeenCalledWith('/setup');
  });
});
