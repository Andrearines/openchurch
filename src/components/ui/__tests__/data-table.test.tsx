import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Edit } from 'lucide-react';
import { DataTable } from '../data-table';

interface Row {
  id: string;
  title: string;
  status: string;
  amount: number;
  [key: string]: unknown;
}

const makeRow = (overrides: Partial<Row> = {}): Row => ({
  id: 'row-1',
  title: 'Título de ejemplo',
  status: 'Publicado',
  amount: 100,
  ...overrides,
});

const columns = [
  { header: 'Título', accessorKey: 'title' },
  { header: 'Estado', accessorKey: 'status' },
  { header: 'Monto', accessorKey: 'amount', className: 'tabular-nums' },
];

describe('DataTable', () => {
  it('renderiza tabla semántica con cabeceras, filas y acciones con icono + label', () => {
    const onEdit = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={[makeRow(), makeRow({ id: 'row-2', title: 'Otro' })]}
        rowActions={[
          { label: 'Editar', icon: Edit, onAction: onEdit },
        ]}
      />,
    );

    expect(screen.getByRole('table')).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Título' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Estado' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Monto' })).toBeVisible();
    expect(screen.getByText('Título de ejemplo')).toBeVisible();
    expect(screen.getByText('Otro')).toBeVisible();
    expect(screen.getAllByText('100')).toHaveLength(2);
    const editButtons = screen.getAllByRole('button', { name: 'Editar' });
    expect(editButtons).toHaveLength(2);
    expect(editButtons[0]).toHaveAttribute('title', 'Editar');
    fireEvent.click(editButtons[0]);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('muestra estado vacío sin inventar datos', () => {
    render(
      <DataTable
        columns={columns}
        rows={[]}
        emptyTitle="Sin artículos"
        emptyDescription="Publica el primero"
      />,
    );

    expect(screen.getByRole('heading', { name: 'Sin artículos' })).toBeVisible();
    expect(screen.getByText('Publica el primero')).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('muestra skeletons en loading y error recuperable', () => {
    const { rerender } = render(
      <DataTable columns={columns} rows={[]} loading />,
    );
    expect(screen.queryByRole('table')).toBeNull();
    const loadingSection = screen.getByRole('region', { name: 'Cargando listado' });
    expect(loadingSection).toBeVisible();
    expect(loadingSection.querySelectorAll('div.h-10.w-10.shrink-0')).toHaveLength(3);

    rerender(<DataTable columns={columns} rows={[]} error="No se pudo cargar" />);
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('no renderiza columna de acciones ni botones cuando no hay rowActions', () => {
    render(<DataTable columns={columns} rows={[makeRow()]} />);
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('usa target ≥44 px y estados honestos en botones de acción', () => {
    render(
      <DataTable
        columns={columns}
        rows={[makeRow()]}
        rowActions={[
          { label: 'Eliminar', variant: 'danger', icon: Edit, onAction: vi.fn() },
        ]}
      />,
    );
    const button = screen.getByRole('button', { name: 'Eliminar' });
    expect(button.className).toContain('h-11 w-11');
    expect(button.className).toContain('bg-danger');
    expect(button.className).toContain('pressable');
  });

  it('permite acciones distintas por fila mediante función rowActions', () => {
    const onConfirm = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={[makeRow(), makeRow({ id: 'row-2', status: 'Confirmado' })]}
        rowActions={(row) =>
          row.status === 'Publicado'
            ? [{ label: `Confirmar ${row.title}`, onAction: onConfirm }]
            : []
        }
      />,
    );

    expect(screen.getByRole('button', { name: 'Confirmar Título de ejemplo' })).toBeVisible();
    expect(screen.getAllByRole('button')).toHaveLength(1);

    const headerCells = screen.getAllByRole('columnheader');
    expect(headerCells).toHaveLength(4);
    expect(headerCells[3]).toHaveTextContent('Acciones');
    const bodyRows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(bodyRows).toHaveLength(2);
    for (const row of bodyRows) {
      expect(within(row).getAllByRole('cell')).toHaveLength(headerCells.length);
    }
    const emptyActionsCell = within(bodyRows[1]).getAllByRole('cell')[3];
    expect(emptyActionsCell.textContent).toBe('');
    expect(within(emptyActionsCell).queryByRole('button')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Título de ejemplo' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
