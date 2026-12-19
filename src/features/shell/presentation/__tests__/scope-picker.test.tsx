import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { ScopePicker } from '../scope-picker';

const action = vi.hoisted(() => ({ setActiveScopeAction: vi.fn() }));
vi.mock('../../actions/set-active-scope-action', () => ({
  setActiveScopeAction: action.setActiveScopeAction,
}));

const globalScope: ActiveScope = { kind: 'global' };
const sedeA: ActiveScope = { kind: 'sede', slug: 'sede-a', sedeId: 'sede-1', name: 'Sede A' };
const sedeB: ActiveScope = { kind: 'sede', slug: 'sede-b', sedeId: 'sede-2', name: 'Sede B' };

describe('ScopePicker', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    action.setActiveScopeAction.mockResolvedValue(undefined);
  });

  it('ofrece solo los ámbitos permitidos y envía el elegido', () => {
    render(
      <ScopePicker scope={globalScope} allowedScopes={[globalScope, sedeA, sedeB]} />,
    );

    const select = screen.getByLabelText('Ámbito activo');
    expect(select).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Global' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Sede A' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Sede B' })).toBeVisible();

    fireEvent.change(select, { target: { value: 'sede-b' } });
    expect(action.setActiveScopeAction).toHaveBeenCalledWith('sede-b');
  });

  it('oculta el selector si solo hay un ámbito', () => {
    render(<ScopePicker scope={sedeA} allowedScopes={[sedeA]} />);
    expect(screen.queryByLabelText('Ámbito activo')).toBeNull();
  });

  it('al usuario de una sede solo le ofrece su sede', () => {
    render(<ScopePicker scope={sedeA} allowedScopes={[sedeA]} />);
    expect(screen.queryByRole('option', { name: 'Global' })).toBeNull();
  });
});
