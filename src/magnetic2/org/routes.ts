import type { IncomingMessage } from 'node:http';
import { HttpError } from '@punyts/stateui-mcp';
import type { User } from '../../accounts/Accounts.js';
import { AppMakeError, createApp } from '../../apps/createApp.js';
import { createOrgApp } from '../../server/orgRoutes.js';
import { StateGrants } from '../../grants/StateGrants.js';
import { OrgError } from '../../orgs/Orgs.js';
import { PendingRequests } from '../../requests/PendingRequests.js';
import { principalsOf } from '../../server/dataRoutes.js';
import { OwnerNumbers } from '../../statenet/OwnerNumbers.js';
import { choiceFlags, countFlags, nameWords } from '../board/words.js';
import type { M2Context, M2RouteHandler } from '../types.js';
import { m2Url } from '../urls.js';
import { emptyDataSelection } from './cards.js';
import { connectionsOf, dataBoardOf, dayOf, languagesOf, orgBoardOf, partsOf, scopeOf } from './server.js';
import type { OrgParts, OrgScope } from './server.js';

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The org roles the panel words by, and the person's own workspace */
export const ORG_PANEL_ROLES = ['owner', 'admin', 'builder', 'member', 'own'] as const;

/** The starter patterns New app (S14) offers beside a blank screen: library screen patterns that need no dataset */
export const STARTER_PATTERNS = ['side-navigation', 'top-navigation', 'settings'] as const;

/** A theme name, as the parts' names are */
const THEME_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
/** How many fields of a dataset's model the Data panel lists before "and N more" */
const FIELDS_SHOWN = 4;

/** Dollars as data: whole when whole ("$371"), else to the cent */
const dollars = (amount: number): string => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: Number.isInteger(Math.round(amount * 100) / 100) ? 0 : 2, maximumFractionDigits: 2 }).format(amount);

/** A language's name in the viewer's language ("French" for English readers), or its code */
function nameIn(viewer: string, code: string): string {
    try {
        const name = new Intl.DisplayNames([viewer], { type: 'language' }).of(code);
        return name === undefined || name === code ? code : name.charAt(0).toLocaleUpperCase(viewer) + name.slice(1);
    } catch {
        return code;
    }
}

/** How many records of a dataset the Data panel shows */
export const RECORDS_SHOWN = 50;

const ROUTES = {
    board: /^\/m2\/api\/org\/([^/]+)\/board$/,
    defaults: /^\/m2\/api\/org\/([^/]+)\/defaults$/,
    newApp: /^\/m2\/api\/org\/([^/]+)\/new$/,
    apps: /^\/m2\/api\/org\/([^/]+)\/apps$/,
    data: /^\/m2\/api\/org\/([^/]+)\/data$/
};

/** The name the person's own workspace goes by, in their language */

/** An org's policy, or none for the person's own workspace */
async function policyOf(context: M2Context, scope: OrgScope) {
    return scope.org === undefined ? undefined : context.policies.get(scope.org.id);
}

/** The theme a new app of the org takes: the org's default for new apps when the workspace still has it */
function defaultThemeOf(parts: OrgParts, chosen: string | undefined): string {
    return chosen !== undefined && parts.themes.includes(chosen) ? chosen : '';
}

/** The languages of the org as data: their codes, the default first */
const codesOf = (languages: readonly { readonly code: string }[]): string => languages.map((language) => language.code).join(', ');

/**
 * The org group's endpoints under `/m2/api/org/` (docs/design/magnetic-boards.md S2, S9, S14). Each reads with the
 * services the current UI uses (Orgs, AppAccess, the workspace's parts, Budgets, OrgPolicies, Connections, the pending
 * requests and the owner's locale) and checks the person's role itself:
 *
 * - `GET <org>/board`: the org board, with the panel's record: the org's defaults for new apps, this month's numbers
 *   (owners and admins) and the languages that lack texts;
 * - `POST <org>/defaults` `{ theme }`: the theme new apps of the org take (owners and admins; the org's policy);
 * - `GET <org>/new`: New app's board and what a new app uses from the org;
 * - `POST <org>/apps` `{ name, pattern }`: makes an app in the org (builders and up) or the person's own workspace,
 *   from a starter pattern or blank, with the org's default theme; answers its id and address;
 * - `GET <org>/data`: the Data board and each card's details: a dataset's fields, who may change it, the changes
 *   waiting for approval and its first records (owners and admins), a model's fields, a connection's calls.
 *
 * `<org>` is an org's id or `me`
 */
export function orgRoutes(context: M2Context): M2RouteHandler {
    const owners = new OwnerNumbers(context.db);
    const pending = new PendingRequests(context.db);
    // Only its reads of dataset settings are used, which need no keys
    const settings = new StateGrants(context.db, undefined as never, context.policies, owners);

    async function board(request: IncomingMessage, user: User, orgId: string): Promise<Json> {
        const scope = await scopeOf(context, user, orgId);
        const look = await context.lookOf(request, user.id);
        const parts = await partsOf(context, user, scope);
        const [languages, policy, people, spent, spend] = await Promise.all([
            languagesOf(context, parts, scope),
            policyOf(context, scope),
            scope.org === undefined ? Promise.resolve(undefined) : context.orgs.members(user.id, scope.org.id).then((members) => members.length),
            scope.manages ? context.budgets.workspaceSpent(scope.workspaceId) : Promise.resolve(0),
            scope.manages ? context.budgets.workspaceSpend(scope.workspaceId) : Promise.resolve([])
        ]);
        const built = orgBoardOf(scope, parts, { ...(people !== undefined && { people }), languages });
        const warnings = languages.languages
            .filter((language) => !language.base && language.missing > 0)
            .map((language) => ({ id: `w${language.code}`, name: nameIn(look.language, language.code), missing: language.missing, ...countFlags('missing', language.missing) }));
        const theme = defaultThemeOf(parts, policy?.newAppTheme);
        return {
            board: built,
            record: {
                title: scope.name,
                orgName: scope.name,
                ownSpace: scope.name === '',
                notOwnSpace: scope.name !== '',
                ...choiceFlags('role', scope.role, ORG_PANEL_ROLES),
                themes: parts.themes.map((name) => ({ id: name, name: nameWords(name) })),
                defaultTheme: theme,
                themeShown: theme === '' ? '' : nameWords(theme),
                noTheme: theme !== '',
                languages: codesOf(languages.languages),
                editDefaults: scope.org !== undefined && scope.manages,
                noEditDefaults: !(scope.org !== undefined && scope.manages),
                spent: Math.round(spent * 100) / 100,
                spentShown: dollars(spent),
                requests: spend.reduce((sum, each) => sum + each.requests, 0),
                requestsShown: new Intl.NumberFormat('en-US').format(spend.reduce((sum, each) => sum + each.requests, 0)),
                noMonth: !scope.manages,
                warnings,
                noWarnings: warnings.length === 0,
                noOrgActions: scope.org === undefined || !scope.manages
            },
            links: scope.org === undefined ? {} : { invite: `${m2Url.people(scope.org.id)}?panel=invite`, settings: `/settings/orgs/${scope.org.id}` }
        };
    }

    async function newApp(request: IncomingMessage, user: User, orgId: string): Promise<Json> {
        const scope = await scopeOf(context, user, orgId);
        const look = await context.lookOf(request, user.id);
        const parts = await partsOf(context, user, scope);
        const [languages, policy] = await Promise.all([languagesOf(context, parts, scope), policyOf(context, scope)]);
        const built = orgBoardOf(scope, parts, { languages, newApp: true });
        const theme = defaultThemeOf(parts, policy?.newAppTheme);
        return {
            board: built,
            record: {
                title: scope.name,
                orgName: scope.name,
                ownSpace: scope.name === '',
                notOwnSpace: scope.name !== '',
                useTheme: theme === '' ? '' : nameWords(theme),
                noUseTheme: theme === '',
                useData: parts.datasets.map((dataset) => nameWords(dataset.name)).join(', '),
                noUseData: parts.datasets.length === 0,
                useLanguages: codesOf(languages.languages),
                noBuild: !scope.builds,
                builds: scope.builds
            }
        };
    }

    /** Makes an app where the address is, as `/new` and `POST /orgs/<id>/apps` do, from a starter pattern and with the org's default theme */
    async function makeApp(user: User, orgId: string, body: unknown): Promise<Json> {
        const scope = await scopeOf(context, user, orgId);
        const typed = isRecord(body) && typeof body['name'] === 'string' ? body['name'] : '';
        const pattern = isRecord(body) && typeof body['pattern'] === 'string' ? body['pattern'] : '';
        if (pattern !== '' && pattern !== 'blank' && !(STARTER_PATTERNS as readonly string[]).includes(pattern)) throw new HttpError(400, 'Choose one of the starters offered.', 'invalid_request');
        if (scope.org !== undefined) {
            try {
                await context.orgs.require(scope.org.id, user.id, 'builder');
            } catch (error) {
                if (error instanceof OrgError) throw new HttpError(error.status, error.message, 'forbidden');
                throw error;
            }
        } else {
            // An org that keeps its people's apps in the org: none of their own
            const policies = await context.policies.ofMember(user.id);
            if ([...policies.values()].some((policy) => policy.personalWorkspaces === false)) throw new HttpError(403, 'Your org keeps apps in the org: make it there.', 'forbidden');
        }
        // The current UI's creation (src/apps/createApp.ts), with the starter chosen and the org's default theme
        const parts = await partsOf(context, user, scope);
        const theme = defaultThemeOf(parts, (await policyOf(context, scope))?.newAppTheme);
        const starter = { ...(pattern !== '' && pattern !== 'blank' && { home: { pattern } }), ...(theme !== '' && { themes: [theme] }) };
        let created: { readonly id: string; readonly name: string };
        try {
            created = scope.org !== undefined ? await createOrgApp(context, user.id, scope.org.id, scope.workspaceId, typed, starter) : await createApp(context.toolsOf(await context.workspaces.get(scope.workspaceId)), typed, starter);
        } catch (error) {
            if (error instanceof AppMakeError) throw new HttpError(400, error.message, 'invalid_request');
            if (error instanceof OrgError) throw new HttpError(error.status, error.message, error.status === 403 ? 'forbidden' : 'invalid_request');
            throw error;
        }
        context.report('App made from magnetic2', { app: created.id, workspace: scope.workspaceId });
        return { id: created.id, name: created.name, href: m2Url.app(orgId, created.id) };
    }

    async function setDefaults(user: User, orgId: string, body: unknown): Promise<Json> {
        const scope = await scopeOf(context, user, orgId);
        if (scope.org === undefined) throw new HttpError(404, 'Your own apps have no org defaults.', 'not_found');
        const theme = isRecord(body) ? body['theme'] : undefined;
        if (theme !== null && theme !== '' && (typeof theme !== 'string' || !THEME_NAME.test(theme))) throw new HttpError(400, 'Name one of the org’s themes, or none.', 'invalid_request');
        if (typeof theme === 'string' && theme !== '' && !(await partsOf(context, user, scope)).themes.includes(theme)) throw new HttpError(400, 'The org has no theme by that name.', 'invalid_request');
        try {
            const policy = await context.policies.set(user.id, scope.org.id, { newAppTheme: typeof theme === 'string' && theme !== '' ? theme : null });
            return { theme: policy.newAppTheme ?? '' };
        } catch (error) {
            if (error instanceof OrgError) throw new HttpError(error.status, error.message, 'forbidden');
            throw error;
        }
    }

    /** Who asked for each pending change, by the person's or org's name; '' when no longer known */
    async function askersOf(subjects: readonly string[]): Promise<Map<string, string>> {
        const ids = new Map<string, string>();
        for (const subject of new Set(subjects)) ids.set(subject, (await owners.idOfName(subject)).replace(/^org:/, ''));
        const principals = await principalsOf(context.db, [...ids.values()]);
        return new Map([...ids].map(([subject, id]) => [subject, principals.get(id)?.name === id ? '' : (principals.get(id)?.name ?? '')]));
    }

    async function data(request: IncomingMessage, user: User, orgId: string): Promise<Json> {
        const scope = await scopeOf(context, user, orgId);
        const look = await context.lookOf(request, user.id);
        const parts = await partsOf(context, user, scope);
        const [connections, rights, waiting] = await Promise.all([
            connectionsOf(context, scope.workspaceId),
            settings.datasetSettings(scope.workspaceId).catch(() => new Map()),
            scope.manages ? pending.of([scope.workspaceId]).catch(() => []) : Promise.resolve([])
        ]);
        const askers = await askersOf(waiting.map((each) => each.subject));
        const built = dataBoardOf(scope, parts, connections);
        const details: Record<string, Json> = {};
        for (const [id, detail] of Object.entries(built.details)) details[id] = { ...emptyDataSelection(), ...detail, ...choiceFlags('kind', id.slice(0, id.indexOf(':')), ['org', 'branch', 'model', 'dataset', 'connection']) };
        const fieldRows = (model: string) =>
            (parts.models.find((each) => each.name === model)?.fields ?? []).map((field) => ({ id: `f_${field.name}`, name: field.name, type: field.type, required: field.required, optional: !field.required }));
        for (const id of Object.keys(details)) Object.assign(details[id] as Json, { noLine: id.startsWith('dataset:'), moreFields: 0, noMoreFields: true });
        for (const model of parts.models) Object.assign(details[`model:${model.name}`] ?? {}, { fields: fieldRows(model.name), noFields: model.fields.length === 0, model: nameWords(model.name) });
        for (const connection of connections) Object.assign(details[`connection:${connection.name}`] ?? {}, { calls: connection.calls.map((call, index) => ({ id: `c${index}`, call })), noCalls: connection.calls.length === 0 });
        for (const dataset of parts.datasets) {
            const detail = details[`dataset:${dataset.name}`];
            if (detail === undefined) continue;
            const setting = rights.get(dataset.name) ?? { rights: 'write', requestDays: 7 };
            const asked = waiting.filter((each) => each.dataset === dataset.name).map((each) => ({
                id: `r_${each.id}`,
                request: each.id,
                by: askers.get(each.subject) ?? '',
                at: dayOf(each.at),
                href: `/requests/${encodeURIComponent(scope.workspaceId)}/${encodeURIComponent(dataset.name)}/${encodeURIComponent(each.id)}`
            }));
            let rows: Json[] = [];
            let columns: Json = {};
            if (scope.manages) {
                const found = await parts.services.parts.findByName('data', dataset.name).catch(() => undefined);
                const records = isRecord((found?.body as unknown as Json | undefined)?.['records']) ? ((found?.body as unknown as Json)['records'] as Json) : {};
                rows = Object.entries(records).slice(0, RECORDS_SHOWN).map(([key, record]) => ({ ...(isRecord(record) ? record : { value: record }), key }));
                columns = Object.fromEntries((parts.models.find((each) => each.name === dataset.model)?.fields ?? []).slice(0, 6).filter((field) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(field.name)).map((field) => [`c_${field.name}`, { _title: field.name, field: field.name }]));
            }
            Object.assign(detail, {
                model: nameWords(dataset.model),
                fields: fieldRows(dataset.model).slice(0, FIELDS_SHOWN),
                noFields: fieldRows(dataset.model).length === 0,
                moreFields: Math.max(0, fieldRows(dataset.model).length - FIELDS_SHOWN),
                noMoreFields: fieldRows(dataset.model).length <= FIELDS_SHOWN,
                ...choiceFlags('rights', setting.rights, ['write', 'request']),
                noRights: false,
                requestDays: setting.requestDays,
                waiting: asked,
                noWaiting: asked.length === 0,
                hasWaiting: asked.length > 0,
                records: rows,
                columns,
                noRecords: !scope.manages,
                reviewsHref: '/requests'
            });
        }
        return {
            board: { ...built, details, empty: emptyDataSelection() },
            record: {
                title: scope.name,
                orgName: scope.name,
                ownSpace: scope.name === '',
                notOwnSpace: scope.name !== '',
                manages: scope.manages,
                noManage: !scope.manages,
                datasetCount: parts.datasets.length,
                modelCount: parts.models.length,
                connectionCount: connections.length,
                hasData: parts.datasets.length + parts.models.length + connections.length > 0,
                connectionsHref: '/settings/connections'
            }
        };
    }

    return async (request, response, method, path, who) => {
        let match: RegExpExecArray | null;
        if ((match = ROUTES.board.exec(path)) !== null && method === 'GET') {
            context.sendJson(response, 200, await board(request, who.user, decodeURIComponent(match[1] as string)));
            return true;
        }
        if ((match = ROUTES.defaults.exec(path)) !== null && method === 'POST') {
            context.sendJson(response, 200, await setDefaults(who.user, decodeURIComponent(match[1] as string), await context.readJson(request)));
            return true;
        }
        if ((match = ROUTES.newApp.exec(path)) !== null && method === 'GET') {
            context.sendJson(response, 200, await newApp(request, who.user, decodeURIComponent(match[1] as string)));
            return true;
        }
        if ((match = ROUTES.apps.exec(path)) !== null && method === 'POST') {
            context.sendJson(response, 201, await makeApp(who.user, decodeURIComponent(match[1] as string), await context.readJson(request)));
            return true;
        }
        if ((match = ROUTES.data.exec(path)) !== null && method === 'GET') {
            context.sendJson(response, 200, await data(request, who.user, decodeURIComponent(match[1] as string)));
            return true;
        }
        return false;
    };
}
