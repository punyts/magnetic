import type { IncomingMessage } from 'node:http';
import type { User } from '../../accounts/Accounts.js';
import { ORG_ROLES } from '../../orgs/Orgs.js';
import type { Membership } from '../../orgs/Orgs.js';
import type { Preferences } from '../../prefs/Preferences.js';
import { choiceFlags, nameWords } from '../board/words.js';
import { m2TextsOf } from '../texts.js';
import type { M2Context } from '../types.js';
import { ASK_LEVELS, FRAME_LEVEL_CODES } from './FramePage.js';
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
    /** The screen's title at a screen's level (its name when it has none), else '' */
    readonly screenTitle: string;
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
    let app: { id: string; name: string; permission: string; screens: Record<string, unknown> } | undefined;
    const memberships = await context.orgs.of(user.id);
    if (matched.params.appId !== undefined) {
        // An id that is no app's, whatever its form, is not found
        const reached = await context.reach(user.id, matched.params.appId).catch(() => undefined);
        if (reached === undefined) return { missing: true };
        // An app's words are its document's title; its name is the slug the tools know it by
        const body = (await reached.services.parts.findByName('apps' as never, reached.app.name).catch(() => undefined))?.body as { title?: unknown; screens?: unknown } | undefined;
        const title = typeof body?.title === 'string' && body.title.trim() !== '' ? body.title : reached.app.name;
        const screens = typeof body?.screens === 'object' && body.screens !== null ? (body.screens as Record<string, unknown>) : {};
        app = { id: reached.app.id, name: title, permission: reached.permission, screens };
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
    const screen = params.screen === undefined ? undefined : (app?.screens[params.screen] as { title?: unknown } | undefined);
    const screenTitle = params.screen === undefined ? '' : typeof screen?.title === 'string' && screen.title.trim() !== '' ? screen.title : params.screen;
    const crumbs = crumbsOf(matched.key, params, org, app?.name, words, screenTitle);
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
            screenTitle,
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
 * The breadcrumb of a level as words, for the page's title: at the person's levels "You" and its own; at an org's,
 * from the org down (the org's name or "Your own apps", the app's, the parts' and the level's own). The frame's
 * document has the same crumbs (`crumbFlags`); names are data, fixed words the frame's texts in the person's language
 */
export function crumbsOf(key: M2PageKey, params: M2Params, org: Membership | undefined, appName: string | undefined, words: Readonly<Record<string, string>>, screenTitle = ''): Crumb[] {
    const w = (name: string): string => words[`m2.frame.crumb.${name}`] ?? name;
    const you: Crumb = { label: w('you'), href: m2Url.you() };
    if (key === 'you') return [you];
    if (key === 'yourData') return [you, { label: w('yourData'), href: m2Url.yourData() }];
    const orgId = params.orgId ?? 'me';
    const crumbs: Crumb[] = [{ label: org?.name ?? words['m2.frame.ownSpace'] ?? '', href: m2Url.org(orgId) }];
    const appId = params.appId;
    if (appId !== undefined) crumbs.push({ label: appName ?? appId, href: m2Url.app(orgId, appId) });
    if (key === 'theme' || key === 'logic') crumbs.push({ label: w('parts'), href: m2Url.org(orgId) });
    const own: Partial<Record<M2PageKey, string>> = {
        newApp: w('newApp'),
        people: w('people'),
        plan: w('plan'),
        signIn: w('signIn'),
        screen: screenTitle || (params.screen ?? ''),
        appSettings: w('settings'),
        turn: w('turn'),
        theme: nameWords(params.theme ?? ''),
        logic: nameWords(params.logic ?? ''),
        data: w('data'),
        locale: w('locale')
    };
    const last = own[key];
    return last === undefined ? crumbs : [...crumbs, { label: last, href: pathOf(key, params) }];
}

/** The levels whose last crumb is a name (a screen, a theme, a logic module), not the frame's words */
const NAMED_LEVELS: readonly M2PageKey[] = ['screen', 'theme', 'logic'];

/**
 * Which of the frame's crumbs show (`F.c*`, true for hidden) and the names they show: the frame's document has every
 * crumb with its words and the separators, and the flags pick the level's. Codes and names only
 */
export function crumbFlags(key: M2PageKey, params: M2Params, org: Membership | undefined, appName: string | undefined, screenTitle = ''): Record<string, unknown> {
    const atPerson = key === 'you' || key === 'yourData';
    const own = !atPerson && org === undefined;
    const hasApp = !atPerson && params.appId !== undefined;
    const parts = key === 'theme' || key === 'logic';
    const levelName = NAMED_LEVELS.includes(key);
    const levelWords = (FRAME_LEVEL_CODES as readonly string[]).includes(key) && key !== 'yourData';
    const hasLevel = levelName || levelWords;
    const orgLast = !atPerson && !hasApp && !parts && !hasLevel;
    const appLast = hasApp && !hasLevel;
    return {
        names: { org: org?.name ?? '', app: hasApp ? (appName ?? '') : '', level: key === 'screen' ? screenTitle || (params.screen ?? '') : key === 'theme' ? nameWords(params.theme ?? '') : key === 'logic' ? nameWords(params.logic ?? '') : '' },
        ...choiceFlags('level', levelWords ? key : '', FRAME_LEVEL_CODES),
        cYouLink: key !== 'yourData',
        cYouLast: key !== 'you',
        cSepData: key !== 'yourData',
        cDataLink: key !== 'yourData',
        cOrgLink: atPerson || own || orgLast,
        cOwnLink: atPerson || !own || orgLast,
        cOrgLast: atPerson || own || !orgLast,
        cOwnLast: atPerson || !own || !orgLast,
        cSepApp: !hasApp,
        cAppLink: !hasApp || appLast,
        cAppLast: !appLast,
        cSepParts: !parts,
        cParts: !parts,
        cSepLevel: !hasLevel,
        cLevelName: !levelName,
        cLevelWords: !levelWords
    };
}

const ROLE_RANK: readonly string[] = ['owner', 'admin', 'builder', 'member'];

/** The people of each org: its members and the invites still open */
async function peopleOf(context: M2Context, orgIds: readonly string[]): Promise<Map<string, number>> {
    if (orgIds.length === 0) return new Map();
    const rows = (
        await context.db.query<{ org_id: string; count: string }>(
            `SELECT org_id, count(*)::text AS count FROM (
                 SELECT org_id FROM org_member WHERE org_id = ANY($1)
                 UNION ALL SELECT org_id FROM org_invite WHERE org_id = ANY($1) AND accepted_at IS NULL AND declined_at IS NULL AND expires_at > now()
             ) people GROUP BY org_id`,
            [orgIds]
        )
    ).rows;
    return new Map(rows.map((row) => [row.org_id, Number(row.count)]));
}

/**
 * The rail's orgs: the open one first (the org of the address, else the one the person has the highest role in),
 * then the others by name. The open org shows its board and, to an owner or admin, its people, plan and sign-in;
 * the entry of the level shown is selected
 */
async function railOrgs(context: M2Context, memberships: readonly Membership[], where: M2Where): Promise<{ open: Record<string, unknown> | undefined; orgs: Record<string, unknown>[] }> {
    const ranked = [...memberships].sort((a, b) => ROLE_RANK.indexOf(a.role) - ROLE_RANK.indexOf(b.role) || a.name.localeCompare(b.name));
    const open = memberships.find((membership) => membership.id === where.orgId) ?? ranked[0];
    const ordered = open === undefined ? [] : [open, ...memberships.filter((membership) => membership.id !== open.id)];
    const people = await peopleOf(context, open === undefined ? [] : [open.id]);
    const atOrg = open !== undefined && where.orgId === open.id;
    const admin = open !== undefined && ADMIN_ROLES.includes(open.role);
    return {
        open:
            open === undefined
                ? undefined
                : {
                      id: open.id,
                      name: open.name,
                      people: admin ? String(people.get(open.id) ?? '') : '',
                      notAdmin: !admin,
                      onBoard: atOrg && !['people', 'plan', 'signIn'].includes(where.key),
                      onPeople: atOrg && where.key === 'people',
                      onPlan: atOrg && where.key === 'plan',
                      onSignIn: atOrg && where.key === 'signIn',
                      ...roleNot(open.role)
                  },
        orgs: ordered.slice(1).map((membership) => ({ id: membership.id, name: membership.name, ...roleNot(membership.role) }))
    };
}

const roleNot = (role: string): Record<string, boolean> => choiceFlags('role', role, ORG_ROLES);

/** An amount in dollars as the person's language writes it, without cents when it is whole */
function dollars(amount: number, language: string): string {
    const whole = Math.round(amount * 100) % 100 === 0;
    return new Intl.NumberFormat(language, { style: 'currency', currency: 'USD', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(amount);
}

/** The first day of next month, as the person's language writes a day and a month */
function nextMonth(now: Date, language: string): string {
    const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 12));
    return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(first);
}

/** What the rail's agent-use meter shows: the person's allowance with what they bought, else today's limit, else no limit */
async function meterOf(context: M2Context, userId: string, language: string): Promise<Record<string, unknown> | undefined> {
    const spent = await context.budgets.spent(userId);
    const allowance = await context.budgets.allowanceOf(userId);
    if (allowance !== undefined) {
        const max = allowance + spent.bought;
        return { value: spent.total, max, spent: dollars(spent.total, language), limit: dollars(max, language), resets: nextMonth(new Date(), language) };
    }
    const daily = context.budgets.limits.dailyPerUser;
    return daily === undefined ? undefined : { value: spent.today, max: daily, spent: dollars(spent.today, language), limit: dollars(daily, language), resets: '' };
}

/** The rail's fields: the open org (none when the person is in no org), the others and their flags */
function railOf(rail: { open: Record<string, unknown> | undefined; orgs: Record<string, unknown>[] }): Record<string, unknown> {
    return { open: rail.open ?? { id: '', name: '', people: '', notAdmin: true, onBoard: false, onPeople: false, onPlan: false, onSignIn: false }, orgs: rail.orgs, noOpen: rail.open === undefined, noOrgs: rail.orgs.length === 0 };
}

/** The levels without an agent box (S8, S11, S12, S16) */
const NO_AGENT: readonly M2PageKey[] = ['people', 'plan', 'signIn', 'appSettings'];

/** Which ask the agent box shows: the level's own, else the app's, the org's or the person's */
function askLevel(key: M2PageKey, hasApp: boolean, atPerson: boolean): string {
    if ((ASK_LEVELS as readonly string[]).includes(key)) return key;
    return hasApp ? 'app' : atPerson ? 'you' : 'org';
}

/** The initials of a name: its first two words' first letters, or a one-word name's first two letters */
export function initialsOf(name: string): string {
    const words = name.trim().split(/\s+/).filter((word) => word !== '');
    const letters = words.length >= 2 ? `${words[0]?.charAt(0) ?? ''}${words[1]?.charAt(0) ?? ''}` : (words[0] ?? '').slice(0, 2);
    return letters.toUpperCase();
}

/**
 * The frame's record (`$.data.frame`) for a place: the page shown, the breadcrumb's flags and names, the person,
 * their orgs, agent use, the level's actions and the agent box's scope. Real data, codes and flags; no words
 */
export async function frameOf(context: M2Context, user: User, found: Extract<M2Found, { where: M2Where }>, look: Preferences): Promise<Record<string, unknown>> {
    const { where, info, org } = found;
    const words = m2TextsOf(look.language);
    const appName = where.appName === '' ? undefined : where.appName;
    const memberships = await context.orgs.of(user.id);
    const meter = await meterOf(context, user.id, look.language);
    const atPerson = where.orgId === '';
    const hasApp = where.appId !== '';
    const action = (name: string): boolean => !(info.actions as readonly string[]).includes(name);
    // The agent box asks about the app, else the org, else the person ("You")
    const scope = hasApp ? where.appName : atPerson ? '' : (org?.name ?? words['m2.frame.ownSpace'] ?? '');
    return {
        page: where.page,
        title: where.title,
        appId: where.appId,
        crumbLinks: Object.fromEntries(
            [['you', m2Url.you()], ['data', m2Url.yourData()], ...(atPerson ? [] : [['org', m2Url.org(where.orgId)]]), ...(hasApp ? [['app', m2Url.app(where.orgId, where.appId)]] : [])]
        ),
        ...crumbFlags(where.key, where.params, org, appName, where.screenTitle),
        words: { you: words['m2.frame.agent.you'], agent: words['m2.frame.agent.name'], done: words['m2.frame.agent.done'] },
        // `mark` is the initials as words, so the rail's avatar draws both letters of a one-word name
        person: { name: user.name, initials: initialsOf(user.name), mark: Array.from(initialsOf(user.name)).join(' '), picture: user.picture ?? '' },
        ...choiceFlags('ask', askLevel(where.key, hasApp, atPerson), ASK_LEVELS),
        cYouPhone: atPerson,
        atScreen: where.key === 'screen',
        noScreenBar: where.key !== 'screen',
        findShut: true,
        ...railOf(await railOrgs(context, memberships, where)),
        atPerson,
        meter: meter ?? { value: 0, max: 0, spent: '', limit: '', resets: '' },
        scope,
        ask: '',
        askOff: !hasApp && where.key !== 'newApp',
        notice: '',
        noMeter: meter === undefined,
        noResets: meter === undefined || meter['resets'] === '',
        noLimit: meter !== undefined,
        noNewApp: action('newApp'),
        noPreview: !hasApp || action('preview'),
        noPublish: !hasApp || action('publish'),
        noAddLanguage: action('addLanguage'),
        noNewDataset: action('newDataset'),
        noAgent: NO_AGENT.includes(where.key),
        noScope: scope === '',
        noScopeYou: scope !== '',
        noThreadButton: !hasApp || where.query['agent'] === 'thread',
        noThread: where.query['agent'] !== 'thread',
        noNotice: true,
        // Whether the person hid the rail beside the board, kept in their preferences
        railShut: look.railShut === true,
        // Whether the person shut the right panel beside the boards to its strip, kept in their preferences
        panelShut: look.panelShut === true
    };
}

/** The browser tab's title of a place: the level's name and Magnetic */
export const tabTitleOf = (where: M2Where): string => `${where.title} · Magnetic`;

/** The address a signed-out person is sent to sign in from */
export function signInFor(request: IncomingMessage): string {
    return `/signin?next=${encodeURIComponent(request.url ?? '/m2')}`;
}
