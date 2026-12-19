import { getPublishedPostForSedeSlug } from '@/features/blog/application/get-published-post';
import { PostDetail } from '@/features/blog/presentation/post-detail';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedeBlogPostPage({
  params,
}: {
  params: Promise<{ sede: string; slug: string }>;
}) {
  const { sede: sedeSlug, slug } = await params;
  const result = await getPublishedPostForSedeSlug(sedeSlug, slug);
  if (!result) notFound();

  return (
    <PostDetail
      post={result.post}
      backHref={`/web/${result.sede.slug}/blog`}
    />
  );
}
