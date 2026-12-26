import { describe, expect, it } from 'vitest';
import { ROLE_ACTIONS, type Action } from '../permission-matrix';

describe('matriz de permisos', () => {
  it('ADMIN puede invitar, gestionar cuentas, donaciones, proyectos y eventos de su sede', () => {
    expect(ROLE_ACTIONS.ADMIN).not.toContain('manageUsers');
    expect(ROLE_ACTIONS.ADMIN).toEqual(
      expect.arrayContaining<Action>([
        'inviteUser',
        'manageBankAccounts',
        'confirmDonation',
        'markChecklistItem',
        'manageProjects',
        'manageEvents',
        'editPosts',
        'editSermons',
        'uploadAssets',
        'viewSedeReports',
        'manageSettings',
      ]),
    );
  });

  it('PASTOR no puede cuentas ni donaciones', () => {
    expect(ROLE_ACTIONS.PASTOR).toContain('manageEvents');
    expect(ROLE_ACTIONS.PASTOR).toContain('viewSedeReports');
    expect(ROLE_ACTIONS.PASTOR).not.toContain('manageBankAccounts');
    expect(ROLE_ACTIONS.PASTOR).not.toContain('confirmDonation');
    expect(ROLE_ACTIONS.PASTOR).not.toContain('inviteUser');
    expect(ROLE_ACTIONS.PASTOR).not.toContain('manageUsers');
  });

  it('manageSettings se permite a ADMIN y PASTOR (ámbito de su sede) y nunca a VIEWER', () => {
    expect(ROLE_ACTIONS.ADMIN).toContain('manageSettings');
    expect(ROLE_ACTIONS.PASTOR).toContain('manageSettings');
    expect(ROLE_ACTIONS.VIEWER).not.toContain('manageSettings');
  });

  it('manageSedes es exclusivo del superadmin', () => {
    expect(ROLE_ACTIONS.ADMIN).not.toContain('manageSedes');
    expect(ROLE_ACTIONS.PASTOR).not.toContain('manageSedes');
    expect(ROLE_ACTIONS.VIEWER).not.toContain('manageSedes');
  });

  it('VIEWER solo lectura de su sede', () => {
    expect(ROLE_ACTIONS.VIEWER).toEqual(['viewSedeReports']);
    expect(ROLE_ACTIONS.VIEWER).not.toContain('editPosts');
    expect(ROLE_ACTIONS.VIEWER).not.toContain('manageUsers');
  });
});
