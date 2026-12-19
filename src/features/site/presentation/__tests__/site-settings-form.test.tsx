import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { settingsFixture } from '../../__tests__/fixtures';
import { SiteSettingsForm } from '../site-settings-form';

const action = vi.hoisted(() => ({ updateSiteSettingsAction: vi.fn() }));

vi.mock('../../actions/site-settings-action', () => ({
  updateSiteSettingsAction: action.updateSiteSettingsAction,
  INITIAL_SETTINGS_STATE: { error: null, success: null },
}));

describe('SiteSettingsForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    action.updateSiteSettingsAction.mockResolvedValue({ error: null, success: null });
  });

  it('precarga los valores reales y muestra el logo actual', () => {
    render(<SiteSettingsForm settings={settingsFixture} />);

    expect(screen.getByLabelText('Nombre de la iglesia')).toHaveValue('Iglesia Gracia');
    expect(screen.getByLabelText('Correo de contacto')).toHaveValue('hola@gracia.org');
    expect(screen.getByLabelText('Moneda')).toHaveValue('USD');
    expect(screen.getByAltText('Logo actual')).toHaveAttribute(
      'src',
      '/api/assets/logos/antiguo.png',
    );
    expect(screen.queryByText(/crear cuenta|registro/i)).toBeNull();
  });

  it('muestra errores en línea sin ocultar el formulario', async () => {
    action.updateSiteSettingsAction.mockResolvedValue({
      error: 'El logo no puede superar 2 MB.',
      success: null,
    });
    render(<SiteSettingsForm settings={settingsFixture} />);

    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('2 MB');
    expect(screen.getByLabelText('Nombre de la iglesia')).toBeVisible();
  });
});
