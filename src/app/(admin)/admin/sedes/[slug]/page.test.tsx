import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSummary, sedeFixture } from '@/features/panel/__tests__/fixtures';
import type { ActiveScope } from '@/features/shell/domain/active-scope';

const state = vi.hoisted(() => ({
  resolution: { scope: { kind: 'global' } as ActiveScope, error: null as 'forbidden' | null },
}));

const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));
const summaryUseCase = vi.hoisted(() => ({ getPanelSummaryForActiveScope: vi.fn() }));
const resolver = vi.hoisted(() => ({ resolveScopeFromRequest: vi.fn() }));

vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));
vi.mock('@/features/panel/application/get-panel-summary', () => ({
  getPanelSummaryForActiveScope: summaryUseCase.getPanelSummaryForActiveScope,
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: resolver.resolveScopeFromRequest,
}));

import AdminSedePage from './page';

function params(slug: string): { params: Promise<{ slug: string }> } {
  return { params: Promise.resolve({ slug }) };
}

describe('AdminSedePage con ámbito', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.resolution = { scope: { kind: 'global' }, error: null };
    navigation.notFound.mockImplementation(() => {
      throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    });
    resolver.resolveScopeFromRequest.mockImplementation(async () => ({
      scope: state.resolution.scope,
      allowed: [state.resolution.scope],
      error: state.resolution.error,
    }));
  });

  it('mantiene notFound() para un slug inexistente o no permitido', async () => {
    state.resolution.error = 'forbidden';

    await expect(AdminSedePage(params('otra-sede'))).rejects.toThrow(/404/);
    expect(resolver.resolveScopeFromRequest).toHaveBeenCalledWith('otra-sede');
    expect(navigation.notFound).toHaveBeenCalledTimes(1);
  });

  it('muestra el panel de la sede autorizada por el deep-link', async () => {
    state.resolution.scope = {
      kind: 'sede',
      slug: sedeFixture.slug,
      sedeId: sedeFixture.id,
      name: sedeFixture.name,
    };
    summaryUseCase.getPanelSummaryForActiveScope.mockResolvedValue(
      makeSummary({ scope: { kind: 'sede', sedeId: sedeFixture.id } }),
    );

    render(await AdminSedePage(params(sedeFixture.slug)));

    expect(
      screen.getByRole('heading', { level: 1, name: `Panel de ${sedeFixture.name}` }),
    ).toBeVisible();
    expect(summaryUseCase.getPanelSummaryForActiveScope).toHaveBeenCalledWith(state.resolution.scope);
  });
});
