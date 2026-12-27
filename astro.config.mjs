// @ts-check
import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';


// The blog became the guide, and every announcement stands on one page: old links lead to the new places
const moved = {
  '/blog': '/guide/',
  '/blog/what-is-mediation': '/guide/',
  '/blog/how-to-use-denklem': '/guide/',
  '/blog/current-legislation': '/guide/mediation-fee/',
  '/blog/mediation-agreement-importance': '/guide/no-agreement/',
  '/blog/new-version-v101-details': '/announcements/',
  ...Object.fromEntries(['appstore', 'webinar', 'voiceover-v255', 'new-version-v200', 'surprise-v210', 'new-version-v101']
    .map((name) => [`/announcements/${name}`, '/announcements/'])),
};

// https://astro.build/config
export default defineConfig({
  site: 'https://denklem.org',

  redirects: { ...moved, ...Object.fromEntries(Object.entries(moved).map(([from, to]) => [`/en${from}`, `/en${to}`])) },

  i18n: {
    defaultLocale: 'tr',
    locales: ['tr', 'en'],
    routing: {
      prefixDefaultLocale: false
    }
  },

  integrations: [
    tailwind({
      applyBaseStyles: false, // Disable base styles to avoid conflicts with DaisyUI
      configFile: './tailwind.config.js',
    }),
    mdx({
      remarkPlugins: [remarkGfm],
      rehypePlugins: [rehypeSlug, rehypeAutolinkHeadings]
    }),
    sitemap()
  ],
});