import type { SessionUser } from './session';

export type Action =
  | 'manageSettings'
  | 'manageSedes'
  | 'manageUsers'
  | 'inviteUser'
  | 'manageBankAccounts'
  | 'confirmDonation'
  | 'markChecklistItem'
  | 'manageProjects'
  | 'manageEvents'
  | 'editPosts'
  | 'editSermons'
  | 'uploadAssets'
  | 'viewSedeReports';

export type ActionScope = string | null;

export type SedeRole = Exclude<SessionUser['role'], 'SUPERADMIN'>;

export const ROLE_ACTIONS: Record<SedeRole, readonly Action[]> = {
  ADMIN: [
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
  ],
  PASTOR: [
    'manageEvents',
    'markChecklistItem',
    'manageProjects',
    'editPosts',
    'editSermons',
    'uploadAssets',
    'viewSedeReports',
    'manageSettings',
  ],
  VIEWER: ['viewSedeReports'],
};
