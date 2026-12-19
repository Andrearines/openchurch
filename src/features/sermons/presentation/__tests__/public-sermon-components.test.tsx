import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makePublishedSermon } from '../../__tests__/fixtures';
import { SermonCard } from '../sermon-card';
import { SermonDetail } from '../sermon-detail';
import { SermonsEmptyState } from '../sermons-empty-state';

describe('componentes públicos de prédicas', () => {
  it('la tarjeta enlaza al detalle con portada, pastor y pasaje', () => {
    render(
      <SermonCard
        sermon={makePublishedSermon({ coverKey: 'sermons/portada.png' })}
        href="/web/predicas/predica-publicada"
      />,
    );

    expect(screen.getByRole('link')).toHaveAttribute('href', '/web/predicas/predica-publicada');
    expect(screen.getByAltText('Portada de Prédica publicada')).toHaveAttribute(
      'src',
      '/api/assets/sermons/portada.png',
    );
    expect(screen.getByText(/Ana Pérez · Juan 3:16/)).toBeVisible();
    expect(screen.getByText('18 de diciembre de 2026')).toBeVisible();
  });

  it('el detalle reproduce con controls y preload=none sin descargar el audio', () => {
    const { container } = render(
      <SermonDetail
        sermon={makePublishedSermon({ body: 'Primer párrafo.\n\n<script>alert(1)</script>' })}
        backHref="/web/predicas"
      />,
    );

    const audio = container.querySelector('audio');
    expect(audio).toHaveAttribute('src', '/api/assets/sermons/audio.mp3');
    expect(audio).toHaveAttribute('controls');
    expect(audio).toHaveAttribute('preload', 'none');
    expect(screen.getByText('<script>alert(1)</script>')).toBeVisible();
    expect(container.querySelector('script')).toBeNull();
    expect(screen.getByRole('link', { name: 'Volver a las prédicas' })).toHaveAttribute(
      'href',
      '/web/predicas',
    );
  });

  it('el estado vacío es cálido', () => {
    render(<SermonsEmptyState />);
    expect(screen.getByText(/Todavía no hay prédicas publicadas/)).toBeVisible();
  });
});
