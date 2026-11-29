import { CARD_KINDS } from '../board/cards.js';
import type { CardKind } from '../board/cards.js';
import { choice, choiceFlags } from '../board/words.js';
import { m2En } from '../texts.js';
import { box, clear, flow, GROTESK, INK, textTheme } from './look.js';
import type { BoxLook, Look } from './look.js';

type Json = Record<string, unknown>;

/**
 * The cards of the org's boards (S2 Org board, S9 Data, S14 New app) at the artboards' measures. A card has a look
 * (root, branch, leaf, a shared part's teal, a draft's dashes, the new app's dashed violet, or a chip), a name (data,
 * or its type's words for a branch) and a line of up to three pieces: each piece words before a count, the count, the
 * words of its unit (one or many) and a text of data, with a separator before it (" · ", ", " or a space). Counts and
 * names are data; every word is the document's, chosen by flags (src/magnetic2/board/words.ts), so an admin edits and
 * translates them from /admin/pages
 */

/** Each card type of the org's boards, by its code, with its words in English: a branch's name, the panel's kicker */
export const ORG_TYPES = {
    org: 'm2.org.type.org',
    apps: 'm2.org.type.apps',
    parts: 'm2.org.type.parts',
    locale: 'm2.org.type.locale',
    data: 'm2.org.type.data',
    models: 'm2.org.type.models',
    datasets: 'm2.org.type.datasets',
    connections: 'm2.org.type.connections',
    app: 'm2.org.type.app',
    theme: 'm2.org.type.theme',
    logic: 'm2.org.type.logic',
    language: 'm2.org.type.language',
    dataset: 'm2.org.type.dataset',
    model: 'm2.org.type.model',
    connection: 'm2.org.type.connection',
    newApp: 'm2.org.type.newApp'
} as const;
export type OrgCardType = keyof typeof ORG_TYPES;
export const ORG_TYPE_CODES = Object.keys(ORG_TYPES) as OrgCardType[];
/** The types whose card is named by its type's words */
const TITLED_TYPES: readonly OrgCardType[] = ['apps', 'parts', 'locale', 'data', 'models', 'datasets', 'connections', 'newApp'];

/**
 * The units of a card's line: after a count its one or many words (`m2.org.u.<code>.one|many`), words before the
 * count for some (`.pre`); the words carry their spaces (a non-breaking space before a unit's words, none before a
 * `tight` unit's "%" or "h ago", one after the words before a count); a `word` stands alone, with no count ("Theme",
 * "owns the data")
 */
interface UnitSpec {
    readonly pre?: boolean;
    readonly tight?: boolean;
    readonly word?: boolean;
}
export const UNITS = {
    app: {},
    person: {},
    theme: {},
    logic: {},
    language: {},
    percent: { tight: true },
    dataset: {},
    model: {},
    record: {},
    field: {},
    call: {},
    service: {},
    rule: {},
    machine: {},
    screen: {},
    shape: {},
    sharedBy: { pre: true },
    hours: { pre: true, tight: true },
    minutes: { pre: true, tight: true },
    days: { pre: true },
    wTheme: { word: true },
    wLogic: { word: true },
    wModel: { word: true },
    wConnection: { word: true },
    ownsData: { word: true },
    beingMade: { word: true },
    yesterday: { word: true },
    justNow: { word: true },
    recordsOf: { word: true }
} as const satisfies Record<string, UnitSpec>;
export type Unit = keyof typeof UNITS;
export const UNIT_CODES = Object.keys(UNITS) as Unit[];
const spec = (unit: Unit): UnitSpec => UNITS[unit];
const FORMS = UNIT_CODES.flatMap((unit) => [`${unit}_one`, `${unit}_many`]);
const PRE_CODES = UNIT_CODES.filter((unit) => spec(unit).pre === true);

/** The separators before a piece */
export const SEPARATORS = { dot: ' · ', comma: ', ', space: ' ' } as const;
export type Separator = keyof typeof SEPARATORS;
const SEPARATOR_CODES = Object.keys(SEPARATORS) as Separator[];

/** A piece of a card's line: a count of a unit, a unit's words alone, or a text of data */
export interface Piece {
    readonly count?: number;
    readonly unit?: Unit;
    readonly text?: string;
}

/** The looks of a card */
export const ORG_LOOKS = ['root', 'branch', 'leaf', 'shared', 'draft', 'ghost', 'chip', 'chipData', 'chipShared', 'chipWarn', 'note', 'label'] as const;
export type OrgLook = (typeof ORG_LOOKS)[number];

/** A card of the org's boards as the server makes it: data only */
export interface OrgCardInput {
    readonly id: string;
    readonly parent: string;
    readonly look: OrgLook;
    readonly type: OrgCardType;
    /** The name; a titled type (a branch, the new app) shows its type's words, an org with no name the own space's */
    readonly title: string;
    /** Up to three pieces; `separators[i]` goes before piece i (before the first only on a chip) */
    readonly line?: readonly Piece[];
    readonly separators?: readonly (Separator | '')[];
    /** Where it stands on the board, px */
    readonly x?: number;
    readonly y?: number;
    /** Its edge from its parent: `lit` in the selected colour, `none` not drawn */
    readonly edge?: '' | 'lit' | 'none';
    /** A card of a block (a chip): its own size */
    readonly wrap?: boolean;
    /** A theme's three colours */
    readonly swatches?: readonly string[];
    readonly selected?: boolean;
}

const kindOf = (look: OrgLook): CardKind => (look === 'branch' ? 'branch' : look === 'shared' || look === 'chipShared' ? 'shared' : look === 'ghost' ? 'ghost' : 'plain');

/** A count as data, grouped ("1,204") */
const counted = (count: number): string => new Intl.NumberFormat('en-US').format(count);

/** The flags of a card's line at `line`, pieces 1-3 */
export function lineFlags(line: readonly Piece[] = [], separators: readonly (Separator | '')[] = []): Json {
    const out: Json = {};
    for (const index of [1, 2, 3]) {
        const piece = line[index - 1];
        const unit = piece?.unit;
        const hasCount = piece?.count !== undefined && unit !== undefined && spec(unit).word !== true;
        out[`noP${index}`] = piece === undefined;
        out[`n${index}`] = hasCount || (piece?.count !== undefined && unit === undefined) ? counted(piece?.count as number) : '';
        out[`noN${index}`] = piece?.count === undefined || (unit !== undefined && spec(unit).word === true);
        out[`t${index}`] = piece?.text ?? '';
        out[`noT${index}`] = (piece?.text ?? '') === '';
        Object.assign(out, choiceFlags(`u${index}`, unit === undefined ? '' : `${unit}_${piece?.count === 1 ? 'one' : 'many'}`, FORMS));
        Object.assign(out, choiceFlags(`p${index}`, unit === undefined ? '' : unit, PRE_CODES));
        Object.assign(out, choiceFlags(`s${index}`, separators[index - 1] ?? '', SEPARATOR_CODES));
    }
    return out;
}

/** A card's record: its data and the flags the template's links read */
export function orgCard(input: OrgCardInput): Json {
    const { line, separators, swatches = [], x, y, edge = '', ...card } = input;
    const ownSpace = input.type === 'org' && input.title === '';
    const titled = TITLED_TYPES.includes(input.type);
    return {
        ...card,
        kind: kindOf(input.look),
        note: '',
        wrap: input.wrap === true,
        selected: input.selected === true,
        notSelected: input.selected !== true,
        ...(x !== undefined && y !== undefined && { x, y }),
        edge,
        ...choiceFlags('kind', kindOf(input.look), CARD_KINDS),
        ...choiceFlags('look', input.look, ORG_LOOKS),
        ...choiceFlags('type', input.type, ORG_TYPE_CODES),
        titled,
        notTitled: !titled,
        ownSpace,
        notOwnSpace: !ownSpace,
        noName: titled || ownSpace,
        sw1: swatches[0] ?? 'transparent',
        sw2: swatches[1] ?? 'transparent',
        sw3: swatches[2] ?? 'transparent',
        ...lineFlags(line, separators)
    };
}

/** The words of a unit in English: its one and many forms, and its words before the count */
const unitWords = (unit: Unit, form: 'one' | 'many' | 'pre'): string => m2En(`m2.org.u.${unit}.${spec(unit).word === true && form !== 'pre' ? 'one' : form}`);

/** The caption of a card's type, by its code, from the record at `base` */
export function typeWords(base: string, text: Json = {}, codes: readonly OrgCardType[] = ORG_TYPE_CODES): Json {
    return choice(base, 'type', Object.fromEntries(codes.map((code) => [code, m2En(ORG_TYPES[code])])), text);
}

/** The units of a line's three pieces: the same for each */
export const allPieces = (units: readonly Unit[]): readonly (readonly Unit[])[] => [units, units, units];

/**
 * A line of up to three pieces from the record at `base` in the look given, with the words of the units given for
 * each piece only (each card has every unit's flags, so a template names the units its cards use where they use them)
 */
export function lineOf(base: string, look: Look, pieces: readonly (readonly Unit[])[]): Json {
    const text = { textRole: 'body', theme: textTheme(look) };
    const piece = (index: number, units: readonly Unit[] = pieces[index - 1] ?? []): Json => ({
        component: 'panel',
        padding: 'none',
        theme: clear(),
        layout: { type: 'row', gap: 'none', align: 'center' },
        '<-hidden': `${base}.noP${index}`,
        children: {
            sep: choice(base, `s${index}`, SEPARATORS, text),
            pre: choice(base, `p${index}`, Object.fromEntries(units.filter((unit) => spec(unit).pre === true).map((unit) => [unit, unitWords(unit, 'pre')])), text),
            count: { component: 'text', ...text, '<-_text': `${base}.n${index}`, '<-hidden': `${base}.noN${index}` },
            unit: choice(base, `u${index}`, Object.fromEntries(units.flatMap((unit) => (spec(unit).word === true ? [[`${unit}_one`, unitWords(unit, 'one')], [`${unit}_many`, unitWords(unit, 'one')]] : [[`${unit}_one`, unitWords(unit, 'one')], [`${unit}_many`, unitWords(unit, 'many')]]))), text),
            text: { component: 'text', ...text, '<-_text': `${base}.t${index}`, '<-hidden': `${base}.noT${index}` }
        }
    });
    // the panels' own text is the look's, so their lines are its height (a panel's line box is as tall as its line height)
    return { component: 'panel', padding: 'none', theme: clear(textTheme(look)), layout: { type: 'row', gap: 'none', align: 'center' }, children: { p1: piece(1), p2: piece(2), p3: piece(3) } };
}

/** A card's name: data, its type's words (a branch), or the own space's words (an org with no name) */
export function nameOf(base: string, look: Look, codes: readonly OrgCardType[] = TITLED_TYPES): Json {
    const text = { textRole: 'body', theme: textTheme(look) };
    if (codes.length === 0) return ownOr(base, `${base}.title`, text);
    return {
        component: 'panel',
        padding: 'none',
        theme: clear(textTheme(look)),
        layout: { type: 'row', gap: 'none', align: 'center' },
        children: {
            name: { component: 'text', ...text, '<-_text': `${base}.title`, '<-hidden': `${base}.noName` },
            type: { ...typeWords(base, text, codes), '<-hidden': `${base}.notTitled` },
            own: { component: 'text', ...text, _text: m2En('m2.frame.ownSpace'), '<-hidden': `${base}.notOwnSpace` }
        }
    };
}

/** The org's name at `path`, or for the person's own space (`<base>.ownSpace`) the document's words */
export function ownOr(base: string, path: string, text: Json = {}): Json {
    return {
        component: 'panel',
        padding: 'none',
        theme: clear((text['theme'] as Json | undefined) ?? {}),
        layout: { type: 'row', gap: 'none', align: 'center' },
        children: {
            name: { component: 'text', ...text, '<-_text': path, '<-hidden': `${base}.ownSpace` },
            own: { component: 'text', ...text, _text: m2En('m2.frame.ownSpace'), '<-hidden': `${base}.notOwnSpace` }
        }
    };
}

/** A box of the template, hidden unless the record has its look */
interface LookSpec {
    readonly box: BoxLook;
    readonly title: Look;
    readonly line: Look;
}

const TITLE: Look = { size: 13, weight: 600, leading: '17px' };
const LINE: Look = { size: 12, color: INK.muted, leading: '17px' };
const CHIP_TEXT: Look = { size: 12, weight: 600 };
const LEAF_BOX = { padding: '6px 14px', gap: 10 } as const;
/** A chip is 40px tall: 10px above its words, the rest below */
const CHIP_PAD = (side: number): string => `10px ${side}px 13.5px`;

/** The looks of the org's cards (S2, S9, S14) */
const LOOKS: Readonly<Record<Exclude<OrgLook, 'root' | 'note' | 'label'>, LookSpec>> = {
    branch: { box: { fill: INK.card, border: INK.edge, radius: 12, ...LEAF_BOX }, title: TITLE, line: LINE },
    leaf: { box: { fill: INK.card, border: INK.edge, radius: 12, ...LEAF_BOX }, title: TITLE, line: LINE },
    shared: { box: { fill: INK.tealSoft, border: INK.teal, borderWidth: 1.5, radius: 10, ...LEAF_BOX }, title: TITLE, line: { ...LINE, color: INK.tealText } },
    draft: { box: { fill: INK.card, border: INK.draftEdge, dashed: true, radius: 10, ...LEAF_BOX }, title: TITLE, line: LINE },
    ghost: { box: { fill: INK.accentSoft, border: INK.accent, borderWidth: 1.5, dashed: true, radius: 10, ...LEAF_BOX }, title: TITLE, line: LINE },
    chip: { box: { fill: INK.card, border: INK.edge, radius: 999, padding: CHIP_PAD(14) }, title: CHIP_TEXT, line: CHIP_TEXT },
    chipData: { box: { fill: INK.card, border: INK.edge, radius: 999, padding: CHIP_PAD(12) }, title: CHIP_TEXT, line: CHIP_TEXT },
    chipShared: { box: { fill: INK.tealSoft, border: INK.teal, radius: 999, padding: CHIP_PAD(12) }, title: { ...CHIP_TEXT, color: INK.tealChip }, line: { ...CHIP_TEXT, color: INK.tealChip } },
    chipWarn: { box: { fill: INK.amberSoft, border: INK.amberEdge, radius: 999, padding: CHIP_PAD(14) }, title: { ...CHIP_TEXT, color: INK.amber }, line: { ...CHIP_TEXT, color: INK.amber } }
};

/** The root's box: 14px in, corners 14; selected (S2) violet with a 1.5px border; `dim` its look at 70% (S14) */
const ROOT = { radius: 14, padding: '14px' } as const;
const ROOT_TITLE: Look = { size: 16, weight: 600, family: GROTESK };
const ROOT_LINE: Look = { size: 12, color: INK.muted };

/** The words a look's cards use: the units of each piece of their lines, and the types named by their type's words */
export interface LookWords {
    readonly units?: readonly (readonly Unit[])[];
    readonly types?: readonly OrgCardType[];
}

/** What a board's card template shows: its looks, each with the words its cards use (a document has at most 2,000 nodes) */
export interface OrgTemplateOptions {
    readonly looks: Partial<Record<OrgLook, LookWords>>;
    /** S2: the root violet while selected */
    readonly rootSelects?: boolean;
    /** S14: the root at 70% over the dimmed board */
    readonly rootDim?: boolean;
    /** A theme's swatches on a shared card */
    readonly swatches?: boolean;
}

/**
 * The card template of an org board (`treeDiagram`'s `card` and the phone list's `row`): one box per look, each hidden
 * unless the record has that look, filling the card the tree sizes
 */
export function orgCardTemplate(options: OrgTemplateOptions): Json {
    const R = '$row';
    const text = (spec: LookSpec, chip: boolean, words: LookWords): Json =>
        chip
            ? { name: nameOf(R, spec.title, words.types ?? []), line: lineOf(R, spec.line, words.units ?? []) }
            : { body: flow('column', 0, { name: nameOf(R, spec.title, words.types ?? []), line: lineOf(R, spec.line, words.units ?? []) }) };
    const swatches: Json = {
        component: 'drawing',
        viewBox: { x: 0, y: 0, width: 36, height: 22 },
        fit: 'stretch',
        _title: m2En('m2.org.card.swatches'),
        theme: { drawing: { height: '22px', background: 'transparent' } },
        placement: {},
        children: Object.fromEntries([1, 2, 3].map((index) => [`s${index}`, { component: 'rect', x: (index - 1) * 13, y: 0, width: 10, height: 22, radius: 3, '<-fill': `${R}.sw${index}` }]))
    };
    const children: Json = {};
    for (const [look, words = {}] of Object.entries(options.looks) as [OrgLook, LookWords | undefined][]) {
        if (look === 'note' || look === 'label') {
            children[look] = { ...(look === 'note' ? noteOf(R) : lineOf(R, NOTE, words.units ?? [])), '<-hidden': `${R}.lookNot_${look}` };
            continue;
        }
        if (look === 'root') {
            const dim = options.rootDim === true;
            const title = dim ? { ...ROOT_TITLE, color: '#acacb1' } : ROOT_TITLE;
            const line = dim ? { ...ROOT_LINE, color: '#797a86' } : ROOT_LINE;
            const body = (): Json => ({ body: flow('column', 0, { name: nameOf(R, title, []), line: lineOf(R, line, words.units ?? []) }) });
            const plain = box({ fill: dim ? '#1c1e24' : INK.card, border: dim ? '#282b33' : INK.edge, ...ROOT }, body(), { placement: { grow: 1 } });
            children['root'] = options.rootSelects === true
                ? flow('column', 0, {
                      lit: box({ fill: INK.accentSoft, border: INK.accent, borderWidth: 1.5, ...ROOT }, body(), { placement: { grow: 1 }, '<-hidden': `${R}.notSelected` }),
                      plain: { ...plain, '<-hidden': `${R}.selected` }
                  }, { '<-hidden': `${R}.lookNot_root`, placement: { grow: 1 } })
                : { ...plain, '<-hidden': `${R}.lookNot_root` };
            continue;
        }
        const spec = LOOKS[look];
        const chip = look.startsWith('chip');
        children[look] = box(spec.box, { ...(look === 'shared' && options.swatches === true && { swatches: { ...swatches, '<-hidden': `${R}.typeNot_theme` } }), ...text(spec, chip, words) }, { '<-hidden': `${R}.lookNot_${look}`, placement: { grow: 1 } });
    }
    return flow('column', 0, children);
}

/** Words on the board: 12px muted, 16px lines */
const NOTE: Look = { size: 12, color: INK.muted, leading: '16px' };

/**
 * The new app's note (S14): 'Uses <parts> and <org>’s languages unless you change them.', the parts and the org data
 * (`t1`, `t2`), wrapping between its words as the artboard's line does
 */
function noteOf(base: string): Json {
    const text = { textRole: 'body', theme: textTheme(NOTE) };
    const words = (key: string): Json => ({ component: 'text', ...text, _text: m2En(key) });
    const space: Json = { component: 'text', ...text, _text: ' ' };
    return flow('row', 0, {
        uses: words('m2.org.note.uses'), s1: space, parts: { component: 'text', ...text, '<-_text': `${base}.t1` }, s2: space,
        and: words('m2.org.note.and'), s3: space, org: { component: 'text', ...text, '<-_text': `${base}.t2` },
        languages: words('m2.org.note.languages'), s4: space, unless: words('m2.org.note.unless')
    }, { wrap: true, align: 'start' });
}

/** An empty selection: every field a card's record has, the model's default */
export function emptySelection(): Json {
    return { ...orgCard({ id: '', parent: '', look: 'leaf', type: 'org', title: '' }), href: '', noHref: true, usedBy: '', noUsedBy: true, uses: 0, usesOne: false, usesMany: true, notShared: true };
}

/**
 * Data's selection when no card is selected (S9), and the details every card of Data starts from: each part of the
 * selected card's panel hidden (its fields, who may change it, the changes waiting, its records, its calls)
 */
export function emptyDataSelection(): Json {
    return {
        ...emptySelection(),
        kindNot_org: true, kindNot_branch: true, kindNot_model: true, kindNot_dataset: true, kindNot_connection: true,
        noLine: true,
        model: '',
        fields: [],
        noFields: true,
        moreFields: 0,
        noMoreFields: true,
        rightsNot_write: true, rightsNot_request: true,
        requestDays: 0,
        noRights: true,
        waiting: [],
        noWaiting: true,
        hasWaiting: true,
        records: [],
        columns: {},
        noRecords: true,
        calls: [],
        noCalls: true,
        reviewsHref: ''
    };
}

