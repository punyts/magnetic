import type { IncomingMessage } from 'node:http';
import { HttpError, loadCatalogFile, loadComponentOverlay } from '@punyts/stateui-mcp';
import type { Services } from '@punyts/stateui-mcp';
import type { User } from '../../accounts/Accounts.js';
import { localeInfo, localeLibrary } from '../../locale/localeInfo.js';
import type { LocaleLibrary } from '../../locale/localeInfo.js';
import { LOCALE_LANGUAGES } from '../../locale/LocalePage.js';
import { atLeast } from '../../orgs/Orgs.js';
import type { M2Context, M2RouteHandler } from '../types.js';
import { ORG_ID } from '../urls.js';
import { boardRecord, LAYER_FILTERS, localeBoard, revisionKey } from './board.js';
import type { BoardApp, BoardText, LayerFilter, LocaleBoard } from './board.js';
import { OwnerLocales, ownerLocaleChange } from './ownerLocales.js';
import type { OwnerLocaleChange } from './ownerLocales.js';

type JsonRecord = Record<string, unknown>;
type AppPart = NonNullable<Awaited<ReturnType<Services['instanceViews']['find']>>>;

const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The component library's texts, read once */
let library: LocaleLibrary | undefined;
const libraryOf = (): LocaleLibrary => (library ??= localeLibrary(loadCatalogFile() as never, loadComponentOverlay));

/** The writes one `ui_locale_write` takes */
const MAX_WRITES = 50;

/** An app of the owner, reached, with what a write needs */
interface ReachedApp extends BoardApp {
    /** When it was last changed, in ms: the board lists the app edited last first */
    readonly edited: number;
    readonly services: Services;
    readonly part: AppPart;
}

/** An owner's board as the person reaches it: the workspace, who may change the owner's texts, and its apps */
interface Gathered {
    readonly workspaceId: string;
    readonly ownerName: string;
    readonly canEditOwner: boolean;
    readonly apps: readonly ReachedApp[];
}

/**
 * The Locale group's endpoints, under `/m2/api/locale/` (docs/design/magnetic-boards.md, S7 and Locale in layers):
 *
 * - `GET board?org=<org>&app=<app>&page=<app>&layer=&missing=&lang=&sel=`: the board's record for the page (`page`, an
 *   app's Locale; without it the owner's): every text of the owner's apps the person reaches, by layer, against every
 *   language; `org` is an org's id or `me`;
 * - `POST save { org, page?, id, values, to, copyFor?, revisions }`: one text's translations saved, at the revisions the
 *   board was read at: `here` (the text's own layer: the app's overlay, or the owner's text), `all` (the owner's text,
 *   which every app of the owner shows: "Save to N apps", or a component's text changed for the owner), `copy` (made an
 *   app text of `copyFor`, at each place it shows there), or `share` (an app's text made the owner's, and the app's own
 *   translations of it removed). App writes are `ui_locale_write`, the editor's checked write;
 * - `POST owner { org, change, revision }`: a change of the owner's locale itself: add or remove a language.
 *
 * Anyone in the org reads; a builder or more changes the owner's texts; an app's own texts need edit on the app
 */
export function localeRoutes(context: M2Context): M2RouteHandler {
    const owners = new OwnerLocales(context.db);

    async function call(services: Services, name: string, args: JsonRecord): Promise<JsonRecord> {
        const tool = context.toolsOf(services).find((candidate) => candidate.name === name);
        if (tool === undefined) throw new HttpError(500, `No tool ${name}`, 'internal');
        const outcome = await tool.run(args as never);
        const body = (outcome.body ?? {}) as JsonRecord;
        if (outcome.isError) throw new HttpError(body['error'] === 'conflict' ? 409 : 400, typeof body['message'] === 'string' ? body['message'] : 'The change was refused.', body['error'] === 'conflict' ? 'conflict' : 'bad_request');
        return body;
    }

    async function boardApp(user: User, appId: string): Promise<ReachedApp | undefined> {
        const reached = await context.reach(user.id, appId).catch(() => undefined);
        if (reached === undefined) return undefined;
        const part = await reached.services.instanceViews.find(appId);
        if (part === undefined) return undefined;
        const { document } = await reached.services.instanceViews.message(part, 'attach');
        const info = localeInfo(document as JsonRecord, part.body as unknown as JsonRecord, libraryOf());
        // The app's title is its definition's (the attached document may not carry it), else its name
        const own = (part.body as unknown as JsonRecord)['title'];
        const title = typeof own === 'string' && own.trim() !== '' ? own : (document as JsonRecord)['title'];
        const edited = (part as { updatedAt?: unknown }).updatedAt;
        return { id: part.id, name: typeof title === 'string' && title !== '' ? title : part.name, edited: edited instanceof Date ? edited.getTime() : 0, revision: part.revision, canEdit: ['manage', 'edit'].includes(reached.permission), info, services: reached.services, part };
    }

    /** The owner of `org` and its apps the person reaches; with `page`, that app alone. Not found for an org the person is not in */
    async function gather(user: User, org: string, page: string): Promise<Gathered> {
        if (!ORG_ID.test(org)) throw new HttpError(400, 'Name the org by its id, or me.', 'bad_request');
        const memberships = await context.orgs.of(user.id);
        const membership = org === 'me' ? undefined : memberships.find((each) => each.id === org);
        if (page !== '') {
            const app = await boardApp(user, page);
            if (app === undefined) throw new HttpError(404, 'There is no such app', 'not_found');
            const reached = await context.reach(user.id, page);
            const workspaceId = reached?.workspaceId ?? '';
            const own = workspaceId === user.id;
            const member = memberships.find((each) => each.workspaceId === workspaceId);
            return { workspaceId, ownerName: own ? user.name : (member?.name ?? ''), canEditOwner: own || atLeast(member?.role, 'builder'), apps: [app] };
        }
        if (org !== 'me' && membership === undefined) throw new HttpError(404, 'There is nothing here', 'not_found');
        const workspaceId = membership?.workspaceId ?? user.id;
        const ids = membership === undefined ? (await (await context.workspaces.get(user.id)).parts.list('apps')).map((app) => app.id) : [...(await context.access.visibleApps(user.id, workspaceId)).keys()];
        const apps = (await Promise.all(ids.map((id) => boardApp(user, id)))).filter((app): app is ReachedApp => app !== undefined);
        apps.sort((a, b) => b.edited - a.edited || a.name.localeCompare(b.name));
        return { workspaceId, ownerName: membership?.name ?? user.name, canEditOwner: membership === undefined || atLeast(membership.role, 'builder'), apps };
    }

    async function boardOf(user: User, org: string, page: string): Promise<{ gathered: Gathered; board: LocaleBoard; revision: number }> {
        const gathered = await gather(user, org, page);
        const owner = await owners.read(gathered.workspaceId);
        return { gathered, board: localeBoard(owner, gathered.apps), revision: owner.revision };
    }

    /** A language's name in itself, as the board's columns and fields name it: Deutsch, Français */
    const endonym = (code: string): string => {
        try {
            const name = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code;
            return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
        } catch {
            return code;
        }
    };

    async function board(request: IncomingMessage, user: User, url: URL): Promise<JsonRecord> {
        const query = (name: string): string => (url.searchParams.get(name) ?? '').slice(0, 256);
        const page = query('page');
        const { gathered, board: made, revision } = await boardOf(user, query('org') || 'me', page);
        const layer = (LAYER_FILTERS as readonly string[]).includes(query('layer')) ? (query('layer') as LayerFilter) : 'all';
        return boardRecord(made, { app: page !== '' ? page : query('app'), layer, missing: query('missing') === 'true', language: query('lang'), selected: query('sel').replace(/^text:/, '') }, {
            ownerName: gathered.ownerName,
            ownerRevision: revision,
            canEditOwner: gathered.canEditOwner,
            appOfPage: page,
            nameOf: endonym,
            offered: LOCALE_LANGUAGES
        });
    }

    /** Writes the translations of one place of an app, a language at a time, each at the revision the one before answered */
    async function writePlaces(app: ReachedApp, places: readonly { tree: string; path: string; values: Readonly<Record<string, string>> }[], values: Readonly<Record<string, string>>, revision: number): Promise<number> {
        if (!app.canEdit) throw new HttpError(403, 'You may not change this app.', 'forbidden');
        let at = revision;
        const base = app.info.locale;
        const byTree = new Map<string, { path: string; had: Readonly<Record<string, string>> }[]>();
        for (const place of places) byTree.set(place.tree, [...(byTree.get(place.tree) ?? []), { path: place.path, had: place.values }]);
        for (const [code, text] of Object.entries(values)) {
            if (code === base) continue;
            for (const [tree, paths] of byTree) {
                const operations = paths.flatMap(({ path, had }) => (text === '' ? (had[code] === undefined ? [] : [{ op: 'remove', path }]) : had[code] === text ? [] : [{ op: 'set', path, value: text }]));
                for (let start = 0; start < operations.length; start += MAX_WRITES) {
                    const written = await call(app.services, 'ui_locale_write', { app: app.part.name, screen: tree, language: code, expectedRevision: at, operations: operations.slice(start, start + MAX_WRITES) });
                    at = written['revision'] as number;
                }
            }
        }
        return at;
    }

    const valuesOf = (value: unknown): Record<string, string> => {
        if (!isRecord(value)) throw new HttpError(400, 'Send "values": the translations by language code.', 'bad_request');
        return Object.fromEntries(Object.entries(value).map(([code, text]) => {
            if (typeof text !== 'string') throw new HttpError(400, 'A translation is a text.', 'bad_request');
            return [code, text.trim()];
        }));
    };

    async function ownerWrite(gathered: Gathered, changes: readonly OwnerLocaleChange[], revision: unknown, user: User): Promise<number> {
        if (!gathered.canEditOwner) throw new HttpError(403, "You may not change the owner's texts.", 'forbidden');
        if (typeof revision !== 'number' || !Number.isInteger(revision)) throw new HttpError(400, "Send the revision of the owner's locale the change was made at.", 'bad_request');
        return (await owners.write(gathered.workspaceId, changes, revision, user.id)).revision;
    }

    async function save(user: User, body: JsonRecord): Promise<JsonRecord> {
        const org = typeof body['org'] === 'string' ? body['org'] : 'me';
        const page = typeof body['page'] === 'string' ? body['page'] : '';
        const { gathered, board: made, revision: ownerAt } = await boardOf(user, org, page);
        const text: BoardText | undefined = made.texts.find((each) => each.id === body['id']);
        if (text === undefined) throw new HttpError(404, 'That text is no longer there.', 'not_found');
        const values = valuesOf(body['values']);
        const revisions = isRecord(body['revisions']) ? body['revisions'] : {};
        const appRevisions = isRecord(revisions['apps']) ? revisions['apps'] : {};
        const appAt = (app: ReachedApp): number => {
            const at = appRevisions[revisionKey(app.id)];
            if (typeof at !== 'number' || !Number.isInteger(at)) throw new HttpError(400, 'Send the revision of the app the change was made at.', 'bad_request');
            if (at !== app.revision) throw new HttpError(409, 'The app changed since it was read.', 'conflict');
            return at;
        };
        const appOf = (id: string): ReachedApp => {
            const found = gathered.apps.find((app) => app.id === id);
            if (found === undefined) throw new HttpError(404, 'There is no such app', 'not_found');
            return found;
        };
        const to = body['to'];
        const setText = (): OwnerLocaleChange => ({ op: 'setText', source: text.source, values });
        if (to === 'here' && text.layer === 'app') {
            const app = appOf(text.places[0]?.appId ?? '');
            return { appRevision: await writePlaces(app, text.places, values, appAt(app)) };
        }
        // "Save to N apps" is what the person agreed to: N must still be how many apps show the text
        if (to === 'all' && body['uses'] !== text.apps.length) throw new HttpError(409, 'The apps that show this text changed since it was read.', 'conflict');
        if (to === 'here' || to === 'all') return { ownerRevision: await ownerWrite(gathered, [setText()], revisions['owner'], user) };
        if (to === 'copy') {
            const app = appOf(typeof body['copyFor'] === 'string' ? body['copyFor'] : '');
            const places = text.places.filter((place) => place.appId === app.id);
            if (places.length === 0) throw new HttpError(400, 'That app does not show the text.', 'bad_request');
            // The owner's or the component's translation stays where the copy names none
            const copied = { ...Object.fromEntries(Object.entries(text.seen)), ...Object.fromEntries(Object.entries(values).filter(([, each]) => each !== '')) };
            return { appRevision: await writePlaces(app, places, copied, appAt(app)) };
        }
        if (to === 'share' && text.layer === 'app') {
            const app = appOf(text.places[0]?.appId ?? '');
            // Both revisions are checked before either write; the app's own translations go first, so a failed owner
            // write leaves the text the owner's words at worst, never two copies
            const at = appAt(app);
            if (!gathered.canEditOwner) throw new HttpError(403, "You may not change the owner's texts.", 'forbidden');
            if (revisions['owner'] !== ownerAt) throw new HttpError(409, "The owner's locale changed since it was read.", 'conflict');
            const cleared = Object.fromEntries(Object.keys(text.own).map((code) => [code, '']));
            const appRevision = await writePlaces(app, text.places, cleared, at);
            return { ownerRevision: await ownerWrite(gathered, [setText()], revisions['owner'], user), appRevision };
        }
        throw new HttpError(400, 'Save a text here, to all apps, as a copy for one app, or share an app text.', 'bad_request');
    }

    async function owner(user: User, body: JsonRecord): Promise<JsonRecord> {
        const org = typeof body['org'] === 'string' ? body['org'] : 'me';
        const gathered = await gather(user, org, typeof body['page'] === 'string' ? body['page'] : '');
        const change = ownerLocaleChange(body['change']);
        if (change.op !== 'addLanguage' && change.op !== 'removeLanguage') throw new HttpError(400, 'Change a language here; save a text with save.', 'bad_request');
        return { ownerRevision: await ownerWrite(gathered, [change], body['revision'], user) };
    }

    return async (request, response, method, path, who) => {
        const url = new URL(request.url ?? '/', 'http://magnetic');
        if (method === 'GET' && path === '/m2/api/locale/board') {
            context.sendJson(response, 200, await board(request, who.user, url));
            return true;
        }
        if (method === 'POST' && path === '/m2/api/locale/save') {
            const body = await context.readJson(request);
            if (!isRecord(body)) throw new HttpError(400, 'Send a JSON object.', 'bad_request');
            context.sendJson(response, 200, await save(who.user, body));
            return true;
        }
        if (method === 'POST' && path === '/m2/api/locale/owner') {
            const body = await context.readJson(request);
            if (!isRecord(body)) throw new HttpError(400, 'Send a JSON object.', 'bad_request');
            context.sendJson(response, 200, await owner(who.user, body));
            return true;
        }
        return false;
    };
}
