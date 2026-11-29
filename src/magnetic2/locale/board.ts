import { createHash } from 'node:crypto';
import type { OwnerLocale } from '@punyts/stateui-app/core';
import type { LocaleInfo, LocaleRow } from '../../locale/localeInfo.js';
import { choiceFlags, countFlags } from '../board/words.js';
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
    for (const text of owner.texts) {
        const places = ownerPlaces.get(text.source) ?? [];
        const library = layered(...places.map((place) => place.library));
        texts.push({ id: idOf('owner', text.source), layer: 'owner', source: text.source, component: places[0]?.component ?? '', part: places[0]?.part ?? '', own: nonEmpty(text.values), seen: layered(text.values, library), under: library, places, apps: appsOf(places), changed: false });
    }
    for (const row of componentRows.values()) {
        const ownerText = ownerTexts.get(row.source);
        texts.push({
            id: idOf('component', row.component, row.property, row.source),
            layer: 'component',
            source: row.source,
            component: row.component,
            part: row.property,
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

/** What the board shows: one app's texts or every app's, one layer or all, only the missing ones, and the language of the Translation column */
export interface BoardFilters {
    readonly app: string;
    readonly layer: LayerFilter;
    readonly missing: boolean;
    readonly language: string;
    readonly selected: string;
}

/** A language as the board shows it: its code, its name in the person's language, and how much is translated */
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
    /** A language's name in the person's language */
    readonly nameOf: (code: string) => string;
    /** The languages Add a language offers beside the owner's */
    readonly offered: readonly string[];
}

/** The panel's record for one text, or the record of no selection */
/** The panel's record with no text selected */
export function noPanel(): Record<string, unknown> {
    return { none: true, some: false, title: '', source: '', component: '', fields: [], places: [], uses: 0, ...countFlags('uses', 0), ...choiceFlags('layer', 'app', LAYERS), layerName: '', save: saveBarRecord(0, []), noSaveHere: true, noShare: true, noEdit: true, changed: false, unchanged: true, appId: '', focus: [], noAsk: true };
}

function panelOf(text: BoardText | undefined, board: LocaleBoard, context: BoardContext): Record<string, unknown> {
    if (text === undefined) return noPanel();
    const app = board.apps.find((each) => each.id === text.places[0]?.appId);
    const canEdit = text.layer === 'app' ? app?.canEdit === true : context.canEditOwner;
    const uses = text.apps.length;
    const shared = text.layer !== 'app' && uses >= 2;
    const editableApps = text.apps.filter((each) => board.apps.find((one) => one.id === each.id)?.canEdit === true);
    return {
        none: false,
        some: true,
        title: text.part === '' ? text.source : text.part,
        source: text.source,
        component: text.component,
        fields: board.languages.map((code) => ({ id: code, name: context.nameOf(code), value: text.layer === 'component' ? '' : (text.own[code] ?? ''), placeholder: text.layer === 'component' ? (text.seen[code] ?? '') : (text.under[code] ?? ''), missing: missingIn(text, code), present: !missingIn(text, code), readonly: !canEdit })),
        places: text.places.map((place, index) => ({ id: `p${index}`, app: place.appName, screen: place.screen, noScreen: place.screen === '', part: place.part })),
        uses,
        ...countFlags('uses', uses),
        ...choiceFlags('layer', text.layer, LAYERS),
        layerName: text.layer === 'app' ? (app?.name ?? '') : text.layer === 'owner' ? context.ownerName : text.component,
        save: { ...saveBarRecord(shared && canEdit ? uses : 0, editableApps), noSave: !(shared && canEdit) },
        noSaveHere: !canEdit || shared,
        noShare: text.layer !== 'app' || !context.canEditOwner || app?.canEdit !== true,
        noEdit: !canEdit,
        changed: text.changed,
        unchanged: !text.changed,
        appId: text.places[0]?.appId ?? '',
        focus: [...new Set(text.places.filter((place) => place.appId === text.places[0]?.appId).map((place) => place.node))].slice(0, 5),
        noAsk: text.places.length === 0
    };
}

/**
 * The page's record (`$.data.locale`) for the filters: the rows shown, each with its layer, where it shows and its
 * text in the language picked; the languages with how much of each is translated; the filters' options; the panel of
 * the selected text; and the revisions a save is checked at
 */
export function boardRecord(board: LocaleBoard, filters: BoardFilters, context: BoardContext): Record<string, unknown> {
    const shown = kept(board, filters);
    const language = board.languages.includes(filters.language) ? filters.language : (board.languages[0] ?? '');
    const missingOf = (text: BoardText): boolean => (language === '' ? false : missingIn(text, language));
    const rows = shown.filter((text) => !filters.missing || missingOf(text));
    const languages: ShownLanguage[] = board.languages.map((code) => {
        const missing = shown.filter((text) => missingIn(text, code)).length;
        return { id: code, name: context.nameOf(code), percent: shown.length === 0 ? 100 : Math.floor(((shown.length - missing) * 100) / shown.length), missing, noRemove: !context.canEditOwner };
    });
    const selected = board.texts.find((text) => text.id === filters.selected);
    const missingCount = shown.filter(missingOf).length;
    return {
        title: context.ownerName,
        ownerName: context.ownerName,
        rows: rows.map((text) => ({
            id: text.id,
            source: text.source,
            component: text.component,
            part: text.part === '' ? text.source : text.part,
            where: text.layer === 'app' ? [text.places[0]?.appName, text.places[0]?.screen].filter((each) => each !== undefined && each !== '').join(' · ') : '',
            noWhere: text.layer !== 'app',
            value: language === '' ? '' : (text.seen[language] ?? ''),
            missing: missingOf(text),
            present: !missingOf(text),
            uses: text.apps.length,
            ...countFlags('uses', text.apps.length),
            ...choiceFlags('layer', text.layer, LAYERS),
            layerName: text.layer === 'owner' ? context.ownerName : '',
            changed: text.changed,
            unchanged: !text.changed,
            selected: text.id === filters.selected
        })),
        hasRows: rows.length > 0,
        noRows: rows.length === 0,
        languages,
        noLanguages: languages.length === 0,
        hasLanguages: languages.length > 0,
        language,
        languageOptions: languages.map((each) => ({ id: each.id, name: each.name })),
        layer: filters.layer,
        missing: filters.missing,
        missingCount,
        app: filters.app,
        allApps: filters.app === '',
        appOptions: board.apps.map((app) => ({ id: app.id, name: app.name })),
        noAppFilter: context.appOfPage !== '',
        addOptions: context.offered.filter((code) => !board.languages.includes(code)).map((code) => ({ id: code, name: context.nameOf(code) })),
        addLanguage: '',
        noAdd: !context.canEditOwner,
        selected: filters.selected,
        panel: panelOf(selected, board, context),
        revisions: { owner: context.ownerRevision, apps: Object.fromEntries(board.apps.map((app) => [revisionKey(app.id), app.revision])) },
        ask: '',
        sent: false,
        notSent: true
    };
}
