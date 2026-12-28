import { defineCollection, z } from 'astro:content';

/** The guide: one question per page, in both languages with the same file name */
const guide = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    /** The short answer: on the list, at the top of the page and as its description */
    answer: z.string(),
    /** The button that opens a form of the phone on the home page */
    action: z.string(),
    form: z.enum(['mediation', 'tenancy', 'consumer', 'reinstatement', 'serial', 'smm', 'attorney', 'time']),
    /** An icon in src/assets/app */
    picture: z.string(),
    /** What the calendar of the icon shows instead of the day of today */
    sheet: z.string().optional(),
    order: z.number(),
    lang: z.enum(['tr', 'en']),
  }),
});

export const collections = { guide };
