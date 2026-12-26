import { describe, expect, it } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { AuthorizationService, can } from '../authorization-service';

describe('AuthorizationService.can', () => {
  it('sin usuario devuelve false para cualquier acción y ámbito', () => {
    expect(can(null, 'viewSedeReports', null)).toBe(false);
    expect(can(null, 'viewSedeReports', 'sede-1')).toBe(false);
  });

  it('el superadmin puede todo, incluidos agregados globales y manageUsers', () => {
    expect(can(superadmin, 'manageUsers', null)).toBe(true);
    expect(can(superadmin, 'manageUsers', 'sede-2')).toBe(true);
    expect(can(superadmin, 'confirmDonation', 'sede-1')).toBe(true);
    expect(can(superadmin, 'manageBankAccounts', null)).toBe(true);
  });

  it('ADMIN de sede solo en su sede y según la matriz', () => {
    expect(can(sedeAdmin, 'inviteUser', 'sede-1')).toBe(true);
    expect(can(sedeAdmin, 'manageBankAccounts', 'sede-1')).toBe(true);
    expect(can(sedeAdmin, 'confirmDonation', 'sede-1')).toBe(true);
    expect(can(sedeAdmin, 'inviteUser', 'sede-2')).toBe(false);
    expect(can(sedeAdmin, 'inviteUser', null)).toBe(false);
    expect(can(sedeAdmin, 'manageUsers', 'sede-1')).toBe(false);
  });

  it('PASTOR no puede cuentas ni donaciones y VIEWER solo lectura', () => {
    expect(can(pastor, 'manageEvents', 'sede-1')).toBe(true);
    expect(can(pastor, 'markChecklistItem', 'sede-1')).toBe(true);
    expect(can(pastor, 'manageBankAccounts', 'sede-1')).toBe(false);
    expect(can(pastor, 'confirmDonation', 'sede-1')).toBe(false);
    expect(can(pastor, 'viewSedeReports', 'sede-2')).toBe(false);
    expect(can(viewer, 'viewSedeReports', 'sede-1')).toBe(true);
    expect(can(viewer, 'viewSedeReports', 'sede-2')).toBe(false);
    expect(can(viewer, 'editPosts', 'sede-1')).toBe(false);
    expect(can(viewer, 'manageUsers', null)).toBe(false);
  });

  it('manageSedes solo lo permite el superadmin, nunca en ámbito de sede', () => {
    expect(can(superadmin, 'manageSedes', null)).toBe(true);
    expect(can(sedeAdmin, 'manageSedes', null)).toBe(false);
    expect(can(sedeAdmin, 'manageSedes', 'sede-1')).toBe(false);
    expect(can(pastor, 'manageSedes', 'sede-1')).toBe(false);
  });

  it('manageSettings: superadmin en Global y cualquier sede; ADMIN/PASTOR solo su sede; VIEWER no', () => {
    expect(can(superadmin, 'manageSettings', null)).toBe(true);
    expect(can(superadmin, 'manageSettings', 'sede-1')).toBe(true);
    expect(can(superadmin, 'manageSettings', 'sede-2')).toBe(true);

    expect(can(sedeAdmin, 'manageSettings', 'sede-1')).toBe(true);
    expect(can(sedeAdmin, 'manageSettings', null)).toBe(false);
    expect(can(sedeAdmin, 'manageSettings', 'sede-2')).toBe(false);

    expect(can(pastor, 'manageSettings', 'sede-1')).toBe(true);
    expect(can(pastor, 'manageSettings', null)).toBe(false);
    expect(can(pastor, 'manageSettings', 'sede-2')).toBe(false);

    expect(can(viewer, 'manageSettings', 'sede-1')).toBe(false);
    expect(can(viewer, 'manageSettings', null)).toBe(false);
    expect(can(viewer, 'manageSettings', 'sede-2')).toBe(false);

    expect(can(null, 'manageSettings', null)).toBe(false);
    expect(can(null, 'manageSettings', 'sede-1')).toBe(false);
  });

  it('la clase y el helper coinciden', () => {
    expect(AuthorizationService.can(sedeAdmin, 'inviteUser', 'sede-1')).toBe(
      can(sedeAdmin, 'inviteUser', 'sede-1'),
    );
  });
});
