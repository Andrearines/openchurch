import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '../button';
import { FormSection } from '../form-section';

describe('FormSection', () => {
  it('envuelve el formulario en tarjeta con sección y acciones', () => {
    render(
      <FormSection
        title="Nueva cuenta bancaria"
        description="Los datos se publican solo en la sede seleccionada."
        count={2}
      >
        <Button type="submit">Guardar cuenta</Button>
      </FormSection>,
    );

    expect(screen.getByRole('heading', { name: 'Nueva cuenta bancaria' })).toBeVisible();
    expect(screen.getByText('Los datos se publican solo en la sede seleccionada.')).toBeVisible();
    expect(screen.getByText('2').className).toContain('tabular-nums');
    expect(screen.getByRole('button', { name: 'Guardar cuenta' })).toBeVisible();
    const card = screen.getByRole('button', { name: 'Guardar cuenta' }).closest('.border.border-line.bg-surface');
    expect(card).not.toBeNull();
  });

  it('acepta secciones sin descripción ni conteo', () => {
    render(
      <FormSection title="Perfil">
        <Button>Actualizar</Button>
      </FormSection>,
    );
    expect(screen.getByRole('heading', { name: 'Perfil' })).toBeVisible();
    expect(screen.queryByText(/datos/i)).toBeNull();
  });
});
