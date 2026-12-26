import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { AppBar } from '../app-bar';
import { MobileNav } from '../mobile-nav';
import { ScopePicker } from '../scope-picker';

const action = vi.hoisted(() => ({ setActiveScopeAction: vi.fn() }));
vi.mock('../../actions/set-active-scope-action', () => ({
  setActiveScopeAction: action.setActiveScopeAction,
}));
vi.mock('@/features/auth/actions/auth-actions', () => ({ signOutAction: vi.fn() }));

const pathname = vi.hoisted(() => ({ value: '/admin/panel' as string | null }));
vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
}));

const globalScope: ActiveScope = { kind: 'global' };
const sedeA: ActiveScope = { kind: 'sede', slug: 'sede-a', sedeId: 'sede-1', name: 'Sede A' };
const sedeB: ActiveScope = { kind: 'sede', slug: 'sede-b', sedeId: 'sede-2', name: 'Sede B' };
const SCOPE_ERROR = 'No se pudo cambiar el ámbito. Inténtalo de nuevo.';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('ScopePicker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    action.setActiveScopeAction.mockResolvedValue({ ok: true });
    pathname.value = '/admin/panel';
  });

  it('ofrece solo los ámbitos permitidos y envía el elegido con la ruta actual', async () => {
    render(<ScopePicker scope={globalScope} allowedScopes={[globalScope, sedeA, sedeB]} />);

    const select = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;
    expect(select).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Global' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Sede A' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Sede B' })).toBeVisible();

    fireEvent.change(select, { target: { value: 'sede-b' } });

    await waitFor(() => {
      expect(action.setActiveScopeAction).toHaveBeenCalledWith('sede-b', '/admin/panel');
    });
  });

  it('oculta el selector si solo hay un ámbito y no ofrece Global a un usuario de sede', () => {
    const { unmount } = render(<ScopePicker scope={sedeA} allowedScopes={[sedeA]} />);
    expect(screen.queryByLabelText('Ámbito activo')).toBeNull();
    unmount();

    render(<ScopePicker scope={sedeA} allowedScopes={[sedeA, sedeA]} />);
    expect(screen.queryByRole('option', { name: 'Global' })).toBeNull();
  });

  it('muestra valor optimista, aria-busy y disabled mientras la acción está pendiente', async () => {
    const pending = deferred<{ ok: true }>();
    action.setActiveScopeAction.mockReturnValueOnce(pending.promise);

    const { rerender } = render(
      <ScopePicker scope={globalScope} allowedScopes={[globalScope, sedeA]} />,
    );

    const select = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'sede-a' } });

    await waitFor(() => {
      expect(select).toHaveValue('sede-a');
      expect(select).toHaveAttribute('aria-busy', 'true');
      expect(select).toBeDisabled();
    });

    await act(async () => {
      pending.resolve({ ok: true });
    });

    await waitFor(() => {
      expect(select).toHaveAttribute('aria-busy', 'false');
      expect(select).not.toBeDisabled();
    });

    rerender(<ScopePicker scope={sedeA} allowedScopes={[globalScope, sedeA]} />);
    await waitFor(() => {
      expect(select).toHaveValue('sede-a');
    });
  });

  it('ante error de la acción hace rollback, muestra role=alert y enlaza aria-describedby/aria-invalid', async () => {
    action.setActiveScopeAction.mockResolvedValueOnce({
      ok: false,
      error: 'El ámbito solicitado no está disponible.',
    });

    render(<ScopePicker scope={sedeA} allowedScopes={[globalScope, sedeA, sedeB]} />);

    const select = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'sede-b' } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('El ámbito solicitado no está disponible.');
    expect(alert.id).not.toBe('');
    expect(select).toHaveValue('sede-a');
    expect(select).not.toBeDisabled();
    expect(select).toHaveAttribute('aria-busy', 'false');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAttribute('aria-describedby', alert.id);
  });

  it('captura un rechazo de red: rollback, alerta genérica y fin de pending', async () => {
    action.setActiveScopeAction.mockRejectedValueOnce(new Error('network down'));

    render(<ScopePicker scope={sedeA} allowedScopes={[globalScope, sedeA, sedeB]} />);

    const select = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'sede-b' } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(SCOPE_ERROR);
    expect(alert).not.toHaveTextContent('network down');
    expect(select).toHaveValue('sede-a');
    expect(select).toHaveAttribute('aria-busy', 'false');
    expect(select).not.toBeDisabled();
  });

  it('no muestra alerta cuando la acción rechaza con NEXT_REDIRECT', async () => {
    action.setActiveScopeAction.mockRejectedValueOnce(
      Object.assign(new Error('NEXT_REDIRECT'), {
        digest: 'NEXT_REDIRECT;push;/admin/panel;307;',
      }),
    );

    render(<ScopePicker scope={sedeA} allowedScopes={[globalScope, sedeA, sedeB]} />);

    const select = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: '' } });

    await waitFor(() => {
      expect(action.setActiveScopeAction).toHaveBeenCalledWith('', '/admin/panel');
      expect(select).toHaveAttribute('aria-busy', 'false');
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('en deep-link /admin/sedes/sede-a el selector parte de la sede forzada y permite elegir Global', async () => {
    pathname.value = '/admin/sedes/sede-a';
    action.setActiveScopeAction.mockRejectedValueOnce(
      Object.assign(new Error('NEXT_REDIRECT'), {
        digest: 'NEXT_REDIRECT;push;/admin/panel;307;',
      }),
    );

    render(<ScopePicker scope={globalScope} allowedScopes={[globalScope, sedeA, sedeB]} />);

    const select = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;
    expect(select).toHaveValue('sede-a');

    fireEvent.change(select, { target: { value: '' } });

    await waitFor(() => {
      expect(action.setActiveScopeAction).toHaveBeenCalledWith('', '/admin/sedes/sede-a');
    });
  });

  it('limpia la alerta y sincroniza el valor cuando las props cambian desde otra instancia', async () => {
    action.setActiveScopeAction.mockResolvedValueOnce({
      ok: false,
      error: 'El ámbito solicitado no está disponible.',
    });

    const { rerender } = render(
      <ScopePicker scope={globalScope} allowedScopes={[globalScope, sedeA]} />,
    );

    const select = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'sede-a' } });

    await screen.findByRole('alert');
    expect(select).toHaveValue('');

    rerender(<ScopePicker scope={sedeA} allowedScopes={[globalScope, sedeA]} />);

    const newSelect = screen.getByLabelText('Ámbito activo') as HTMLSelectElement;

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
      expect(newSelect).toHaveValue('sede-a');
      expect(newSelect).not.toHaveAttribute('aria-invalid', 'true');
    });
  });

  it('sincroniza AppBar, drawer y nav móvil cuando cambian las props de ámbito', async () => {
    const { rerender } = render(
      <>
        <AppBar
          churchName="Iglesia Gracia"
          logoUrl={null}
          userName="Luis Gómez"
          scope={globalScope}
          allowedScopes={[globalScope, sedeA]}
        />
        <MobileNav scope={globalScope} allowedScopes={[globalScope, sedeA]} />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de navegación' }));
    expect(screen.getByRole('dialog', { name: 'Menú de navegación' })).toBeVisible();

    let selects = screen.getAllByLabelText('Ámbito activo') as HTMLSelectElement[];
    expect(selects).toHaveLength(3);
    for (const select of selects) expect(select).toHaveValue('');

    rerender(
      <>
        <AppBar
          churchName="Iglesia Gracia"
          logoUrl={null}
          userName="Luis Gómez"
          scope={sedeA}
          allowedScopes={[globalScope, sedeA]}
        />
        <MobileNav scope={sedeA} allowedScopes={[globalScope, sedeA]} />
      </>,
    );

    await waitFor(() => {
      selects = screen.getAllByLabelText('Ámbito activo') as HTMLSelectElement[];
      expect(selects).toHaveLength(3);
      for (const select of selects) expect(select).toHaveValue('sede-a');
    });
  });
});
