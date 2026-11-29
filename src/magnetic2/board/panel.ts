import { hiddenBy } from '../../pages/own.js';

type Json = Record<string, unknown>;

/**
 * The right panel's parts (384 px beside every board, S1-S16): a kicker and a title, rows of a label and a value,
 * notes, sections with a heading, and a row of actions. Words are the document's (English, translated as locales);
 * values are links to the page's data. Hidden by a path: `$.data.…` becomes the node's own state, `$row.…` a link
 */

/** A column of the panel's parts */
export function panelColumn(children: Json, extra: Json = {}): Json {
    return { component: 'panel', padding: 'md', layout: { type: 'column', gap: 'md' }, children, ...extra };
}

/** The small caps line above the title: what kind of thing is selected */
export function kicker(words: string): Json {
    return { component: 'text', textRole: 'caption', caps: true, muted: true, _text: words };
}

/** The panel's title, from the page's data */
export function title(path: string): Json {
    return { component: 'text', textRole: 'heading', element: 'h2', '<-_text': path };
}

/** A line of words, fixed */
export function words(text: string, extra: Json = {}): Json {
    return { component: 'text', _text: text, ...extra };
}

/** A muted line from the page's data, hidden by `hidden` when given */
export function note(path: string, hidden?: string): Json {
    return { component: 'text', textRole: 'caption', muted: true, '<-_text': path, ...(hidden !== undefined && hiddenBy(hidden)) };
}

/** A row of a label (words) and a value (a path) */
export function row(label: string, path: string, hidden?: string): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center' },
        ...(hidden !== undefined && hiddenBy(hidden)),
        children: {
            label: { component: 'text', muted: true, _text: label },
            value: { component: 'text', '<-_text': path }
        }
    };
}

/** A section: a heading and its parts, hidden by `hidden` when given */
export function section(heading: string, children: Json, hidden?: string): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        ...(hidden !== undefined && hiddenBy(hidden)),
        children: { heading: { component: 'text', textRole: 'label', _text: heading }, ...children }
    };
}

/** A button the page hears by `id` (`<id>.press`) */
export function action(id: string, words: string, variant: 'solid' | 'soft' | 'outline' | 'ghost' = 'solid', hidden?: string): Json {
    return { component: 'button', variant, _title: words, '@id': id, ...(hidden !== undefined && hiddenBy(hidden)) };
}

/** A row of buttons */
export function actions(children: Json): Json {
    return { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'center', wrap: true }, children };
}
