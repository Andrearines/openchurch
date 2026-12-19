import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { PostRepository } from '../data/post-repository';
import type { PostResult } from './create-post';

export async function publishPost(
  user: SessionUser | null,
  scope: string | null,
  postId: string,
  posts: PostRepository,
  now: Date = new Date(),
): Promise<PostResult> {
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para publicar en este ámbito.' };
  }

  const post = await posts.publish(postId, scope, now);
  if (!post) return { status: 'notfound', error: 'No se encontró el borrador en este ámbito.' };

  return { status: 'ok', post };
}
