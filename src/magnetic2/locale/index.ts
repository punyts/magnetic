import type { M2Group } from '../types.js';
import { LOCALE_PAGE } from './LocalePage.js';
import { localeRoutes } from './routes.js';
import { LOCALE_TEXTS } from './texts.js';

/**
 * Locale (S7): every text of the owner's apps in every language, by layer (the app's, the owner's, the component's;
 * nearest wins), and one app's at an app's Locale.
 *
 * This folder is the locale group's own: its page (`LocalePage.ts`, spec `m2-locale`), the board's record (`board.ts`),
 * the owner's locale storage (`ownerLocales.ts`, read by every instance start), its texts (`texts.ts`) and its
 * endpoints under `/m2/api/locale/` (`routes.ts`)
 */
export const LOCALE_GROUP: M2Group = {
    name: 'locale',
    pages: [LOCALE_PAGE],
    routes: localeRoutes,
    texts: LOCALE_TEXTS
};
