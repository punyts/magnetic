import { createHash } from 'node:crypto';
import type { OwnerLocale } from '@punyts/stateui-app/core';
import type { LocaleInfo, LocaleRow } from '../../locale/localeInfo.js';
import { choiceFlags, codeFlags, countFlags, nameWords } from '../board/words.js';
import { saveBarRecord } from '../board/saveBar.js';

/**
 * The Locale board (S7) as data: every text of every app of an owner against every language, each with the layer it
 * comes from (docs/design/magnetic-boards.md, Decisions: Locale in layers). Pure: the routes gather the apps and the
 * owner's locale, this makes the page's record. Words are the page's; the record carries names, texts, numbers and
 * flags only
 */

/** The three layers of a text, nearest first */
export const LAYERS = ['app', 'owner', 'component'] as const;
export type Layer = (typeof LAYERS)[number];
/** The layer filter: every layer, or one */
export const LAYER_FILTERS = ['all', ...LAYERS] as const;
export type LayerFilter = (typeof LAYER_FILTERS)[number];

/** One app of the owner as the board reads it */
export interface BoardApp {
    readonly id: string;
    readonly name: string;
    readonly revision: number;
    /** Whether the person may change the app's own texts */
    readonly canEdit: boolean;
    readonly info: LocaleInfo;
}

/** Where one text shows: the app, its tree and path (for a write), and the place in words of data */
export interface TextPlace {
    readonly appId: string;
    readonly appName: string;
    readonly tree: string;
    /** Below the tree, from `root` */
    readonly path: string;
    /** The state path of the node that shows it (what the agent is asked about) */
    readonly node: string;
    /** The screen's title, '' for the app node */
    readonly screen: string;
    readonly component: string;
    readonly part: string;
    /** The app's own translations at the path, by language */
    readonly values: Readonly<Record<string, string>>;
    /** The component's own translations at the path, by language */
    readonly library: Readonly<Record<string, string>>;
}

/** One row of the board */
export interface BoardText {
    readonly id: string;
    readonly layer: Layer;
    /** The words the text is written in */
    readonly source: string;
    /** The component of the node that shows it (the first place's), and the node's name */
    readonly component: string;
    readonly part: string;
    /** The node's property that holds it (`_text`, `_empty`) */
    readonly property: string;
    /** Its translations in the layer it comes from, by language */
    readonly own: Readonly<Record<string, string>>;
    /** What a visitor sees by language: its own, else the layer under it */
    readonly seen: Readonly<Record<string, string>>;
    /** What shows under it when its own is empty, by language */
    readonly under: Readonly<Record<string, string>>;
    readonly places: readonly TextPlace[];
    /** The apps that show it */
    readonly apps: readonly { readonly id: string; readonly name: string }[];
    /** A component's text the owner changed */
    readonly changed: boolean;
}

/** The whole board before filtering: its texts, the languages, the apps and the owner */
export interface LocaleBoard {
    readonly texts: readonly BoardText[];
    readonly languages: readonly string[];
    readonly apps: readonly BoardApp[];
}

/** The key of an app's revision in the record's `revisions.apps`: never integer-like */
export const revisionKey = (appId: string): string => `a${appId.replace(/[^A-Za-z0-9]/g, '')}`;

const idOf = (...parts: string[]): string => 't' + createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 16);

const nonEmpty = (values: Readonly<Record<string, string>>): Record<string, string> => Object.fromEntries(Object.entries(values).filter(([, text]) => text !== ''));

/** Each language's text: the first layer that has one */
function layered(...layers: readonly Readonly<Record<string, string>>[]): Record<string, string> {
    const seen: Record<string, string> = {};
    for (const layer of [...layers].reverse()) Object.assign(seen, nonEmpty(layer));
    return seen;
}

/** The property a place's path ends in: `root.children.title._text` is `_text` */
const propertyOf = (path: string): string => path.slice(path.lastIndexOf('.') + 1);

function placeOf(app: BoardApp, row: LocaleRow): TextPlace {
    const screen = row.tree === 'app' ? '' : (app.info.trees.find((tree) => tree.tree === row.tree)?.title ?? row.tree);
    return { appId: app.id, appName: app.name, tree: row.tree, path: row.path, node: row.node, screen, component: row.component, part: row.part, values: row.values, library: row.library };
}

/**
 * The board's texts from the owner's locale and its apps' Locale reads (`localeInfo`). A text the app translates
 * itself, or that neither the owner nor a component has, is the app's (one row per place); a text whose words are an
 * owner text's is the owner's (one row per owner text, with every place that shows it); a text a node takes from its
 * component is the component's (one row per component, property and words), marked when the owner changed it. The
 * languages are the owner's and every language an app has translations in
 */
export function localeBoard(owner: OwnerLocale, apps: readonly BoardApp[]): LocaleBoard {
    const ownerTexts = new Map(owner.texts.map((text) => [text.source, text]));
    const texts: BoardText[] = [];
    const ownerPlaces = new Map<string, TextPlace[]>();
    const componentRows = new Map<string, { source: string; component: string; property: string; part: string; places: TextPlace[]; library: Record<string, string> }>();
    const languages = new Set<string>(owner.languages);
    for (const app of apps) {
        for (const code of app.info.languages) languages.add(code);
        for (const row of app.info.rows) {
            const place = placeOf(app, row);
            const appValues = nonEmpty(row.values);
            const ownerText = ownerTexts.get(row.base);
            const fromComponent = Object.keys(nonEmpty(row.library)).length > 0;
            if (Object.keys(appValues).length > 0 || (ownerText === undefined && !fromComponent)) {
                const under = layered(ownerText?.values ?? {}, row.library);
                texts.push({
                    id: idOf('app', app.id, row.tree, row.path),
                    layer: 'app',
                    source: row.base,
                    component: row.component,
                    part: row.part,
                    property: row.property,
                    own: appValues,
                    seen: layered(appValues, under),
                    under,
                    places: [place],
                    apps: [{ id: app.id, name: app.name }],
                    changed: false
                });
                continue;
            }
            if (ownerText !== undefined) {
                ownerPlaces.set(row.base, [...(ownerPlaces.get(row.base) ?? []), place]);
                if (!fromComponent) continue;
            }
            const key = `${row.component}\u0000${row.property}\u0000${row.base}`;
            const found = componentRows.get(key);
            if (found === undefined) componentRows.set(key, { source: row.base, component: row.component, property: row.property, part: row.part, places: [place], library: nonEmpty(row.library) });
            else found.places.push(place);
        }
    }
    const appsOf = (places: readonly TextPlace[]): { id: string; name: string }[] => [...new Map(places.map((place) => [place.appId, { id: place.appId, name: place.appName }])).values()];
    // An owner's text that only changes a component's text is that component's row, marked changed
    const changedOnly = new Set([...componentRows.values()].map((row) => row.source));
    for (const text of owner.texts) {
        const places = ownerPlaces.get(text.source) ?? [];
        if (changedOnly.has(text.source) && places.every((place) => Object.keys(nonEmpty(place.library)).length > 0)) continue;
        const library = layered(...places.map((place) => place.library));
        texts.push({ id: idOf('owner', text.source), layer: 'owner', source: text.source, component: places[0]?.component ?? '', part: places[0]?.part ?? '', property: places[0] === undefined ? '' : propertyOf(places[0].path), own: nonEmpty(text.values), seen: layered(text.values, library), under: library, places, apps: appsOf(places), changed: false });
    }
    for (const row of componentRows.values()) {
        const ownerText = ownerTexts.get(row.source);
        texts.push({
            id: idOf('component', row.component, row.property, row.source),
            layer: 'component',
            source: row.source,
            component: row.component,
            part: row.property,
            property: row.property,
            own: row.library,
            seen: layered(ownerText?.values ?? {}, row.library),
            under: {},
            places: row.places,
            apps: appsOf(row.places),
            changed: ownerText !== undefined
        });
    }
    return { texts, languages: [...languages].sort(), apps };
}

/** What the board shows: one app's texts or every app's, one layer or all, only the missing ones, and the first language column */
export interface BoardFilters {
    readonly app: string;
    readonly layer: LayerFilter;
    readonly missing: boolean;
    readonly language: string;
    /** A text's id, or its source words (the first text with them) */
    readonly selected: string;
}

/** A language as the board shows it: its code, its name, and how much is translated */
export interface ShownLanguage {
    readonly id: string;
    readonly name: string;
    readonly percent: number;
    readonly missing: number;
    readonly noRemove: boolean;
}

/** Whether a text is missing in a language: nothing of any layer translates it */
const missingIn = (text: BoardText, code: string): boolean => !Object.hasOwn(text.seen, code);

/** The texts a filter keeps, the missing filter aside */
function kept(board: LocaleBoard, filters: BoardFilters): BoardText[] {
    return board.texts.filter((text) => (filters.app === '' || text.apps.some((app) => app.id === filters.app)) && (filters.layer === 'all' || text.layer === filters.layer));
}

/** Everything the page needs besides the board: who may change what, the owner's revision, the names of languages */
export interface BoardContext {
    readonly ownerName: string;
    readonly ownerRevision: number;
    readonly canEditOwner: boolean;
    /** The app of the address (an app's Locale), '' for the owner's */
    readonly appOfPage: string;
    /** A language's name */
    readonly nameOf: (code: string) => string;
    /** The languages Add a language offers beside the owner's */
    readonly offered: readonly string[];
}

/**
 * What kind of text a row is, as a code the page has words for ("Stat label", "Empty list", "Button"): from the
 * component that shows it and the property that holds it; '' when the page has no words for it (it shows the component)
 */
export const TEXT_KINDS = ['statLabel', 'emptyList', 'button', 'heading', 'text', 'field', 'message', 'menuItem', 'link', 'datePicker', 'table'] as const;
export type TextKind = (typeof TEXT_KINDS)[number] | '';

export function kindOf(component: string, property: string, part: string): TextKind {
    if (property === '_empty') return 'emptyList';
    if (component === 'stat') return 'statLabel';
    if (component === 'button' || component === 'menuItem' || component === 'link' || component === 'table') return component;
    if (component === 'datePicker' || component === 'calendar') return 'datePicker';
    if (component === 'alert' || component === 'toast') return 'message';
    if (component.endsWith('Field') || component === 'select' || component === 'input' || component === 'textarea') return 'field';
    if (component === 'text') return /heading|title|name/i.test(part) ? 'heading' : 'text';
    return component === '' ? 'text' : '';
}

/** Where a row's second line says it comes from: an app's place, how many apps, every app, or a component's property */
export const WHERE_KINDS = ['place', 'apps', 'every', 'property'] as const;

/** A text's first two languages, beside its source: the words a visitor sees, and whether it is missing */
function columns(text: BoardText, codes: readonly string[]): Record<string, unknown> {
    const cell = (code: string | undefined, n: number): Record<string, unknown> => {
        const missing = code !== undefined && missingIn(text, code);
        return { [`v${n}`]: code === undefined ? '' : (text.seen[code] ?? ''), [`miss${n}`]: missing, [`has${n}`]: !missing };
    };
    return { ...cell(codes[0], 1), ...cell(codes[1], 2) };
}

/** The panel's record with no text selected */
export function noPanel(): Record<string, unknown> {
    return {
        none: true,
        some: false,
        title: '',
        source: '',
        component: '',
        ...codeFlags('kind', '', TEXT_KINDS),
        where: '',
        app: '',
        part: '',
        v1: '',
        v2: '',
        ph1: '',
        ph2: '',
        miss1: false,
        has1: true,
        miss2: false,
        has2: true,
        places: [],
        uses: 0,
        ...countFlags('uses', 0),
        ...choiceFlags('layer', 'app', LAYERS),
        layerName: '',
        save: saveBarRecord(0, []),
        noSaveHere: true,
        noShare: true,
        noOnly: true,
        noEdit: true,
        readonly: true,
        changed: false,
        unchanged: true,
        appId: '',
        focus: [],
        noAsk: true
    };
}

function panelOf(text: BoardText | undefined, board: LocaleBoard, context: BoardContext, codes: readonly string[]): Record<string, unknown> {
    if (text === undefined) return noPanel();
    const app = board.apps.find((each) => each.id === text.places[0]?.appId);
    const canEdit = text.layer === 'app' ? app?.canEdit === true : context.canEditOwner;
    const uses = text.apps.length;
    const shared = text.layer !== 'app' && uses >= 2;
    // Share with every app: an app's text whose words another app of the owner shows too
    const sameWords = new Set(board.texts.filter((each) => each.layer === 'app' && each.source === text.source).flatMap((each) => each.apps.map((one) => one.id)));
    const noShare = text.layer !== 'app' || !context.canEditOwner || app?.canEdit !== true || sameWords.size < 2;
    const editableApps = text.apps.filter((each) => board.apps.find((one) => one.id === each.id)?.canEdit === true);
    const first = text.places[0];
    const field = (code: string | undefined, n: number): Record<string, unknown> => ({
        [`v${n}`]: code === undefined || text.layer === 'component' ? '' : (text.own[code] ?? ''),
        [`ph${n}`]: code === undefined ? '' : text.layer === 'component' ? (text.seen[code] ?? '') : (text.under[code] ?? '')
    });
    return {
        ...noPanel(),
        none: false,
        some: true,
        title: text.layer === 'component' ? nameWords(text.component) : text.part === '' ? text.source : text.part,
        source: text.source,
        component: nameWords(text.component),
        ...codeFlags('kind', kindOf(text.component, text.property, text.part), TEXT_KINDS),
        where: first === undefined ? '' : [first.appName, first.screen].filter((each) => each !== '').join(' › '),
        app: first?.appName ?? '',
        part: text.part,
        ...columns(text, codes),
        ...field(codes[0], 1),
        ...field(codes[1], 2),
        places: text.places.map((place, index) => ({ id: `p${index}`, where: [place.appName, place.screen].filter((each) => each !== '').join(' › '), app: place.appName, screen: place.screen, noScreen: place.screen === '', part: place.part, ...choiceFlags('when', place.path.endsWith('._empty') ? 'empty' : 'part', ['empty', 'part']) })),
        uses,
        ...countFlags('uses', uses),
        ...choiceFlags('layer', text.layer, LAYERS),
        layerName: text.layer === 'app' ? (app?.name ?? '') : text.layer === 'owner' ? context.ownerName : text.component,
        save: { ...saveBarRecord(shared && canEdit ? uses : 0, editableApps), noSave: !(shared && canEdit) },
        noSaveHere: !canEdit || shared,
        noShare,
        noOnly: text.layer !== 'app' || !noShare,
        noEdit: !canEdit,
        readonly: !canEdit,
        changed: text.changed,
        unchanged: !text.changed,
        appId: first?.appId ?? '',
        focus: [...new Set(text.places.filter((place) => place.appId === first?.appId).map((place) => place.node))].slice(0, 5),
        noAsk: text.places.length === 0
    };
}

/**
 * The page's record (`$.data.locale`) for the filters: the rows shown, each with its kind, layer, where it shows and
 * its words in the first two languages; the languages with how much of each is translated; the filters' chips; the
 * panel of the selected text; and the revisions a save is checked at
 */
export function boardRecord(board: LocaleBoard, filters: BoardFilters, context: BoardContext): Record<string, unknown> {
    const shown = kept(board, filters);
    const picked = board.languages.includes(filters.language) ? filters.language : (board.languages[0] ?? '');
    // The two language columns: the language picked first, then the next of the owner's
    const codes = picked === '' ? [] : [picked, ...board.languages.filter((code) => code !== picked)].slice(0, 2);
    const missingAny = (text: BoardText): boolean => board.languages.some((code) => missingIn(text, code));
    // The owner's board lists the texts in its locale, those some layer translates (every text while it has no language);
    // Missing only adds the ones no layer translates yet, and the percentages count every text. An app's Locale lists
    // every text of the app
    const listsAll = context.appOfPage !== '' || board.languages.length === 0;
    const rows = shown.filter((text) => (filters.missing ? missingAny(text) : listsAll || Object.keys(text.seen).length > 0));
    const languages: ShownLanguage[] = board.languages.map((code) => {
        const missing = shown.filter((text) => missingIn(text, code)).length;
        return { id: code, name: context.nameOf(code), percent: shown.length === 0 ? 100 : Math.floor(((shown.length - missing) * 100) / shown.length), missing, noRemove: !context.canEditOwner };
    });
    const column = (code: string | undefined): Record<string, unknown> => {
        const language = languages.find((each) => each.id === code);
        return { id: code ?? '', name: language?.name ?? '', percent: language?.percent ?? 0 };
    };
    const selected = board.texts.find((text) => text.id === filters.selected) ?? board.texts.find((text) => text.source === filters.selected);
    // The app chip: the app picked, else the first (the one edited last)
    const chipApp = board.apps.find((app) => app.id === filters.app) ?? board.apps[0];
    return {
        title: context.ownerName,
        ownerName: context.ownerName,
        sourceName: context.nameOf(board.apps[0]?.info.locale ?? 'en'),
        lang1: column(codes[0]),
        lang2: column(codes[1]),
        noLang1: codes[0] === undefined,
        noLang2: codes[1] === undefined,
        rows: rows.map((text) => {
            const first = text.places[0];
            const whereKind = text.layer === 'app' ? 'place' : text.layer === 'component' ? 'property' : text.apps.length > 0 ? 'apps' : 'every';
            const missing = codes[0] !== undefined && missingIn(text, codes[0]);
            return {
                id: text.id,
                source: text.source,
                // A component the page has no kind for shows as words: datePicker is Date picker
                component: nameWords(text.component),
                part: text.part === '' ? text.source : text.part,
                ...codeFlags('kind', kindOf(text.component, text.property, text.part), TEXT_KINDS),
                where: text.layer === 'app' ? [first?.appName, first?.screen].filter((each) => each !== undefined && each !== '').join(' · ') : text.layer === 'component' ? nameWords(text.property.replace(/^_/, '')).toLowerCase() : '',
                ...choiceFlags('where', whereKind, WHERE_KINDS),
                value: codes[0] === undefined ? '' : (text.seen[codes[0]] ?? ''),
                missing,
                present: !missing,
                ...columns(text, codes),
                uses: text.apps.length,
                ...countFlags('uses', text.apps.length),
                ...choiceFlags('layer', text.layer, LAYERS),
                layerName: context.ownerName,
                changed: text.changed,
                unchanged: !text.changed,
                selected: text.id === selected?.id,
                notSelected: text.id !== selected?.id
            };
        }),
        hasRows: rows.length > 0,
        noRows: rows.length === 0,
        hasTexts: board.texts.length > 0,
        notFilteredOut: rows.length > 0 || board.texts.length === 0,
        languages,
        noLanguages: languages.length === 0,
        hasLanguages: languages.length > 0,
        language: picked,
        layer: filters.layer,
        ...Object.fromEntries(LAYER_FILTERS.map((each) => [`layerOn_${each}`, filters.layer === each])),
        missing: filters.missing,
        missingCount: shown.filter(missingAny).length,
        app: filters.app,
        allApps: filters.app === '',
        // Every app is a reset: S7 never lights it
        everyLit: false,
        chipApp: chipApp?.id ?? '',
        chipName: chipApp?.name ?? '',
        chipOn: chipApp !== undefined && filters.app === chipApp.id,
        noChip: chipApp === undefined || context.appOfPage !== '',
        noAppFilter: context.appOfPage !== '',
        addOptions: context.offered.filter((code) => !board.languages.includes(code)).map((code) => ({ id: code, name: context.nameOf(code) })),
        addLanguage: '',
        adding: false,
        notAdding: true,
        noAdd: !context.canEditOwner,
        selected: selected?.id ?? '',
        panel: panelOf(selected, board, context, codes),
        revisions: { owner: context.ownerRevision, apps: Object.fromEntries(board.apps.map((app) => [revisionKey(app.id), app.revision])) },
        ask: '',
        sent: false,
        notSent: true
    };
}
