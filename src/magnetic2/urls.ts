import type { M2GroupName } from './types.js';

/**
 * magnetic2's addresses (docs/design/magnetic-boards.md): every board level is a path under `/m2`, and what is selected
 * and open on it is the query. The browser's Back walks through them: the frame pushes each change of level, selection
 * or open panel onto the history.
 *
 * The query a page may use, beside its path:
 * - `sel`: the selected card or row, `<kind>:<id>` (`app:<id>`, `theme:<name>`, `share:<id>`, `invite:<id>`, ...)
 * - `panel`: a panel opened over the selection's (`invite`, `buy`, `saml`, `share`, ...)
 * - `agent=thread`: the agent box opened as a thread over the board (S15), on any level
 * - a page's own filters (`node`, `device`, `mode`, `persona`, `lang` on a screen; `app`, `layer`, `missing` on Locale)
 */

/** Where magnetic2 is served */
export const M2_BASE = '/m2';

/** An org's id in an address, or `me`: the person's own workspace */
export const ORG_ID = /^(me|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ORG = `(me|${UUID})`;
/** An app id: a random UUID, or one of the starter apps' fixed ids */
const APP = '([A-Za-z0-9-]{1,64})';
const NAME = '([a-z][a-z0-9-]{0,63})';
/** A part's name (a theme, a logic module): letters, digits, dashes and underscores */
const PART = '([A-Za-z][A-Za-z0-9_-]{0,63})';

/** The levels of the boards and pages, one per screen of the design */
export type M2Level = 'you' | 'yourData' | 'org' | 'newApp' | 'people' | 'plan' | 'signIn' | 'app' | 'screen' | 'appSettings' | 'turn' | 'theme' | 'logic' | 'data' | 'locale';

/** What a path names */
export interface M2Params {
    readonly orgId?: string;
    readonly appId?: string;
    readonly screen?: string;
    readonly theme?: string;
    readonly logic?: string;
}

/** One page of magnetic2: its PageSpec's name, the group whose folder has it, and the screens of the design it is */
export interface M2PageInfo {
    readonly name: string;
    readonly group: M2GroupName;
    readonly level: M2Level;
    /** The screens of the design (S1-S16) the page is */
    readonly screens: readonly string[];
    /** The frame's level actions shown on it */
    readonly actions: readonly M2Action[];
    /** Whether the page has a right panel (384 px): the agent box stops short of it */
    readonly panel: boolean;
}

/** The top bar's actions, a closed list: each is a button of the frame, shown on the levels that list it */
export const M2_ACTIONS = ['newApp', 'preview', 'publish', 'addLanguage', 'newDataset'] as const;
export type M2Action = (typeof M2_ACTIONS)[number];

/** Every page of magnetic2, by a short key */
export const M2_PAGES = {
    you: { name: 'm2-you', group: 'person', level: 'you', screens: ['S1', 'S13'], actions: ['newApp'], panel: true },
    yourData: { name: 'm2-your-data', group: 'person', level: 'yourData', screens: ['S10'], actions: [], panel: true },
    org: { name: 'm2-org', group: 'org', level: 'org', screens: ['S2'], actions: ['newApp'], panel: true },
    newApp: { name: 'm2-new-app', group: 'org', level: 'newApp', screens: ['S14'], actions: [], panel: true },
    people: { name: 'm2-people', group: 'org', level: 'people', screens: ['S8'], actions: [], panel: true },
    plan: { name: 'm2-plan', group: 'org', level: 'plan', screens: ['S11'], actions: [], panel: true },
    signIn: { name: 'm2-sign-in', group: 'org', level: 'signIn', screens: ['S12'], actions: [], panel: true },
    app: { name: 'm2-app', group: 'app', level: 'app', screens: ['S3'], actions: ['preview', 'publish'], panel: true },
    screen: { name: 'm2-screen', group: 'app', level: 'screen', screens: ['S4'], actions: ['preview', 'publish'], panel: true },
    appSettings: { name: 'm2-app-settings', group: 'app', level: 'appSettings', screens: ['S16'], actions: ['publish'], panel: true },
    turn: { name: 'm2-turn', group: 'app', level: 'turn', screens: ['S15'], actions: ['preview', 'publish'], panel: true },
    theme: { name: 'm2-theme', group: 'parts', level: 'theme', screens: ['S5'], actions: [], panel: true },
    logic: { name: 'm2-logic', group: 'parts', level: 'logic', screens: ['S6'], actions: [], panel: true },
    data: { name: 'm2-data', group: 'parts', level: 'data', screens: ['S9'], actions: ['newDataset'], panel: true },
    locale: { name: 'm2-locale', group: 'locale', level: 'locale', screens: ['S7'], actions: ['addLanguage'], panel: true }
} as const satisfies Record<string, M2PageInfo>;

export type M2PageKey = keyof typeof M2_PAGES;
export type M2PageName = (typeof M2_PAGES)[M2PageKey]['name'];

/** The frame around every page: its own PageSpec, owned by src/magnetic2/frame */
export const M2_FRAME = 'm2-frame';

/** A page's entry by its name */
export function pageInfo(name: string): M2PageInfo | undefined {
    return Object.values(M2_PAGES).find((page) => page.name === name);
}

/** The pages of one group */
export function pagesOfGroup(group: M2GroupName): M2PageInfo[] {
    return Object.values(M2_PAGES).filter((page) => page.group === group);
}

/** The paths, in the order they are tried, each with the page it shows and the names of its groups */
const ROUTES: readonly { readonly pattern: RegExp; readonly page: M2PageKey; readonly params: readonly (keyof M2Params)[] }[] = [
    { pattern: /^\/m2\/?$/, page: 'you', params: [] },
    { pattern: /^\/m2\/data$/, page: 'yourData', params: [] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}$`), page: 'org', params: ['orgId'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/new$`), page: 'newApp', params: ['orgId'] },
    { pattern: new RegExp(`^/m2/orgs/(${UUID})/people$`), page: 'people', params: ['orgId'] },
    { pattern: new RegExp(`^/m2/orgs/(${UUID})/plan$`), page: 'plan', params: ['orgId'] },
    { pattern: new RegExp(`^/m2/orgs/(${UUID})/sign-in$`), page: 'signIn', params: ['orgId'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/apps/${APP}$`), page: 'app', params: ['orgId', 'appId'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/apps/${APP}/screens/${NAME}$`), page: 'screen', params: ['orgId', 'appId', 'screen'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/apps/${APP}/settings$`), page: 'appSettings', params: ['orgId', 'appId'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/apps/${APP}/turn$`), page: 'turn', params: ['orgId', 'appId'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/apps/${APP}/locale$`), page: 'locale', params: ['orgId', 'appId'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/themes/${PART}$`), page: 'theme', params: ['orgId', 'theme'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/logic/${PART}$`), page: 'logic', params: ['orgId', 'logic'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/data$`), page: 'data', params: ['orgId'] },
    { pattern: new RegExp(`^/m2/orgs/${ORG}/locale$`), page: 'locale', params: ['orgId'] }
];

/** The page a path under /m2 shows and what the path names, or undefined for a path that is none of magnetic2's */
export function matchM2Path(path: string): { readonly key: M2PageKey; readonly page: M2PageInfo; readonly params: M2Params } | undefined {
    for (const route of ROUTES) {
        const match = route.pattern.exec(path);
        if (match === null) continue;
        const params: Record<string, string> = {};
        route.params.forEach((name, index) => {
            params[name] = decodeURIComponent(match[index + 1] as string);
        });
        // "new" is the New app page, never an app
        if (params['appId'] === 'new') return undefined;
        return { key: route.page, page: M2_PAGES[route.page], params };
    }
    return undefined;
}

const part = (value: string): string => encodeURIComponent(value);

/** The address of each level, to link to it */
export const m2Url = {
    you: (): string => '/m2',
    yourData: (): string => '/m2/data',
    org: (orgId: string): string => `/m2/orgs/${part(orgId)}`,
    newApp: (orgId: string): string => `/m2/orgs/${part(orgId)}/new`,
    people: (orgId: string): string => `/m2/orgs/${part(orgId)}/people`,
    plan: (orgId: string): string => `/m2/orgs/${part(orgId)}/plan`,
    signIn: (orgId: string): string => `/m2/orgs/${part(orgId)}/sign-in`,
    app: (orgId: string, appId: string): string => `/m2/orgs/${part(orgId)}/apps/${part(appId)}`,
    screen: (orgId: string, appId: string, screen: string): string => `/m2/orgs/${part(orgId)}/apps/${part(appId)}/screens/${part(screen)}`,
    appSettings: (orgId: string, appId: string): string => `/m2/orgs/${part(orgId)}/apps/${part(appId)}/settings`,
    turn: (orgId: string, appId: string): string => `/m2/orgs/${part(orgId)}/apps/${part(appId)}/turn`,
    appLocale: (orgId: string, appId: string): string => `/m2/orgs/${part(orgId)}/apps/${part(appId)}/locale`,
    theme: (orgId: string, theme: string): string => `/m2/orgs/${part(orgId)}/themes/${part(theme)}`,
    logic: (orgId: string, logic: string): string => `/m2/orgs/${part(orgId)}/logic/${part(logic)}`,
    data: (orgId: string): string => `/m2/orgs/${part(orgId)}/data`,
    locale: (orgId: string): string => `/m2/orgs/${part(orgId)}/locale`
} as const;

/** An address with a query: entries whose value is undefined or '' are left out */
export function withQuery(path: string, query: Readonly<Record<string, string | undefined>>): string {
    const search = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== '')).toString();
    return search === '' ? path : `${path}?${search}`;
}

/** The query names magnetic2 keeps, each at most this long: anything else is dropped */
export const M2_QUERY = /^[a-z][a-zA-Z]{0,15}$/;
export const M2_QUERY_VALUE_MAX = 256;
