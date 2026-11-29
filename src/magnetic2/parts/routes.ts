import { isPartName } from '@punyts/stateui-app/core';
import type { M2Context, M2RouteHandler } from '../types.js';
import { copyLogic, readLogic, saveLogic, tryLogic } from './logicData.js';
import { isRecord, partsPlace } from './shared.js';
import type { JsonRecord } from './shared.js';
import { copyTheme, readTheme, saveTheme } from './themeData.js';

/** `/m2/api/parts/<org>/<themes|logic>/<name>[/<action>]` */
const ROUTE = /^\/m2\/api\/parts\/([^/]+)\/(themes|logic)\/([^/]+)(?:\/(view|copy|try))?$/;

/** The most a parts request body holds */
const BODY_LIMIT = 64 * 1024;

/** A step of the address, decoded; '' when it is not valid percent-encoding */
const decoded = (text: string): string => {
    try {
        return decodeURIComponent(text);
    } catch {
        return '';
    }
};

/**
 * The parts group's endpoints (docs/design/magnetic-boards.md S5, S6, R4). `<org>` is an org's id or `me`; any member
 * reads, builders and up (and anyone in their own space) change. A save names the revision it was made at and how many
 * apps the panel said it changes (`uses`), refused with 409 when either moved on:
 *
 * - `GET <org>/themes/<name>?show=&edit=&sel=`: the Theme board's record;
 * - `POST <org>/themes/<name>/view` `{ show, edit, sel, edits }`: the same with edits not yet saved laid over the theme;
 * - `POST <org>/themes/<name>` `{ revision, uses, edits }`: saves the edits for every app that uses the theme;
 * - `POST <org>/themes/<name>/copy` `{ app, edits }`: copies the theme for one app, with the edits, and relinks it;
 * - `GET <org>/logic/<name>?sel=&record=`: the Logic board's record;
 * - `POST <org>/logic/<name>` `{ revision, uses, sel, form | code }`: saves one unit (a transition's form, or a unit);
 * - `POST <org>/logic/<name>/copy` `{ app, sel, form | code }`: copies the module for one app, with the edit, and relinks it;
 * - `POST <org>/logic/<name>/try` `{ sel, record }`: tries the selected transition on a copy of a record
 */
export function partsRoutes(context: M2Context): M2RouteHandler {
    return async (request, response, method, path, who) => {
        const match = ROUTE.exec(path);
        if (match === null) return false;
        const [, orgId, kind, rawName, action] = match as unknown as [string, string, 'themes' | 'logic', string, string | undefined];
        const name = decoded(rawName);
        if (!isPartName(name)) return false;
        const place = await partsPlace(context, who.user, decoded(orgId));
        const query = (): JsonRecord => Object.fromEntries(new URL(request.url ?? '/', 'http://local').searchParams.entries());
        const body = async (): Promise<JsonRecord> => {
            const read = await context.readJson(request, BODY_LIMIT);
            return isRecord(read) ? read : {};
        };
        let answer: JsonRecord | undefined;
        if (kind === 'themes') {
            if (method === 'GET' && action === undefined) answer = { record: await readTheme(place, name, query()) };
            else if (method === 'POST' && action === 'view') answer = { record: await readTheme(place, name, await body()) };
            else if (method === 'POST' && action === undefined) {
                const asked = await body();
                const saved = await saveTheme(context, place, name, asked);
                answer = { ...saved, record: await readTheme(place, name, { show: asked['show'], edit: asked['edit'], sel: asked['sel'], row: asked['row'] }) };
            } else if (method === 'POST' && action === 'copy') answer = await copyTheme(context, place, name, await body());
        } else {
            if (method === 'GET' && action === undefined) answer = { record: await readLogic(context, place, name, query()) };
            else if (method === 'POST' && action === undefined) answer = { record: await saveLogic(context, place, name, await body()) };
            else if (method === 'POST' && action === 'copy') answer = await copyLogic(context, place, name, await body());
            else if (method === 'POST' && action === 'try') answer = { record: await tryLogic(context, place, name, await body()) };
        }
        if (answer === undefined) return false;
        context.sendJson(response, 200, answer);
        return true;
    };
}
