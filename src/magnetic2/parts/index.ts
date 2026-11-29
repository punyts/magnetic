import { DATA_BOARD } from '../org/index.js';
import type { M2Group } from '../types.js';
import { logicPage } from './LogicPage.js';
import { partsRoutes } from './routes.js';
import { PARTS_TEXTS } from './texts.js';
import { themePage } from './ThemePage.js';

/**
 * The shared parts: a theme (S5), a logic module (S6) and the org's data (S9).
 *
 * This folder is the parts group's own: its pages (each an `M2Page` whose spec name is one of `M2_PAGES` with
 * group `parts`), its texts (`texts.ts`) and its endpoints under `/m2/api/parts/` (`routes.ts`). The shared-part rule
 * (a save names every app it changes, or copies the part for one app) is in `shared.ts`. The data page (S9) is built
 * by the org group (src/magnetic2/org/DataBoard.ts), whose endpoints serve the org's data
 */
export const PARTS_GROUP: M2Group = {
    name: 'parts',
    pages: [themePage(), logicPage(), DATA_BOARD],
    routes: partsRoutes,
    texts: PARTS_TEXTS
};
