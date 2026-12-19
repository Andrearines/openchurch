import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeItem, makeProject } from '../../__tests__/fixtures';
import { ProjectCard } from '../project-card';
import { ProjectDetail } from '../project-detail';
import { ProjectsEmptyState } from '../projects-empty-state';

describe('componentes públicos de proyectos', () => {
  const fourItems = [
    makeItem({ done: true }),
    makeItem({ id: 'i2' }),
    makeItem({ id: 'i3' }),
    makeItem({ id: 'i4' }),
  ];

  it('calcula 25% desde el checklist, con meta en moneda y portada con alt', () => {
    const project = makeProject({ coverKey: 'projects/a.png', checklistItems: fourItems });

    render(<ProjectCard project={project} href="/web/proyectos/proyecto-uno" currency="USD" />);

    expect(screen.getAllByText('25%').length).toBeGreaterThan(0);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByText(/Meta:.*1000 US\$/)).toBeVisible();
    expect(screen.getByAltText('Portada de Proyecto uno')).toHaveAttribute(
      'src',
      '/api/assets/projects/a.png',
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/web/proyectos/proyecto-uno');
  });

  it('muestra 0% sin ítems y 100% con todos marcados, nunca desde donaciones', () => {
    const empty = makeProject();
    const done = makeProject({
      checklistItems: fourItems.map((item) => ({ ...item, done: true })),
    });

    const first = render(<ProjectCard project={empty} href="/web/proyectos/a" currency="USD" />);
    expect(screen.getAllByText('0%').length).toBeGreaterThan(0);
    first.unmount();

    render(<ProjectCard project={done} href="/web/proyectos/b" currency="USD" />);
    expect(screen.getAllByText('100%').length).toBeGreaterThan(0);
    expect(screen.queryByText(/donac/i)).toBeNull();
  });

  it('el detalle muestra el checklist y ofrendas sin pasarela', () => {
    const project = makeProject({ checklistItems: fourItems });
    const { container } = render(
      <ProjectDetail
        project={project}
        currency="COP"
        backHref="/web/proyectos"
        offeringHref="/web/ofrendar"
      />,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Proyecto uno');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByText('Realizado')).toBeVisible();
    expect(screen.getAllByText('Pendiente')).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Ofrendar' })).toHaveAttribute(
      'href',
      '/web/ofrendar',
    );
    expect(container.textContent).not.toMatch(/stripe|paypal/i);
    expect(screen.getByText(/sin pago online/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Volver a proyectos' })).toHaveAttribute(
      'href',
      '/web/proyectos',
    );
  });

  it('estado vacío cálido', () => {
    render(<ProjectsEmptyState />);
    expect(screen.getByText(/Todavía no hay proyectos publicados/)).toBeVisible();
  });
});
