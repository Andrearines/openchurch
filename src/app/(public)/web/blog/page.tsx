import { SectionHeader } from '@/components/ui/section-header';
import { getPublishedPosts } from '@/features/blog/application/get-published-posts';
import { getSiteImageGalleries } from '@/features/site/application/get-public-site';
import { firstSiteImage } from '@/features/site/domain/site-image';
import { PostCard } from '@/features/blog/presentation/post-card';
import { PostsEmptyState } from '@/features/blog/presentation/posts-empty-state';
import { SiteImageFrame } from '@/features/site/presentation/site-image-frame';

export const dynamic = 'force-dynamic';

export default async function WebBlogPage() {
  const [posts, galleries] = await Promise.all([getPublishedPosts(null), getSiteImageGalleries()]);

  return (
    <div className="flex flex-col gap-section">
      <SiteImageFrame
        image={firstSiteImage(galleries.blog)}
        label="Imagen del blog"
        className="aspect-[16/9] w-full"
      />
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Blog</h1>
        <p className="text-body-md text-ink-2">
          Noticias y reflexiones de toda la comunidad.
        </p>
      </header>
      <section className="flex flex-col gap-gutter-md">
        <SectionHeader title="Artículos publicados" count={posts.length} />
        {posts.length === 0 ? (
          <PostsEmptyState />
        ) : (
          <ul className="grid gap-gutter-md md:grid-cols-2">
            {posts.map((post) => (
              <li key={post.id} className="min-w-0">
                <PostCard post={post} href={`/web/blog/${post.slug}`} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
