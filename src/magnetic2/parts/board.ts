import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, BOARD_HEARING, boardFields, dataOf, narrow, PANEL_WIDTH, wide } from '../board/pages.js';
import type { BoardPage } from '../board/pages.js';
import { panelColumn } from '../board/panel.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';

type Json = Record<string, unknown>;

export interface PartsBoardOptions {
    readonly info: M2PageInfo;
    readonly title: string;
    /** The card template of the board (`treeDiagram`'s `card`, the phone list's `row`) */
    readonly card: Json;
    /** The right panel's parts, in order */
    readonly panel: Json;
    readonly fields: ModelOperations;
    readonly hearing: Hearing;
    readonly keys: readonly string[];
    readonly sample: Json;
    readonly label: string;
    /** Nodes over the board's top left (a mode switch), beside the canvas */
    readonly over?: Json;
}

/**
 * A parts board (S5, S6): the board pages' canvas, phone list and right panel (src/magnetic2/board/pages.ts), with a
 * card template of the page's own, since a theme's card draws its swatches and an app's preview, and a machine's
 * states and steps are cards of their own kinds; and nodes laid over the board (the mode the theme is shown in)
 */
export function partsBoardPage(options: PartsBoardOptions): BoardPage {
    const D = dataOf(options.info);
    const hearing: Hearing = { ...BOARD_HEARING, ...options.hearing };
    const model = options.info.name;
    const spec = pageSpec({
        records: [{ path: D, model }],
        name: options.info.name,
        title: options.title,
        themed: false,
        theme: M2_PAGE_THEME,
        required: hearingIds(hearing),
        keys: ['canvas', 'side', ...options.keys],
        sample: { [D]: options.sample },
        models: { [model]: [...boardFields(), ...options.fields] },
        definition: () => ({
            title: options.title,
            data: { [options.info.level]: { model, scope: 'person' } },
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'none' },
                children: {
                    stage: {
                        component: 'panel',
                        padding: 'none',
                        placement: { height: AREA_HEIGHT },
                        layout: { type: 'adhoc' },
                        children: {
                            canvas: {
                                component: 'viewport',
                                grid: true,
                                _label: options.label,
                                placement: { x: '0px', y: '0px', width: wide('0px', `calc(100% - ${PANEL_WIDTH})`), bottom: '0px' },
                                '@id': 'canvas',
                                '<-x': `${D}.view.x`,
                                '<-y': `${D}.view.y`,
                                '<-zoom': `${D}.view.zoom`,
                                content: {
                                    component: 'treeDiagram',
                                    _label: options.label,
                                    '<-nodes': `${D}.nodes`,
                                    '<-links': `${D}.links`,
                                    '<-selected': `${D}.selected`,
                                    card: options.card,
                                    '@id': 'tree'
                                }
                            },
                            cards: {
                                component: 'list',
                                key: 'id',
                                placement: { x: '0px', y: '0px', width: narrow('100%', '0px'), height: narrow('45%', '0px') },
                                '<-items': `${D}.list`,
                                '<-selected': `${D}.selected`,
                                row: options.card,
                                '@id': 'cards'
                            },
                            ...(options.over !== undefined && { over: options.over }),
                            side: {
                                component: 'panel',
                                padding: 'none',
                                bordered: true,
                                elevation: 'flat',
                                placement: { right: '0px', y: narrow('45%', '0px'), width: narrow('100%', PANEL_WIDTH), bottom: '0px' },
                                layout: { type: 'column', gap: 'none' },
                                children: { body: panelColumn(options.panel) }
                            }
                        }
                    }
                }
            }
        })
    });
    return { spec, hearing, data: D };
}

/** A text from a path of a card's row */
export const rowText = (field: string, extra: Json = {}): Json => ({ component: 'text', '<-_text': `$row.${field}`, ...extra });

/** Fixed words in a card or the panel */
export const fixed = (words: string, extra: Json = {}): Json => ({ component: 'text', _text: words, ...extra });

/** A row of parts with a small gap */
export const line = (children: Json, extra: Json = {}): Json => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'center', wrap: true }, children, ...extra });

/** A column of parts */
export const stack = (children: Json, extra: Json = {}): Json => ({ component: 'panel', padding: 'none', layout: { type: 'column', gap: 'sm' }, children, ...extra });

/** A section of the panel: a heading and its parts, hidden by a linked flag when given */
export const group = (heading: string, children: Json, hidden?: string): Json => ({
    component: 'panel',
    padding: 'none',
    layout: { type: 'column', gap: 'sm' },
    ...(hidden !== undefined && { '<-hidden': hidden }),
    children: { heading: { component: 'text', textRole: 'label', _text: heading }, ...children }
});

/** A button the page hears by `id`, hidden by a linked flag when given */
export const button = (id: string, words: string, variant: 'solid' | 'outline' | 'ghost' = 'solid', hidden?: string): Json => ({
    component: 'button',
    variant,
    _title: words,
    '@id': id,
    ...(hidden !== undefined && { '<-hidden': hidden })
});
