import type { M2Group } from '../types.js';
import { appPage, screenPage, settingsPage, turnPage } from './pages.js';
import { appRoutes } from './routes.js';
import { APP_TEXTS } from './texts.js';

/**
 * An app's levels: its board (S3), a screen (S4, and Phone2 on a phone), the agent's turn (S15) and its settings (S16).
 * Each page is a StateUI PageSpec (src/magnetic2/app/pages.ts) with a thin script (script.ts) over the group's
 * endpoints under `/m2/api/app/` (routes.ts) and the editor's existing ones
 */
export const APP_GROUP: M2Group = {
    name: 'app',
    pages: [appPage(), screenPage(), settingsPage(), turnPage()],
    routes: appRoutes,
    texts: APP_TEXTS
};
