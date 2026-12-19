import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from '../toaster';

function Controls() {
  const { showToast } = useToast();
  return (
    <div>
      <button type="button" onClick={() => showToast({ title: 'Guardado', duration: 0 })}>
        Guardar
      </button>
      <button
        type="button"
        onClick={() => showToast({ title: 'No se pudo guardar', tone: 'error', duration: 0 })}
      >
        Fallar
      </button>
    </div>
  );
}

describe('Toaster', () => {
  it('anuncia resultados en una región viva fija y no desplaza contenido', () => {
    render(
      <ToastProvider>
        <p>Contenido de la página</p>
        <Controls />
      </ToastProvider>,
    );

    const viewport = screen.getByTestId('toast-viewport');
    expect(viewport).toHaveAttribute('aria-live', 'polite');
    expect(viewport.className).toContain('fixed');
    expect(viewport.className).toContain('pointer-events-none');
    expect(screen.getByText('Contenido de la página')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(screen.getByRole('status')).toHaveTextContent('Guardado');
    expect(screen.getByRole('status').querySelector('svg.lucide-info')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Descartar aviso: Guardado' }).querySelector('svg.lucide-x')).not.toBeNull();
    expect(screen.getByText('Contenido de la página')).toBeVisible();
  });

  it('diferencia el error con rol alert y permite descartar', async () => {
    render(
      <ToastProvider>
        <Controls />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Fallar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(screen.getByRole('alert').querySelector('svg.lucide-circle-alert')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Descartar aviso: No se pudo guardar' }));

    await waitFor(() => expect(screen.queryByText('No se pudo guardar')).toBeNull());
  });

  it('no sustituye errores de campo por avisos globales', () => {
    render(
      <ToastProvider>
        <p role="alert">Revisa el correo</p>
        <Controls />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(screen.getByText('Revisa el correo')).toBeVisible();
    expect(screen.getByText('Guardado')).toBeVisible();
  });

  it('falla explícitamente si se usa fuera del provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Bare() {
      useToast();
      return null;
    }

    expect(() => render(<Bare />)).toThrow('useToast requiere un ToastProvider');
  });
});
