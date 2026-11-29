import type { IncomingMessage } from 'node:http';
import type { User } from '../../accounts/Accounts.js';
import { ORG_ROLES } from '../../orgs/Orgs.js';
import type { Membership } from '../../orgs/Orgs.js';
import type { Preferences } from '../../prefs/Preferences.js';
import { choiceFlags } from '../board/words.js';
import { m2TextsOf } from '../texts.js';
import type { M2Context } from '../types.js';
import { M2_QUERY, M2_QUERY_VALUE_MAX, matchM2Path, m2Url } from '../urls.js';
import type { M2PageInfo, M2PageKey, M2Params } from '../urls.js';

/** Where a person is in magnetic2, as the server checked it and the browser's page scripts get it (`page.place`) */
export interface M2Where {
    readonly key: M2PageKey;
    /** The page's name (`m2-org`) */
    readonly page: string;
    /** The address without its query, as the server writes it (an app's org corrected to where the app is) */
    readonly path: string;
    readonly params: M2Params;
    readonly query: Readonly<Record<string, string>>;
    /** The level's name, as the breadcrumb's last crumb */
    readonly title: string;
    /** The org of the address: an org's id, `me`, or '' at the person's level */
    readonly orgId: string;
    /** The workspace of the address, '' at the person's level */
    readonly workspaceId: string;
    readonly appId: string;
    readonly appName: string;
    /** What the person may do with the app: `manage`, `edit`, `use`, `view`; '' without one */
    readonly permission: string;
    /** The person's role in the org, '' for their own apps and at the person's level */
    readonly role: string;
}

/** A place found, or why not: the person is signed out, or may not see it (shown as not found) */
export type M2Found = { readonly where: M2Where; readonly info: M2PageInfo; readonly org?: Membership } | { readonly missing: true };

const ADMIN_ROLES: readonly string[] = ['owner', 'admin'];

/** The query of an address that magnetic2 keeps: short names and values only */
export function keptQuery(search: URLSearchParams): Record<string, string> {
    return Object.fromEntries([...search].filter(([name, value]) => M2_QUERY.test(name) && value.length <= M2_QUERY_VALUE_MAX));
}

/** What a path under /m2 shows a person, checked: an org they are in, an app they reach. Undefined when it is none of magnetic2's */
export async function findPlace(context: M2Context, user: User, path: string, search: URLSearchParams, look: Preferences): Promise<M2Found | undefined> {
    const matched = matchM2Path(path);
    if (matched === undefined) return undefined;
    let orgId = matched.params.orgId ?? '';
    let org: Membership | undefined;
    let workspaceId = orgId === '' ? '' : orgId === 'me' ? user.id : '';
    let app: { id: string; name: string; permission: string } | undefined;
    const memberships = await context.orgs.of(user.id);
    if (matched.params.appId !== undefined) {
        // An id that is no app's, whatever its form, is not found
        const reached = await context.reach(user.id, matched.params.appId).catch(() => undefined);
        if (reached === undefined) return { missing: true };
        app = { id: reached.app.id, name: reached.app.name, permission: reached.permission };
        workspaceId = reached.workspaceId;
        orgId = reached.workspaceId === user.id ? 'me' : (reached.orgId ?? orgId);
    }
    if (orgId !== '' && orgId !== 'me') {
        org = memberships.find((membership) => membership.id === orgId);
        if (org === undefined && app === undefined) return { missing: true };
        if (org !== undefined) workspaceId = org.workspaceId;
    }
    if (['people', 'plan', 'signIn'].includes(matched.key) && (org === undefined || !ADMIN_ROLES.includes(org.role))) return { missing: true };
    const params: M2Params = { ...matched.params, ...(orgId !== '' && { orgId }) };
    const canonical = pathOf(matched.key, params);
    const words = m2TextsOf(look.language);
    const crumbs = crumbsOf(matched.key, params, user, org, app?.name, words);
    return {
        info: matched.page,
        ...(org !== undefined && { org }),
        where: {
            key: matched.key,
            page: matched.page.name,
            path: canonical,
            params,
            query: keptQuery(search),
            title: crumbs[crumbs.length - 1]?.label ?? '',
            orgId,
            workspaceId,
            appId: app?.id ?? '',
            appName: app?.name ?? '',
            permission: app?.permission ?? '',
            role: org?.role ?? ''
        }
    };
}

/** The address of a level from what it names */
export function pathOf(key: M2PageKey, params: M2Params): string {
    const org = params.orgId ?? 'me';
    const app = params.appId ?? '';
    switch (key) {
        case 'you': return m2Url.you();
        case 'yourData': return m2Url.yourData();
        case 'org': return m2Url.org(org);
        case 'newApp': return m2Url.newApp(org);
        case 'people': return m2Url.people(org);
        case 'plan': return m2Url.plan(org);
        case 'signIn': return m2Url.signIn(org);
        case 'app': return m2Url.app(org, app);
        case 'screen': return m2Url.screen(org, app, params.screen ?? '');
        case 'appSettings': return m2Url.appSettings(org, app);
        case 'turn': return m2Url.turn(org, app);
        case 'theme': return m2Url.theme(org, params.theme ?? '');
        case 'logic': return m2Url.logic(org, params.logic ?? '');
        case 'data': return m2Url.data(org);
        case 'locale': return app === '' ? m2Url.locale(org) : m2Url.appLocale(org, app);
    }
}

/** One crumb of the breadcrumb: its words and where it goes */
export interface Crumb {
    readonly label: string;
    readonly href: string;
}

/**
 * The breadcrumb of a level, from the person down: the person's name, the org's (or "Your own apps"), the app's, and the
 * level's own. Names are data; the fixed levels' words are the frame's texts in the person's language
 */
export function crumbsOf(key: M2PageKey, params: M2Params, user: User, org: Membership | undefined, appName: string | undefined, words: Readonly<Record<string, string>>): Crumb[] {
    const w = (name: string): string => words[`m2.frame.crumb.${name}`] ?? name;
    const crumbs: Crumb[] = [{ label: user.name, href: m2Url.you() }];
    if (key === 'you') return crumbs;
    if (key === 'yourData') return [...crumbs, { label: w('yourData'), href: m2Url.yourData() }];
    const orgId = params.orgId ?? 'me';
    crumbs.push({ label: org?.name ?? words['m2.frame.ownSpace'] ?? '', href: m2Url.org(orgId) });
    const appId = params.appId;
    if (appId !== undefined) crumbs.push({ label: appName ?? appId, href: m2Url.app(orgId, appId) });
    const own: Partial<Record<M2PageKey, Crumb>> = {
        newApp: { label: w('newApp'), href: m2Url.newApp(orgId) },
        people: { label: w('people'), href: m2Url.people(orgId) },
        plan: { label: w('plan'), href: m2Url.plan(orgId) },
        signIn: { label: w('signIn'), href: m2Url.signIn(orgId) },
        screen: { label: params.screen ?? '', href: pathOf('screen', params) },
        appSettings: { label: w('settings'), href: pathOf('appSettings', params) },
        turn: { label: w('turn'), href: pathOf('turn', params) },
        theme: { label: params.theme ?? w('themes'), href: pathOf('theme', params) },
        logic: { label: params.logic ?? w('logic'), href: pathOf('logic', params) },
        data: { label: w('data'), href: pathOf('data', params) },
        locale: { label: w('locale'), href: pathOf('locale', params) }
    };
    const last = own[key];
    return last === undefined ? crumbs : [...crumbs, last];
}

const roleNot = (role: string): Record<string, boolean> => choiceFlags('role', role, ORG_ROLES);

/** What the rail's agent-use meter shows: the person's allowance with what they bought, else today's limit, else no limit */
async function meterOf(context: M2Context, userId: string): Promise<{ value: number; max: number } | undefined> {
    const spent = await context.budgets.spent(userId);
    const allowance = await context.budgets.allowanceOf(userId);
    if (allowance !== undefined) return { value: spent.total, max: allowance + spent.bought };
    const daily = context.budgets.limits.dailyPerUser;
    return daily === undefined ? undefined : { value: spent.today, max: daily };
}

/**
 * The frame's record (`$.data.frame`) for a place: the page shown, the breadcrumb, the person, their orgs and the
 * current one, agent use, the level's actions and the agent box's scope. Real data only
 */
export async function frameOf(context: M2Context, user: User, found: Extract<M2Found, { where: M2Where }>, look: Preferences): Promise<Record<string, unknown>> {
    const { where, info, org } = found;
    const words = m2TextsOf(look.language);
    const crumbs = crumbsOf(where.key, where.params, user, org, where.appName === '' ? undefined : where.appName, words);
    const keys = crumbs.map((_, index) => `c${index}`);
    const memberships = await context.orgs.of(user.id);
    const meter = await meterOf(context, user.id);
    const atPerson = where.orgId === '';
    const hasApp = where.appId !== '';
    const others = [
        ...(where.orgId === 'me' ? [] : [{ id: 'me', name: words['m2.frame.ownSpace'] ?? '', current: false, ...roleNot('') }]),
        ...memberships.filter((membership) => membership.id !== where.orgId).map((membership) => ({ id: membership.id, name: membership.name, current: false, ...roleNot(membership.role) }))
    ];
    return {
        page: where.page,
        title: where.title,
        appId: where.appId,
        crumbs: Object.fromEntries(crumbs.map((crumb, index) => [keys[index], { _label: crumb.label }])),
        crumb: keys[keys.length - 1],
        crumbLinks: Object.fromEntries(crumbs.map((crumb, index) => [keys[index], crumb.href])),
        words: { you: words['m2.frame.agent.you'], agent: words['m2.frame.agent.name'], done: words['m2.frame.agent.done'] },
        person: { name: user.name, picture: user.picture ?? '' },
        current: atPerson ? [] : [{ id: where.orgId, name: org?.name ?? words['m2.frame.ownSpace'] ?? '', ...roleNot(org?.role ?? '') }],
        orgs: others,
        meter: meter ?? { value: 0, max: 0 },
        scope: where.appName,
        ask: '',
        askOff: !hasApp && where.key !== 'newApp',
        streaming: false,
        messages: [],
        notice: '',
        noOrg: atPerson,
        noOrgAdmin: org === undefined || !ADMIN_ROLES.includes(org.role),
        noMeter: meter === undefined,
        noLimit: meter !== undefined,
        noNewApp: !info.actions.includes('newApp' as never),
        noPreview: !hasApp || !info.actions.includes('preview' as never),
        noApp: !hasApp,
        hasApp,
        noThread: where.query['agent'] !== 'thread',
        noNotice: true
    };
}

/** The address a signed-out person is sent to sign in from */
export function signInFor(request: IncomingMessage): string {
    return `/signin?next=${encodeURIComponent(request.url ?? '/m2')}`;
}
