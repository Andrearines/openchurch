import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { Dialog } from '../dialog';
import { Drawer } from '../drawer';

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
}

function Harness({ Overlay }: { Overlay: (props: OverlayProps) => ReactElement | null }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <span data-testid="outside" tabIndex={0}>
        Fuera
      </span>
      <Overlay open={open} onClose={() => setOpen(false)} title="Confirmar acción" />
    </div>
  );
}

function DialogHarness() {
  return (
    <Harness
      Overlay={(props) => (
        <Dialog {...props} description="Esta acción no se puede deshacer">
          <button type="button">Acción interna</button>
        </Dialog>
      )}
    />
  );
}

function DrawerHarness() {
  return (
    <Harness
      Overlay={(props) => (
        <Drawer {...props} description="Detalles del panel">
          <button type="button">Acción interna</button>
        </Drawer>
      )}
    />
  );
}

describe.each([
  ['Dialog', DialogHarness, 'Cerrar diálogo'],
  ['Drawer', DrawerHarness, 'Cerrar panel'],
] as const)('%s accesible', (name, Component, closeLabel) => {
  it(`${name}: tiene nombre accesible, descripción y foco inicial dentro`, () => {
    render(<Component />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));

    const panel = screen.getByRole('dialog', { name: 'Confirmar acción' });
    expect(panel).toHaveAttribute('aria-modal', 'true');
    expect(panel).toHaveAttribute('aria-labelledby');
    expect(panel).toHaveAttribute('aria-describedby');
    const close = screen.getByRole('button', { name: closeLabel });
    expect(close).toHaveFocus();
    expect(close.className).toContain('h-11 w-11');
    expect(close.querySelector('svg.lucide-x')).toHaveAttribute('aria-hidden', 'true');
  });

  it(`${name}: contiene el foco al tabular hacia atrás y hacia delante`, () => {
    render(<Component />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));

    const first = screen.getByRole('button', { name: closeLabel });
    const last = screen.getByRole('button', { name: 'Acción interna' });

    first.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
  });

  it(`${name}: cierra con Escape y devuelve el foco al disparador`, async () => {
    render(<Component />);
    const trigger = screen.getByRole('button', { name: 'Abrir' });
    trigger.focus();
    fireEvent.click(trigger);

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it(`${name}: cierra con el botón de cierre sin bloquear el exterior al terminar`, async () => {
    render(<Component />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));

    fireEvent.click(screen.getByRole('button', { name: closeLabel }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const outside = screen.getByTestId('outside');
    outside.focus();
    expect(outside).toHaveFocus();
  });
});
