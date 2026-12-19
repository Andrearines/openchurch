import { getPublishedPost } from '@/features/blog/application/get-published-post';
import { PostDetail } from '@/features/blog/presentation/post-detail';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebBlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedPost(slug, null);
  if (!post) notFound();

  return <PostDetail post={post} backHref="/web/blog" />;
}
