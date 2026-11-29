import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpError } from '@punyts/stateui-mcp';
import { appPage } from '../http/appPage.js';
import { m2Js } from './client.js';
import { FRAME, FRAME_HEARING, F } from './frame/FramePage.js';
import { findPlace, frameOf, signInFor, tabTitleOf } from './frame/frameData.js';
import { dataOf } from './board/pages.js';
import { M2_FONTS_CSS, M2_FONTS_CSS_PATH, sendM2Font } from './fonts.js';
import { M2_GROUPS, m2PageOf } from './registry.js';
import type { M2Context, M2Group, M2RouteHandler } from './types.js';
import { matchM2Path, pageInfo } from './urls.js';

/** The script of magnetic2's pages, made once */
let script: string | undefined;
const scriptOf = (groups: readonly M2Group[]): string => {
    if (groups === M2_GROUPS) return (script ??= m2Js(groups.flatMap((group) => group.pages.map((page) => page.script))));
    return m2Js(groups.flatMap((group) => group.pages.map((page) => page.script)));
};

/**
 * magnetic2's routes, chained in startMagnetic.ts (docs/design/magnetic-boards.md). Everything is under `/m2`:
 *
 * - `GET /m2…`: a level of the boards (src/magnetic2/urls.ts), as the frame's page in the page shell (`appPage`) with
 *   the frame's data and the place; signed out, to sign-in and back; a place the person may not see is not found;
 * - `GET /m2/assets/m2.js`: the client (src/magnetic2/client.ts) with every page's script;
 * - `GET /m2/assets/fonts.css` and `/m2/assets/fonts/<face>.woff2`: the theme's typefaces (src/magnetic2/fonts.ts);
 * - `GET /m2/assets/page/<name>.json`: a page as the frame's `embeddedApp` mounts it (what an admin published, or the
 *   code's), with its own-state map, its table and its record path;
 * - `GET /m2/api/route?path=`: the place and the frame's data of an address, for the client's routing;
 * - `/m2/api/<group>/…`: the group's own endpoints (`M2Group.routes`), signed in.
 */
export function magnetic2Routes(context: M2Context, groups: readonly M2Group[] = M2_GROUPS): (request: IncomingMessage, response: ServerResponse, method: string, path: string) => Promise<boolean> {
    const handlers = new Map<string, M2RouteHandler>(groups.flatMap((group) => (group.routes === undefined ? [] : [[group.name, group.routes(context)] as const])));
    const signedIn = async (request: IncomingMessage) => {
        const who = await context.signedIn(request);
        if (who === undefined) throw new HttpError(401, 'Sign in first', 'unauthorized');
        return who;
    };
    return async (request, response, method, path) => {
        if (path !== '/m2' && !path.startsWith('/m2/')) return false;
        const url = new URL(request.url ?? '/', 'http://magnetic');
        if (method === 'GET' && path === '/m2/assets/m2.js') {
            context.sendAsset(response, 'text/javascript', scriptOf(groups));
            return true;
        }
        if (method === 'GET' && path === M2_FONTS_CSS_PATH) {
            context.sendAsset(response, 'text/css', M2_FONTS_CSS);
            return true;
        }
        if (method === 'GET' && sendM2Font(response, path)) return true;
        const asset = /^\/m2\/assets\/page\/(m2-[a-z-]{1,40})\.json$/.exec(path);
        if (asset !== null && method === 'GET') {
            await signedIn(request);
            const page = m2PageOf(asset[1] as string);
            if (page === undefined) throw new HttpError(404, 'There is no such page', 'not_found');
            let served;
            try {
                served = await context.sitePages.served(page.spec);
            } catch (error) {
                context.report('A published page of magnetic2 did not load', { page: page.spec.name, error: error instanceof Error ? error.message : String(error) });
                served = await context.sitePages.codeDocument(page.spec);
            }
            const info = pageInfo(page.spec.name);
            context.sendJson(response, 200, { document: served.document, icons: served.icons, title: page.spec.title, own: page.spec.own, hearing: page.hearing, data: info === undefined ? F : dataOf(info) });
            return true;
        }
        if (method === 'GET' && path === '/m2/api/route') {
            const who = await signedIn(request);
            const target = new URL(url.searchParams.get('path') ?? '/m2', 'http://magnetic');
            const look = await context.lookOf(request, who.user.id);
            const found = await findPlace(context, who.user, target.pathname, target.searchParams, look);
            if (found === undefined || 'missing' in found) throw new HttpError(404, 'There is nothing here', 'not_found');
            context.sendJson(response, 200, { place: found.where, frame: await frameOf(context, who.user, found, look), title: tabTitleOf(found.where) });
            return true;
        }
        const api = /^\/m2\/api\/(person|org|app|parts|locale)(\/.*)?$/.exec(path);
        if (api !== null) {
            const who = await signedIn(request);
            const handler = handlers.get(api[1] as string);
            if (handler === undefined || !(await handler(request, response, method, path, who))) throw new HttpError(404, 'There is no such endpoint', 'not_found');
            return true;
        }
        if (method !== 'GET') return false;
        const who = await context.signedIn(request);
        if (who === undefined) {
            // Only an address of magnetic2 sends a signed-out person to sign in
            if (matchM2Path(path) === undefined) return false;
            context.redirect(response, signInFor(request));
            return true;
        }
        const look = await context.lookOf(request, who.user.id);
        const found = await findPlace(context, who.user, path, url.searchParams, look);
        if (found === undefined) return false;
        if ('missing' in found) throw new HttpError(404, 'There is nothing here', 'not_found');
        if (found.where.path !== path) {
            const query = url.search;
            context.redirect(response, `${found.where.path}${query}`);
            return true;
        }
        let frameApp;
        try {
            frameApp = await context.sitePages.served(FRAME);
        } catch (error) {
            context.report('The published frame of magnetic2 did not load', { error: error instanceof Error ? error.message : String(error) });
            frameApp = await context.sitePages.codeDocument(FRAME);
        }
        const frame = await frameOf(context, who.user, found, look);
        context.sendAppPage(
            request,
            response,
            appPage({
                look,
                title: tabTitleOf(found.where),
                runtimeUrl: context.runtimeUrl(request),
                pageBundle: context.pageBundle,
                app: { document: frameApp.document, icons: frameApp.icons },
                data: { [F]: frame },
                own: FRAME.own,
                hearing: FRAME_HEARING,
                actions: {},
                script: '/m2/assets/m2.js',
                styles: [M2_FONTS_CSS_PATH],
                blocks: { 'm2-place': found.where }
            })
        );
        return true;
    };
}
