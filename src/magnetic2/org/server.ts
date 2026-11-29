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
import type { BoardLink } from '../board/layout.js';
import type { CardRecord } from '../board/cards.js';
import { OwnerLocales } from '../locale/ownerLocales.js';
import type { M2Context } from '../types.js';
import { m2Url } from '../urls.js';
import { factFlags, orgCard, ORG_TYPE_CODES, usesFlags } from './cards.js';
import type { Fact, OrgCardInput, OrgCardType } from './cards.js';
import { choiceFlags } from '../board/words.js';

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
                return { id: app.id, name: app.name, permission: visible.get(app.id) as string, updatedAt: app.updatedAt, screens: isRecord(body['screens']) ? Object.keys(body['screens']).length : 0, ...usesOf(body), body };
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
    return { services, apps, themes: themeList.map((each) => each.name).filter((name) => keep(name, themeUse) && name !== 'magnetic2'), logic, datasets, models };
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

/** A part's apps, by the card ids of the apps that use it */
const appCards = (apps: readonly OrgApp[], uses: (app: OrgApp) => boolean): OrgApp[] => apps.filter(uses);

/** A date as data: the day, `YYYY-MM-DD` */
export const dayOf = (at: Date): string => at.toISOString().slice(0, 10);

/** What the panel shows of a selected card: its type, name, counts, a line of data, the apps that use it, and where opening it goes */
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

/** The details of a card for the panel: the card's flags, its apps by name, and where it opens */
function detailOf(placed: Placed): CardDetail {
    const { card, href, usedBy = [] } = placed;
    return {
        id: card.id,
        title: card.title,
        note: card.note ?? '',
        noNote: (card.note ?? '') === '',
        href,
        noHref: href === '',
        ...choiceFlags('type', card.type, ORG_TYPE_CODES),
        ...factFlags(card.facts),
        uses: usedBy.length,
        ...usesFlags(usedBy.length),
        usedBy: usedBy.join(', '),
        noUsedBy: usedBy.length === 0
    };
}

/** A board: the tree's records, the lines across it, the phone's list and each card's details */
export interface OrgBoard {
    readonly nodes: readonly CardRecord[];
    readonly links: readonly BoardLink[];
    readonly list: readonly Json[];
    readonly details: Readonly<Record<string, CardDetail>>;
}

/** Lays out cards placed under their parents, in order, as a board */
function boardOf(placed: readonly Placed[], links: readonly BoardLink[]): OrgBoard {
    const wraps = new Map<string, number>();
    for (const each of placed) wraps.set(each.card.parent, (wraps.get(each.card.parent) ?? 0) + 1);
    const nodes = placed.map((each) => orgCard({ ...each.card, wrap: each.card.parent !== '' && (wraps.get(each.card.parent) ?? 0) > 4 && each.card.kind !== 'branch' }));
    return { nodes, links, list: boardList(nodes), details: Object.fromEntries(placed.map((each) => [each.card.id, detailOf(each)])) };
}

const card = (id: string, parent: string, kind: OrgCardInput['kind'], type: OrgCardType, title: string, facts: Fact[] = [], extra: Partial<OrgCardInput> = {}): OrgCardInput => ({ id, parent, kind, type, title, facts, ...extra });

/** What the org board's branches are made of, beside its parts */
export interface BoardExtras {
    readonly people?: number;
    readonly languages?: OrgLanguages;
    /** S14: the dashed New app card on Apps, selected; the Data branch left out */
    readonly newApp?: boolean;
}

/**
 * The org board (S2): the org, and its branches Apps, Themes and logic, Locale and Data, each with its children. A
 * part more than one app uses is shared (teal) with a line to each app that uses it
 */
export function orgBoardOf(scope: OrgScope, parts: OrgParts, extras: BoardExtras = {}): OrgBoard {
    const orgId = scope.orgId;
    const root = 'org:root';
    const placed: Placed[] = [];
    const links: BoardLink[] = [];
    const appCard = (app: OrgApp): string => `app:${app.id}`;
    const shared = (id: string, users: readonly OrgApp[]): void => {
        if (users.length > 1) links.push(...users.map((app) => ({ from: id, to: appCard(app), kind: 'shared' })));
    };
    const orgFacts: Fact[] = [{ count: parts.apps.length, unit: 'app' }, ...(extras.people === undefined ? [] : [{ count: extras.people, unit: 'person' as const }])];
    placed.push({ card: card(root, '', 'plain', 'org', scope.name, orgFacts), href: '' });
    // Apps
    placed.push({ card: card('branch:apps', root, 'branch', 'apps', '', [{ count: parts.apps.length, unit: 'app' }]), href: '' });
    for (const app of parts.apps) placed.push({ card: card(appCard(app), 'branch:apps', 'plain', 'app', app.name, [{ count: app.screens, unit: 'screen' }], { note: dayOf(app.updatedAt) }), href: m2Url.app(orgId, app.id) });
    if (extras.newApp === true) placed.push({ card: card('new:app', 'branch:apps', 'ghost', 'newApp', ''), href: m2Url.newApp(orgId) });
    // Themes and logic
    placed.push({ card: card('branch:parts', root, 'branch', 'parts', '', [{ count: parts.themes.length, unit: 'theme' }, { count: parts.logic.length, unit: 'logic' }]), href: '' });
    for (const theme of parts.themes) {
        const users = appCards(parts.apps, (app) => app.themes.includes(theme));
        const id = `theme:${theme}`;
        placed.push({ card: card(id, 'branch:parts', users.length > 1 ? 'shared' : 'plain', 'theme', theme, [], { uses: users.length }), href: m2Url.theme(orgId, theme), usedBy: users.map((app) => app.name) });
        shared(id, users);
    }
    for (const module of parts.logic) {
        const users = appCards(parts.apps, (app) => app.logic.includes(module.name));
        const id = `logic:${module.name}`;
        const facts: Fact[] = [...(module.rules > 0 ? [{ count: module.rules, unit: 'rule' as const }] : []), ...(module.machines > 0 ? [{ count: module.machines, unit: 'machine' as const }] : [])];
        placed.push({ card: card(id, 'branch:parts', users.length > 1 ? 'shared' : 'plain', 'logic', module.name, facts, { uses: users.length }), href: m2Url.logic(orgId, module.name), usedBy: users.map((app) => app.name) });
        shared(id, users);
    }
    // Locale
    const languages = extras.languages;
    placed.push({ card: card('branch:locale', root, 'branch', 'locale', '', languages === undefined ? [] : [{ count: languages.languages.length, unit: 'language' }, { count: languages.percent, unit: 'percent' }]), href: m2Url.locale(orgId) });
    for (const language of languages?.languages ?? []) {
        placed.push({ card: card(`language:${language.code}`, 'branch:locale', 'plain', 'language', language.name, language.base ? [] : [{ count: language.percent, unit: 'percent' }], { note: language.code }), href: m2Url.locale(orgId) });
    }
    if (extras.newApp === true) return boardOf(placed, links);
    // Data
    placed.push({ card: card('branch:data', root, 'branch', 'data', '', [{ count: parts.datasets.length, unit: 'dataset' }, { count: parts.models.length, unit: 'model' }]), href: m2Url.data(orgId) });
    for (const dataset of parts.datasets) {
        const users = appCards(parts.apps, (app) => app.datasets.includes(dataset.name));
        const id = `dataset:${dataset.name}`;
        placed.push({ card: card(id, 'branch:data', users.length > 1 ? 'shared' : 'plain', 'dataset', dataset.name, [{ count: dataset.records, unit: 'record' }], { uses: users.length }), href: `${m2Url.data(orgId)}?sel=${encodeURIComponent(id)}`, usedBy: users.map((app) => app.name) });
        shared(id, users);
    }
    return boardOf(placed, links);
}

/** The Data board (S9): the org that owns the data, and its Models, Datasets (with the apps that use each) and Connections */
export function dataBoardOf(scope: OrgScope, parts: OrgParts, connections: readonly { readonly name: string; readonly host: string; readonly endpoints: number }[]): OrgBoard {
    const orgId = scope.orgId;
    const root = 'org:root';
    const placed: Placed[] = [];
    const links: BoardLink[] = [];
    const here = (id: string): string => `${m2Url.data(orgId)}?sel=${encodeURIComponent(id)}`;
    const records = parts.datasets.reduce((sum, dataset) => sum + dataset.records, 0);
    placed.push({ card: card(root, '', 'plain', 'org', scope.name, [{ count: parts.datasets.length, unit: 'dataset' }, { count: parts.models.length, unit: 'model' }]), href: '' });
    placed.push({ card: card('branch:models', root, 'branch', 'models', '', [{ count: parts.models.length, unit: 'model' }]), href: '' });
    for (const model of parts.models) placed.push({ card: card(`model:${model.name}`, 'branch:models', 'plain', 'model', model.name, [{ count: model.fields.length, unit: 'field' }]), href: here(`model:${model.name}`) });
    placed.push({ card: card('branch:datasets', root, 'branch', 'datasets', '', [{ count: parts.datasets.length, unit: 'dataset' }, { count: records, unit: 'record' }]), href: '' });
    for (const dataset of parts.datasets) {
        const users = appCards(parts.apps, (app) => app.datasets.includes(dataset.name));
        const id = `dataset:${dataset.name}`;
        placed.push({
            card: card(id, 'branch:datasets', users.length > 1 ? 'shared' : 'plain', 'dataset', dataset.name, [{ count: dataset.records, unit: 'record' }], { uses: users.length, note: users.map((app) => app.name).join(', ') }),
            href: here(id),
            usedBy: users.map((app) => app.name)
        });
        if (dataset.model !== '' && parts.models.some((model) => model.name === dataset.model)) links.push({ from: `model:${dataset.model}`, to: id, kind: 'records', label: dataset.model });
    }
    placed.push({ card: card('branch:connections', root, 'branch', 'connections', '', [{ count: connections.length, unit: 'service' }]), href: '' });
    for (const connection of connections) placed.push({ card: card(`connection:${connection.name}`, 'branch:connections', 'plain', 'connection', connection.name, [{ count: connection.endpoints, unit: 'call' }], { note: connection.host }), href: here(`connection:${connection.name}`) });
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
