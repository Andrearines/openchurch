import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PasswordField } from '../password-field';

describe('PasswordField', () => {
  it('oculta la contraseña por defecto y la revela con un control con nombre accesible', () => {
    render(<PasswordField label="Contraseña" name="password" />);

    const input = screen.getByLabelText('Contraseña');
    expect(input).toHaveAttribute('type', 'password');
    const reveal = screen.getByRole('button', { name: 'Mostrar contraseña' });
    expect(reveal).toBeVisible();
    expect(reveal).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(reveal);

    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('conserva el valor al alternar la visibilidad', () => {
    render(<PasswordField label="Contraseña" name="password" />);
    const input = screen.getByLabelText('Contraseña');

    fireEvent.change(input, { target: { value: 'secreto123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));

    expect(input).toHaveValue('secreto123');
  });

  it('asocia hint y error y mantiene un objetivo de 44 px con icono', () => {
    render(
      <PasswordField
        label="Contraseña"
        name="password"
        hint="Al menos 8 caracteres."
        error="La contraseña es demasiado corta."
      />,
    );

    const input = screen.getByLabelText('Contraseña');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain('password-hint');
    expect(input.getAttribute('aria-describedby')).toContain('password-error');
    const button = screen.getByRole('button', { name: 'Mostrar contraseña' });
    expect(button.className).toContain('h-11');
    expect(button.className).toContain('w-11');
    expect(button.querySelector('svg')).not.toBeNull();
  });

  it('permite nombres accesibles distintos para el campo de confirmación', () => {
    render(
      <PasswordField
        label="Confirmar contraseña"
        name="passwordConfirm"
        revealLabel="Mostrar confirmación de contraseña"
        hideLabel="Ocultar confirmación de contraseña"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar confirmación de contraseña' }));

    expect(screen.getByLabelText('Confirmar contraseña')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ocultar confirmación de contraseña' })).toBeVisible();
  });
});
