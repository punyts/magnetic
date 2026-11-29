import { FLAT_PANELS } from '../board/pages.js';

type Json = Record<string, unknown>;

/**
 * The org group's boxes and words at the artboards' measures (docs/design/boards/S2-Org.dc.html, S9-Data.dc.html,
 * S14-NewApp.dc.html): each box and text names its size, weight, colour, padding, corners and border through theme
 * overrides of the page's tokens. Colours are the page theme's tokens where it has them; the artboards' other shades
 * are literals
 */

/** Space Grotesk, the artboards' headings */
export const GROTESK = "'Space Grotesk', Inter, system-ui, sans-serif";
/** The artboards' `normal` line heights: Inter 1.21, Space Grotesk 1.27 */
export const NORMAL = { inter: '1.21', grotesk: '1.27' } as const;

/** How a text looks: px size, weight, colour, family and line height (px or a ratio; `normal` unless given) */
export interface Look {
    readonly size: number;
    readonly weight?: number;
    readonly color?: string;
    readonly family?: string;
    readonly leading?: string;
    readonly caps?: boolean;
}

/** A line height as the theme takes it, a ratio of the size: a px leading ('17px') divided by the size */
function leadingOf(look: Look): string {
    if (look.leading === undefined) return look.family === GROTESK ? NORMAL.grotesk : NORMAL.inter;
    const px = /^(\d+(?:\.\d+)?)px$/.exec(look.leading);
    return px === null ? look.leading : String(Math.round((Number(px[1]) / look.size) * 10000) / 10000);
}

/** The theme of a text that looks so */
export function textTheme(look: Look): Json {
    return {
        text: {
            body: {
                size: `${look.size}px`,
                weight: String(look.weight ?? 400),
                leading: leadingOf(look),
                ...(look.family !== undefined && { family: look.family })
            }
        },
        ...(look.color !== undefined && { color: { text: { base: look.color } } })
    };
}

/** Fixed words */
export function say(words: string, look: Look, extra: Json = {}): Json {
    return { component: 'text', textRole: 'body', _text: words, ...(look.caps === true && { caps: true }), theme: textTheme(look), ...extra };
}

/** Words from a state path */
export function show(path: string, look: Look, extra: Json = {}): Json {
    return { component: 'text', textRole: 'body', '<-_text': path, ...(look.caps === true && { caps: true }), theme: textTheme(look), ...extra };
}

/**
 * A layout panel's theme: no border (a box's border width reaches the panels in it, and each would move its parts a
 * pixel) and no fill (a flat panel is filled with surface.base, for it and the flat panels in it), with the theme given
 */
export function clear(theme: Json = {}): Json {
    return { ...FLAT_PANELS, ...theme, color: { surface: { base: 'transparent' }, ...((theme['color'] as Json | undefined) ?? {}) } };
}

/** A column or row of parts with a gap in px, no padding, no border and no fill (a flat panel is filled with surface.base) */
export function flow(direction: 'column' | 'row', gap: number, children: Json, extra: Json & { align?: string; wrap?: boolean } = {}): Json {
    const { align, wrap, theme, ...rest } = extra as Json & { align?: string; wrap?: boolean; theme?: Json };
    return {
        component: 'panel',
        padding: 'none',
        theme: clear({ space: { gap: { md: `${gap}px` } }, ...(theme ?? {}) }),
        layout: { type: direction, gap: 'md', ...(align !== undefined && { align }), ...(wrap === true && { wrap: true }) },
        children,
        ...rest
    };
}

/** Two equal columns of parts with a gap in px (the artboards' `grid-template-columns: 1fr 1fr` and `flex: 1` pairs) */
export function halves(gap: number, children: Json, extra: Json = {}): Json {
    return { component: 'panel', padding: 'none', theme: clear({ space: { gap: { md: `${gap}px` } } }), layout: { type: 'grid', cols: 2, gap: 'md' }, children, ...extra };
}

/** A box's fill, border, corners and padding */
export interface BoxLook {
    readonly fill: string;
    /** The border's colour; none when absent */
    readonly border?: string;
    /** The border's width in px, 1 when a colour is given */
    readonly borderWidth?: number;
    readonly dashed?: boolean;
    readonly radius: number;
    /** Padding inside the border, as CSS lengths ('14px', '6px 14px') */
    readonly padding: string;
    /** The gap between its parts in px */
    readonly gap?: number;
}

/**
 * A box: a raised panel with the fill, border and corners given, its parts in a row centred across (as the artboards'
 * flex boxes are), or in a column
 */
export function box(look: BoxLook, children: Json, extra: Json & { direction?: 'row' | 'column'; align?: string } = {}): Json {
    const { direction = 'row', align = 'center', theme, ...rest } = extra as Json & { direction?: 'row' | 'column'; align?: string; theme?: Json };
    const width = look.border === undefined ? 0 : (look.borderWidth ?? 1);
    return {
        component: 'panel',
        padding: 'md',
        elevation: 'raised',
        bordered: true,
        ...(look.dashed === true && { dashed: true }),
        theme: {
            ...FLAT_PANELS,
            panel: { padding: look.padding, radius: `${look.radius}px`, gap: `${look.gap ?? 0}px`, border: { width: `${width}px` } },
            // The page's own tokens stay as they are: a token set to a reference to itself is a cycle
            color: { surface: { base: 'transparent', ...(look.fill !== INK.card && { raised: look.fill }) }, ...(look.border !== INK.edge && { border: { base: look.border ?? 'transparent' } }) },
            elevation: { raised: { shadow: 'none' } },
            space: { gap: { md: `${look.gap ?? 0}px` } },
            ...(theme ?? {})
        },
        layout: { type: direction, gap: 'md', align },
        children,
        ...rest
    };
}

/** A part that takes the rest of a row or column */
export const SPACER: Json = { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none' }, children: {} };

/** The artboards' colours beside the page theme's tokens */
export const INK = {
    text: '{color.text.base}',
    muted: '{color.text.muted}',
    accent: '{color.accent.base}',
    accentSoft: '{color.accent.soft}',
    card: '{color.surface.raised}',
    edge: '{color.border.base}',
    row: '{color.surface.overlay}',
    teal: '{color.info.base}',
    tealSoft: '{color.info.soft}',
    tealText: '#a8d9d3',
    tealChip: '#7fd6cc',
    amber: '{color.warning.base}',
    amberSoft: '{color.warning.soft}',
    amberEdge: '#6b5a2a',
    draftEdge: '#4a4d5a'
} as const;
