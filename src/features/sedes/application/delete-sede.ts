import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import type { SedeRepository } from '../data/sede-repository';
import type { Sede } from '../domain/sede';

export type DeleteSedeResult =
  | { status: 'ok'; sede: Sede }
  | { status: 'invalid' | 'forbidden' | 'notfound' | 'conflict'; error: string };

export interface DeleteSedeDependencies {
  sedes: SedeRepository;
  storage: FileStorageRepository;
}

export const DELETE_SEDE_ERROR = 'No se pudo eliminar la sede. Inténtalo de nuevo.';
export const SEDE_HAS_DEPENDENCIES_ERROR =
  'No se puede eliminar: la sede tiene usuarios, invitaciones, contenido, eventos, proyectos, cuentas o donaciones asociados. Elimina o reasigna esos datos antes de borrarla.';

export async function deleteSede(
  user: SessionUser | null,
  sedeId: string,
  dependencies: DeleteSedeDependencies,
): Promise<DeleteSedeResult> {
  if (!AuthorizationService.can(user, 'manageSedes', null)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar sedes.' };
  }
  if (!sedeId.trim()) {
    return { status: 'invalid', error: 'Selecciona una sede.' };
  }

  let current: Sede | null;
  try {
    current = await dependencies.sedes.findById(sedeId);
  } catch {
    return { status: 'invalid', error: DELETE_SEDE_ERROR };
  }
  if (!current) return { status: 'notfound', error: 'No se encontró la sede.' };

  let outcome: Awaited<ReturnType<SedeRepository['deleteEligible']>>;
  try {
    outcome = await dependencies.sedes.deleteEligible(current.id);
  } catch {
    return { status: 'invalid', error: DELETE_SEDE_ERROR };
  }

  switch (outcome) {
    case 'deleted':
      break;
    case 'hasDependencies':
      return { status: 'conflict', error: SEDE_HAS_DEPENDENCIES_ERROR };
    case 'notfound':
      return { status: 'notfound', error: 'No se encontró la sede.' };
  }

  if (current.logoKey) {
    try {
      await dependencies.storage.delete(current.logoKey);
    } catch {
      return { status: 'invalid', error: DELETE_SEDE_ERROR };
    }
  }

  return { status: 'ok', sede: current };
}
