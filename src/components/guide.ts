// The texts of the guide in their order, for the list and the pages
import { getCollection, type CollectionEntry } from 'astro:content';

export type Guide = CollectionEntry<'guide'>;
export type Language = 'tr' | 'en';

export const guides = async (language: Language) =>
  (await getCollection('guide', ({ data }: Guide) => data.lang === language)).sort((a: Guide, b: Guide) => a.data.order - b.data.order);
export const slug = (guide: Guide) => guide.id.replace(/^(tr|en)\//, '').replace(/\.md$/, '');
export const address = (guide: Guide) => `${guide.data.lang === 'en' ? '/en' : ''}/guide/${slug(guide)}/`;

const pictures = import.meta.glob<{ default: ImageMetadata }>('../assets/app/card-*.webp', { eager: true });
export const picture = (guide: Guide) => pictures[`../assets/app/${guide.data.picture}.webp`].default.src;

export const guideText = {
  tr: {
    title: 'Rehber', description: 'Arabuluculuk ücreti, kira, makbuz ve süre hakkında rakamlı örneklerle kısa cevaplar.',
    intro: 'Arabuluculuk ücreti, makbuz ve süre hakkında kısa cevaplar. Rakamlar 2027 tarifesine göredir.',
    others: 'Diğer sorular', home: '/', list: '/guide/',
    note: 'Bu sayfa bilgi amaçlıdır, hukuki danışmanlık yerine geçmez. Aksi yazmıyorsa rakamlar 2027 tarifesine göredir. Son güncelleme: 29 Aralık 2026.',
  },
  en: {
    title: 'Guide', description: 'Short answers with worked examples on Turkish mediation fees, tenancy, receipts and time limits.',
    intro: 'Short answers on mediation fees, receipts and time limits in Türkiye. All amounts follow the 2027 tariff.',
    others: 'Other questions', home: '/en/', list: '/en/guide/',
    note: 'This page is for information and does not replace legal advice. Unless stated otherwise, the amounts follow the 2027 tariff. Last updated: December 29, 2026.',
  },
};
