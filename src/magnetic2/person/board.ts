import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations, PageSpec } from '../../pages/PageSpec.js';
import { cardHearing, cardTemplate } from '../board/cards.js';
import type { CardTemplateOptions } from '../board/cards.js';
import { AREA_HEIGHT, BOARD_GRID, boardFields, dataOf, FLAT_PANELS, LIST_CARD, LIST_HEARING, listRows, narrow, PANEL_BORDERS, phoneHidden, phoneList, sidePanel } from '../board/pages.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';
import { panelBody } from './look.js';

type Json = Record<string, unknown>;

/** What the person's boards hear beside their own: the canvas, the phone's list and its cards' answers */
export const PERSON_BOARD_HEARING: Hearing = {
    'canvas.change': { name: 'view' },
    'canvas.press': { name: 'canvas' },
    'cards.select': { name: 'pick' }
};

export interface PersonBoardOptions {
    readonly info: M2PageInfo;
    readonly title: string;
    /** The phone list's cards (the board's list form) */
    readonly cards: CardTemplateOptions;
    /** The board's parts at the artboard's places, in px of the board (its top left is the artboard's 240, 56) */
    readonly board: Json;
    /** The board's size in px */
    readonly size: { readonly width: number; readonly height: number };
    /** The right panel's parts */
    readonly panel: Json;
    readonly fields: ModelOperations;
    readonly hearing: Hearing;
    readonly sample?: Json;
}

/**
 * A board of the person group (You S1/S13, Your data S10): the canvas holds the artboard's cards, lines and boxes at
 * their places (an adhoc panel the board's size, from the canvas's top left), not the tree layout; on a phone the cards
 * are the board's list form (`phoneList`) with the panel below. The right panel is 384 px at the right
 */
export function personBoard(options: PersonBoardOptions): { spec: PageSpec; hearing: Hearing } {
    const D = dataOf(options.info);
    const listCard = cardTemplate({ ...options.cards, id: LIST_CARD });
    const hearing: Hearing = { ...PERSON_BOARD_HEARING, ...LIST_HEARING, ...cardHearing({ ...options.cards, id: LIST_CARD }), ...options.hearing };
    const model = options.info.name;
    const spec = pageSpec({
        records: [{ path: D, model }],
        name: model,
        title: options.title,
        themed: false,
        theme: M2_PAGE_THEME,
        required: hearingIds(hearing),
        keys: ['canvas', 'side'],
        ...(options.sample !== undefined && { sample: { [D]: options.sample } }),
        models: { [model]: [...boardFields(), ...options.fields] },
        definition: () => ({
            title: options.title,
            data: { [options.info.level]: { model, scope: 'person' } },
            home: {
                component: 'panel',
                padding: 'none',
                theme: FLAT_PANELS,
                layout: { type: 'column', gap: 'none' },
                children: {
                    stage: {
                        component: 'panel',
                        padding: 'none',
                        placement: { height: AREA_HEIGHT },
                        layout: { type: 'adhoc' },
                        children: {
                            ...sidePanel('45%', panelBody(options.panel), {
                                data: D,
                                // The phone list, drawn over the canvas and under the panel
                                beside: { cards: { ...phoneList(D, listCard, { x: '0px', y: '0px', width: narrow('100%', '0px'), height: narrow('45%', '0px') }), theme: { ...PANEL_BORDERS, ...listRows(true) } } },
                                main: {
                                    canvas: {
                                        component: 'viewport',
                                        grid: true,
                                        theme: BOARD_GRID,
                                        _label: m2En('m2.board.canvas'),
                                        placement: { x: '0px', y: '0px', width: '100%', bottom: '0px' },
                                        ...phoneHidden(D),
                                        '@id': 'canvas',
                                        '<-x': `${D}.view.x`,
                                        '<-y': `${D}.view.y`,
                                        '<-zoom': `${D}.view.zoom`
                                    },
                                    // The board's parts over the canvas, from its top left: an adhoc area the canvas's size (a
                                    // part may be no wider than its area), cut at its edges, and pressed through to the canvas
                                    board: {
                                        component: 'panel',
                                        padding: 'none',
                                        passThrough: true,
                                        // Its flat parts (a list's rows, a row of words) draw nothing: the canvas's fill shows through
                                        theme: { color: { surface: { base: 'transparent' } } },
                                        placement: { x: '0px', y: '0px', width: '100%', bottom: '0px' },
                                        layout: { type: 'adhoc', clip: true },
                                        ...phoneHidden(D),
                                        children: options.board
                                    }
                                }
                            })
                        }
                    }
                }
            }
        })
    });
    return { spec, hearing };
}
