import type { M2Group } from '../types.js';
import { personRoutes } from './server.js';
import { PERSON_TEXTS } from './texts.js';
import { YOU_PAGE } from './you.js';
import { YOUR_DATA_PAGE } from './yourData.js';

/**
 * The person's levels: You (S1, with Waiting for you, S13) and Your data (S10).
 *
 * This folder is the person group's own: its pages (each an `M2Page` whose spec name is one of `M2_PAGES` with
 * group `person`), its texts (`texts.ts`) and its endpoints under `/m2/api/person/` (`server.ts`). It also builds the
 * rail's admin pages, People (S8), Plan and billing (S11) and Sign-in and domains (S12) in `admin.ts`, which the org
 * group lists since `M2_PAGES` puts them in its group
 */
export const PERSON_GROUP: M2Group = {
    name: 'person',
    pages: [YOU_PAGE, YOUR_DATA_PAGE],
    routes: personRoutes,
    texts: PERSON_TEXTS
};
