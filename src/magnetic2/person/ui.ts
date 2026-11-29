import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations, PageSpec } from '../../pages/PageSpec.js';
import { hiddenBy } from '../../pages/own.js';
import { dataOf, field } from '../board/pages.js';
import { panelColumn } from '../board/panel.js';
import { coded } from '../board/words.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';

type Json = Record<string, unknown>;

/** A text of magnetic2 in English, as a definition writes it (its other languages become locales) */
export const t = m2En;

/**
 * A plain page from the rail (People S8, Plan and billing S11, Sign-in and domains S12): not a board but a column of
 * sections beside the 384 px right panel; on a phone the panel goes below. The record is `$.data.<level>`, bound to
 * the page's model; every word is the document's
 */
export interface PlainPageOptions {
    readonly info: M2PageInfo;
    readonly title: string;
    readonly main: Json;
    readonly side: Json;
    readonly fields: ModelOperations;
    readonly hearing: Hearing;
    readonly sample?: Json;
}

export function plainPage(options: PlainPageOptions): { spec: PageSpec; hearing: Hearing } {
    const D = dataOf(options.info);
    const model = options.info.name;
    const spec = pageSpec({
        records: [{ path: D, model }],
        name: model,
        title: options.title,
        themed: false,
        theme: M2_PAGE_THEME,
        required: hearingIds(options.hearing),
        keys: ['main', 'side'],
        ...(options.sample !== undefined && { sample: { [D]: options.sample } }),
        models: { [model]: options.fields },
        definition: () => ({
            title: options.title,
            data: { [options.info.level]: { model, scope: 'person' } },
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'grid', cols: 12, gap: 'none', collapseBelow: 'md' },
                children: {
                    main: { ...panelColumn(options.main, { padding: 'lg' }), placement: { span: 8 } },
                    side: {
                        component: 'panel',
                        padding: 'none',
                        bordered: true,
                        elevation: 'flat',
                        placement: { span: 4 },
                        layout: { type: 'column', gap: 'none' },
                        children: { body: panelColumn(options.side) }
                    }
                }
            }
        })
    });
    return { spec, hearing: options.hearing };
}

/** A boolean field of a record, true by default: a flag that hides a part */
export const flag = (name: string, value = true): ModelOperations[number] => field(name, 'boolean', value);

/** A section of a page or panel: a card with a heading and its parts, hidden by a field when given */
export function block(heading: string, children: Json, hidden?: string, extra: Json = {}): Json {
    return {
        component: 'card',
        padding: 'md',
        elevation: 'flat',
        layout: { type: 'column', gap: 'sm' },
        ...(hidden !== undefined && hiddenBy(hidden)),
        ...extra,
        children: { heading: { component: 'text', textRole: 'label', _text: heading }, ...children }
    };
}

/** A group with no frame, hidden by a field when given */
export function group(children: Json, hidden?: string, gap: 'none' | 'sm' | 'md' = 'sm'): Json {
    return { component: 'panel', padding: 'none', layout: { type: 'column', gap }, ...(hidden !== undefined && hiddenBy(hidden)), children };
}

/** Parts side by side */
export function line(children: Json, hidden?: string): Json {
    return { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'center', wrap: true }, ...(hidden !== undefined && hiddenBy(hidden)), children };
}

/** A text from data */
export function value(path: string, extra: Json = {}): Json {
    return { component: 'text', '<-_text': path, ...extra };
}

/** Fixed words */
export function say(text: string, extra: Json = {}): Json {
    return { component: 'text', _text: text, ...extra };
}

/** A muted caption of fixed words */
export function hint(text: string, hidden?: string): Json {
    return { component: 'text', textRole: 'caption', muted: true, _text: text, ...(hidden !== undefined && hiddenBy(hidden)) };
}

/** A headline amount in dollars from data */
export function money(label: string, path: string, hidden?: string): Json {
    return { component: 'stat', _label: label, format: 'currency', currency: 'USD', '<-value': path, ...(hidden !== undefined && hiddenBy(hidden)) };
}

/**
 * A list of records with a name and an amount in a row, such as use by org. With `codes`, a row whose name the server
 * does not have carries a code (`codeFlags('nameCode', …)`) and shows the document's words for it
 */
export function amounts(path: string, empty: string, codes?: Readonly<Record<string, string>>): Json {
    return {
        component: 'list',
        key: 'id',
        '<-items': path,
        _empty: empty,
        row: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center' },
            children: {
                name: codes === undefined ? { component: 'text', '<-_text': '$row.name', placement: { grow: 1 } } : { ...coded('$row', '$row.name', 'nameCode', codes), placement: { grow: 1 } },
                amount: { component: 'text', textRole: 'label', '<-_text': '$row.amount' }
            }
        }
    };
}
