import { FLAT_PANELS } from '../board/pages.js';

type Json = Record<string, unknown>;

/**
 * The parts pages' boxes and words at the artboards' measures (docs/design/boards/S5-Theme.dc.html, S6-Logic.dc.html):
 * each box and text names its own size, weight, colour, padding, corners and border, as the artboards do, through
 * theme overrides of the page's tokens. Line heights are the artboards' `normal` (Inter 1.21, Space Grotesk 1.27)
 * unless a box gives its own.
 */

/** Space Grotesk, the artboards' headings */
export const GROTESK = "'Space Grotesk', Inter, system-ui, sans-serif";
/** The artboards' code and hex values */
export const MONO = 'ui-monospace, Consolas, monospace';
/** Inter's `normal` line height */
export const INTER_LEADING = '1.21';
/** Space Grotesk's `normal` line height */
export const GROTESK_LEADING = '1.27';

/** How a text looks: px size, weight, colour (a literal or a token reference), family and line height */
export interface Look {
    readonly size: number;
    readonly weight?: number;
    readonly color?: string;
    readonly family?: string;
    readonly leading?: string;
    readonly caps?: boolean;
}

function textTheme(look: Look): Json {
    return {
        text: {
            body: {
                size: `${look.size}px`,
                weight: String(look.weight ?? 400),
                leading: look.leading ?? (look.family === GROTESK ? GROTESK_LEADING : INTER_LEADING),
                ...(look.family !== undefined && { family: look.family })
            }
        },
        ...(look.color !== undefined && { color: { text: { base: look.color } } })
    };
}

/** What a text node takes for a look, beside its words (for `choice` and `countWord`) */
export function lookProps(look: Look): Json {
    return { textRole: 'body', ...(look.caps === true && { caps: true }), theme: textTheme(look) };
}

/** Fixed words */
export function say(words: string, look: Look, extra: Json = {}): Json {
    return { component: 'text', textRole: 'body', _text: words, ...(look.caps === true && { caps: true }), theme: textTheme(look), ...extra };
}

/** Words from a state path (`$.data.…` or `$row.…`) */
export function show(path: string, look: Look, extra: Json = {}): Json {
    return { component: 'text', textRole: 'body', '<-_text': path, ...(look.caps === true && { caps: true }), theme: textTheme(look), ...extra };
}

/** A layout of parts: a column or a row with a gap in px, no padding and no border */
export function flow(direction: 'column' | 'row', gap: number, children: Json, extra: Json & { align?: string; wrap?: boolean } = {}): Json {
    const { align, wrap, theme, ...rest } = extra as Json & { align?: string; wrap?: boolean; theme?: Json };
    return {
        component: 'panel',
        padding: 'none',
        theme: { ...FLAT_PANELS, space: { gap: { md: `${gap}px` } }, ...(theme ?? {}) },
        layout: { type: direction, gap: 'md', ...(align !== undefined && { align }), ...(wrap === true && { wrap: true }) },
        children,
        ...rest
    };
}

/** A box's fill, border, corners and padding */
export interface BoxLook {
    readonly fill: string;
    /** The border's colour; none when absent */
    readonly border?: string;
    /** The border's width in px, 1 when a colour is given */
    readonly borderWidth?: number;
    readonly radius: number;
    /** Padding inside the border, as CSS lengths ('16px', '8px 12px') */
    readonly padding: string;
    readonly shadow?: string;
    /** The fill while selected; the fill when absent */
    readonly selected?: string;
    /** The border's colour while selected; the border when absent */
    readonly selectedBorder?: string;
}

/**
 * A box: a card (so it can be pressed, `interactive`) with the fill, border and corners given, and inside it one
 * layout of the parts with the padding given
 */
export function box(look: BoxLook, inner: Json, extra: Json = {}): Json {
    const width = look.border === undefined ? 0 : (look.borderWidth ?? 1);
    return {
        component: 'card',
        padding: 'none',
        elevation: 'raised',
        theme: {
            card: { radius: `${look.radius}px`, gap: '0px', selected: { fill: look.selected ?? look.fill, border: look.selectedBorder ?? look.border ?? 'transparent' } },
            // The flat panels inside paint the base surface: transparent, so the box's fill shows through them
            color: { surface: { raised: look.fill, base: 'transparent' }, border: { base: look.border ?? 'transparent' } },
            border: { width: { thin: `${width}px` } },
            elevation: { raised: { shadow: look.shadow ?? 'none' } }
        },
        layout: { type: 'column', gap: 'none' },
        children: { inner: { ...inner, theme: { ...((inner['theme'] as Json | undefined) ?? {}), panel: { padding: look.padding, border: { width: '0px' } } }, padding: 'md' } },
        ...extra
    };
}

/** A chip: a pill of words on a fill (in a row, so it keeps its own width) */
export function chip(children: Json, fill: string, padding = '3px 10px'): Json {
    return {
        component: 'panel',
        padding: 'md',
        elevation: 'raised',
        theme: { ...FLAT_PANELS, panel: { padding, radius: '999px', border: { width: '0px' } }, color: { surface: { raised: fill } }, elevation: { raised: { shadow: 'none' } }, space: { gap: { md: '0px' } } },
        layout: { type: 'row', gap: 'md', align: 'center' },
        children
    };
}

/** A drawing of shapes at its own size (px), on no background */
export function drawing(width: number, height: number, title: string, children: Json, extra: Json = {}): Json {
    return {
        component: 'drawing',
        viewBox: { x: 0, y: 0, width, height },
        fit: 'stretch',
        _title: title,
        theme: { drawing: { height: `${height}px`, background: 'transparent' } },
        children,
        ...extra
    };
}

/** A part that takes the rest of a row or column: puts what follows it at the end */
export const SPACER: Json = { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none' }, children: {} };
