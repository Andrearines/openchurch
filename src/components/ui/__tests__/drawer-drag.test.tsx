import { fireEvent, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({
  reduce: false,
  last: {} as Record<string, unknown>,
}));

vi.mock('motion/react', () => ({
  useReducedMotion: () => captured.reduce,
  motion: {
    div: ({ children, ...props }: Record<string, unknown>) => {
      const { drag, dragConstraints, dragElastic, onDragEnd, ...domProps } = props;
      captured.last = {
        drag,
        dragConstraints,
        dragElastic,
        onDragEnd,
        className: domProps.className,
      };
      return <div {...(domProps as HTMLAttributes<HTMLDivElement>)}>{children as ReactNode}</div>;
    },
  },
}));

import { Drawer, shouldCloseOnDrag } from '../drawer';

beforeEach(() => {
  captured.reduce = false;
  captured.last = {};
});

describe('shouldCloseOnDrag', () => {
  it('cierra solo con desplazamiento o velocidad suficiente hacia la derecha', () => {
    expect(shouldCloseOnDrag(121, 0)).toBe(true);
    expect(shouldCloseOnDrag(0, 601)).toBe(true);
    expect(shouldCloseOnDrag(120, 600)).toBe(false);
    expect(shouldCloseOnDrag(-200, -900)).toBe(false);
  });
});

describe('Drawer con drag opcional', () => {
  it('activa drag horizontal solo cuando se pide y no hay reduced motion', () => {
    render(
      <Drawer open onClose={vi.fn()} title="Panel" dragToClose>
        contenido
      </Drawer>,
    );

    expect(captured.last.drag).toBe('x');
    expect(captured.last.dragConstraints).toEqual({ left: 0, right: 0 });
    expect(captured.last.dragElastic).toEqual({ left: 0, right: 0.5 });
    expect(typeof captured.last.onDragEnd).toBe('function');
    expect(screen.getByRole('dialog', { name: 'Panel' })).toBeVisible();
  });

  it('no activa drag con reduced motion ni en drawers que no lo piden', () => {
    captured.reduce = true;
    const reduce = render(
      <Drawer open onClose={vi.fn()} title="Reduce" dragToClose>
        contenido
      </Drawer>,
    );
    expect(captured.last.drag).toBeUndefined();
    expect(captured.last.onDragEnd).toBeUndefined();
    reduce.unmount();

    render(
      <Drawer open onClose={vi.fn()} title="Sin drag">
        contenido
      </Drawer>,
    );
    expect(captured.last.drag).toBeUndefined();
    expect(captured.last.onDragEnd).toBeUndefined();
  });

  it('cierra al soltar el arrastre por encima del umbral', () => {
    const onClose = vi.fn();
    render(
      <Drawer open onClose={onClose} title="Cerrable" dragToClose>
        contenido
      </Drawer>,
    );

    const onDragEnd = captured.last.onDragEnd as (
      event: unknown,
      info: { offset: { x: number }; velocity: { x: number } },
    ) => void;
    onDragEnd(null, { offset: { x: 10 }, velocity: { x: 0 } });
    expect(onClose).not.toHaveBeenCalled();
    onDragEnd(null, { offset: { x: 200 }, velocity: { x: 0 } });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('conserva cierre por botón y por overlay sin depender del gesto', () => {
    const onClose = vi.fn();
    render(
      <Drawer open onClose={onClose} title="Accesible" dragToClose>
        contenido
      </Drawer>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar panel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    const overlay = screen.getByRole('dialog').parentElement?.querySelector('[aria-hidden="true"]');
    fireEvent.click(overlay as Element);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
