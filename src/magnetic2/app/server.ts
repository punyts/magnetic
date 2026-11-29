import { HttpError, loadCatalogFile, loadComponentOverlay } from '@punyts/stateui-mcp';
import { KIND_GROUPS, startTheme, themeSource, themeTokens } from '@punyts/stateui-app/core';
import type { Services, UiPart } from '@punyts/stateui-mcp';
import type { User } from '../../accounts/Accounts.js';
import { nodeAt, screensOf, treeOf } from '../../inspector/editInfo.js';
import type { Shapes } from '../../inspector/editInfo.js';
import { screenInfoOf, themeTokensOf } from '../../inspector/viewInfo.js';
import type { LayoutBox } from '../../inspector/viewInfo.js';
import { localeInfo, localeLibrary, nodeLocale } from '../../locale/localeInfo.js';
import type { LocaleInfo, LocaleLibrary } from '../../locale/localeInfo.js';
import { allows, isAppPermission } from '../../orgs/AppAccess.js';
import type { AppPermission } from '../../orgs/AppAccess.js';
import { boardList, branchTree } from '../board/layout.js';
import type { BoardLink, BranchCard } from '../board/layout.js';
import { choiceFlags, nameWords } from '../board/words.js';
import type { M2Context } from '../types.js';
import { m2Url } from '../urls.js';
import { placeCanvas } from './canvas.js';
import type { CanvasCardInput } from './canvas.js';
import { APP_CARD_CODES, cardMarks } from './cards.js';

export type JsonRecord = Record<string, unknown>;
export const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The component library's texts and shapes, read once */
let library: LocaleLibrary | undefined;
let shapes: Shapes | undefined;
export const libraryOf = (): LocaleLibrary => (library ??= localeLibrary(loadCatalogFile() as never, loadComponentOverlay));
export const shapesOf = (): Shapes =>
    (shapes ??= Object.fromEntries((loadCatalogFile() as unknown as { components: { name: string; shape?: unknown }[] }).components.map((component) => [component.name, component.shape ?? {}])));
let pressable: Set<string> | undefined;
/** Whether a library component raises `press`, so a press can be given to it */
const canPress = (component: string): boolean =>
    (pressable ??= new Set((loadCatalogFile() as unknown as { components: { name: string; events?: string[] }[] }).components.filter((each) => each.events?.includes('press') === true).map((each) => each.name))).has(component);

/** An app as a person reaches it, with its assembled document */
export interface ReachedApp {
    readonly services: Services;
    readonly part: UiPart<'apps'>;
    readonly document: JsonRecord;
    readonly workspaceId: string;
    readonly orgId?: string;
    /** The org of its address: the org's id, or `me` for the person's own workspace */
    readonly org: string;
    readonly permission: AppPermission;
}

/** The app at `appId` as the person reaches it; not found when they may not even view it */
export async function reachApp(context: M2Context, user: User, appId: string): Promise<ReachedApp> {
    const reached = await context.reach(user.id, appId).catch(() => undefined);
    if (reached === undefined || !isAppPermission(reached.permission)) throw new HttpError(404, 'There is no such app', 'not_found');
    const part = await reached.services.instanceViews.find(reached.app.id);
    if (part === undefined) throw new HttpError(404, 'There is no such app', 'not_found');
    const { document } = await reached.services.instanceViews.message(part, 'attach');
    return {
        services: reached.services,
        part,
        document: document as unknown as JsonRecord,
        workspaceId: reached.workspaceId,
        ...(reached.orgId !== undefined && { orgId: reached.orgId }),
        org: reached.workspaceId === user.id ? 'me' : (reached.orgId ?? 'me'),
        permission: reached.permission
    };
}

/** Refuses a person whose permission on the app is below `least` */
export function need(app: ReachedApp, least: AppPermission): void {
    if (!allows(app.permission, least)) throw new HttpError(403, least === 'manage' ? 'Only people who manage the app can do this.' : 'Only people who edit the app can do this.', 'forbidden');
}

/** Runs one of the agent's tools as the editor does: a refusal is an HttpError (409 for a stale revision) */
export async function callTool(context: M2Context, services: Services, name: string, args: JsonRecord): Promise<JsonRecord> {
    const tool = context.toolsOf(services).find((candidate) => candidate.name === name);
    if (tool === undefined) throw new HttpError(500, `No tool ${name}`, 'internal');
    const outcome = await tool.run(args as never);
    const body = (outcome.body ?? {}) as JsonRecord;
    if (outcome.isError) throw new HttpError(body['error'] === 'conflict' ? 409 : 400, typeof body['message'] === 'string' ? body['message'] : 'The change was refused.', body['error'] === 'conflict' ? 'conflict' : 'bad_request');
    return body;
}

/** The app's title: its own, or its part name in words */
export const appTitle = (part: UiPart<'apps'>): string => {
    const title = (part.body as unknown as JsonRecord)['title'];
    return typeof title === 'string' && title !== '' ? title : nameWords(part.name);
};

/** The owner's parts an app body names, by kind */
export function partsUsed(body: JsonRecord): { themes: string[]; logic: string[]; data: string[]; models: string[] } {
    const uses = isRecord(body['uses']) ? body['uses'] : {};
    const themes = Array.isArray(uses['themes']) ? uses['themes'].filter((name): name is string => typeof name === 'string') : [];
    const logic = isRecord(uses['logic']) ? Object.keys(uses['logic']) : [];
    const bindings = isRecord(uses['data']) ? Object.values(uses['data']).filter(isRecord) : [];
    const data = [...new Set(bindings.map((binding) => binding['dataset']).filter((name): name is string => typeof name === 'string'))];
    const models = [...new Set(bindings.map((binding) => binding['model']).filter((name): name is string => typeof name === 'string'))];
    return { themes, logic, data, models };
}

/** Which apps of the workspace use each part, by `<kind>:<name>`, with the apps' titles */
export async function usageOf(services: Services): Promise<Map<string, { id: string; title: string }[]>> {
    const usage = new Map<string, { id: string; title: string }[]>();
    for (const summary of await services.parts.list('apps')) {
        const part = await services.parts.findByName('apps', summary.name);
        if (part === undefined) continue;
        const used = partsUsed(part.body as unknown as JsonRecord);
        const app = { id: part.id, title: appTitle(part) };
        for (const [kind, names] of Object.entries(used)) for (const name of names) usage.set(`${kind}:${name}`, [...(usage.get(`${kind}:${name}`) ?? []), app]);
    }
    return usage;
}

/** The selection a board card shows in the panel, as the page writes it */
export interface CardDetails {
    /** The panel's fields of the page's record */
    readonly fields: JsonRecord;
    /** Where the card opens; '' for nowhere */
    readonly href: string;
}

const NO_DETAILS: CardDetails = { fields: { selection: { title: '', usedBy: '', ...choiceFlags('type', '', APP_CARD_CODES) }, noSelection: true, selNotShared: true, selNoHref: true, noAdd: true }, href: '' };

/** A card's details for the panel */
function details(type: string, title: string, href: string, usedBy: readonly string[] = [], add = false): CardDetails {
    return { fields: { selection: { title, usedBy: usedBy.join(', '), ...choiceFlags('type', type, APP_CARD_CODES) }, noSelection: false, selNotShared: usedBy.length < 2, selNoHref: href === '', noAdd: !add }, href };
}

/** What a turn marks on the board: the cards it changed, by id */
export type Marked = ReadonlySet<string>;

/**
 * The app's board (S3): the app's card, its screens (start screen marked, + Add a screen for an editor), and the shared
 * parts it uses: its themes, logic modules, locale (its languages) and data sets (record counts). A part more than one
 * app uses is a shared card with its count of apps. Each card's details are what the panel shows when it is selected
 */
export async function appBoard(app: ReachedApp, marked: Marked = new Set(), owner: OwnerTexts = new Map()): Promise<{ nodes: JsonRecord[]; links: BoardLink[]; list: JsonRecord[]; details: Record<string, CardDetails>; empty: CardDetails }> {
    const body = app.part.body as unknown as JsonRecord;
    const { start, screens } = screensOf(app.document);
    const usage = await usageOf(app.services);
    const used = partsUsed(body);
    const canEdit = allows(app.permission, 'edit');
    const info = localeInfo(app.document, body, libraryOf());
    const languages = [info.locale, ...info.languages.filter((code) => code !== info.locale)];
    const all: Record<string, CardDetails> = {};
    const card = (input: BranchCard & JsonRecord, detail: CardDetails): BranchCard => {
        all[input.id] = detail;
        return { ...input, changed: marked.has(input.id) };
    };
    const rootId = `app:${app.part.id}`;
    const root = card({ id: rootId, kind: 'plain', type: 'app', title: appTitle(app.part), ...cardMarks({}) }, details('app', appTitle(app.part), ''));
    const screenCards = screens.map((screen) =>
        card({ id: `screen:${screen.name}`, kind: 'plain', type: 'screen', title: screen.title, note: '', ...cardMarks({ start: screen.name === start }) }, details('screen', screen.title, m2Url.screen(app.org, app.part.id, screen.name)))
    );
    if (canEdit) screenCards.push(card({ id: 'add:screen', kind: 'ghost', type: 'add', title: '', ...cardMarks({}) }, details('add', '', '', [], true)));
    const shared = (kind: string, name: string, type: string, href: string, marks: JsonRecord = cardMarks({})): BranchCard => {
        const users = (usage.get(`${kind}:${name}`) ?? []).map((user) => user.title);
        return card({ id: `${type}:${name}`, kind: users.length > 1 ? 'shared' : 'plain', type, title: nameWords(name), uses: users.length, ...marks }, details(type, nameWords(name), href, users));
    };
    const swatches = Object.fromEntries(await Promise.all(used.themes.map(async (name) => [name, swatchesOf((await app.services.parts.findByName('themes', name).catch(() => undefined))?.body)] as const)));
    const datasets = await Promise.all(used.data.map(async (name) => ({ name, part: await app.services.parts.findByName('data', name).catch(() => undefined) })));
    const parts: BranchCard[] = [
        ...used.themes.map((name) => shared('themes', name, 'theme', m2Url.theme(app.org, name))),
        ...used.logic.map((name) => shared('logic', name, 'logic', m2Url.logic(app.org, name))),
        card({ id: 'locale:app', kind: 'plain', type: 'locale', title: languages.join(' · '), ...cardMarks({ languages: languages.length }) }, details('locale', languages.join(' · '), m2Url.appLocale(app.org, app.part.id))),
        ...datasets.map(({ name, part }) => shared('data', name, 'data', m2Url.data(app.org), cardMarks({ records: isRecord(part?.body) && isRecord(part.body['records']) ? Object.keys(part.body['records']).length : 0 })))
    ];
    const tree = branchTree(
        root,
        [
            { head: card({ id: 'branch:screens', kind: 'branch', type: 'screens', title: '', ...cardMarks({}) }, NO_DETAILS), cards: screenCards },
            { head: card({ id: 'branch:parts', kind: 'branch', type: 'parts', title: '', ...cardMarks({}) }, NO_DETAILS), cards: parts }
        ],
        APP_CARD_CODES
    );
    // The canvas (src/magnetic2/app/canvas.ts): the app's frame, its screens inside it and the parts under it, each placed
    const canvasPart = (node: BranchCard & JsonRecord, extra: Partial<CanvasCardInput>): CanvasCardInput => ({ id: node.id, look: 'part', title: node.title, changed: node.changed === true, shared: (node.uses ?? 0) > 1, ...extra });
    const nodes = placeCanvas(
        { id: rootId, look: 'frame', title: appTitle(app.part), screens: screens.length, changed: marked.has(rootId) },
        screenCards.map((node) => ({ id: node.id, look: node.kind === 'ghost' ? 'add' : (node as JsonRecord)['notStart'] === false ? 'start' : 'screen', title: node.title, changed: node.changed === true })),
        parts.map((node) => {
            const [type, name] = [node.type, node.id.slice(node.id.indexOf(':') + 1)];
            if (type === 'theme') return canvasPart(node, { part: 'theme', swatches: swatches[name] ?? [] });
            if (type === 'locale') return canvasPart(node, { part: 'locale', title: '', languages: languageLine(info, languages, owner) });
            if (type === 'data') return canvasPart(node, { part: 'data', records: Number((node as JsonRecord)['records'] || 0) });
            return canvasPart(node, { part: type });
        })
    );
    // The screens as a flow: a line from each screen to every screen it goes to, drawn as the tree's edges; and from each
    // part a line up to the app's frame
    const names = new Set(screens.map((screen) => screen.name));
    const links: BoardLink[] = [
        ...screens.flatMap((screen) => {
            const navigates = screenInfoOf(app.document, screen.name, shapesOf())?.navigates ?? [];
            return [...new Set(navigates.map((navigate) => navigate.to))].filter((to) => names.has(to) && to !== screen.name).map((to) => ({ from: `screen:${screen.name}`, to: `screen:${to}`, kind: 'tree' }));
        }),
        ...parts.map((part) => ({ from: part.id, to: rootId, kind: 'shared' }))
    ];
    return { nodes, links, list: boardList(tree.nodes).map((node) => ({ ...node })), details: all, empty: NO_DETAILS };
}

/** A theme's three colours for its card: its neutral, accent and warning in light (hex values only) */
function swatchesOf(body: unknown): string[] {
    if (!isRecord(body)) return [];
    try {
        const { tokens } = themeTokensOf(body as never);
        return ['color.neutral.base', 'color.accent.base', 'color.warning.base'].map((path) => tokens.find((token) => token.path === path)?.values['light']).map((value) => (typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : 'transparent'));
    } catch {
        return [];
    }
}

/** The owner's own translations (its locale), by source text, then language */
export type OwnerTexts = ReadonlyMap<string, Readonly<Record<string, string>>>;

/**
 * A locale's line on its card: its languages, each one not fully translated with its share ("en · de · fr 91%"); a
 * text counts as translated by the app, the owner or the component (as the org's languages count it)
 */
function languageLine(info: LocaleInfo, languages: readonly string[], owner: OwnerTexts): string {
    const rows = info.rows;
    return languages
        .map((code) => {
            if (code === info.locale || rows.length === 0) return code;
            const done = rows.filter((row) => row.values[code] !== undefined || row.library[code] !== undefined || owner.get(row.base)?.[code] !== undefined).length;
            const percent = Math.floor((done / rows.length) * 100);
            return percent >= 100 ? code : `${code} ${percent}%`;
        })
        .join(' · ');
}

/** The app's panel record on its board (S3): who uses it, its address, its counts */
export async function appRecord(context: M2Context, user: User, app: ReachedApp, origin: string): Promise<JsonRecord> {
    const { screens } = screensOf(app.document);
    const personal = app.orgId === undefined;
    let openToOrg = false;
    let instances = 0;
    if (!personal && allows(app.permission, 'manage')) {
        openToOrg = (await context.access.list(user.id, app.workspaceId, app.part.id).catch(() => ({ openToOrg: false }))).openToOrg;
        instances = (await context.instances.list(user.id, app.orgId as string, app.workspaceId, app.part.id).catch(() => [])).length;
    }
    const orgName = personal ? '' : ((await context.orgs.of(user.id).catch(() => [])).find((membership) => membership.id === app.orgId)?.name ?? '');
    const links = allows(app.permission, 'edit') ? (await context.grants.forApp(app.workspaceId, app.part.id).catch(() => [])).filter((grant) => grant.revokedAt === undefined).length : 0;
    return {
        title: appTitle(app.part),
        screenCount: String(screens.length),
        screensOne: screens.length === 1,
        screensMany: screens.length !== 1,
        changed: app.part.updatedAt.toISOString().slice(0, 10),
        notOpen: !openToOrg,
        notPersonal: !personal,
        noOrgWho: personal,
        instances: String(instances),
        linkCount: String(links),
        address: `${origin}/apps/${app.part.id}`,
        orgName,
        noOrgName: orgName === '',
        noEdit: !allows(app.permission, 'edit')
    };
}

/** The longest text a part's name shows of its words */
const NAME_TEXT = 48;

/**
 * A part as people read it: its component's name with its words ('Text: Plan your customer visits'), or the component's
 * name alone when it holds none
 */
export function partName(node: unknown): string {
    if (!isRecord(node)) return '';
    const component = nameWords(typeof node['component'] === 'string' ? node['component'] : '');
    const said = ['_label', '_title', '_text', '_placeholder'].map((key) => node[key]).find((value): value is string => typeof value === 'string' && value.trim() !== '');
    if (said === undefined) return component;
    const text = said.trim().replace(/\s+/g, ' ');
    return `${component}: ${text.length > NAME_TEXT ? `${text.slice(0, NAME_TEXT - 1)}…` : text}`;
}

/** The node rows of a screen's outline: each part by its path, its readable name, and the name of the part it is in */
export function outlineOf(layout: LayoutBox, selected: string, document: JsonRecord): JsonRecord[] {
    const rows: JsonRecord[] = [];
    const visit = (box: LayoutBox, parent: string): void => {
        const label = partName(nodeAt(document, box.path)) || nameWords(box.component);
        rows.push({ id: box.path, label, component: parent, selected: box.path === selected });
        for (const child of box.children) visit(child, label);
    };
    visit(layout, '');
    return rows;
}

/** The content property that is a node's label: the first of `_label`, `_title`, `_text` it holds as words */
export function labelProperty(node: JsonRecord): string | undefined {
    return ['_label', '_title', '_text'].find((name) => typeof node[name] === 'string');
}

/** What a node's press does: a closed list of codes, with what it acts on */
export const PRESS_KINDS = ['none', 'navigate', 'set', 'other', 'rule'] as const;

/** The tones and sizes a node's look picks from (the shared articulation lists) */
export const TONES = ['neutral', 'accent', 'info', 'success', 'warning', 'danger'] as const as readonly string[];
export const SIZES = ['sm', 'md', 'lg'] as const as readonly string[];

/**
 * A node of a screen by its full path (`$.screens.home.children.stats`) or by its keys below the screen's root
 * (`stats.open`, as an address writes it); '' when the screen has no such node
 */
export function screenNodePath(document: JsonRecord, screen: string, node: string): string {
    if (node === '') return '';
    const full = node.startsWith('$.') ? node : /^[A-Za-z_][\w-]*(\.[A-Za-z_][\w-]*)*$/.test(node) ? `$.screens.${screen}${node.split('.').map((key) => `.children.${key}`).join('')}` : '';
    return full !== '' && treeOf(full) === screen && nodeAt(document, full) !== undefined ? full : '';
}

/** Where a screen's node keeps its texts in a language overlay (`ui_locale_write`): `root` and the keys below it */
export function localePathOf(screen: string, path: string): string {
    const base = `$.screens.${screen}`;
    return path === base ? 'root' : `root.${path.slice(base.length + 1)}`;
}

/** Look properties a node may carry, shown as they are set */
const LOOK = ['variant', 'tone', 'size', 'textRole', 'elevation', 'corners', 'padding'] as const;

/** Language names in a language, for the language picker and the texts */
export function languageNames(language: string): (code: string) => string {
    let names: Intl.DisplayNames | undefined;
    try {
        names = new Intl.DisplayNames([language], { type: 'language' });
    } catch {
        names = undefined;
    }
    return (code) => {
        try {
            return names?.of(code) ?? code;
        } catch {
            return code;
        }
    };
}

/**
 * The screen (S4): the strip of the app's screens, the screens it goes to, its outline, the languages to preview it in,
 * and the selected node's fields (label, value, press action, look, texts). `node` is a node path of the screen
 */
export function screenRecord(app: ReachedApp, screen: string, node: string, look: { device: string; mode: string; lang: string }, language: string): { record: JsonRecord; nodePath: string; labelProp: string; valueProp: string; localePath: string; nodeValue: JsonRecord | null; screens: Record<string, string> } {
    const { start, screens } = screensOf(app.document);
    const found = screens.find((each) => each.name === screen);
    if (found === undefined) throw new HttpError(404, 'The app has no such screen', 'not_found');
    const info = screenInfoOf(app.document, screen, shapesOf());
    if (info === undefined) throw new HttpError(404, 'The app has no such screen', 'not_found');
    const titles = new Map(screens.map((each) => [each.name, each.title]));
    const goes = [...new Set(info.navigates.map((navigate) => navigate.to))].filter((to) => titles.has(to) && to !== screen);
    const body = app.part.body as unknown as JsonRecord;
    const locale = localeInfo(app.document, body, libraryOf());
    const codes = [locale.locale, ...locale.languages.filter((code) => code !== locale.locale)];
    const nameOf = languageNames(language);
    const lang = codes.includes(look.lang) ? look.lang : locale.locale;
    const nodePath = screenNodePath(app.document, screen, node);
    const fields = nodePath === '' ? undefined : nodeFields(app, info, screen, nodePath, titles, codes, nameOf);
    const phone = look.device === 'phone';
    const mode = look.mode === 'dark' ? 'dark' : 'light';
    const record: JsonRecord = {
        title: found.title,
        startNote: screen === start,
        notStart: screen !== start,
        strip: screens.map((each) => ({ id: each.name, title: each.title, selected: each.name === screen, notSelected: each.name !== screen })),
        goes: goes.map((to) => ({ id: to, title: titles.get(to) as string, note: '' })),
        noGoes: goes.length === 0,
        nodes: outlineOf(info.layout, nodePath, app.document),
        device: phone ? 'phone' : 'desktop',
        mode,
        languages: Object.fromEntries(codes.map((code) => [`l_${code}`, { code, name: nameOf(code) }])),
        lang,
        langName: nameOf(lang),
        desktop: !phone,
        showDesktop: !phone,
        showPhone: phone,
        phone,
        previewApp: `m2-app:${app.part.id}:${screen}:${mode}:${lang}:${app.part.revision}`,
        previewScreen: screen,
        noNode: nodePath === '',
        hasNode: nodePath !== '',
        noEdit: !allows(app.permission, 'edit'),
        noRemove: nodePath === '' || nodePath === `$.screens.${screen}` || !allows(app.permission, 'edit'),
        pressOptions: Object.fromEntries([['none', { _label: '' }], ...screens.filter((each) => each.name !== screen).map((each) => [`go_${each.name}`, { _label: each.title }])]),
        ...(fields?.record ?? emptyNode())
    };
    return { record, nodePath, labelProp: fields?.labelProp ?? '', valueProp: fields?.valueProp ?? '', localePath: nodePath === '' ? '' : localePathOf(screen, nodePath), nodeValue: nodePath === '' ? null : (nodeAt(app.document, nodePath) ?? null), screens: Object.fromEntries(screens.map((each) => [each.name, m2Url.screen(app.org, app.part.id, each.name)])) };
}

/** The node fields when no node is selected */
function emptyNode(): JsonRecord {
    return {
        node: { key: '', title: '', component: '', value: '', pressTarget: '', look: '', ...choiceFlags('press', 'none', PRESS_KINDS) },
        label: '',
        value: '',
        press: 'none',
        tone: 'none',
        size: 'none',
        noLabel: true,
        noValue: true,
        noPressEdit: true,
        pressEditable: false,
        noLook: true,
        texts: [],
        noTexts: true
    };
}

function nodeFields(
    app: ReachedApp,
    info: NonNullable<ReturnType<typeof screenInfoOf>>,
    screen: string,
    path: string,
    titles: ReadonlyMap<string, string>,
    codes: readonly string[],
    nameOf: (code: string) => string
): { record: JsonRecord; labelProp: string; valueProp: string } {
    const node = nodeAt(app.document, path) as JsonRecord;
    const labelProp = labelProperty(node) ?? '';
    const link = Object.entries(node).find(([key, value]) => key.startsWith('<-') && typeof value === 'string');
    const value = link !== undefined ? String(link[1]) : node['value'] !== undefined && typeof node['value'] !== 'object' ? String(node['value']) : '';
    const valueProp = link !== undefined ? link[0] : node['value'] !== undefined && typeof node['value'] !== 'object' ? 'value' : '';
    const handler = info.handlers.find((each) => each.node === path && (each.event === 'press' || each.event === 'select' || each.event === 'change'));
    const first = handler?.commands[0];
    const rule = info.pressed.find((each) => each.node === path);
    let press: (typeof PRESS_KINDS)[number] = 'none';
    let target = '';
    let pressChoice = 'none';
    if (first !== undefined && first['command'] === 'navigate') {
        press = 'navigate';
        pressChoice = `go_${String(first['target'])}`;
        target = titles.get(String(first['target'])) ?? String(first['target'] ?? '');
    } else if (first !== undefined && first['command'] === 'set') {
        press = 'set';
        target = String(first['target'] ?? '');
    } else if (first !== undefined) {
        press = 'other';
        target = String(first['command'] ?? '');
    } else if (rule !== undefined) {
        press = 'rule';
        target = rule.unit;
    }
    const look = LOOK.filter((name) => typeof node[name] === 'string' || typeof node[name] === 'boolean').map((name) => `${name} ${String(node[name])}`).join(' · ');
    const texts: JsonRecord[] = [];
    if (labelProp !== '') {
        const translated = nodeLocale(app.document, app.part.body as unknown as JsonRecord, libraryOf(), screen, path);
        const values = translated.translations[labelProp] ?? {};
        for (const code of codes.slice(1)) {
            const text = values[code] ?? translated.library[labelProp]?.[code] ?? '';
            texts.push({ id: `t_${code}`, code, language: languageNames(code)(code).replace(/^./u, (first) => first.toLocaleUpperCase(code)), text, missing: text === '', present: text !== '' });
        }
    }
    const key = path.slice(path.lastIndexOf('.') + 1);
    const label = labelProp === '' ? '' : String(node[labelProp]);
    const pressEdit = (press === 'none' || press === 'navigate') && canPress(String(node['component']));
    const pick = (name: 'tone' | 'size', list: readonly string[]): string => (typeof node[name] === 'string' && list.includes(node[name]) ? node[name] : 'none');
    return {
        labelProp,
        valueProp,
        record: {
            node: { key, title: label === '' ? partName(node) || key : label, component: nameWords(String(node['component'])), value, pressTarget: target, look, ...choiceFlags('press', press, PRESS_KINDS) },
            label,
            value,
            press: pressChoice,
            tone: pick('tone', TONES),
            size: pick('size', SIZES),
            noLabel: labelProp === '',
            noValue: valueProp === '',
            noPressEdit: !pressEdit,
            pressEditable: pressEdit,
            noLook: look === '',
            texts,
            noTexts: texts.length === 0
        }
    };
}

/** Merges `overlay` into `base`: objects key by key, anything else replaced */
export function deepMerge(base: unknown, overlay: unknown): unknown {
    if (!isRecord(base) || !isRecord(overlay)) return overlay === undefined ? base : overlay;
    const out: JsonRecord = { ...base };
    for (const [key, value] of Object.entries(overlay)) out[key] = deepMerge(base[key], value);
    return out;
}

/**
 * The theme of a document held in one mode: its colours and elevations as that mode shows them, written into its tokens
 * and into both its light and dark overlays, so the preview shows that mode whichever mode the page around it is in (the
 * page mounts its previews in its own mode). The keys of the document to replace; none when the theme cannot be read
 */
function pinnedMode(document: JsonRecord, mode: 'light' | 'dark'): JsonRecord {
    try {
        const name = startTheme(document as never);
        const source = themeSource(document as never, name);
        const resolved = themeTokens(source, { mode }) as JsonRecord;
        const pinned = Object.fromEntries(KIND_GROUPS.mode.filter((group) => resolved[group] !== undefined).map((group) => [group, resolved[group]]));
        const tokens = deepMerge(source.tokens, pinned);
        const overlays = { ...(source.overlays ?? {}), light: { kind: 'mode', tokens: pinned }, dark: { kind: 'mode', tokens: pinned } };
        const own = isRecord(document['appThemes']) ? document['appThemes'] : undefined;
        if (name !== undefined && own !== undefined && isRecord(own[name])) return { appThemes: { ...own, [name]: { ...own[name], tokens, overlays } } };
        return { theme: { ...(isRecord(document['theme']) ? document['theme'] : {}), tokens }, themes: overlays };
    } catch {
        return {};
    }
}

/**
 * The app's document as a preview shows one screen of it: that screen first, held in a mode (`pinnedMode`) and in a
 * language (each tree's overlay of that language merged into it)
 */
export function previewDocument(document: JsonRecord, screen: string, mode: string, lang: string): JsonRecord {
    const out: JsonRecord = { ...document, start: screen, ...pinnedMode(document, mode === 'dark' ? 'dark' : 'light') };
    const screens = isRecord(document['screens']) ? document['screens'] : {};
    out['screens'] = Object.fromEntries(
        Object.entries(screens).map(([name, entry]) => {
            if (!isRecord(entry)) return [name, entry];
            const locales = isRecord(entry['locales']) ? entry['locales'] : {};
            const lay = isRecord(locales[lang]) ? (locales[lang] as JsonRecord) : undefined;
            return [name, lay === undefined ? entry : { ...entry, root: deepMerge(entry['root'], lay['root']) }];
        })
    );
    const app = isRecord(document['locales']) && isRecord(document['locales'][lang]) ? (document['locales'][lang] as JsonRecord) : undefined;
    if (app !== undefined && isRecord(document['app'])) out['app'] = deepMerge(document['app'], app['root'] ?? app);
    return out;
}
