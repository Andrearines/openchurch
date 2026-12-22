import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { countForFilter, FilterBar } from '../filter-bar';

describe('FilterBar', () => {
  it('renderiza filtros como pills con estado activo accesible y conta resultados', () => {
    const onChange = vi.fn();
    render(
      <FilterBar
        items={[
          { value: '', label: 'Todas', count: 12 },
          { value: 'pending', label: 'Pendientes', count: 3 },
          { value: 'confirmed', label: 'Confirmadas', count: 9 },
        ]}
        selectedValue="pending"
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('navigation', { name: 'Filtros' })).toBeVisible();
    const pending = screen.getByText('Pendientes').closest('a');
    expect(pending).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('12')).toBeVisible();
    fireEvent.click(screen.getByText('Confirmadas').closest('a')!);
    expect(onChange).toHaveBeenCalledWith('confirmed');
  });

  it('oculta la zona de filtros cuando no hay ítems', () => {
    render(<FilterBar items={[]} />);
    expect(screen.queryByRole('navigation')).not.toBeNull();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('renderiza búsqueda con label accesible, icono decorativo y target de entrada', () => {
    const onChange = vi.fn();
    render(
      <FilterBar
        search={{
          label: 'Buscar artículos',
          value: '',
          onChange,
          placeholder: 'Buscar por título',
        }}
      />,
    );

    const input = screen.getByLabelText('Buscar artículos');
    expect(input).toHaveAttribute('placeholder', 'Buscar por título');
    expect(input.className).toContain('min-h-11');
    expect(input.parentElement?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    fireEvent.change(input, { target: { value: 'predica' } });
    expect(onChange).toHaveBeenCalledWith('predica');
  });

  it('calcula conteos distintos por opción sobre el dataset completo y targets ≥44 px con foco visible', () => {
    const donations = [
      { status: 'pending' },
      { status: 'pending' },
      { status: 'confirmed' },
      { status: 'confirmed' },
      { status: 'confirmed' },
    ];
    const items = [
      { value: '', label: 'Todas', count: countForFilter(donations, '', (row, value) => row.status === value) },
      { value: 'pending', label: 'Pendientes', count: countForFilter(donations, 'pending', (row, value) => row.status === value) },
      { value: 'confirmed', label: 'Confirmadas', count: countForFilter(donations, 'confirmed', (row, value) => row.status === value) },
    ];
    render(<FilterBar items={items} selectedValue="pending" onChange={vi.fn()} />);

    expect(screen.getByText('Todas')).toHaveTextContent('5');
    expect(screen.getByText('Pendientes')).toHaveTextContent('2');
    expect(screen.getByText('Confirmadas')).toHaveTextContent('3');
    for (const link of screen.getAllByRole('link')) {
      expect(link.className).toContain('min-h-11');
      expect(link.className).toContain('focus-visible:ring-2');
      expect(link.className).toContain('focus-visible:ring-primary');
    }
  });
});
