import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SedeNotFound from './not-found';

describe('SedeNotFound', () => {
  it('ofrece una salida cálida y Hearth al sitio global', () => {
    render(<SedeNotFound />);

    expect(screen.getByRole('heading', { level: 1, name: 'No encontramos esta sede' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Volver al sitio global' })).toHaveAttribute(
      'href',
      '/web',
    );
  });
});
