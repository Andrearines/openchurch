import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { churchFixture, makeSummary, sedeFixture } from '../../__tests__/fixtures';
import { PanelDashboard } from '../panel-dashboard';

describe('datos de contacto largos en el panel', () => {
  it('muestra completos el nombre, el resumen y la línea de contacto, sin elipsis', () => {
    const longEmail =
      'contacto.muy.largo.y.detallado.para.probar.desbordes@iglesia-comunidad-de-gracia.org';
    const longPhone = '+57 300 123 45 67 ext 8901 oficina pastoral del templo principal';
    const church = {
      ...churchFixture,
      name: 'Iglesia Comunidad de Gracia del Valle de Aburrá y sus alrededores',
      contactEmail: longEmail,
      phone: longPhone,
    };

    render(<PanelDashboard summary={makeSummary({ church })} />);

    const contactLine = `Contacto ${longEmail} · ${longPhone}`;
    const identityContact = screen.getByText(contactLine);
    expect(identityContact.textContent).toBe(contactLine);
    expect(identityContact.className).toContain('break-all');
    expect(identityContact.className).not.toContain('truncate');

    expect(screen.getByText(`${church.name} · Panel activo`).className).toContain('break-words');
    expect(
      screen.getByText('Tu iglesia ya está publicada en este servidor').className,
    ).toContain('break-words');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(`Panel de ${church.name}`);

    const settingsEmail = screen.getAllByText(longEmail).find((node) =>
      node.className.includes('break-all'),
    );
    expect(settingsEmail).toBeDefined();
    expect(settingsEmail?.closest('.overflow-hidden')).not.toBeNull();
    expect(screen.getAllByText(longEmail).every((node) => !node.className.includes('truncate'))).toBe(
      true,
    );
    expect(screen.getByText(longPhone).className).toContain('break-all');
  });

  it('acepta una dirección larga en el panel de sede sin desbordar', () => {
    const longAddress =
      'Calle 123 No. 45-67, barrio La Florida, alterreno de la parroquia, Medellín, Antioquia, Colombia';
    const sede = { ...sedeFixture, address: longAddress };

    render(
      <PanelDashboard
        summary={makeSummary({ scope: { kind: 'sede', sedeId: sede.id }, sede, sedes: [] })}
      />,
    );

    const address = screen.getByText(longAddress);
    expect(address.className).toContain('break-all');
    expect(address.closest('.overflow-hidden')).not.toBeNull();
    expect(address.className).not.toContain('truncate');
  });
});
