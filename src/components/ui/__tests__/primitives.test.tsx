import { render, screen } from '@testing-library/react';
import { X } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Badge } from '../badge';
import { Button } from '../button';
import { Card } from '../card';
import { EmptyState } from '../empty-state';
import { IconButton } from '../icon-button';
import { InputField } from '../input-field';
import { PageHeader } from '../page-header';
import { Progress } from '../progress';
import { SectionHeader } from '../section-header';
import { Skeleton } from '../skeleton';

describe('primitivos accesibles', () => {
  it('Button expone variantes, pending honesto y target de 44 px', () => {
    const { rerender } = render(<Button>Guardar</Button>);
    const button = screen.getByRole('button', { name: 'Guardar' });
    expect(button.className).toContain('bg-primary');
    expect(button.className).toContain('min-h-11');
    expect(button.className).toContain('pressable');
    expect(button).not.toHaveAttribute('aria-busy');

    rerender(<Button variant="danger" pending>Guardar</Button>);
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    rerender(<Button variant="secondary">Guardar</Button>);
    expect(screen.getByRole('button', { name: 'Guardar' }).className).toContain('bg-surface');

    rerender(<Button variant="ghost">Guardar</Button>);
    expect(screen.getByRole('button', { name: 'Guardar' }).className).toContain('bg-transparent');

    rerender(<Button variant="danger">Guardar</Button>);
    const danger = screen.getByRole('button', { name: 'Guardar' });
    expect(danger.className).toContain('bg-danger');
    expect(danger.className).toContain('text-on-danger');
    expect(danger.className).not.toContain('hover:text-ink');
  });

  it('IconButton exige nombre accesible y mide 44 px', () => {
    render(
      <IconButton label="Cerrar menú">
        <X size={20} strokeWidth={1.6} />
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Cerrar menú' });
    expect(button.className).toContain('h-11 w-11');
    expect(button).toHaveAttribute('title', 'Cerrar menú');
    expect(button.querySelector('svg.lucide-x')).toHaveAttribute('aria-hidden', 'true');
  });

  it('InputField asocia label, hint y error por aria-describedby', () => {
    render(
      <InputField
        label="Correo"
        name="email"
        hint="Lo usaremos para avisarte"
        error="Revisa el correo"
      />,
    );
    const input = screen.getByLabelText('Correo');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'email-hint email-error');
    expect(input.className).toContain('min-h-11');
    expect(screen.getByText('Lo usaremos para avisarte')).toHaveAttribute('id', 'email-hint');
    expect(screen.getByRole('alert')).toHaveTextContent('Revisa el correo');
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'email-error');
  });

  it('InputField sin error no inventa estado inválido', () => {
    render(<InputField label="Nombre" name="name" />);
    expect(screen.getByLabelText('Nombre')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByLabelText('Nombre')).not.toHaveAttribute('aria-describedby');
  });

  it('Card, Badge y SectionHeader usan hairlines y tokens semánticos', () => {
    const { container } = render(
      <Card>
        <Badge tone="success">Publicado</Badge>
        <SectionHeader title="Contenido" count={3} description="Tres entradas" />
      </Card>,
    );
    expect(container.firstElementChild?.className).toContain('border border-line');
    expect(screen.getByText('Publicado').className).toContain('text-ink');
    expect(screen.getByRole('heading', { name: 'Contenido' })).toBeVisible();
    expect(screen.getByText('3').className).toContain('tabular-nums');
    expect(screen.getByText('Tres entradas')).toBeVisible();
  });

  it('PageHeader ofrece h1, descripción con medida y acciones', () => {
    render(
      <PageHeader
        eyebrow="Blog"
        title="Publicaciones"
        description="Escribe y publica novedades"
        actions={<Button>Nuevo</Button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Publicaciones' })).toBeVisible();
    expect(screen.getByText('Escribe y publica novedades').className).toContain('measure');
    expect(screen.getByRole('button', { name: 'Nuevo' })).toBeVisible();
  });

  it('EmptyState propone una acción real y no fabrica datos', () => {
    render(
      <EmptyState
        title="Aún no hay entradas"
        description="Publica la primera"
        action={<Button>Crear entrada</Button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Aún no hay entradas' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Crear entrada' })).toBeVisible();
    expect(screen.queryByText(/1,250|datos de ejemplo/i)).toBeNull();
  });

  it('Skeleton es decorativo salvo que se le dé nombre', () => {
    const { rerender } = render(<Skeleton className="h-4 w-24" />);
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeNull();

    rerender(<Skeleton label="Cargando entradas" className="h-4 w-24" />);
    expect(screen.getByRole('status', { name: 'Cargando entradas' })).toBeVisible();
    expect(document.querySelector('[aria-hidden="true"]')).toBeNull();
  });

  it('Progress anuncia valor real, lo acota y no depende solo del color', () => {
    const { rerender } = render(<Progress value={42} label="Avance" />);
    const bar = screen.getByRole('progressbar', { name: 'Avance' });
    expect(bar).toHaveAttribute('aria-valuenow', '42');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(screen.getByText('42%').className).toContain('tabular-nums');

    rerender(<Progress value={180} label="Avance" />);
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('100%')).toBeVisible();

    rerender(<Progress value={-5} />);
    expect(screen.getByRole('progressbar', { name: 'Progreso' })).toHaveAttribute('aria-valuenow', '0');
  });
});
