import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  list: vi.fn(),
  church: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('REDIRECT_LOGIN');
  }),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope:
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('@/features/events/data/event-repository', () => ({
  PrismaEventRepository: class {
    list = state.list;
  },
}));
vi.mock('@/features/site/data/public-site-repository', () => ({
  PrismaPublicSiteRepository: class {
    findChurch = state.church;
  },
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [{ id: 'sede-1', name: 'Sede A' }];
  },
}));
vi.mock('@/features/events/presentation/events-calendar', () => ({
  EventsCalendar: ({
    canManage,
    view,
    anchorDate,
    timezone,
  }: {
    canManage: boolean;
    view: string;
    anchorDate: Date;
    timezone: string;
  }) => (
    <div>
      {`Calendario editable=${canManage} vista=${view} ancla=${anchorDate.toISOString()} zona=${timezone}`}
    </div>
  ),
}));

import AdminEventosPage from './page';

function params(query: Record<string, string> = {}) {
  return { searchParams: Promise.resolve(query) };
}

describe('AdminEventosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    state.list.mockResolvedValue([]);
    state.church.mockResolvedValue({ timezone: 'UTC' });
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminEventosPage(params())).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('lista eventos del ámbito y ventana mensual ampliada con la zona de la iglesia', async () => {
    state.user = superadmin;

    render(await AdminEventosPage(params({ month: '2026-12' })));

    expect(state.church).toHaveBeenCalledTimes(1);
    expect(state.list).toHaveBeenCalledTimes(1);
    expect(state.list.mock.calls[0][0]).toBeNull();
    expect(state.list.mock.calls[0][1]).toEqual(new Date('2026-11-29T00:00:00.000Z'));
    expect(state.list.mock.calls[0][2]).toEqual(new Date('2027-01-12T00:00:00.000Z'));
    expect(
      screen.getByText('Calendario editable=true vista=mes ancla=2026-12-01T00:00:00.000Z zona=UTC'),
    ).toBeVisible();
  });

  it('un editor de sede ve su ámbito', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';

    render(await AdminEventosPage(params({ month: '2026-12' })));

    expect(state.list.mock.calls[0][0]).toBe('sede-1');
    expect(screen.getByText(/Calendario editable=true/)).toBeVisible();
  });

  it('interpreta view y date, consulta la semana ampliada y usa la zona horaria real', async () => {
    state.user = superadmin;
    state.church.mockResolvedValue({ timezone: 'America/Bogota' });

    render(
      await AdminEventosPage(
        params({ view: 'semana', date: '2026-12-20' }),
      ),
    );

    expect(state.list.mock.calls[0][1]).toEqual(new Date('2026-12-13T00:00:00.000Z'));
    expect(state.list.mock.calls[0][2]).toEqual(new Date('2026-12-22T00:00:00.000Z'));
    expect(
      screen.getByText(
        'Calendario editable=true vista=semana ancla=2026-12-20T00:00:00.000Z zona=America/Bogota',
      ),
    ).toBeVisible();
  });

  it('cae a vista mes ante un view inválido y conserva la compatibilidad con month', async () => {
    state.user = superadmin;

    render(
      await AdminEventosPage(params({ view: 'trimestral', month: '2026-12' })),
    );

    expect(
      screen.getByText('Calendario editable=true vista=mes ancla=2026-12-01T00:00:00.000Z zona=UTC'),
    ).toBeVisible();
    expect(state.list.mock.calls[0][1]).toEqual(new Date('2026-11-29T00:00:00.000Z'));
  });
});
