import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const collections = {
  blog: defineCollection({
    loader: glob({ base: './src/content/blog', pattern: '**/*.md' }),
    schema: z.object({
      title: z.string(),
      date: z.coerce.date(),
      permalink: z.string().optional(),
      categories: z.array(z.string()).default([]),
    }),
  }),
};
