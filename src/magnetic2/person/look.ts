import { hiddenBy } from '../../pages/own.js';
import { choice, countWord } from '../board/words.js';

type Json = Record<string, unknown>;

/**
 * The person group's parts as the artboards draw them (docs/design/boards S1, S8, S10-S13): texts at the artboards'
 * sizes and weights, boxes with their fills, borders and corners, the board's lines as drawings, and the right
 * panel's top, sections, boxed rows, notes and foot. Looks are theme overrides on the nodes; words are the document's
 * and values links to the page's data. A box draws its border on its own panel only: its parts sit in a flat panel
 * inside it, so the border width (a token, inherited) moves nothing below it
 */

/** The lavender of an avatar and a selected chip */
export const LAVENDER = { fill: '#2e2a4f', on: '#d4ceff' } as const;
/** The lines between cards (the strong border) */
export const LINE = '#5a5d6b';
/** A waiting card's amber: its line and border, fill, words and the edge of its outline buttons */
export const AMBER = { line: '#f2c14e', soft: '#2a2414', words: '#f2d58a', edge: '#6b5a2a' } as const;
/** The dashed border of a ghost box (an org's apps, a definition) */
export const DASH = '#4a4d5a';
/** The faint words of a ghost card's note and a field's placeholder */
export const FAINT = '#74768a';
/** The artboards' link lavender */
export const LINK = '#b3a8ff';
/** Space Grotesk, the artboards' headings */
export const GROTESK = "'Space Grotesk', Inter, system-ui, sans-serif";
/** A monospace face for domains and addresses */
export const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
/** A space that a row's end keeps (a flex item drops a plain one) */
export const SP = ' ';
/** The dot between facts on a card */
export const DOT = `${SP}·${SP}`;

/** How a text looks: px size, weight, line height (CSS; `normal` by default), colour or muted, face, caps */
export interface TextLook {
    readonly size?: number;
    readonly weight?: number;
    readonly leading?: string;
    readonly face?: 'heading' | 'mono';
    readonly color?: string;
    readonly muted?: boolean;
    readonly caps?: boolean;
    readonly align?: 'start' | 'center' | 'end';
}

/** The theme and flags of a text node for a look */
export function textLook(look: TextLook): Json {
    const family = look.face === 'heading' ? GROTESK : look.face === 'mono' ? MONO : undefined;
    const size = look.size ?? 14;
    const given = look.leading ?? (look.face === 'heading' ? '1.27' : '1.21');
    // A theme's leading is a plain number: px are a ratio of the size
    const leading = given.endsWith('px') ? String(Math.round((Number.parseFloat(given) / size) * 10_000) / 10_000) : given;
    return {
        textRole: 'body',
        ...(look.muted === true && { muted: true }),
        ...(look.caps === true && { caps: true }),
        ...(look.align !== undefined && { align: look.align }),
        theme: {
            text: { body: { size: `${size}px`, weight: String(look.weight ?? 400), leading, ...(family !== undefined && { family }) } },
            ...(look.color !== undefined && { color: { text: { base: look.color } } })
        }
    };
}

/** Fixed words in a look */
export const say = (words: string, look: TextLook = {}, extra: Json = {}): Json => ({ component: 'text', _text: words, ...textLook(look), ...extra });
/** A value from a path in a look */
export const show = (path: string, look: TextLook = {}, extra: Json = {}): Json => ({ component: 'text', '<-_text': path, ...textLook(look), ...extra });
/** One text per code (`choice`) in a look */
export const pick = (base: string, field: string, words: Readonly<Record<string, string>>, look: TextLook = {}): Json => owned({ ...choice(base, field, words, textLook(look)), theme: FLAT(0) });
/** One word of two by a count (`countWord`) in a look */
export const counted = (base: string, field: string, one: string, many: string, look: TextLook = {}): Json => owned({ ...countWord(base, field, one, many, textLook(look)), theme: FLAT(0) });

/** A choice's texts hidden by the page's data as their own state (`hiddenBy`), a row's still by links */
function owned(node: Json): Json {
    const children = Object.fromEntries(
        Object.entries(node['children'] as Record<string, Json>).map(([key, child]) => {
            const { ['<-hidden']: path, ...rest } = child as Json & { '<-hidden'?: string };
            return [key, path === undefined ? child : { ...rest, ...hide(path) }];
        })
    );
    return { ...node, children };
}

/** A hidden flag: a field of the page's data becomes the node's own state, a row's field a link */
export const hide = (path: string | undefined): Json => (path === undefined ? {} : path.startsWith('$row.') ? { '<-hidden': path } : hiddenBy(path));

/** A flat panel's theme: no border, no padding, `gap` px between its parts */
export const FLAT = (gap: number): Json => ({ panel: { border: { width: '0px' }, padding: '0px' }, space: { gap: { md: `${gap}px` } } });

/** Parts in a row, `gap` px apart, centred across */
export function across(children: Json, gap = 0, extra: Json = {}, wrap = false): Json {
    return { component: 'panel', padding: 'none', theme: FLAT(gap), layout: { type: 'row', gap: 'md', align: 'center', ...(wrap && { wrap: true }) }, children, ...extra };
}

/** Parts in a column, `gap` px apart */
export function down(children: Json, gap = 0, extra: Json = {}): Json {
    return { component: 'panel', padding: 'none', theme: FLAT(gap), layout: { type: 'column', gap: 'md' }, children, ...extra };
}

/** A box's look: fill, border width (none when absent) and colour, dashed, corners, padding, and the gap of its parts */
export interface BoxLook {
    readonly fill: string;
    readonly border?: number;
    readonly edge?: string;
    readonly dashed?: boolean;
    readonly radius: number;
    readonly padding: string;
    readonly gap?: number;
}

/** A panel drawn as a box, its parts in a flat row or column inside it (`row` centres them across) */
export function box(look: BoxLook, direction: 'row' | 'column' | 'adhoc', children: Json, extra: Json = {}): Json {
    const bordered = look.border !== undefined && look.border > 0;
    const { theme, ...rest } = extra as { theme?: Json };
    // A theme given beside the look adds to its colours (a note's words) instead of replacing them
    const { color, ...more } = (theme ?? {}) as { color?: Json };
    return {
        component: 'panel',
        elevation: 'raised',
        ...(bordered && { bordered: true }),
        ...(look.dashed === true && { dashed: true }),
        theme: {
            color: { surface: { ...(look.fill !== '{color.surface.raised}' && { raised: look.fill }), ...(look.fill !== '{color.surface.base}' && { base: look.fill }) }, ...(look.edge !== undefined && look.edge !== '{color.border.base}' && { border: { base: look.edge } }), ...(color ?? {}) },
            elevation: { raised: { shadow: 'none' } },
            panel: { padding: look.padding, radius: `${look.radius}px`, border: { width: bordered ? `${look.border}px` : '0px' } },
            space: { gap: { md: '0px' } },
            ...more
        },
        layout: { type: 'column', gap: 'md' },
        children: {
            body: {
                component: 'panel',
                padding: 'none',
                theme: FLAT(look.gap ?? 0),
                layout: direction === 'row' ? { type: 'row', gap: 'md', align: 'center' } : direction === 'adhoc' ? { type: 'adhoc' } : { type: 'column', gap: 'md' },
                placement: { grow: 1 },
                children
            }
        },
        ...rest
    };
}

/** A card the person presses: a `card` that draws nothing itself, holding the box that draws it (`@id` raises `press`) */
export function pressable(id: string, radius: number, content: Json, extra: Json = {}, title?: string): Json {
    return {
        component: 'card',
        ...(title !== undefined && { _title: title }),
        interactive: true,
        padding: 'none',
        theme: { card: { radius: `${radius}px`, padding: '0px', gap: '0px' }, border: { width: { thin: '0px' } } },
        layout: { type: 'column', gap: 'none' },
        children: { look: { ...content, placement: { grow: 1 } } },
        '@id': id,
        ...extra
    };
}

/** A board card's title (13px 600 at 17px: the artboards' fonts load no 700) */
export const CARD_TITLE: TextLook = { size: 13, weight: 600, leading: '17px' };
/** A board card's line under it */
export const CARD_LINE: TextLook = { size: 12, leading: '17px', muted: true };
/** A board card (240x56 on S1): the raised fill, 1px border, 12px corners, 6px by 14px in */
export const CARD: BoxLook = { fill: '{color.surface.raised}', border: 1, radius: 12, padding: '6px 14px', gap: 10 };
/** The selected look of a card: the soft accent and a 1.5px accent border */
export const chosen = (look: BoxLook): BoxLook => ({ ...look, fill: '{color.accent.soft}', border: 1.5, edge: '{color.accent.base}' });

/** A round avatar of initials on the lavender, `size` px */
export function avatar(path: string, size: number, fontSize = 14, fill: string = LAVENDER.fill, extra: Json = {}): Json {
    return roundel(show(path, { size: fontSize, weight: 600, leading: `${size}px`, color: LAVENDER.on, align: 'center' }), size, fill, extra);
}

/** A round `size` px panel of `fill` holding `words` in its middle: an adhoc panel `size` tall, which `extra` places `size` wide in an adhoc parent */
export function roundel(words: Json, size: number, fill: string, extra: Json = {}): Json {
    return {
        component: 'panel',
        padding: 'md',
        elevation: 'raised',
        theme: { color: { surface: { raised: fill } }, elevation: { raised: { shadow: 'none' } }, panel: { padding: `0px 0px ${size}px 0px`, radius: `${size / 2}px`, border: { width: '0px' } } },
        layout: { type: 'adhoc' },
        children: { words: { ...words, ...at(0, 0, size, size) } },
        ...extra
    };
}

// The board's lines

type Point = readonly [number, number];

/** A line's look: its colour and its dashes */
export interface LineLook {
    readonly color?: string;
    readonly dash?: readonly number[];
}

/** A 2px polyline with round ends and joins */
export function polyline(points: readonly Point[], look: LineLook = {}): Json {
    return { component: 'polyline', points: points.map(([x, y]) => [x, y]), stroke: look.color ?? LINE, fill: 'transparent', strokeWidth: 2, cap: 'round', join: 'round', ...(look.dash !== undefined && { dash: [...look.dash] }) };
}

/** The artboards' filled arrowhead (their marker, scaled by the 2px stroke) at the end of a line from `from` to `to` */
export function arrowhead(from: Point, to: Point, color = LINE): Json {
    const [dx, dy] = [Math.sign(to[0] - from[0]), Math.sign(to[1] - from[1])];
    const [x, y] = to;
    const points: Point[] = dx !== 0 ? [[x - 4 * dx, y - 4], [x + 4 * dx, y], [x - 4 * dx, y + 4]] : [[x - 4, y - 4 * dy], [x, y + 4 * dy], [x + 4, y - 4 * dy]];
    return { component: 'polygon', points: points.map(([px, py]) => [px, py]), fill: color, strokeWidth: 0 };
}

/** A line ending in an arrowhead, as shapes of a drawing */
export function arrowShapes(points: readonly Point[], look: LineLook = {}): Json {
    return { line: polyline(points, look), head: arrowhead(points[points.length - 2] as Point, points[points.length - 1] as Point, look.color ?? LINE) };
}

/** One of the artboards' svg boxes as a drawing at `x`, `y` of its parent (px), its own units px, holding `shapes` */
export function lines(label: string, x: number, y: number, width: number, height: number, shapes: Json, extra: Json = {}): Json {
    return {
        component: 'drawing',
        _title: label,
        viewBox: { x: 0, y: 0, width, height },
        fit: 'stretch',
        theme: { drawing: { height: `${height}px`, background: 'transparent' } },
        placement: { x: `${x}px`, y: `${y}px`, width: `${width}px`, height: `${height}px` },
        children: shapes,
        ...extra
    };
}

/** A placement at `x`, `y` of an adhoc parent, `width` by `height` px */
export const at = (x: number, y: number, width: number, height: number): Json => ({ placement: { x: `${x}px`, y: `${y}px`, width: `${width}px`, height: `${height}px` } });

// The right panel

/** The kicker's look: 12px caps, muted */
export const KICKER: TextLook = { size: 12, muted: true, caps: true };
/** The panel title's look: Space Grotesk 26px 600 */
export const TITLE: TextLook = { size: 26, weight: 600, face: 'heading' };
/** The muted 13px line under a title */
export const SUB: TextLook = { size: 13, muted: true };

/** The panel's top: kicker, title and a line under it, 4px apart */
export function top(kicker: string, title: Json, sub?: Json): Json {
    return down({ kicker: say(kicker, KICKER), title, ...(sub !== undefined && { sub }) }, 4);
}

/** A section: its 14px 600 heading and its parts, 6px apart */
export function block(heading: string, children: Json, hidden?: string): Json {
    return down({ heading: say(heading, { weight: 600 }), ...children }, 6, hide(hidden));
}

/** A boxed row on the overlay fill: words at the start, a muted 12px value at the end, 10px by 12px in, 8px corners */
export function boxRow(label: Json, value: Json, hidden?: string): Json {
    return box({ fill: '{color.surface.overlay}', radius: 8, padding: '10px 12px', gap: 10 }, 'row', { label: { ...label, placement: { grow: 1 } }, value }, hide(hidden));
}
/** A boxed row's value */
export const VALUE: TextLook = { size: 12, muted: true, align: 'end' };
/** A boxed row of fixed words and a value */
export const fact = (label: string, value: Json, hidden?: string): Json => boxRow(say(label), value, hidden);

/** Boxed rows of a list at `path` (each its `name` and `amount` unless told), 6px apart; each row 46px with its gap */
export function boxRows(path: string, label: Json = show('$row.name'), value: Json = show('$row.amount', VALUE), extra: Json = {}): Json {
    return {
        component: 'list',
        key: 'id',
        fit: true,
        '<-items': path,
        _empty: '',
        theme: { recordlist: { row: '46px' } },
        row: { ...down({ row: boxRow(label, value) }, 0), theme: { panel: { border: { width: '0px' }, padding: '0px 0px 6px' }, space: { gap: { md: '0px' } } }, padding: 'md' },
        ...extra
    };
}

/** A note: lavender words on the soft accent, or amber on amber; 12px by 14px in, 10px corners */
export function noteBox(children: Json, tone: 'accent' | 'amber' = 'accent', hidden?: string): Json {
    const look = tone === 'accent' ? { fill: '{color.accent.soft}', color: LAVENDER.on } : { fill: AMBER.soft, color: AMBER.words };
    return box({ fill: look.fill, radius: 10, padding: '12px 14px' }, 'column', children, { theme: { color: { text: { base: look.color } } }, ...hide(hidden) });
}
/** A note's words: 13px at 19px, in the note's colour */
export const NOTE = (tone: 'accent' | 'amber' = 'accent'): TextLook => ({ size: 13, leading: '19px', color: tone === 'accent' ? LAVENDER.on : AMBER.words });

/** What takes the panel's height between its parts and its foot */
export const SPACER: Json = { component: 'panel', padding: 'none', theme: FLAT(0), placement: { grow: 1 } };

/** A button of the panel's foot: 44px, 10px corners, solid 600 or outline 500 at 14px, taking its share of the row */
export function footButton(id: string, words: string, solid: boolean, hidden?: string): Json {
    const button: Json = {
        component: 'button',
        _title: words,
        fill: true,
        variant: solid ? 'solid' : 'ghost',
        tone: solid ? 'accent' : 'neutral',
        placement: { grow: 1 },
        theme: {
            size: { control: { md: solid ? '44px' : '42px' } },
            radius: { md: solid ? '10px' : '9px' },
            button: { font: { size: '14px', weight: solid ? '600' : '500' } },
            ...(!solid && { color: { neutral: { base: '{color.text.base}' } } })
        },
        '@id': id
    };
    if (solid) return { ...button, ...hide(hidden) };
    // An outline in the base border colour with words in the text colour: a ghost button in a 1px box
    return box({ fill: 'transparent', border: 1, edge: '{color.border.base}', radius: 10, padding: '0px' }, 'row', { button }, { placement: { grow: 1 }, ...hide(hidden) });
}

/** The panel's foot: buttons side by side, 8px apart */
export function foot(buttons: Json, hidden?: string): Json {
    return across(buttons, 8, hide(hidden));
}

/** A pill of 12px words, 5px by 10px in: on the raised fill with the base border, or selected on the lavender with the accent border */
export function chip(words: Json, selected = false, extra: Json = {}): Json {
    const look: BoxLook = selected ? { fill: LAVENDER.fill, border: 1, edge: '{color.accent.base}', radius: 999, padding: '5px 10px' } : { fill: '{color.surface.raised}', border: 1, edge: '{color.border.base}', radius: 999, padding: '5px 10px' };
    return box(look, 'row', { words }, extra);
}

/** The right panel's column: 23px in (the side panel's own 1px border makes the artboards' 24), its parts 18px apart */
export function panelBody(children: Json): Json {
    return { component: 'panel', padding: 'md', theme: { panel: { padding: '23px', border: { width: '0px' } }, space: { gap: { md: '18px' } } }, layout: { type: 'column', gap: 'md' }, placement: { grow: 1 }, children };
}
/** A group of the panel shown by a flag, its parts 18px apart, filling the panel's height */
export function panelGroup(children: Json, hidden: string): Json {
    return { ...down(children, 18, hide(hidden)), placement: { grow: 1 } };
}

/** A card of a plain page (S8, S11, S12): the raised fill, 1px border, 14px corners */
export const PAGE_CARD = (padding: string, gap = 0): BoxLook => ({ fill: '{color.surface.raised}', border: 1, radius: 14, padding, gap });
/** A plain page title's look: Space Grotesk 22px 600 */
export const PAGE_TITLE: TextLook = { size: 22, weight: 600, face: 'heading' };

/** A sentence of parts: texts and the panels around them run inline as one paragraph, so it wraps between words, not at a part's edge */
export function sentence(children: Json, extra: Json = {}): Json {
    return flowing({ component: 'panel', padding: 'none', theme: FLAT(0), layout: { type: 'row', gap: 'md', wrap: true }, children, ...extra });
}

/** A panel and every panel inside it set to flow */
function flowing(node: Json): Json {
    const children = node['children'] as Record<string, Json> | undefined;
    const inner = children === undefined ? {} : { children: Object.fromEntries(Object.entries(children).map(([key, child]) => [key, flowing(child)])) };
    return node['component'] === 'panel' ? { ...node, flow: true, ...inner } : { ...node, ...inner };
}
