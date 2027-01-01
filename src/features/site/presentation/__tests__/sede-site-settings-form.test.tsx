import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SedeSiteSettingsForm } from '../sede-site-settings-form';

const action = vi.hoisted(() => ({ updateSiteSettingsAction: vi.fn() }));

vi.mock('../../actions/site-settings-action', () => ({
  updateSiteSettingsAction: action.updateSiteSettingsAction,
}));

const settings = {
  sedeId: 'sede-1',
  siteTitle: 'Comunidad del Norte',
  contactEmail: 'norte@gracia.org',
  phone: '+57 300 999 9999',
};

describe('SedeSiteSettingsForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    action.updateSiteSettingsAction.mockResolvedValue({ error: null, success: null });
  });

  it('precarga los textos propios y explica el respaldo de cada campo', () => {
    render(<SedeSiteSettingsForm settings={settings} sedeName="Templo Principal" />);

    expect(screen.getByLabelText('Nombre visible del sitio (opcional)')).toHaveValue(
      'Comunidad del Norte',
    );
    expect(screen.getByLabelText('Correo de contacto (opcional)')).toHaveValue('norte@gracia.org');
    expect(screen.getByLabelText('Teléfono (opcional)')).toHaveValue('+57 300 999 9999');
    expect(screen.getByText(/usaremos «Templo Principal»/)).toBeVisible();
    expect(screen.getByText(/se muestra el correo global/)).toBeVisible();
    expect(screen.getByText(/se muestra el teléfono global/)).toBeVisible();
  });

  it('no ofrece logo, moneda ni zona horaria en sede', () => {
    const { container } = render(
      <SedeSiteSettingsForm settings={settings} sedeName="Templo Principal" />,
    );

    expect(container.querySelector('input[name="logo"]')).toBeNull();
    expect(screen.queryByLabelText(/Logo/i)).toBeNull();
    expect(screen.queryByLabelText(/Moneda/i)).toBeNull();
    expect(screen.queryByLabelText(/Zona horaria/i)).toBeNull();
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });

  it('muestra vacío cuando la sede no tiene textos propios', () => {
    render(
      <SedeSiteSettingsForm
        settings={{ sedeId: 'sede-1', siteTitle: null, contactEmail: null, phone: null }}
        sedeName="Templo Principal"
      />,
    );

    expect(screen.getByLabelText('Nombre visible del sitio (opcional)')).toHaveValue('');
    expect(screen.getByLabelText('Correo de contacto (opcional)')).toHaveValue('');
    expect(screen.getByLabelText('Teléfono (opcional)')).toHaveValue('');
  });

  it('envía name, contactEmail y phone a la acción compartida', async () => {
    render(<SedeSiteSettingsForm settings={settings} sedeName="Templo Principal" />);

    fireEvent.change(screen.getByLabelText('Nombre visible del sitio (opcional)'), {
      target: { value: 'Nuevo Nombre' },
    });
    fireEvent.change(screen.getByLabelText('Correo de contacto (opcional)'), {
      target: { value: 'nuevo@gracia.org' },
    });
    fireEvent.change(screen.getByLabelText('Teléfono (opcional)'), {
      target: { value: '' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    expect(action.updateSiteSettingsAction).toHaveBeenCalledTimes(1);
    const formData = action.updateSiteSettingsAction.mock.calls[0][1] as FormData;
    expect(formData.get('name')).toBe('Nuevo Nombre');
    expect(formData.get('contactEmail')).toBe('nuevo@gracia.org');
    expect(formData.get('phone')).toBe('');
    expect(formData.get('logo')).toBeNull();
    expect(formData.get('currency')).toBeNull();
    expect(formData.get('timezone')).toBeNull();
  });

  it('muestra errores en línea sin ocultar el formulario', async () => {
    action.updateSiteSettingsAction.mockResolvedValue({
      error: 'Escribe un correo de contacto válido.',
      success: null,
    });
    render(<SedeSiteSettingsForm settings={settings} sedeName="Templo Principal" />);
    fireEvent.change(screen.getByLabelText('Nombre visible del sitio (opcional)'), {
      target: { value: 'Nombre conservado' },
    });

    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('correo de contacto válido');
    expect(screen.getByLabelText('Nombre visible del sitio (opcional)')).toHaveValue(
      'Nombre conservado',
    );
  });
});
