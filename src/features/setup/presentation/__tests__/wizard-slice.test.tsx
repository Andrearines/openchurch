import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SetupWizard } from '../setup-wizard';
import { stepVariants } from '../wizard-step';

const action = vi.hoisted(() => ({ setupAction: vi.fn() }));

vi.mock('../../actions/setup-action', () => ({ setupAction: action.setupAction }));

const HEADINGS = [
  'Tu comunidad, en un solo lugar',
  'Tu iglesia',
  'Primera sede',
  'Pastor de la sede',
  'Usuario administrador',
  'Todo listo',
] as const;

const createObjectURL = vi.fn();
const revokeObjectURL = vi.fn();

async function goNext(heading: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeVisible());
}

async function goBack(heading: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeVisible());
}

describe('SetupWizard · slice de instalación', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    createObjectURL.mockReturnValue('blob:logo');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
  });

  it('serializa todos los campos y el logo aunque solo esté montado el paso activo', async () => {
    const capture: { formData: FormData | null } = { formData: null };
    action.setupAction.mockImplementation(async (_previous: unknown, formData: FormData) => {
      capture.formData = formData;
      return { errors: {}, message: null };
    });
    render(createElement(SetupWizard));

    await goNext(HEADINGS[1]);
    fireEvent.change(screen.getByLabelText('Nombre de la iglesia'), {
      target: { value: 'Iglesia Persistente' },
    });
    fireEvent.change(screen.getByLabelText('Correo de contacto'), {
      target: { value: 'hola@persistente.org' },
    });
    fireEvent.change(document.getElementById('logo') as HTMLInputElement, {
      target: { files: [new File([new Uint8Array([1, 2, 3])], 'marca.png', { type: 'image/png' })] },
    });
    expect(createObjectURL).toHaveBeenCalledTimes(1);

    await goBack(HEADINGS[0]);
    await goNext(HEADINGS[1]);
    expect(screen.getByLabelText('Nombre de la iglesia')).toHaveValue('Iglesia Persistente');
    expect(screen.getByText('marca.png')).toBeVisible();
    expect(screen.queryByLabelText('Nombre de la sede')).toBeNull();

    for (const heading of HEADINGS.slice(2)) await goNext(heading);
    fireEvent.click(screen.getByRole('button', { name: 'Instalar OpenChurch' }));
    await waitFor(() => expect(capture.formData).not.toBeNull());

    expect(capture.formData?.get('churchName')).toBe('Iglesia Persistente');
    expect(capture.formData?.get('contactEmail')).toBe('hola@persistente.org');
    expect(capture.formData?.get('sedeName')).toBe('');
    expect(capture.formData?.get('adminPassword')).toBe('');
    expect(capture.formData?.get('logo')).toBeInstanceOf(File);
    expect((capture.formData?.get('logo') as File).name).toBe('marca.png');
  });

  it('vuelve al primer error, enlaza los campos y conserva los valores', async () => {
    action.setupAction.mockResolvedValue({
      errors: {
        churchName: 'Escribe el nombre de tu iglesia.',
        adminEmail: 'Escribe un correo válido para tu usuario.',
      },
      message: 'Revisa los campos señalados.',
    });
    render(createElement(SetupWizard));

    await goNext(HEADINGS[1]);
    fireEvent.change(screen.getByLabelText('Nombre de la iglesia'), {
      target: { value: 'Mi Iglesia' },
    });
    for (const heading of HEADINGS.slice(2)) await goNext(heading);
    fireEvent.click(screen.getByRole('button', { name: 'Instalar OpenChurch' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Tu iglesia' })).toBeVisible(),
    );
    expect(screen.getByLabelText('Nombre de la iglesia')).toHaveValue('Mi Iglesia');

    const summary = screen.getByRole('alert', { name: /Revisa estos campos/ });
    const links = within(summary).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('href', '#churchName');
    expect(links[0]).toHaveTextContent(/paso 2/);
    expect(links[1]).toHaveAttribute('href', '#adminEmail');
    expect(links[1]).toHaveTextContent(/paso 5/);

    fireEvent.click(links[1]);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Usuario administrador' })).toBeVisible(),
    );
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Tu correo')));
  });

  it('lleva el foco al encabezado al avanzar y retroceder', async () => {
    render(createElement(SetupWizard));

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Tu iglesia' })),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { name: 'Tu comunidad, en un solo lugar' }),
      ),
    );
  });

  it('usa dirección coherente y elimina el desplazamiento con reduced motion', () => {
    const normal = stepVariants(false);
    const reduced = stepVariants(true);

    expect(normal.enter(1)).toEqual({ opacity: 0, x: 24 });
    expect(normal.enter(-1)).toEqual({ opacity: 0, x: -24 });
    expect(normal.exit(1)).toEqual({ opacity: 0, x: -24 });
    expect(normal.exit(-1)).toEqual({ opacity: 0, x: 24 });
    expect(reduced.enter(1)).toEqual({ opacity: 0, x: 0 });
    expect(reduced.exit(-1)).toEqual({ opacity: 0, x: 0 });

    const source = readFileSync('src/features/setup/presentation/setup-wizard.tsx', 'utf8');
    expect(source).toContain('mode="wait"');
    expect(source).toContain('custom={direction}');
  });

  it('distingue completado, actual y pendiente con texto y aria-current', async () => {
    render(createElement(SetupWizard));

    let items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(6);
    expect(items[0]).toHaveAttribute('data-state', 'Actual');
    expect(items[0]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveTextContent('Actual');
    expect(items[1]).toHaveAttribute('data-state', 'Pendiente');
    expect(items[1]).toHaveTextContent('Pendiente');

    await goNext(HEADINGS[1]);

    items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveAttribute('data-state', 'Completado');
    expect(items[0]).toHaveTextContent('Completado');
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(items[1]).toHaveAttribute('data-state', 'Actual');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[5]).toHaveTextContent('Pendiente');
  });

  it('revoca las object URLs al sustituir o retirar el logo', async () => {
    render(createElement(SetupWizard));
    await goNext(HEADINGS[1]);
    const input = document.getElementById('logo') as HTMLInputElement;

    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'a.png', { type: 'image/png' })] },
    });
    expect(createObjectURL).toHaveBeenCalledTimes(1);

    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'b.svg', { type: 'image/svg+xml' })] },
    });
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:logo');

    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'c.png', { type: 'image/png' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Quitar logo' }));
    expect(revokeObjectURL).toHaveBeenCalledTimes(2);
  });
});
