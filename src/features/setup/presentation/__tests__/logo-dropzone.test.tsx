import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LogoDropzone } from '../logo-dropzone';

function png(name = 'logo.png'): File {
  return new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });
}

describe('LogoDropzone', () => {
  it('ofrece el selector con formatos compatibles y muestra nombre y vista previa', () => {
    const onFile = vi.fn(() => null);
    render(
      <LogoDropzone
        value={{ file: png(), name: 'marca.png', preview: 'blob:logo' }}
        onFile={onFile}
        onClear={() => {}}
      />,
    );

    const input = document.getElementById('logo') as HTMLInputElement;
    expect(input.getAttribute('accept')).toBe('image/png,image/jpeg,image/webp');
    expect(input).toHaveAccessibleName('Logo (recomendado)');
    expect(screen.getByText('marca.png')).toBeVisible();

    fireEvent.change(input, { target: { files: [png('otra.png')] } });
    expect(onFile).toHaveBeenCalledWith(expect.objectContaining({ name: 'otra.png' }));
  });

  it('acepta un archivo arrastrado y evita la apertura por defecto', () => {
    const onFile = vi.fn(() => null);
    render(<LogoDropzone value={null} onFile={onFile} onClear={() => {}} />);

    const input = document.getElementById('logo') as HTMLInputElement;
    const dataTransfer = { files: [png('arrastrado.png')] };
    fireEvent.dragEnter(input, { dataTransfer });
    fireEvent.dragOver(input, { dataTransfer });
    fireEvent.drop(input, { dataTransfer });

    expect(onFile).toHaveBeenCalledWith(expect.objectContaining({ name: 'arrastrado.png' }));
  });

  it('conserva el rechazo y limpia el selector cuando el archivo es inválido', () => {
    const rejection = 'Formato no admitido. Usa PNG, JPEG o WebP.';
    const onFile = vi.fn(() => rejection);
    render(
      <LogoDropzone value={null} error={rejection} onFile={onFile} onClear={() => {}} />,
    );

    const input = document.getElementById('logo') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'logo.svg', { type: 'image/svg+xml' })] },
    });

    expect(onFile).toHaveBeenCalled();
    expect(input.value).toBe('');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(rejection);
  });

  it('ofrece un botón accesible para quitar el logo', () => {
    const onClear = vi.fn();
    render(
      <LogoDropzone
        value={{ file: png(), name: 'marca.png', preview: 'blob:logo' }}
        onFile={() => null}
        onClear={onClear}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Quitar logo' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
