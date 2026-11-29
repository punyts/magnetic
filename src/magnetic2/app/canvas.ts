import { choice, choiceFlags, countFlags, countWord } from '../board/words.js';
import { box, flow, GROTESK, INK, say, show } from '../org/look.js';
import type { Look } from '../org/look.js';
import { m2En } from '../texts.js';

type Json = Record<string, unknown>;

/**
 * The app board's canvas as artboard S3 draws it (docs/design/boards/S3-App.dc.html): the app as a violet frame holding
 * its screens in rows of three, each a small sketch of a screen (the start screen in violet), with the flow between
 * them as straight lines and elbows, and under the frame the parts the app uses as teal cards, each with a dashed teal
 * line up to the frame. Every card stands at its own place and size (`treeDiagram`'s `xField`, `yField`, `widthField`,
 * `heightField`); the server places them (`placeCanvas`), the document draws them, with every word its own
 */

/** The looks of a card on the canvas */
export const CANVAS_LOOKS = ['frame', 'screen', 'start', 'add', 'part'] as const;
export type CanvasLook = (typeof CANVAS_LOOKS)[number];

/** The part types a teal card names in its line ("Theme · shared"); a locale is named by its type and shows its languages */
const PART_TYPES = { theme: 'm2.app.type.theme', logic: 'm2.app.type.logic', locale: 'm2.app.type.locale', data: 'm2.app.type.data' } as const;
const PART_CODES = Object.keys(PART_TYPES);

/** The artboard's measures, px: the frame 32px into the canvas, its screens 160 by 112 in rows of three, the parts 176 by 64 */
const MARGIN = 32;
const FRAME_WIDTH = 752;
const FRAME_HEAD = 64;
const SCREEN = { width: 160, height: 112, across: 224, down: 192, inset: 32 } as const;
const PART = { width: 176, height: 64, across: 192, down: 80, below: 72, perRow: 4 } as const;
const PER_ROW = 3;

/** A card of the canvas as the server makes it */
export interface CanvasCardInput {
    readonly id: string;
    readonly look: CanvasLook;
    readonly title: string;
    /** A part's type (theme, logic, locale, data); '' for the frame and the screens */
    readonly part?: string;
    /** The frame's count of screens */
    readonly screens?: number;
    /** A part more than one app uses */
    readonly shared?: boolean;
    /** A data set's record count */
    readonly records?: number;
    /** A locale's languages, as data ("en · de · fr 91%") */
    readonly languages?: string;
    /** A theme's three colours */
    readonly swatches?: readonly string[];
    /** A card the agent's turn changed (S15) */
    readonly changed?: boolean;
}

/** A count as data, grouped ("1,204") */
const counted = (count: number): string => new Intl.NumberFormat('en-US').format(count);

/** A card's record: its data, its place and size, and the flags the template reads */
function canvasRecord(input: CanvasCardInput, place: { x: number; y: number; w: number; h: number }): Json {
    const swatches = input.swatches ?? [];
    const records = input.records;
    return {
        id: input.id,
        parent: '',
        title: input.title,
        ...place,
        selected: false,
        changed: input.changed === true,
        unchanged: input.changed !== true,
        ...choiceFlags('look', input.look, CANVAS_LOOKS),
        ...choiceFlags('part', input.part ?? '', PART_CODES),
        notLocale: input.part !== 'locale',
        isLocale: input.part === 'locale',
        screens: String(input.screens ?? 0),
        ...countFlags('screens', input.screens ?? 0),
        // A data set shows its records in the room "shared" would take
        notShared: input.shared !== true || records !== undefined,
        records: records === undefined ? '' : counted(records),
        noRecords: records === undefined,
        ...countFlags('records', records ?? 0),
        languages: input.languages ?? '',
        noSwatches: swatches.length === 0,
        sw1: swatches[0] ?? 'transparent',
        sw2: swatches[1] ?? 'transparent',
        sw3: swatches[2] ?? 'transparent'
    };
}

/**
 * The canvas's cards placed as S3 does: the frame, its screens in rows of three inside it (the last one may be + Add a
 * screen), and the parts in rows of four under it. Answers the records, the frame first so the screens draw over it
 */
export function placeCanvas(frame: CanvasCardInput, screens: readonly CanvasCardInput[], parts: readonly CanvasCardInput[]): Json[] {
    const rows = Math.max(1, Math.ceil(screens.length / PER_ROW));
    const frameHeight = FRAME_HEAD + rows * SCREEN.down + SCREEN.inset;
    const out: Json[] = [canvasRecord(frame, { x: MARGIN, y: MARGIN, w: FRAME_WIDTH, h: frameHeight })];
    screens.forEach((screen, index) => {
        const x = MARGIN + SCREEN.inset + (index % PER_ROW) * SCREEN.across;
        const y = MARGIN + FRAME_HEAD + Math.floor(index / PER_ROW) * SCREEN.down;
        out.push(canvasRecord(screen, { x, y, w: SCREEN.width, h: SCREEN.height }));
    });
    const top = MARGIN + frameHeight + PART.below;
    parts.forEach((part, index) => {
        const x = MARGIN + (index % PART.perRow) * PART.across;
        const y = top + Math.floor(index / PART.perRow) * PART.down;
        out.push(canvasRecord(part, { x, y, w: PART.width, h: PART.height }));
    });
    return out;
}

const R = '$row';
const TITLE: Look = { size: 12, weight: 600, leading: '17px' };
const NOTE: Look = { size: 12, color: INK.muted, leading: '17px' };
const PART_TITLE: Look = { size: 13, weight: 600, leading: '17px' };
const PART_LINE: Look = { size: 12, color: INK.tealText, leading: '17px' };

/** A card's look when it is selected: the accent's border on its own fill */
const SELECTED = { card: { selected: { fill: '{color.surface.raised}', border: '{color.accent.base}' } } } as const;

/** A card at the tree's size: a `card` (so it shows its selection), filling its place, with the box's padding and corners */
function cardBox(fill: string, border: string, borderWidth: number, padding: string, children: Json, extra: Json & { direction?: 'row' | 'column'; align?: string } = {}): Json {
    const { direction = 'column', align = 'stretch', ...rest } = extra;
    return {
        component: 'card',
        padding: 'none',
        '<-selected': `${R}.selected`,
        placement: { grow: 1 },
        theme: {
            ...SELECTED,
            card: { ...SELECTED.card, radius: '10px', padding: '0px', gap: '0px' },
            // A token set to a reference to itself is a cycle: the page's own fill and border stay as they are
            color: { surface: { base: 'transparent', ...(fill !== INK.card && { raised: fill }) }, ...(border !== INK.edge && { border: { base: border } }) },
            border: { width: { thin: `${borderWidth}px` } },
            elevation: { raised: { shadow: 'none' } }
        },
        layout: { type: 'column', gap: 'none' },
        children: { body: flow(direction, direction === 'column' ? 5 : 10, children, { align, padding: 'md', placement: { grow: 1 }, theme: { panel: { padding, border: { width: '0px' } } } }) },
        ...rest
    };
}

/** A block of a screen's sketch: a fill, a height, and how much of the row it takes */
const block = (fill: string, height: number, grow: number): Json => ({ component: 'panel', padding: 'none', placement: { grow }, theme: { color: { surface: { base: fill } }, panel: { radius: `${height > 8 ? 3 : 2}px`, border: { width: '0px' } } }, layout: { type: 'column', gap: 'none' }, children: { fill: { component: 'panel', padding: 'none', placement: { height: `${height}px` }, layout: { type: 'column', gap: 'none' }, theme: { color: { surface: { base: 'transparent' } }, panel: { border: { width: '0px' } } }, children: {} } } });

/** A screen's sketch: a bar over two blocks, in the screen's shades */
function sketch(bar: string, blocks: string): Json {
    const room = { component: 'panel', padding: 'none', placement: { grow: 9 }, layout: { type: 'column', gap: 'none' }, theme: { color: { surface: { base: 'transparent' } }, panel: { border: { width: '0px' } } }, children: {} };
    return {
        bar: flow('row', 0, { bar: block(bar, 8, 11), rest: room }),
        blocks: flow('row', 4, { a: block(blocks, 28, 1), b: block(blocks, 28, 1) })
    };
}

const SPACE: Json = { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none' }, theme: { color: { surface: { base: 'transparent' } }, panel: { border: { width: '0px' } } }, children: {} };

/** The mark of a card the agent's turn changed (S15) */
const mark = (changed: string | undefined): Json => (changed === undefined ? {} : { changed: { component: 'badge', tone: 'accent', _text: changed, '<-hidden': `${R}.unchanged` } });

/** A screen card: its sketch, then its name and, for the start screen, "start screen" */
function screenCard(look: 'screen' | 'start', changed: string | undefined): Json {
    const start = look === 'start';
    return {
        ...cardBox(start ? '#2e2a4f' : INK.card, start ? '#b3a8ff' : INK.edge, start ? 1.5 : 1, '10px', {
            ...sketch(start ? '#6b5fc0' : '#3a3d49', start ? '#463f7a' : '#2c2f39'),
            space: SPACE,
            ...mark(changed),
            name: flow('column', 0, { title: show(`${R}.title`, TITLE), ...(start && { note: say(m2En('m2.app.canvas.start'), NOTE) }) })
        }),
        '<-hidden': `${R}.lookNot_${look}`
    };
}

/** The canvas's card template (`treeDiagram`'s `card`): one look per kind of card, each hidden unless the record has it */
export function canvasTemplate(changed?: string): Json {
    const swatches: Json = {
        component: 'drawing',
        viewBox: { x: 0, y: 0, width: 30, height: 20 },
        fit: 'stretch',
        _title: m2En('m2.app.type.theme'),
        theme: { drawing: { height: '20px', background: 'transparent' } },
        '<-hidden': `${R}.noSwatches`,
        children: Object.fromEntries([1, 2, 3].map((index) => [`s${index}`, { component: 'rect', x: (index - 1) * 11, y: 0, width: 8, height: 20, radius: 3, '<-fill': `${R}.sw${index}` }]))
    };
    const partWords = Object.fromEntries(Object.entries(PART_TYPES).map(([code, key]) => [code, m2En(key)]));
    const dot = (hidden: string): Json => say('·', PART_LINE, { '<-hidden': hidden });
    const frame = box(
        { fill: 'rgba(124,102,242,0.06)', border: INK.accent, borderWidth: 1.5, radius: 16, padding: '14px 18px', gap: 10 },
        {
            head: flow('row', 10, {
                title: show(`${R}.title`, { size: 16, weight: 600, family: GROTESK }),
                line: flow('row', 4, {
                    count: show(`${R}.screens`, NOTE),
                    words: countWord(R, 'screens', m2En('m2.app.panel.screen'), m2En('m2.app.panel.screens'), { textRole: 'body', theme: { text: { body: { size: '12px', leading: '1.4167' } }, color: { text: { base: INK.muted } } } }),
                    dot: say('·', NOTE),
                    live: say(m2En('m2.app.canvas.live'), NOTE)
                }, { align: 'center' })
            }, { align: 'center' })
        },
        { direction: 'column', align: 'start', placement: { grow: 1 }, '<-hidden': `${R}.lookNot_frame` }
    );
    // A dashed card: the card component has no dashes of its own, so + Add a screen is a dashed panel
    const ghost = box(
        { fill: 'transparent', border: '#4a4d5a', radius: 10, padding: '10px', gap: 4, dashed: true },
        { above: SPACE, plus: say('+', { size: 22, color: INK.muted, leading: '22px' }), words: say(m2En('m2.app.canvas.add'), { size: 13, color: INK.muted, leading: '17px' }), below: SPACE },
        { direction: 'column', align: 'center', placement: { grow: 1 }, '<-hidden': `${R}.lookNot_add` }
    );
    const part = {
        ...cardBox(INK.tealSoft, INK.teal, 1.5, '6px 14px', {
            swatches,
            // The words stand in the middle of the card's height: a panel fills its row, so space above and below
            words: flow('column', 0, {
                above: SPACE,
                title: show(`${R}.title`, PART_TITLE, { '<-hidden': `${R}.isLocale` }),
                localeTitle: say(m2En('m2.app.type.locale'), PART_TITLE, { '<-hidden': `${R}.notLocale` }),
                line: flow('row', 4, {
                    type: { ...choice(R, 'part', partWords, { textRole: 'body', theme: { text: { body: { size: '12px', leading: '1.4167' } }, color: { text: { base: INK.tealText } } } }), '<-hidden': `${R}.isLocale` },
                    sharedDot: dot(`${R}.notShared`),
                    shared: say(m2En('m2.app.canvas.shared'), PART_LINE, { '<-hidden': `${R}.notShared` }),
                    recordsDot: dot(`${R}.noRecords`),
                    records: show(`${R}.records`, PART_LINE, { '<-hidden': `${R}.noRecords` }),
                    recordWords: { ...countWord(R, 'records', m2En('m2.app.card.record'), m2En('m2.app.card.records'), { textRole: 'body', theme: { text: { body: { size: '12px', leading: '1.4167' } }, color: { text: { base: INK.tealText } } } }), '<-hidden': `${R}.noRecords` },
                    languages: show(`${R}.languages`, PART_LINE, { '<-hidden': `${R}.notLocale` })
                }, { align: 'center' }),
                ...mark(changed),
                below: SPACE
            })
        }, { direction: 'row', align: 'center' }),
        '<-hidden': `${R}.lookNot_part`
    };
    return {
        component: 'panel',
        padding: 'none',
        theme: { color: { surface: { base: 'transparent' } }, panel: { border: { width: '0px' } } },
        layout: { type: 'column', gap: 'none' },
        children: { frame, screen: screenCard('screen', changed), start: screenCard('start', changed), add: ghost, part }
    };
}
