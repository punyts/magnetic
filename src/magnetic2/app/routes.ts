import type { IncomingMessage } from 'node:http';
import { HttpError } from '@punyts/stateui-mcp';
import { OwnerLocales } from '../locale/ownerLocales.js';
import type { User } from '../../accounts/Accounts.js';
import { allows } from '../../orgs/AppAccess.js';
import { OrgError } from '../../orgs/Orgs.js';
import type { M2Context, M2RouteHandler } from '../types.js';
import { m2Url } from '../urls.js';
import { appBoard, appRecord, appTitle, callTool, isRecord, languageNames, libraryOf, need, previewDocument, reachApp, screenRecord, usageOf } from './server.js';
import type { JsonRecord, ReachedApp } from './server.js';
import { localeInfo } from '../../locale/localeInfo.js';
import { choiceFlags } from '../board/words.js';
import { TurnLedger, turnRecord } from './turns.js';

/** The address people open the app at, as the request's browser reaches the server */
function originOf(request: IncomingMessage): string {
    const forwarded = request.headers['x-forwarded-proto'];
    const protocol = typeof forwarded === 'string' && forwarded !== '' ? forwarded.split(',')[0]?.trim() : 'http';
    return `${protocol}://${request.headers.host ?? '127.0.0.1'}`;
}

const text = (body: unknown, name: string): string => (isRecord(body) && typeof body[name] === 'string' ? body[name].trim() : '');
const integer = (body: unknown, name: string): number | undefined => (isRecord(body) && typeof body[name] === 'number' && Number.isInteger(body[name]) ? body[name] : undefined);

/** The app group's endpoints answer an org's refusal as the org routes do */
async function orgCall<T>(work: () => Promise<T>): Promise<T> {
    try {
        return await work();
    } catch (error) {
        if (error instanceof OrgError) throw new HttpError(error.status, error.message, error.status === 403 ? 'forbidden' : error.status === 404 ? 'not_found' : error.status === 409 ? 'conflict' : 'bad_request');
        throw error;
    }
}

/**
 * The app group's endpoints, under `/m2/api/app/<appId>/` (docs/design/magnetic-boards.md, S3, S4, S15, S16). A person
 * who may view the app reads; edit is needed to change it, manage to share it with people or delete it. Every write is
 * one of the existing checked writes at the revision the page read:
 *
 * - `GET board[?turn=1]`: the app's board (S3) and its panel's record; with `turn`, the current turn's cards marked (S15);
 * - `GET screen?name=&node=&device=&mode=&lang=`: the screen (S4): strip, goes-to, outline, preview and node fields;
 * - `GET preview?screen=&mode=&lang=`: the app's document as the screen's preview shows it;
 * - `POST text` `{ screen, path, language, text, revision }`: one text of a node in a language (`ui_locale_write`; empty removes it);
 * - `GET settings`: the app's settings (S16): name, address, who can open it, languages;
 * - `POST rename { title, revision }`: `ui_app_configure`, the agent's checked write;
 * - `POST delete { confirm, revision }`: `ui_delete` of the app, for people who manage it, with its name typed;
 * - `POST member { email }`: the org member with that email, to give the app to through the org's access endpoint;
 * - `POST turn/begin`, `POST turn/end { cost }`, `GET turn`, `POST turn/keep { turn }`, `POST turn/undo { turn }`: the
 *   agent's turns of the person in the app (S15), kept in this server's memory.
 */
export function appRoutes(context: M2Context): M2RouteHandler {
    const ledger = new TurnLedger();

    async function board(user: User, app: ReachedApp, request: IncomingMessage, marked: boolean): Promise<JsonRecord> {
        const turn = ledger.turns(user.id, app.part.id)[0];
        const marks = new Set(marked && turn !== undefined && turn.state === 'open' ? turn.changes.map((change) => change.card) : []);
        const owner = await new OwnerLocales(context.db).read(app.workspaceId).catch(() => ({ texts: [] as { source: string; values: Record<string, string> }[] }));
        const tree = await appBoard(app, marks, new Map(owner.texts.map((text) => [text.source, text.values as Record<string, string>])));
        return {
            revision: app.part.revision,
            board: tree,
            record: await appRecord(context, user, app, originOf(request)),
            links: { settings: m2Url.appSettings(app.org, app.part.id), turn: m2Url.turn(app.org, app.part.id), app: m2Url.app(app.org, app.part.id) }
        };
    }

    async function settings(user: User, app: ReachedApp, request: IncomingMessage): Promise<JsonRecord> {
        const personal = app.orgId === undefined;
        const manage = allows(app.permission, 'manage');
        let openToOrg = false;
        const people: JsonRecord[] = [];
        if (!personal && manage) {
            const list = await orgCall(() => context.access.list(user.id, app.workspaceId, app.part.id));
            openToOrg = list.openToOrg;
            const members = await orgCall(() => context.orgs.members(user.id, app.orgId as string));
            const groups = await orgCall(() => context.orgs.groups(user.id, app.orgId as string)).catch(() => []);
            for (const entry of list.entries) {
                const name = entry.principalKind === 'user' ? members.find((member) => member.userId === entry.principalId)?.name : groups.find((group) => group.id === entry.principalId)?.name;
                people.push({
                    id: `${entry.principalKind}:${entry.principalId}`,
                    kind: entry.principalKind,
                    principalId: entry.principalId,
                    name: name ?? entry.principalId,
                    ...choiceFlags('perm', entry.permission, ['manage', 'edit', 'use', 'view'])
                });
            }
        }
        const grants = allows(app.permission, 'edit') ? await context.grants.forApp(app.workspaceId, app.part.id).catch(() => []) : [];
        const outside = new Set(grants.filter((grant) => grant.revokedAt === undefined).flatMap((grant) => Object.keys(grant.members))).size;
        const info = localeInfo(app.document, app.part.body as unknown as JsonRecord, libraryOf());
        const nameOf = languageNames((await context.lookOf(request, user.id)).language);
        const codes = [info.locale, ...info.languages.filter((code) => code !== info.locale)];
        return {
            revision: app.part.revision,
            orgId: app.orgId ?? '',
            links: { org: m2Url.org(app.org), locale: m2Url.appLocale(app.org, app.part.id), app: m2Url.app(app.org, app.part.id), turn: m2Url.turn(app.org, app.part.id), connections: `/settings/connections?w=${encodeURIComponent(app.workspaceId)}` },
            record: {
                title: appTitle(app.part),
                name: appTitle(app.part),
                address: `${originOf(request)}/apps/${app.part.id}`,
                noEdit: !allows(app.permission, 'edit'),
                noManage: !manage,
                personal,
                notPersonal: !personal,
                noOrgAccess: personal || !manage,
                openToOrg,
                people,
                noPeople: people.length === 0,
                outside: String(outside),
                languages: codes.map((code) => ({ id: `l_${code}`, name: nameOf(code) })),
                connections: [],
                noConnections: true,
                hasConnections: false,
                links: [],
                noLinks: true,
                noShare: true,
                noConfirm: true,
                confirm: '',
                email: '',
                as: 'use',
                right: 'use'
            }
        };
    }

    return async (request, response, method, path, who) => {
        const match = /^\/m2\/api\/app\/([A-Za-z0-9-]{1,64})\/([a-z]+(?:\/[a-z]+)?)$/.exec(path);
        if (match === null) return false;
        const [appId, what] = [match[1] as string, match[2] as string];
        const url = new URL(request.url ?? '/', 'http://magnetic');
        const query = (name: string): string => url.searchParams.get(name) ?? '';
        const user = who.user;
        const send = (body: unknown): true => {
            context.sendJson(response, 200, body);
            return true;
        };

        if (method === 'GET' && what === 'board') {
            const app = await reachApp(context, user, appId);
            return send(await board(user, app, request, query('turn') === '1'));
        }
        if (method === 'GET' && what === 'screen') {
            const app = await reachApp(context, user, appId);
            const shown = screenRecord(app, query('name'), query('node'), { device: query('device'), mode: query('mode'), lang: query('lang') }, (await context.lookOf(request, user.id)).language);
            return send({ revision: app.part.revision, record: shown.record, node: shown.nodePath, labelProp: shown.labelProp, valueProp: shown.valueProp, localePath: shown.localePath, nodeValue: shown.nodeValue, links: { screens: shown.screens, locale: m2Url.appLocale(app.org, app.part.id), app: m2Url.app(app.org, app.part.id), turn: m2Url.turn(app.org, app.part.id) } });
        }
        if (method === 'GET' && what === 'preview') {
            const app = await reachApp(context, user, appId);
            const screen = query('screen');
            const { document, icons } = await app.services.instanceViews.message(app.part, 'attach');
            const doc = document as unknown as JsonRecord;
            if (!isRecord(doc['screens']) || !isRecord(doc['screens'][screen])) throw new HttpError(404, 'The app has no such screen', 'not_found');
            return send({ document: previewDocument(doc, screen, query('mode'), query('lang')), icons, title: appTitle(app.part) });
        }
        if (method === 'GET' && what === 'settings') {
            const app = await reachApp(context, user, appId);
            return send(await settings(user, app, request));
        }
        if (method === 'POST' && what === 'rename') {
            const app = await reachApp(context, user, appId);
            need(app, 'edit');
            const body = await context.readJson(request);
            const title = text(body, 'title');
            const revision = integer(body, 'revision');
            if (title === '' || title.length > 120) throw new HttpError(400, 'Give the app a name of 1 to 120 characters.', 'bad_request');
            if (revision === undefined) throw new HttpError(400, 'Send the revision the page read.', 'bad_request');
            const result = await callTool(context, app.services, 'ui_app_configure', { name: app.part.name, expectedRevision: revision, title });
            return send({ revision: result['revision'] ?? null });
        }
        if (method === 'POST' && what === 'text') {
            const app = await reachApp(context, user, appId);
            need(app, 'edit');
            const body = await context.readJson(request);
            const [screen, path, language, words] = [text(body, 'screen'), text(body, 'path'), text(body, 'language'), text(body, 'text')];
            const revision = integer(body, 'revision');
            if (!/^[a-z][\w-]{0,63}$/.test(screen) || !/^root(\.[A-Za-z_][\w-]*)*\._[A-Za-z]\w*$/.test(path) || !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(language)) throw new HttpError(400, 'Send the screen, where the text is and the language.', 'bad_request');
            if (revision === undefined) throw new HttpError(400, 'Send the revision the page read.', 'bad_request');
            const result = await callTool(context, app.services, 'ui_locale_write', { app: app.part.name, screen, language, expectedRevision: revision, operations: [words === '' ? { op: 'remove', path } : { op: 'set', path, value: words }] });
            return send({ revision: result['revision'] ?? null });
        }
        if (method === 'POST' && what === 'delete') {
            const app = await reachApp(context, user, appId);
            need(app, 'manage');
            const body = await context.readJson(request);
            const confirm = text(body, 'confirm');
            const revision = integer(body, 'revision');
            if (confirm !== appTitle(app.part) && confirm !== app.part.name) throw new HttpError(400, "Type the app's name to delete it.", 'bad_request');
            if (revision === undefined) throw new HttpError(400, 'Send the revision the page read.', 'bad_request');
            await callTool(context, app.services, 'ui_delete', { kind: 'apps', name: app.part.name, expectedRevision: revision });
            return send({ deleted: true, next: m2Url.org(app.org) });
        }
        if (method === 'POST' && what === 'member') {
            const app = await reachApp(context, user, appId);
            need(app, 'manage');
            if (app.orgId === undefined) throw new HttpError(400, 'Share your own app with a link.', 'bad_request');
            const email = text(await context.readJson(request), 'email').toLowerCase();
            const members = await orgCall(() => context.orgs.members(user.id, app.orgId as string));
            const member = members.find((each) => (each.email ?? '').toLowerCase() === email);
            if (email === '' || member === undefined) throw new HttpError(404, 'No one in the org has that email. Invite them to the org first.', 'not_found');
            return send({ principalKind: 'user', principalId: member.userId, orgId: app.orgId });
        }
        if (what === 'turn' && method === 'GET') {
            const app = await reachApp(context, user, appId);
            return send({ record: turnRecord(ledger.turns(user.id, app.part.id), ledger.running(user.id, app.part.id)) });
        }
        if (what.startsWith('turn/') && method === 'POST') {
            const app = await reachApp(context, user, appId);
            need(app, 'edit');
            const body = await context.readJson(request);
            if (what === 'turn/begin') await ledger.begin(user.id, app.part.id, app.services);
            else if (what === 'turn/end') {
                const cost = isRecord(body) && typeof body['cost'] === 'number' ? body['cost'] : 0;
                await ledger.end(user.id, app.part.id, app.part.name, app.services, cost, await usageOf(app.services));
            } else if (what === 'turn/keep') ledger.keep(user.id, app.part.id, text(body, 'turn'));
            else if (what === 'turn/undo') await ledger.undo(user.id, app.part.id, text(body, 'turn'), app.services);
            else return false;
            return send({ record: turnRecord(ledger.turns(user.id, app.part.id), ledger.running(user.id, app.part.id)) });
        }
        return false;
    };
}
