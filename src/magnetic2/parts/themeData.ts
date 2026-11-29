import { HttpError } from '@punyts/stateui-mcp';
import { contrastRatio } from '@punyts/stateui-app/core';
import { themeTokensOf } from '../../inspector/viewInfo.js';
import type { ThemeBody, ThemeToken } from '../../inspector/viewInfo.js';
import { boardList } from '../board/layout.js';
import type { CardRecord } from '../board/cards.js';
import { choiceFlags } from '../board/words.js';
import type { M2Context } from '../types.js';
import { call, copyTarget, freeName, isRecord, mayEdit, partUsers, relink, sameUsers, saveRecord, slug } from './shared.js';
import { nameWords } from '../board/words.js';
import type { JsonRecord, PartsPlace, PartUser } from './shared.js';

/**
 * The Theme board's data (S5): the theme as a specimen card beside a preview card of every app that uses it, and the
 * panel's tokens in the mode being changed, with the contrast warnings. Edits not yet saved are laid over the theme
 * (`edits`), so the board and the warnings show what a save would write before it does; a save writes exactly those
 * operations (`themeOperations`).
 */

/** The card kinds of the Theme board, as its card template (src/magnetic2/parts/ThemePage.ts) draws them */
export const THEME_CARD_KINDS = ['theme', 'app'] as const;

/** The modes the panel changes a token for: all of them (the base), or one */
export const EDIT_MODES = ['all', 'light', 'dark'] as const;
/** The modes the board shows the theme in */
export const SHOW_MODES = ['light', 'dark'] as const;

/** The colours the panel shows first; the others are under Every color */
export const MAIN_COLORS = ['color.accent.base', 'color.info.base', 'color.warning.base', 'color.danger.base', 'color.surface.base', 'color.text.base'];
/** The tokens of Type and shape: one value in every mode */
export const TYPE_TOKENS = ['text.heading.family', 'text.body.family', 'radius.md', 'density.factor'];
/** Colour tokens the panel leaves out: the data scales and the backdrop */
const HIDDEN_COLOR = /^color\.(data\.|backdrop$)/;

/** The text-on-surface pairs the contrast warnings check, as the theme tool checks them */
const TONES = ['neutral', 'accent', 'danger', 'warning', 'success', 'info'];
const PAIRS: readonly (readonly [string, string])[] = [
    ['color.text.base', 'color.surface.base'],
    ['color.text.muted', 'color.surface.base'],
    ['color.text.inverse', 'color.text.base'],
    ...TONES.map((tone) => [`color.${tone}.on`, `color.${tone}.base`] as const)
];
const AA = 4.5;

/** One change the panel holds: a token's value for all modes or one */
export interface ThemeEdit {
    readonly token: string;
    readonly mode: string;
    readonly value: string | number;
}

/** The most edits one save or view takes */
export const MAX_THEME_EDITS = 20;
/** The operations `ui_theme_write` takes at once */
const MAX_OPERATIONS = 50;

type Operation = { op: 'set'; path: string; value: unknown; overlay?: string } | { op: 'remove'; path: string; overlay?: string } | { op: 'add-overlay'; overlay: string; kind: 'mode' };

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The edits of a request, checked: known tokens, a known mode, a short value */
export function editsOf(value: unknown, tokens: readonly ThemeToken[]): ThemeEdit[] {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > MAX_THEME_EDITS) throw new HttpError(400, `Send "edits": at most ${MAX_THEME_EDITS} changes, each { token, mode, value }.`);
    return value.map((entry) => {
        if (!isRecord(entry)) throw new HttpError(400, 'An edit is { token, mode, value }.');
        const token = tokens.find((each) => each.path === entry['token']);
        if (token === undefined) throw new HttpError(400, 'An edit names a token of the theme.');
        const mode = typeof entry['mode'] === 'string' ? entry['mode'] : 'all';
        if (!(EDIT_MODES as readonly string[]).includes(mode)) throw new HttpError(400, 'An edit is for all modes, light or dark.');
        const raw = entry['value'];
        if ((typeof raw !== 'string' && typeof raw !== 'number') || String(raw).trim() === '' || String(raw).length > 200) throw new HttpError(400, 'An edit holds a value of at most 200 characters.');
        const value = token.type === 'number' ? Number(raw) : String(raw).trim();
        if (typeof value === 'number' && !Number.isFinite(value)) throw new HttpError(400, `${token.path} takes a number.`);
        // A token a mode may not set is one value in every mode
        return { token: token.path, mode: token.moded ? mode : 'all', value };
    });
}

function setIn(tree: JsonRecord, path: string, value: unknown): void {
    const names = path.split('.');
    let into = tree;
    for (const name of names.slice(0, -1)) {
        if (!isRecord(into[name])) into[name] = {};
        into = into[name] as JsonRecord;
    }
    into[names[names.length - 1] as string] = value as never;
}

function removeIn(tree: JsonRecord, path: string): void {
    const names = path.split('.');
    let into: unknown = tree;
    for (const name of names.slice(0, -1)) {
        if (!isRecord(into)) return;
        into = into[name];
    }
    if (isRecord(into)) delete into[names[names.length - 1] as string];
}

/** The theme with operations applied, as `ui_theme_write` applies them */
export function applyOperations(body: ThemeBody, operations: readonly Operation[]): ThemeBody {
    const next = clone({ tokens: body.tokens ?? {}, overlays: body.overlays ?? {} }) as { tokens: JsonRecord; overlays: Record<string, { kind: string; tokens: JsonRecord }> };
    for (const operation of operations) {
        if (operation.op === 'add-overlay') {
            next.overlays[operation.overlay] ??= { kind: operation.kind, tokens: {} };
            continue;
        }
        const tree = operation.overlay === undefined ? next.tokens : next.overlays[operation.overlay]?.tokens;
        if (tree === undefined) continue;
        if (operation.op === 'set') setIn(tree, operation.path, operation.value);
        else removeIn(tree, operation.path);
    }
    return next;
}

/**
 * The operations of one edit on the theme as it is. The runtime lays the base over light and over each mode the theme
 * writes, a mode's own value over the base, and leaves a shipped mode the theme does not write as shipped. So a value
 * for all modes writes the base and takes the token out of each mode overlay the theme writes (whose value would win
 * there); a value for one mode moves the base's value into light and each mode the theme writes that has no value of
 * its own, so the others keep what they showed, and writes the mode's value in its overlay
 */
export function editOperations(body: ThemeBody, edit: ThemeEdit): Operation[] {
    const { modes, tokens } = themeTokensOf(body);
    const token = tokens.find((each) => each.path === edit.token);
    if (token === undefined) return [];
    if (edit.mode === 'all') return [{ op: 'set', path: token.path, value: edit.value }, ...Object.keys(token.modes).map((overlay): Operation => ({ op: 'remove', path: token.path, overlay }))];
    const overlays = body.overlays ?? {};
    const operations: Operation[] = [];
    const overlay = (name: string): void => {
        if (overlays[name] === undefined && !operations.some((each) => each.op === 'add-overlay' && each.overlay === name)) operations.push({ op: 'add-overlay', overlay: name, kind: 'mode' });
    };
    if (token.own !== undefined) {
        operations.push({ op: 'remove', path: token.path });
        for (const other of modes) {
            if (other === edit.mode || Object.hasOwn(token.modes, other) || (other !== 'light' && overlays[other] === undefined)) continue;
            overlay(other);
            operations.push({ op: 'set', path: token.path, value: token.own, overlay: other });
        }
    }
    overlay(edit.mode);
    operations.push({ op: 'set', path: token.path, value: edit.value, overlay: edit.mode });
    return operations;
}

/** The operations of every edit in order, each made on the theme the ones before left; and that theme */
export function themeOperations(body: ThemeBody, edits: readonly ThemeEdit[]): { operations: Operation[]; body: ThemeBody } {
    let at = body;
    const operations: Operation[] = [];
    for (const edit of edits) {
        const made = editOperations(at, edit);
        operations.push(...made);
        at = applyOperations(at, made);
    }
    return { operations, body: at };
}

/** A token's plain value as text, '' for none */
const shown = (value: unknown): string => (value === undefined || value === null ? '' : typeof value === 'string' ? value : JSON.stringify(value));
/** The first family of a font stack, without quotes */
const firstFamily = (value: unknown): string => shown(value).split(',')[0]?.replace(/["']/g, '').trim() ?? '';
/** A colour for a drawing: the value when it is a plain colour, else a grey */
const paint = (value: unknown): string => (typeof value === 'string' && /^(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/.test(value.trim()) ? value.trim() : '#8a8c99');

/** The contrast pairs under AA in each shown mode, by the tokens as the theme lays them */
export function contrastWarnings(tokens: readonly ThemeToken[], modes: readonly string[]): { id: string; mode: string; text: string; surface: string; ratio: string }[] {
    const valueOf = (path: string, mode: string): unknown => tokens.find((each) => each.path === path)?.values[mode];
    const warnings = [];
    for (const mode of modes) {
        for (const [text, surface] of PAIRS) {
            const a = valueOf(text, mode);
            const b = valueOf(surface, mode);
            if (typeof a !== 'string' || typeof b !== 'string') continue;
            const ratio = contrastRatio(a, b);
            if (ratio === undefined || ratio >= AA) continue;
            warnings.push({ id: `w${warnings.length}`, mode, text: text.replace(/^color\./, ''), surface: surface.replace(/^color\./, ''), ratio: (Math.floor(ratio * 10) / 10).toFixed(1) });
        }
    }
    return warnings;
}

/** The modes a theme is shown in: light and dark, then its own mode overlays */
function shownModes(body: ThemeBody): string[] {
    const own = Object.entries(body.overlays ?? {}).filter(([name, overlay]) => overlay.kind === 'mode' && !['light', 'dark', 'contrast'].includes(name)).map(([name]) => name);
    return [...SHOW_MODES, ...own];
}

/** What the board is asked for: the mode shown, the mode changed, the row being changed, the selection and the edits not yet saved */
export interface ThemeAsk {
    readonly show: string;
    readonly edit: string;
    readonly sel: string;
    readonly edits: readonly ThemeEdit[];
    /** The panel's row being changed (`THEME_ROWS`), '' for none */
    readonly row?: string;
}

/** The panel's rows (artboard S5): five colours, then the type and the corners, each a token */
export const THEME_ROWS = [
    { code: 'base', token: 'color.neutral.base', color: true },
    { code: 'accent', token: 'color.accent.base', color: true },
    { code: 'notice', token: 'color.warning.base', color: true },
    { code: 'surface', token: 'color.surface.base', color: true },
    { code: 'text', token: 'color.text.base', color: true },
    { code: 'headings', token: 'text.heading.family', color: false },
    { code: 'body', token: 'text.body.family', color: false },
    { code: 'corners', token: 'radius.md', color: false }
] as const;
export const THEME_ROW_CODES: readonly string[] = THEME_ROWS.map((row) => row.code);

/** The words a contrast warning names the text by, as codes */
export const WARNING_TEXTS = ['text', 'muted', 'inverse'] as const;
/** The words a contrast warning names the surface by, as codes: the panel's rows' words and the other tones */
export const WARNING_SURFACES = ['base', 'accent', 'notice', 'surface', 'text', 'danger', 'success', 'info'] as const;
/** How dense a theme is, by its density factor */
export const SPACINGS = ['compact', 'normal', 'roomy'] as const;

const SURFACE_CODES: Readonly<Record<string, string>> = { 'neutral.base': 'base', 'accent.base': 'accent', 'warning.base': 'notice', 'surface.base': 'surface', 'text.base': 'text', 'danger.base': 'danger', 'success.base': 'success', 'info.base': 'info' };
/** A text token's code among `WARNING_TEXTS` */
const textCode = (path: string): string => (path === 'text.muted' ? 'muted' : path === 'text.inverse' ? 'inverse' : 'text');

/** The board's geometry (artboard S5, in the board's own pixels): the specimen at the left, the app cards at the right */
const SPECIMEN_MIDDLE = 392;
const STUB = [312, 360] as const;
const CARD_X = 440;
const CARD_TOP = 32;
const CARD_STEP = 208;
const CARD_MIDDLE = 88;
/** A card's preview below the card's top: its 1px border, 10px padding, the 15.73px head and the 8px gap */
const PREVIEW_TOP = 34.73;

/**
 * The board's lines (artboard S5): a dashed stub from the specimen to a trunk, the trunk past every app card, a branch
 * to each card and its arrowhead, as polylines and polygons in the board's pixels
 */
export function themeWires(count: number): { wires: JsonRecord[]; arrows: JsonRecord[] } {
    if (count === 0) return { wires: [], arrows: [] };
    const middles = Array.from({ length: count }, (_, index) => CARD_TOP + CARD_STEP * index + CARD_MIDDLE);
    const [x0, x1] = STUB;
    const top = Math.min(SPECIMEN_MIDDLE, ...middles);
    const bottom = Math.max(SPECIMEN_MIDDLE, ...middles);
    const tip = CARD_X + 3;
    return {
        wires: [
            { id: 'stub', points: [[x0, SPECIMEN_MIDDLE], [x1, SPECIMEN_MIDDLE]] },
            { id: 'trunk', points: [[x1, top], [x1, bottom]] },
            ...middles.map((y, index) => ({ id: `b${index + 1}`, points: [[x1, y], [CARD_X - 1, y]] }))
        ],
        arrows: middles.map((y, index) => ({ id: `a${index + 1}`, points: [[tip - 8, y - 4], [tip, y], [tip - 8, y + 4]] }))
    };
}

/**
 * The Theme page's record (`$.data.theme`) for a theme with the edits laid over it: the board's cards, the panel's
 * tokens in the mode changed, the warnings, the apps and the save bar
 */
export function themeRecord(name: string, revision: number, saved: ThemeBody, users: readonly PartUser[], canEdit: boolean, ask: ThemeAsk): JsonRecord {
    const body = themeOperations(saved, ask.edits).body;
    const { tokens } = themeTokensOf(body);
    const show = (SHOW_MODES as readonly string[]).includes(ask.show) ? ask.show : 'light';
    const edit = (EDIT_MODES as readonly string[]).includes(ask.edit) ? ask.edit : 'all';
    const valueOf = (path: string, mode: string): unknown => tokens.find((each) => each.path === path)?.values[mode];
    const modes = shownModes(body);
    const uses = users.length;
    const rootId = `theme:${name}`;
    const selected = ask.sel === '' ? rootId : ask.sel;
    const flags = (kind: string) => choiceFlags('kind', kind, THEME_CARD_KINDS);
    const root: CardRecord = {
        id: rootId,
        parent: '',
        kind: 'plain',
        type: 'theme',
        title: name,
        note: '',
        selected: selected === rootId,
        wrap: false,
        uses,
        usesOne: uses === 1,
        usesMany: uses !== 1,
        notShared: uses < 2,
        ...flags('theme'),
        swatches: { c1: paint(valueOf('color.accent.base', show)), c2: paint(valueOf('color.info.base', show)), c3: paint(valueOf('color.warning.base', show)), c4: paint(valueOf('color.surface.base', show)) },
        fonts: [valueOf('text.heading.family', show), valueOf('text.body.family', show)].map((family) => shown(family).split(',')[0]?.replace(/["']/g, '').trim() ?? '').join(' · '),
        corners: shown(valueOf('radius.md', show)),
        density: shown(valueOf('density.factor', show))
    };
    const wrap = users.length > 4;
    const apps: CardRecord[] = users.map((app) => ({
        id: `app:${app.id}`,
        parent: rootId,
        kind: 'plain',
        type: 'app',
        title: app.title,
        note: modes.join(', '),
        noNote: false,
        selected: selected === `app:${app.id}`,
        wrap,
        ...flags('app'),
        preview: {
            surface: paint(valueOf('color.surface.base', show)),
            raised: paint(valueOf('color.surface.raised', show)),
            header: paint(valueOf('color.accent.base', show)),
            border: paint(valueOf('color.border.base', show)),
            bar1: paint(valueOf('color.info.base', show)),
            bar2: paint(valueOf('color.warning.base', show)),
            bar3: paint(valueOf('color.border.strong', show)),
            text: paint(valueOf('color.text.base', show))
        }
    }));
    const nodes = [root, ...apps];
    /** A token's row in the mode changed: the base's own value (or light's) for all modes, the mode's value for one */
    const rowOf = (token: ThemeToken) => {
        const value = edit === 'all' || !token.moded ? (token.own !== undefined && !shown(token.own).includes('{') ? token.own : token.values['light']) : token.values[edit];
        return { id: token.path, label: token.path.replace(/^color\./, ''), value: shown(value), set: edit === 'all' || !token.moded ? token.own !== undefined : Object.hasOwn(token.modes, edit) };
    };
    const colors = tokens.filter((token) => token.path.startsWith('color.') && !HIDDEN_COLOR.test(token.path));
    const warnings = contrastWarnings(tokens, modes);
    const pending = ask.edits.length;
    const value = (path: string): unknown => valueOf(path, show);
    const editing = THEME_ROWS.find((row) => row.code === ask.row);
    const editToken = editing === undefined ? undefined : tokens.find((token) => token.path === editing.token);
    const rows = Object.fromEntries(
        THEME_ROWS.map((row) => {
            const raw = value(row.token);
            const words = row.code === 'headings' || row.code === 'body' ? firstFamily(raw) : row.code === 'corners' ? shown(raw).replace(/px$/, '') : shown(raw);
            return [row.code, { value: words, paint: paint(raw), editing: editing?.code === row.code }];
        })
    );
    const density = Number(value('density.factor'));
    const spacing = !Number.isFinite(density) || density === 1 ? 'normal' : density < 1 ? 'compact' : 'roomy';
    const cards = [...users].sort((a, b) => b.screens - a.screens || a.title.localeCompare(b.title));
    const selectedApp = cards.find((app) => selected === `app:${app.id}`);
    const warning = warnings[0];
    const board = {
        words: nameWords(name),
        showLight: show === 'light',
        showDark: show === 'dark',
        spec: {
            c1: paint(value('color.neutral.base')),
            c2: paint(value('color.accent.base')),
            c3: paint(value('color.warning.base')),
            c4: paint(value('color.surface.base')),
            fonts: [value('text.heading.family'), value('text.body.family')].map(firstFamily).join(' · '),
            corners: shown(value('radius.md')).replace(/px$/, ''),
            ...choiceFlags('spacing', spacing, SPACINGS)
        },
        appCards: cards.map((app, index) => ({
            id: app.id,
            top: CARD_TOP + CARD_STEP * index + PREVIEW_TOP,
            title: app.title,
            modes: modes.join(', '),
            selected: selectedApp?.id === app.id,
            preview: {
                surface: paint(value('color.surface.base')),
                header: paint(value('color.neutral.base')),
                raised: paint(value('color.surface.raised')),
                border: paint(value('color.border.base')),
                bar1: paint(value('color.accent.base')),
                bar2: paint(value('color.warning.base')),
                bar3: paint(value('color.border.strong'))
            }
        })),
        ...themeWires(cards.length),
        rows,
        row: editing?.code ?? '',
        noRow: editing === undefined,
        rowNotColor: editing === undefined || !editing.color,
        rowNotText: editing === undefined || editing.color,
        ...choiceFlags('row', editing?.code ?? '', THEME_ROW_CODES),
        editToken: editing?.token ?? '',
        editValue: editToken === undefined ? '' : rowOf(editToken).value,
        warning: {
            ratio: warning?.ratio ?? '',
            ...choiceFlags('mode', warning?.mode ?? '', SHOW_MODES),
            ...choiceFlags('text', warning === undefined ? '' : textCode(warning.text), WARNING_TEXTS),
            ...choiceFlags('surface', warning === undefined ? '' : (SURFACE_CODES[warning.surface] ?? ''), WARNING_SURFACES)
        },
        noWarning: warning === undefined,
        copyFor: selectedApp?.id ?? cards[0]?.id ?? '',
        usesCount: String(uses),
        noSaveAll: !canEdit || uses < 2,
        noCopy: !canEdit || uses === 0
    };
    return {
        ...board,
        name,
        revision,
        title: name,
        nodes,
        links: [],
        list: boardList(nodes),
        selected,
        show,
        edit,
        uses,
        usesOne: uses === 1,
        usesMany: uses !== 1,
        notShared: uses < 2,
        canEdit,
        noEdit: !canEdit,
        colors: MAIN_COLORS.flatMap((path) => colors.filter((token) => token.path === path)).map(rowOf),
        moreColors: colors.filter((token) => !MAIN_COLORS.includes(token.path)).map(rowOf),
        type: TYPE_TOKENS.flatMap((path) => tokens.filter((token) => token.path === path)).map(rowOf),
        warnings,
        noWarnings: warnings.length === 0,
        apps: users.map((app) => ({ id: app.id, title: app.title })),
        noApps: users.length === 0,
        hasApps: users.length > 0,
        pending,
        noPending: pending === 0,
        // A part one app (or none) uses saves with the panel's own button; a shared one through the save bar
        noSingle: !canEdit || uses >= 2,
        save: saveRecord(users, canEdit)
    };
}

/** The theme as the workspace holds it; 404 when it has no theme of that name */
async function themeOf(place: PartsPlace, name: string): Promise<{ body: ThemeBody; revision: number }> {
    const found = await place.services.parts.findByName('themes', name);
    if (found === undefined) throw new HttpError(404, 'There is no theme of that name here.', 'not_found');
    return { body: found.body as unknown as ThemeBody, revision: found.revision };
}

const text = (value: unknown, fallback: string): string => (typeof value === 'string' ? value.slice(0, 256) : fallback);

/** The board's record with the request's edits laid over the theme */
export async function readTheme(place: PartsPlace, name: string, ask: JsonRecord): Promise<JsonRecord> {
    const theme = await themeOf(place, name);
    const users = await partUsers(place.services, 'themes', name);
    const edits = editsOf(ask['edits'], themeTokensOf(theme.body).tokens);
    return themeRecord(name, theme.revision, theme.body, users, place.canEdit, { show: text(ask['show'], 'light'), edit: text(ask['edit'], 'all'), sel: text(ask['sel'], ''), row: text(ask['row'], ''), edits });
}

/**
 * Saves the edits to the theme, for every app that uses it: at the revision the page read (409 when the theme moved
 * on) and naming the count of apps the panel showed (409 when another number uses it now). Answers the new revision
 * and the contrast pairs the theme tool reports under AA
 */
export async function saveTheme(context: M2Context, place: PartsPlace, name: string, body: JsonRecord): Promise<JsonRecord> {
    mayEdit(place);
    const theme = await themeOf(place, name);
    const users = await partUsers(place.services, 'themes', name);
    sameUsers(users, body['uses']);
    if (typeof body['revision'] !== 'number') throw new HttpError(400, 'Send "revision": the revision of the theme the edits were made at.');
    const edits = editsOf(body['edits'], themeTokensOf(theme.body).tokens);
    if (edits.length === 0) throw new HttpError(400, 'There is nothing to save.');
    const { operations } = themeOperations(theme.body, edits);
    if (operations.length > MAX_OPERATIONS) throw new HttpError(400, 'Save fewer changes at a time.');
    const written = await call(context, place.services, 'ui_theme_write', { theme: name, expectedRevision: body['revision'], operations });
    return { revision: written['revision'], apps: users.map((app) => app.title), failing: (Array.isArray(written['contrast']) ? written['contrast'] : []).filter((pair) => isRecord(pair) && pair['passesAA'] === false).length };
}

/**
 * Copy for one app: the theme copied under a free name made from the theme's and the app's, the edits written to the
 * copy only, and the app relinked to the copy at its revision. The other apps keep the theme as it was
 */
export async function copyTheme(context: M2Context, place: PartsPlace, name: string, body: JsonRecord): Promise<JsonRecord> {
    mayEdit(place);
    const theme = await themeOf(place, name);
    const users = await partUsers(place.services, 'themes', name);
    const app = await copyTarget(context, place, users, body['app']);
    const edits = editsOf(body['edits'], themeTokensOf(theme.body).tokens);
    const { operations } = themeOperations(theme.body, edits);
    if (operations.length > MAX_OPERATIONS) throw new HttpError(400, 'Save fewer changes at a time.');
    const to = await freeName(place.services, 'themes', slug(`${name}-${app.name}`));
    const created = await call(context, place.services, 'ui_theme_create', { name: to, from: name });
    if (operations.length > 0) await call(context, place.services, 'ui_theme_write', { theme: to, expectedRevision: created['revision'], operations });
    const appRevision = await relink(context, place, app, 'themes', name, to);
    return { theme: to, app: app.id, appRevision };
}
