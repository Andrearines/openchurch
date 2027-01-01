import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@/lib/upload-limits';
import { settingsFixture } from '../../__tests__/fixtures';
import { SiteSettingsForm } from '../site-settings-form';

const action = vi.hoisted(() => ({ updateSiteSettingsAction: vi.fn() }));

vi.mock('../../actions/site-settings-action', () => ({
  updateSiteSettingsAction: action.updateSiteSettingsAction,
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
      error: 'La imagen no puede superar 5 MB.',
      success: null,
    });
    render(<SiteSettingsForm settings={settingsFixture} />);

    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('5 MB');
    expect(screen.getByLabelText('Nombre de la iglesia')).toBeVisible();
  });
});

describe('SiteSettingsForm · validación y conservación', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    action.updateSiteSettingsAction.mockResolvedValue({ error: null, success: null });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:logo-global'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('rechaza en línea un logo mayor a 5 MB antes de enviar', () => {
    render(<SiteSettingsForm settings={settingsFixture} />);
    fireEvent.change(screen.getByLabelText('Nombre de la iglesia'), {
      target: { value: 'Nombre conservado' },
    });
    const input = document.getElementById('logo') as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [
          new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'grande.png', { type: 'image/png' }),
        ],
      },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent('La imagen no puede superar 5 MB.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(action.updateSiteSettingsAction).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nombre de la iglesia')).toHaveValue('Nombre conservado');
  });

  it('conserva los campos y la vista previa del logo cuando la acción devuelve error', async () => {
    action.updateSiteSettingsAction.mockResolvedValue({
      error: 'No se pudo guardar la configuración.',
      success: null,
    });
    render(<SiteSettingsForm settings={settingsFixture} />);
    fireEvent.change(screen.getByLabelText('Nombre de la iglesia'), {
      target: { value: 'Nombre conservado' },
    });
    const input = document.getElementById('logo') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'ok.png', { type: 'image/png' })] },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo guardar la configuración.',
    );
    await waitFor(() => expect(action.updateSiteSettingsAction).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Nombre de la iglesia')).toHaveValue('Nombre conservado');
    expect(screen.getByAltText('Vista previa del logo')).toHaveAttribute(
      'src',
      'blob:logo-global',
    );
  });
});
