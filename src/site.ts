import type { CollectionEntry } from 'astro:content';

export const destinations = [
  { title: 'Blog', href: '/blog/', x: 0.235, building: 'bookshop' },
  {
    title: 'Curriculum',
    href: '/curriculum/',
    x: 0.765,
    building: 'observatory',
  },
] as const;

export function postUrl(post: CollectionEntry<'blog'>) {
  return post.data.permalink ?? '/blog/' + post.id + '/';
}
