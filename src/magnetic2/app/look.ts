import { hiddenBy } from '../../pages/own.js';

type Json = Record<string, unknown>;

/**
 * The app group's panel and page parts as the artboards draw them (docs/design/boards S3, S4, S15, S16): boxed rows on
 * the overlay fill, fields with a 12px muted label over a boxed control, a section's 14px 600 heading, cards with a
 * 14px corner, and the panel's foot of two 44px buttons. Looks are theme overrides on the nodes; words are the
 * document's and values links to the page's data
 */

/** A box on the overlay fill (#1b1c22), 10px by 12px in, 8px corners, its parts 10px apart; `fill` names another surface token */
export function boxTheme(fill = '{color.surface.overlay}'): Json {
    // The flat panels inside take the box's fill, not the darker base surface
    return { color: { surface: { raised: fill, base: 'transparent' } }, elevation: { raised: { shadow: 'none' } }, panel: { padding: '10px 12px', border: { width: '0px' } }, space: { gap: { md: '10px' } } };
}

/** The muted 12px value at a box row's end, right-aligned */
export function rowValue(path: string, extra: Json = {}): Json {
    return { component: 'text', textRole: 'caption', muted: true, align: 'end', '<-_text': path, ...extra };
}

/** A boxed row: words or a linked label at the start, a muted value at the end; `fill` another surface token */
export function boxRow(label: Json, value: Json, options: { hidden?: string; fill?: string; extra?: Json } = {}): Json {
    return {
        component: 'panel',
        elevation: 'raised',
        theme: boxTheme(options.fill),
        layout: { type: 'row', gap: 'md', align: 'center' },
        ...(options.hidden !== undefined && hiddenBy(options.hidden)),
        ...options.extra,
        children: { label: { ...label, placement: { grow: 1 } }, value }
    };
}

/** Body text from a path */
export const linked = (path: string, extra: Json = {}): Json => ({ component: 'text', '<-_text': path, ...extra });

/** A section's heading: 14px 600 in the body colour */
export function heading(words: string): Json {
    return { component: 'text', textRole: 'label', theme: { text: { label: { size: '14px', leading: '1.4' } } }, _text: words };
}

/** A section of the panel: a heading, its parts 6px apart */
export function block(words: string, children: Json, hidden?: string): Json {
    return {
        component: 'panel',
        padding: 'none',
        theme: { space: { gap: { sm: '6px' } } },
        layout: { type: 'column', gap: 'sm' },
        ...(hidden !== undefined && hiddenBy(hidden)),
        children: { heading: heading(words), ...children }
    };
}

/** The panel's top: a 12px caps kicker 0.06em apart and the 26px title, 4px apart */
export function top(kicker: Json, title: Json, extra: Json = {}): Json {
    return { component: 'panel', padding: 'none', theme: { space: { gap: { sm: '4px' } } }, layout: { type: 'column', gap: 'sm' }, children: { kicker, title, ...extra } };
}

/** A field as the artboards draw it: a 12px muted label 6px over a box on the overlay fill with the base border, 10px by 12px in */
export function fieldTheme(extra: Json = {}): Json {
    return merged(
        {
            text: { label: { size: '12px', weight: '400', leading: '1.4' } },
            field: { label: { gap: '6px', color: '{color.text.muted}' } },
            control: { padding: { inline: '12px' } },
            color: { surface: { base: '{color.surface.overlay}' }, border: { strong: '{color.border.base}' } },
            size: { control: { md: '41.6px' } }
        },
        extra
    );
}

/** Two themes as one, the second's tokens over the first's at every depth */
function merged(base: Json, over: Json): Json {
    const out: Json = { ...base };
    for (const [key, value] of Object.entries(over)) {
        const was = out[key];
        out[key] = typeof value === 'object' && value !== null && typeof was === 'object' && was !== null ? merged(was as Json, value as Json) : value;
    }
    return out;
}

/** A field's value in code: 12.5px monospace in the lavender of a linked value (#c9c2ff) */
export const CODE_FIELD: Json = { field: { font: { size: '12.5px', color: '#c9c2ff' } }, text: { body: { family: 'ui-monospace, Consolas, monospace' } } };

/**
 * A boxed row whose value is a field: the row's words at the start, the field with no box at the end, its text muted,
 * 12px and right-aligned. `placeholder` shows when the field is empty, in amber (a missing text)
 */
export function fieldRow(field: Json, options: { amber?: boolean; hidden?: string } = {}): Json {
    return {
        component: 'panel',
        elevation: 'raised',
        theme: { ...boxTheme(), panel: { padding: '0px 12px', border: { width: '0px' } } },
        layout: { type: 'column', gap: 'none' },
        ...(options.hidden !== undefined && hiddenBy(options.hidden)),
        children: {
            field: {
                ...field,
                variant: 'ghost',
                titlePosition: 'left',
                textAlign: 'end',
                theme: {
                    ...(options.amber === true && { color: { text: { muted: '{color.warning.base}' } } }),
                    field: { font: { size: '12px', color: '{color.neutral.base}' }, label: { gap: '10px', width: '120px' } },
                    text: { label: { size: '14px', weight: '400', leading: '1.4' } },
                    control: { padding: { inline: '0px' } },
                    size: { control: { md: '39.6px' } }
                }
            }
        }
    };
}

/** The panel's foot: a spacer, then two buttons side by side, 44px, 10px corners, 8px apart: solid 600 and outline 500 */
export function foot(primary: Json, secondary: Json, hidden?: string): Json {
    const button = (node: Json, solid: boolean): Json => ({
        ...node,
        ...(solid ? {} : { variant: 'outline', tone: 'neutral' }),
        fill: true,
        placement: { grow: 1 },
        theme: {
            size: { control: { md: '44px' } },
            radius: { md: '10px' },
            button: { font: { size: '14px', weight: solid ? '600' : '500' } },
            ...(solid ? {} : { color: { neutral: { base: '{color.text.base}' } } })
        }
    });
    return {
        component: 'panel',
        padding: 'none',
        theme: { space: { gap: { sm: '8px' } } },
        layout: { type: 'row', gap: 'sm', align: 'center' },
        ...(hidden !== undefined && hiddenBy(hidden)),
        children: { primary: button(primary, true), secondary: button(secondary, false) }
    };
}

/** What takes the panel's height between its parts and its foot */
export const SPACER: Json = { component: 'panel', padding: 'none', placement: { grow: 1 }, theme: { color: { surface: { base: 'transparent' } } } };

/** A note on the soft accent (#221f3a) in lavender words, 12px by 14px in, 10px corners, 13px/19px */
export function lavenderNote(words: Json): Json {
    return {
        component: 'panel',
        elevation: 'raised',
        theme: { color: { surface: { raised: '{color.accent.soft}' }, text: { base: '#d4ceff' } }, elevation: { raised: { shadow: 'none' } }, panel: { padding: '12px 14px', radius: '10px', border: { width: '0px' } }, text: { body: { size: '13px', leading: '1.4615' } } },
        layout: { type: 'column', gap: 'none' },
        children: { words }
    };
}

/**
 * A settings card (S16): a 14px heading over its parts 8px apart, 16px in, 14px corners, on the raised fill with the
 * base border. `accent` is the soft accent with a 1.5px accent border (the choice that matters most), `danger` a dark
 * red border (deleting)
 */
export function card(words: string, children: Json, options: { accent?: boolean; danger?: boolean; hidden?: string } = {}): Json {
    const border = options.accent === true ? '{color.accent.base}' : options.danger === true ? '#5a2a2a' : '{color.border.base}';
    return {
        component: 'panel',
        bordered: true,
        elevation: 'raised',
        theme: {
            color: { surface: { base: 'transparent', ...(options.accent === true && { raised: '{color.accent.soft}' }) }, ...(border !== '{color.border.base}' && { border: { base: border } }) },
            elevation: { raised: { shadow: 'none' } },
            panel: { padding: '16px', radius: '14px', border: { width: options.accent === true ? '1.5px' : '1px' } },
            space: { gap: { sm: '8px' } }
        },
        layout: { type: 'column', gap: 'sm' },
        ...(options.hidden !== undefined && hiddenBy(options.hidden)),
        children: { heading: heading(words), ...children }
    };
}

/** A row of a card: words at the start, a muted value at the end, 14px */
export function cardRow(label: Json, value: Json, hidden?: string): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'md', align: 'center' },
        ...(hidden !== undefined && hiddenBy(hidden)),
        children: { label: { ...label, placement: { grow: 1 } }, value }
    };
}
