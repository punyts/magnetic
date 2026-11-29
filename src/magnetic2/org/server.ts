import { HttpError, loadCatalogFile, loadComponentOverlay } from '@punyts/stateui-mcp';
import type { Services } from '@punyts/stateui-mcp';
import type { User } from '../../accounts/Accounts.js';
import { Connections } from '../../connections/Connections.js';
import { EDITOR, EDITOR_APP } from '../../editor/EditorApp.js';
import { HOME, HOME_APP } from '../../home/HomeApp.js';
import { localeInfo, localeLibrary } from '../../locale/localeInfo.js';
import type { LocaleLibrary } from '../../locale/localeInfo.js';
import type { Membership } from '../../orgs/Orgs.js';
import { boardList } from '../board/layout.js';
import { nameWords } from '../board/words.js';
import type { BoardLink } from '../board/layout.js';
import { OwnerLocales } from '../locale/ownerLocales.js';
import type { M2Context } from '../types.js';
import { m2Url } from '../urls.js';
import { themeTokensOf } from '../../inspector/viewInfo.js';
import { orgCard } from './cards.js';
import type { OrgCardInput, OrgCardType, Piece } from './cards.js';

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ADMIN = ['owner', 'admin'];

/** Who the person is in an org of an address: the org, its workspace, their role, whether they manage it */
export interface OrgScope {
    /** An org's id or `me` */
    readonly orgId: string;
    readonly workspaceId: string;
    readonly org?: Membership;
    /** Their role in the org, or `own` in their own workspace */
    readonly role: string;
    /** An owner or admin of the org, or the person in their own workspace */
    readonly manages: boolean;
    /** May make apps here: a builder or more, or the person in their own workspace */
    readonly builds: boolean;
    /** The org's name; '' for the person's own workspace (the page shows "Your own apps" words) */
    readonly name: string;
}

/** The org of an address the person is in, or a 404 as if there were none */
export async function scopeOf(context: M2Context, user: User, orgId: string): Promise<OrgScope> {
    if (orgId === 'me') return { orgId, workspaceId: user.id, role: 'own', manages: true, builds: true, name: '' };
    if (!UUID.test(orgId)) throw new HttpError(404, 'There is nothing here', 'not_found');
    const org = (await context.orgs.of(user.id)).find((membership) => membership.id === orgId);
    if (org === undefined) throw new HttpError(404, 'There is nothing here', 'not_found');
    return { orgId, workspaceId: org.workspaceId, org, role: org.role, manages: ADMIN.includes(org.role), builds: org.role !== 'member', name: org.name };
}

/** An app of the org the person may at least view, with what it uses */
export interface OrgApp {
    readonly id: string;
    readonly name: string;
    /** Its words: the document's title, else its name */
    readonly title: string;
    readonly permission: string;
    readonly updatedAt: Date;
    readonly screens: number;
    readonly themes: readonly string[];
    readonly logic: readonly string[];
    readonly datasets: readonly string[];
    readonly body: Json;
}

/** The parts of an org's workspace that its board shows */
export interface OrgParts {
    readonly services: Services;
    readonly apps: readonly OrgApp[];
    readonly themes: readonly string[];
    /** Each theme's three colours (its light neutral, accent and warning), for its card's swatches */
    readonly swatches: Readonly<Record<string, readonly string[]>>;
    readonly logic: readonly { readonly name: string; readonly rules: number; readonly machines: number; readonly units: number }[];
    readonly datasets: readonly { readonly name: string; readonly model: string; readonly records: number }[];
    readonly models: readonly { readonly name: string; readonly fields: readonly { readonly name: string; readonly type: string; readonly required: boolean }[] }[];
}

/** Magnetic's own page models and apps, which a person's copy of a page brings into their workspace: not theirs to build with */
const PAGE_MODELS = new Set([...Object.keys(HOME.models), ...Object.keys(EDITOR.models)]);
const PAGE_APPS = new Set([EDITOR_APP, HOME_APP]);

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((each): each is string => typeof each === 'string') : []);

/** What an app's body uses: its themes, logic modules and the datasets it binds */
function usesOf(body: Json): { themes: string[]; logic: string[]; datasets: string[] } {
    const uses = isRecord(body['uses']) ? body['uses'] : {};
    const data = isRecord(uses['data']) ? Object.values(uses['data']) : [];
    return {
        themes: strings(uses['themes']),
        logic: isRecord(uses['logic']) ? Object.keys(uses['logic']) : [],
        datasets: [...new Set(data.flatMap((use) => (isRecord(use) && typeof use['dataset'] === 'string' ? [use['dataset']] : [])))]
    };
}

/** The apps, themes, logic, datasets and models of an org's workspace, read together; Magnetic's own page parts left out */
export async function partsOf(context: M2Context, user: User, scope: OrgScope): Promise<OrgParts> {
    const services = await context.workspaces.get(scope.workspaceId);
    const bodyOf = async (kind: string, name: string): Promise<Json> => {
        const found = await services.parts.findByName(kind as never, name).catch(() => undefined);
        return found === undefined ? {} : (found.body as unknown as Json);
    };
    const list = async (kind: string) => services.parts.list(kind as never).catch(() => []);
    const visible = await context.access.visibleApps(user.id, scope.workspaceId);
    const [summaries, themeList, logicList, dataList, modelList] = await Promise.all([services.instanceViews.list(), list('themes'), list('logic'), list('data'), list('models')]);
    const hidden = summaries.filter((app) => PAGE_APPS.has(app.name));
    const apps = await Promise.all(
        summaries
            .filter((app) => visible.has(app.id) && !PAGE_APPS.has(app.name))
            .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
            .map(async (app): Promise<OrgApp> => {
                const body = await bodyOf('apps', app.name);
                return { id: app.id, name: app.name, title: typeof body['title'] === 'string' && body['title'].trim() !== '' ? body['title'] : app.name, permission: visible.get(app.id) as string, updatedAt: app.updatedAt, screens: isRecord(body['screens']) ? Object.keys(body['screens']).length : 0, ...usesOf(body), body };
            })
    );
    // A part only Magnetic's own page copies use is theirs, not the person's
    const pageUses = await Promise.all(hidden.map(async (app) => usesOf(await bodyOf('apps', app.name))));
    const used = (pick: (uses: { readonly themes: readonly string[]; readonly logic: readonly string[]; readonly datasets: readonly string[] }) => readonly string[]) => ({
        byPages: new Set(pageUses.flatMap(pick)),
        byApps: new Set(apps.flatMap(pick))
    });
    const keep = (name: string, sets: { byPages: Set<string>; byApps: Set<string> }): boolean => !sets.byPages.has(name) || sets.byApps.has(name);
    const themeUse = used((uses) => uses.themes);
    const logicUse = used((uses) => uses.logic);
    const dataUse = used((uses) => uses.datasets);
    const [logic, datasets, models] = await Promise.all([
        Promise.all(
            logicList.filter((each) => keep(each.name, logicUse)).map(async (each) => {
                const body = await bodyOf('logic', each.name);
                const count = (group: string): number => (isRecord(body[group]) ? Object.keys(body[group] as Json).length : 0);
                return { name: each.name, rules: count('rules'), machines: count('machines'), units: ['machines', 'rules', 'tables', 'computes', 'effects'].reduce((sum, group) => sum + count(group), 0) };
            })
        ),
        Promise.all(
            dataList.filter((each) => keep(each.name, dataUse)).map(async (each) => {
                const body = await bodyOf('data', each.name);
                return { name: each.name, model: typeof body['model'] === 'string' ? body['model'] : '', records: isRecord(body['records']) ? Object.keys(body['records']).length : 0 };
            })
        ),
        Promise.all(
            modelList.filter((each) => !PAGE_MODELS.has(each.name)).map(async (each) => {
                const fields = (await bodyOf('models', each.name))['fields'];
                return {
                    name: each.name,
                    fields: isRecord(fields) ? Object.entries(fields).map(([name, value]) => ({ name, type: isRecord(value) && typeof value['type'] === 'string' ? value['type'] : '', required: isRecord(value) && value['required'] === true })) : []
                };
            })
        )
    ]);
    const themes = themeList.map((each) => each.name).filter((name) => keep(name, themeUse) && name !== 'magnetic2');
    const swatches = Object.fromEntries(await Promise.all(themes.map(async (name) => [name, swatchesOf(await bodyOf('themes', name))] as const)));
    return { services, apps, themes, swatches, logic, datasets, models };
}

/** A theme's three colours for its card: its light neutral, accent and warning (hex values only) */
function swatchesOf(body: Json): string[] {
    try {
        const { tokens } = themeTokensOf(body as never);
        return ['color.neutral.base', 'color.accent.base', 'color.warning.base'].map((path) => tokens.find((token) => token.path === path)?.values['light']).map((value) => (typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : 'transparent'));
    } catch {
        return [];
    }
}

let library: LocaleLibrary | undefined;
/** The components' own texts, read once */
const libraryOf = (): LocaleLibrary => (library ??= localeLibrary(loadCatalogFile(), loadComponentOverlay));

/** A language as it calls itself ("Deutsch"): data, as the person picking it reads it */
export function languageName(code: string): string {
    try {
        const name = new Intl.DisplayNames([code], { type: 'language' }).of(code);
        return name === undefined || name === code ? code : name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
    } catch {
        return code;
    }
}

/** The org's languages: the owner's (its locale part) and every app's, each with how many of the apps' texts it lacks */
export interface OrgLanguages {
    /** Each language, the default first */
    readonly languages: readonly { readonly code: string; readonly name: string; readonly base: boolean; readonly texts: number; readonly missing: number; readonly percent: number }[];
    /** Every language of the org together: the share of texts it has, a whole percent */
    readonly percent: number;
}

/** The languages of the org's apps and its owner locale, with what each lacks (`localeInfo` per app, the owner's texts counting) */
export async function languagesOf(context: M2Context, parts: OrgParts, scope: OrgScope): Promise<OrgLanguages> {
    const owner = await new OwnerLocales(context.db).read(scope.workspaceId).catch(() => ({ languages: [] as string[], texts: [] as { source: string; values: Record<string, string> }[], revision: 0 }));
    const ownerValues = new Map(owner.texts.map((text) => [text.source, text.values as Record<string, string>]));
    const tally = new Map<string, { texts: number; missing: number }>();
    let base = 'en';
    const infos = await Promise.all(
        parts.apps.map(async (app) => {
            try {
                const part = await parts.services.instanceViews.find(app.id);
                if (part === undefined) return undefined;
                const { document } = await parts.services.instanceViews.message(part, 'attach');
                return localeInfo(document as Json, part.body as unknown as Json, libraryOf());
            } catch {
                return undefined;
            }
        })
    );
    const codes = new Set<string>(owner.languages);
    for (const info of infos) {
        if (info === undefined) continue;
        base = info.locale;
        for (const code of info.languages) codes.add(code);
    }
    codes.delete(base);
    for (const code of codes) tally.set(code, { texts: 0, missing: 0 });
    for (const info of infos) {
        if (info === undefined) continue;
        for (const row of info.rows) {
            for (const code of codes) {
                const counted = tally.get(code) as { texts: number; missing: number };
                counted.texts += 1;
                if (row.values[code] === undefined && row.library[code] === undefined && ownerValues.get(row.base)?.[code] === undefined) counted.missing += 1;
            }
        }
    }
    const percentOf = (texts: number, missing: number): number => (texts === 0 ? 100 : Math.floor(((texts - missing) * 100) / texts));
    const languages = [
        { code: base, name: languageName(base), base: true, texts: 0, missing: 0, percent: 100 },
        ...[...codes].sort().map((code) => {
            const counted = tally.get(code) as { texts: number; missing: number };
            return { code, name: languageName(code), base: false, ...counted, percent: percentOf(counted.texts, counted.missing) };
        })
    ];
    const all = [...tally.values()].reduce((sum, each) => ({ texts: sum.texts + each.texts, missing: sum.missing + each.missing }), { texts: 0, missing: 0 });
    return { languages, percent: percentOf(all.texts, all.missing) };
}

/** A date as data: the day, `YYYY-MM-DD` */
export const dayOf = (at: Date): string => at.toISOString().slice(0, 10);

/** How long ago an app was edited, as a piece of its card's line: just now, minutes, hours, yesterday or days */
export function agePiece(at: Date, now: Date = new Date()): Piece {
    const minutes = Math.max(0, Math.floor((now.getTime() - at.getTime()) / 60_000));
    if (minutes < 1) return { unit: 'justNow' };
    if (minutes < 60) return { count: minutes, unit: 'minutes' };
    if (minutes < 24 * 60) return { count: Math.floor(minutes / 60), unit: 'hours' };
    if (minutes < 48 * 60) return { unit: 'yesterday' };
    return { count: Math.floor(minutes / (24 * 60)), unit: 'days' };
}

/** What the panel shows of a selected card: its record, the apps that use it, and where opening it goes */
export interface CardDetail extends Json {
    readonly id: string;
    readonly title: string;
    readonly href: string;
}

/** A card with its panel's details */
interface Placed {
    readonly card: OrgCardInput;
    readonly href: string;
    readonly usedBy?: readonly string[];
}

/** The details of a card for the panel: its record, its apps by name, and where it opens */
function detailOf(placed: Placed): CardDetail {
    const { card, href, usedBy = [] } = placed;
    return { ...orgCard(card), id: card.id, title: card.title, href, noHref: href === '', usedBy: usedBy.join(', '), noUsedBy: usedBy.length === 0, uses: usedBy.length, usesOne: usedBy.length === 1, usesMany: usedBy.length !== 1, notShared: usedBy.length < 2 } as CardDetail;
}

/** A board: the tree's records, the lines across it, the phone's list and each card's details */
export interface OrgBoard {
    readonly nodes: readonly Json[];
    readonly links: readonly BoardLink[];
    readonly list: readonly Json[];
    readonly details: Readonly<Record<string, CardDetail>>;
}

/** The looks that are words on the board, not cards: the phone's list leaves them out */
const WORDS_ONLY = new Set(['note', 'label']);

/** A board of cards placed where they stand */
function boardOf(placed: readonly Placed[], links: readonly BoardLink[]): OrgBoard {
    const nodes = placed.map((each) => orgCard(each.card));
    const list = boardList(nodes.filter((node) => !WORDS_ONLY.has(String(node['look']))) as never) as Json[];
    return { nodes, links, list, details: Object.fromEntries(placed.filter((each) => !WORDS_ONLY.has(each.card.look)).map((each) => [each.card.id, detailOf(each)])) };
}

/** The board's columns (px): the root, its branches, their leaves */
const COLUMN = { root: 40, branch: 248, leaf: 472 } as const;
/** The root's place on every org board */
const ROOT_Y = 344;
/** A leaf and the step between leaves (S2, S14) */
const LEAF = { height: 48, step: 64 } as const;

/**
 * The org board's places (S2, S14): the leaves of each branch from 72px down, 64px apart, the next branch's 32px
 * below; a branch level with its leaves (three leaves: its top 64px below the first's); a branch of chips 64px below
 * the last leaves, the next 80px below it, its chips 12px down; a branch with no leaves 80px above the next, as a branch of chips
 */
function orgPlaces(groups: readonly { readonly leaves: number; readonly chips: boolean }[]): { branch: number; first: number }[] {
    let cursor = 72;
    let chipAt: number | undefined;
    let lastEmpty = false;
    return groups.map((group) => {
        if (group.chips) {
            chipAt = chipAt === undefined ? cursor + (lastEmpty ? -8 : 64) : chipAt + 80;
            return { branch: chipAt, first: chipAt + 12 };
        }
        const first = cursor;
        if (group.leaves === 0) {
            // A branch with no leaves stands alone, as a branch of chips does: the next branch 80px below it
            cursor = first + 80;
            lastEmpty = true;
            return { branch: first - 8, first };
        }
        lastEmpty = false;
        const n = group.leaves;
        const branch = n === 1 ? first - 8 : first + (LEAF.step * n - 16) / 2 - 24;
        cursor = first + LEAF.step * n + 32;
        return { branch, first };
    });
}

const card = (id: string, parent: string, look: OrgCardInput['look'], type: OrgCardType, title: string, line: Piece[] = [], extra: Partial<OrgCardInput> = {}): OrgCardInput => ({
    id,
    parent,
    look,
    type,
    title,
    line,
    separators: ['', ...line.slice(1).map(() => 'dot' as const)],
    ...extra
});

/** What the org board's branches are made of, beside its parts */
export interface BoardExtras {
    readonly people?: number;
    readonly languages?: OrgLanguages;
    /** S14: the dashed New app card on Apps, selected; the other branches' cards and Data left out */
    readonly newApp?: boolean;
    readonly now?: Date;
}

/** The root card's id on every org board: an address's `?sel=org` selects it */
export const ROOT_ID = 'org';

/** A language below this share of texts is a warning chip */
const WARN_BELOW = 95;

/**
 * The org board (S2): the org, and its branches Apps, Themes and logic, Locale and Data. Apps lists every app; Themes
 * and logic the parts apps use (its line counts every part); Locale and Data their languages and datasets as chips. A
 * part more than one app uses is shared (teal) with a line to each app that uses it. S14 (`newApp`): the apps and the
 * dashed new app with its note, the other branches without their cards, no Data
 */
export function orgBoardOf(scope: OrgScope, parts: OrgParts, extras: BoardExtras = {}): OrgBoard {
    const orgId = scope.orgId;
    const now = extras.now ?? new Date();
    const making = extras.newApp === true;
    const placed: Placed[] = [];
    const links: BoardLink[] = [];
    const appCard = (app: OrgApp): string => `app:${app.id}`;
    const sharedWith = (id: string, users: readonly OrgApp[]): void => {
        if (users.length > 1) links.push(...users.map((app) => ({ from: id, to: appCard(app), kind: 'shared' })));
    };
    const usedThemes = parts.themes.filter((theme) => parts.apps.some((app) => app.themes.includes(theme)));
    const usedLogic = parts.logic.filter((module) => parts.apps.some((app) => app.logic.includes(module.name)));
    const languages = extras.languages;
    const groups = [
        { leaves: parts.apps.length, chips: false },
        { leaves: usedThemes.length + usedLogic.length, chips: false },
        { leaves: 0, chips: true },
        ...(making ? [] : [{ leaves: 0, chips: true }])
    ];
    const [apps, partsAt, localeAt, dataAt] = orgPlaces(groups) as { branch: number; first: number }[];
    const at = (x: number, y: number): Partial<OrgCardInput> => ({ x, y });
    const orgLine: Piece[] = [{ count: parts.apps.length, unit: 'app' }, ...(extras.people === undefined ? [] : [{ count: extras.people, unit: 'person' as const }])];
    placed.push({ card: card(ROOT_ID, '', 'root', 'org', scope.name, orgLine, at(COLUMN.root, ROOT_Y)), href: '' });
    // Apps
    placed.push({ card: card('branch:apps', ROOT_ID, 'branch', 'apps', '', [{ count: parts.apps.length, unit: 'app' }], at(COLUMN.branch, apps?.branch ?? 0)), href: '' });
    parts.apps.forEach((app, index) => {
        const line: Piece[] = making ? [{ count: app.screens, unit: 'screen' }] : [{ count: app.screens, unit: 'screen' }, agePiece(app.updatedAt, now)];
        placed.push({ card: card(appCard(app), 'branch:apps', 'leaf', 'app', app.title, line, at(COLUMN.leaf, (apps?.first ?? 0) + index * LEAF.step)), href: m2Url.app(orgId, app.id) });
    });
    if (making) {
        const y = (apps?.first ?? 0) + parts.apps.length * LEAF.step;
        placed.push({ card: card('new:app', 'branch:apps', 'ghost', 'newApp', '', [{ unit: 'beingMade' }], { ...at(COLUMN.leaf, y), edge: 'lit' }), href: m2Url.newApp(orgId) });
        const uses = [...usedThemes.slice(0, 1), ...usedLogic.slice(0, 1).map((module) => module.name)].map(nameWords).join(', ');
        placed.push({ card: card('new:note', 'new:app', 'note', 'newApp', '', [{ text: uses }, { text: scope.name }], { ...at(COLUMN.leaf, y + LEAF.height + 12), edge: 'none' }), href: '' });
    }
    // Themes and logic
    placed.push({ card: card('branch:parts', ROOT_ID, 'branch', 'parts', '', [{ count: parts.themes.length, unit: 'theme' }, { count: parts.logic.length, unit: 'logic' }], at(COLUMN.branch, partsAt?.branch ?? 0)), href: '' });
    let leaf = 0;
    for (const theme of making ? [] : usedThemes) {
        const users = parts.apps.filter((app) => app.themes.includes(theme));
        const id = `theme:${theme}`;
        const shared = users.length > 1;
        placed.push({
            card: card(id, 'branch:parts', shared ? 'shared' : 'leaf', 'theme', nameWords(theme), shared ? [{ unit: 'wTheme' }, { count: users.length, unit: 'sharedBy' }] : [{ unit: 'wTheme' }], {
                ...at(COLUMN.leaf, (partsAt?.first ?? 0) + leaf++ * LEAF.step),
                swatches: parts.swatches[theme] ?? []
            }),
            href: m2Url.theme(orgId, theme),
            usedBy: users.map((app) => app.title)
        });
        sharedWith(id, users);
    }
    for (const module of making ? [] : usedLogic) {
        const users = parts.apps.filter((app) => app.logic.includes(module.name));
        const id = `logic:${module.name}`;
        const counts: Piece[] = [...(module.rules > 0 ? [{ count: module.rules, unit: 'rule' as const }] : []), ...(module.machines > 0 ? [{ count: module.machines, unit: 'machine' as const }] : [])];
        placed.push({
            card: { ...card(id, 'branch:parts', users.length > 1 ? 'shared' : 'leaf', 'logic', nameWords(module.name), [{ unit: 'wLogic' }, ...counts], at(COLUMN.leaf, (partsAt?.first ?? 0) + leaf++ * LEAF.step)), separators: ['', 'dot', 'comma'] },
            href: m2Url.logic(orgId, module.name),
            usedBy: users.map((app) => app.title)
        });
        sharedWith(id, users);
    }
    // Locale: its languages as chips
    const languageLine: Piece[] = languages === undefined ? [] : [{ count: languages.languages.length, unit: 'language' }, { count: languages.percent, unit: 'percent' }];
    placed.push({ card: card('branch:locale', ROOT_ID, 'branch', 'locale', '', languageLine, at(COLUMN.branch, localeAt?.branch ?? 0)), href: m2Url.locale(orgId) });
    if (!making) {
        (languages?.languages ?? []).forEach((language, index) => {
            const look = !language.base && language.percent < WARN_BELOW ? 'chipWarn' : 'chip';
            placed.push({
                card: { ...card(`language:${language.code}`, 'branch:locale', look, 'language', language.name, language.base ? [] : [{ count: language.percent, unit: 'percent' }], { wrap: true, ...(index === 0 && at(COLUMN.leaf, localeAt?.first ?? 0)) }), separators: ['space'] },
                href: m2Url.locale(orgId)
            });
        });
    }
    if (making) return boardOf(placed, links);
    // Data: its datasets as chips
    placed.push({ card: card('branch:data', ROOT_ID, 'branch', 'data', '', [{ count: parts.datasets.length, unit: 'dataset' }, { count: parts.models.length, unit: 'model' }], at(COLUMN.branch, dataAt?.branch ?? 0)), href: m2Url.data(orgId) });
    parts.datasets.forEach((dataset, index) => {
        const users = parts.apps.filter((app) => app.datasets.includes(dataset.name));
        const id = `dataset:${dataset.name}`;
        const shared = users.length > 1;
        placed.push({
            card: { ...card(id, 'branch:data', shared ? 'chipShared' : 'chipData', 'dataset', nameWords(dataset.name), shared ? [{ count: users.length, unit: 'app' }] : [], { wrap: true, ...(index === 0 && at(COLUMN.leaf, dataAt?.first ?? 0)) }), separators: ['dot'] },
            href: `${m2Url.data(orgId)}?sel=${encodeURIComponent(id)}`,
            usedBy: users.map((app) => app.title)
        });
    });
    return boardOf(placed, links);
}

/** Where the Data board's leaves stand: models from 64px, datasets from 376px, connections from 624px, each group at least 32px below the last */
const DATA_STARTS = [64, 376, 624] as const;
/** A Data board leaf's width (px) */
const DATA_LEAF = 200;
/** The models' steps (S9): 58, 58, 60, then 60 */
const modelY = (index: number): number => [0, 58, 116, 176][index] ?? 176 + (index - 3) * 60;

/** The Data board (S9): the org that owns the data, and its Models, Datasets (with the apps that use each) and Connections */
export function dataBoardOf(scope: OrgScope, parts: OrgParts, connections: readonly { readonly name: string; readonly host: string; readonly endpoints: number }[]): OrgBoard {
    const orgId = scope.orgId;
    const placed: Placed[] = [];
    const links: BoardLink[] = [];
    const here = (id: string): string => `${m2Url.data(orgId)}?sel=${encodeURIComponent(id)}`;
    const records = parts.datasets.reduce((sum, dataset) => sum + dataset.records, 0);
    const at = (x: number, y: number): Partial<OrgCardInput> => ({ x, y });
    // Each group of leaves, and its branch level with the group's middle
    const modelsEnd = DATA_STARTS[0] + (parts.models.length === 0 ? 0 : modelY(parts.models.length - 1) + LEAF.height);
    const datasetsFirst = Math.max(DATA_STARTS[1], modelsEnd + 32);
    const datasetsEnd = datasetsFirst + Math.max(parts.datasets.length * LEAF.step - 16, 0);
    const connectionsFirst = Math.max(DATA_STARTS[2], datasetsEnd + 32);
    const middleOf = (first: number, end: number): number => (end > first ? (first + end) / 2 : first + LEAF.height / 2) - 32;
    placed.push({ card: card(ROOT_ID, '', 'root', 'org', scope.name, [{ unit: 'ownsData' }], at(COLUMN.root, ROOT_Y)), href: '' });
    placed.push({ card: card('branch:models', ROOT_ID, 'branch', 'models', '', [{ count: parts.models.length, unit: 'shape' }], at(COLUMN.branch, middleOf(DATA_STARTS[0], modelsEnd))), href: '' });
    parts.models.forEach((model, index) => {
        placed.push({ card: card(`model:${model.name}`, 'branch:models', 'leaf', 'model', nameWords(model.name), [{ unit: 'wModel' }, { count: model.fields.length, unit: 'field' }], at(COLUMN.leaf, DATA_STARTS[0] + modelY(index))), href: here(`model:${model.name}`) });
    });
    placed.push({ card: card('branch:datasets', ROOT_ID, 'branch', 'datasets', '', [{ count: parts.datasets.length, unit: 'dataset' }, ...(parts.datasets.length === 0 ? [] : [{ count: records, unit: 'record' as const }])], at(COLUMN.branch, middleOf(datasetsFirst, datasetsEnd))), href: '' });
    parts.datasets.forEach((dataset, index) => {
        const users = parts.apps.filter((app) => app.datasets.includes(dataset.name));
        const id = `dataset:${dataset.name}`;
        placed.push({
            card: card(id, 'branch:datasets', users.length > 1 ? 'shared' : 'leaf', 'dataset', nameWords(dataset.name), [{ count: dataset.records }, ...(users.length === 0 ? [] : [{ text: users.map((app) => app.title).join(', ') }])], at(COLUMN.leaf, datasetsFirst + index * LEAF.step)),
            href: here(id),
            usedBy: users.map((app) => app.title)
        });
        const model = `model:${dataset.model}`;
        const target = parts.models.findIndex((each) => each.name === dataset.model);
        if (target < 0) return;
        links.push({ from: id, to: model, kind: 'records' });
        // The link's words ('records of Order'), where its label goes: 8px beyond its trunk (24px past the leaves), 20px above the trunk's middle; no edge to it
        const middle = (datasetsFirst + index * LEAF.step + DATA_STARTS[0] + modelY(target)) / 2 + LEAF.height / 2;
        placed.push({ card: { ...card(`label:${id}`, id, 'label', 'model', '', [{ unit: 'recordsOf' }, { text: nameWords(dataset.model) }], { ...at(COLUMN.leaf + DATA_LEAF + 24 + 8, Math.round(middle - 20)), edge: 'none' }), separators: ['', 'space'] }, href: '' });
    });
    placed.push({ card: card('branch:connections', ROOT_ID, 'branch', 'connections', '', [{ count: connections.length, unit: 'service' }], at(COLUMN.branch, middleOf(connectionsFirst, connectionsFirst + Math.max(connections.length * LEAF.step - 16, 0)))), href: '' });
    connections.forEach((connection, index) => {
        placed.push({ card: card(`connection:${connection.name}`, 'branch:connections', 'leaf', 'connection', nameWords(connection.name), [{ unit: 'wConnection' }, { count: connection.endpoints, unit: 'call' }], at(COLUMN.leaf, connectionsFirst + index * LEAF.step)), href: here(`connection:${connection.name}`) });
    });
    return boardOf(placed, links);
}

/** The org's connections: names, hosts and how many calls each has; never a key or a token */
export async function connectionsOf(context: M2Context, workspaceId: string): Promise<{ name: string; host: string; endpoints: number; calls: string[] }[]> {
    const listed = await new Connections(context.db, undefined).list(workspaceId).catch(() => []);
    return listed.map((connection) => {
        let host = '';
        try {
            host = new URL(connection.baseUrl).host;
        } catch {
            host = '';
        }
        return { name: connection.name, host, endpoints: connection.endpoints.length, calls: connection.endpoints.map((endpoint) => `${endpoint.method} ${endpoint.path}`) };
    });
}
