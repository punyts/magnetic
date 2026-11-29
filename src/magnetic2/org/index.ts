import { PEOPLE_PAGE, PLAN_PAGE, SIGN_IN_PAGE } from '../person/admin.js';
import type { M2Group } from '../types.js';
import { NEW_APP } from './NewApp.js';
import { ORG_BOARD } from './OrgBoard.js';
import { orgRoutes } from './routes.js';
import { ORG_TEXTS } from './texts.js';

export { DATA_BOARD } from './DataBoard.js';

/**
 * An org's levels: its board (S2), New app (S14), People (S8), Plan and billing (S11), Sign-in and domains (S12).
 *
 * This folder is the org group's own: its pages (each an `M2Page` whose spec name is one of `M2_PAGES` with
 * group `org`), its texts (`texts.ts`) and its endpoints under `/m2/api/org/` (`routes`). It also builds Data (S9,
 * `DATA_BOARD`), a page of the parts group, which that group's index lists. People, Plan and Sign-in are the
 * person group's plain pages (src/magnetic2/person/admin.ts)
 */
export const ORG_GROUP: M2Group = {
    name: 'org',
    pages: [
        ORG_BOARD,
        NEW_APP,
        // People, Plan and billing, and Sign-in and domains are built by the person group (src/magnetic2/person/admin.ts)
        PEOPLE_PAGE,
        PLAN_PAGE,
        SIGN_IN_PAGE
    ],
    routes: orgRoutes,
    texts: ORG_TEXTS
};
