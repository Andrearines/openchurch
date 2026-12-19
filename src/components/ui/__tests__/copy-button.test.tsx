import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyButton } from '../copy-button';

function stubClipboard(writeText: (value: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(writeText) },
  });
  return navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
}

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
});

describe('CopyButton', () => {
  it('confirma en el propio botón cuando Clipboard escribe de verdad', async () => {
    const writeText = stubClipboard(async () => undefined);

    render(<CopyButton value="1234567890" />);
    const button = screen.getByRole('button', { name: 'Copiar' });
    expect(button.className).toContain('min-h-11');
    expect(button.querySelector('svg.lucide-copy')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(button);

    expect(await screen.findByRole('button', { name: 'Copiado' })).toBeVisible();
    expect(screen.getByRole('button').querySelector('svg.lucide-check')).not.toBeNull();
    expect(writeText).toHaveBeenCalledWith('1234567890');
    expect(screen.getByRole('button')).toHaveAttribute('data-copy-state', 'copied');
    expect(screen.getByText('Copiado')).toHaveAttribute('aria-live', 'polite');
  });

  it('muestra error honesto si la escritura falla y nunca éxito falso', async () => {
    stubClipboard(async () => {
      throw new Error('permission denied');
    });

    render(<CopyButton value="cuenta" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(await screen.findByRole('button', { name: 'No se pudo copiar' })).toBeVisible();
    expect(screen.queryByText('Copiado')).toBeNull();
    expect(screen.getByRole('button')).toHaveAttribute('data-copy-state', 'error');
    expect(screen.getByRole('button').querySelector('svg.lucide-circle-alert')).not.toBeNull();
    expect(screen.getByRole('button').querySelector('svg.lucide-check')).toBeNull();
  });

  it('muestra error si la API del navegador no existe', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });

    render(<CopyButton value="cuenta" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(await screen.findByRole('button', { name: 'No se pudo copiar' })).toBeVisible();
    expect(screen.queryByText('Copiado')).toBeNull();
  });
});
