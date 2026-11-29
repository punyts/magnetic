import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations, PageSpec } from '../../pages/PageSpec.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';
import { cardHearing, cardTemplate } from './cards.js';
import type { CardTemplateOptions } from './cards.js';
import { panelColumn } from './panel.js';

type Json = Record<string, unknown>;

/** A field of a page's model */
export const field = (name: string, type: string, value: unknown): ModelOperations[number] => ({ op: 'set', field: name, type, default: value });

/** The phone's breakpoint, as Magnetic's editor has it: below it the rail and the panel give way */
export const PHONE = '760px';
/** A length that is `phone` below the phone's breakpoint and `desktop` above it, the phone's the smaller */
export const wide = (phone: string, desktop: string): string => `clamp(${phone}, (100vw - ${PHONE}) * 1000, ${desktop})`;
/** The same with the phone's length the larger */
export const narrow = (phone: string, desktop: string): string => `clamp(${desktop}, (${PHONE} - 100vw) * 1000, ${phone})`;
/** The right panel's width beside a board */
export const PANEL_WIDTH = '384px';
/** The board's dot grid: a dot of #2a2c36 every 24px on the board's fill (color.surface.sunken) */
export const BOARD_GRID = { viewport: { dot: '#2a2c36', grid: '24px', height: '100%' } } as const;
/**
 * A page's layout panels without the panel's 1px transparent border, which would move every part placed inside them
 * by a pixel a level: set on a page's root (and a stage); `PANEL_BORDERS` gives the parts inside that draw borders theirs back
 */
export const FLAT_PANELS = { panel: { border: { width: '0px' } } } as const;
/** The panel's own border width again, under `FLAT_PANELS` */
export const PANEL_BORDERS = { panel: { border: { width: '{border.width.thin}' } } } as const;
/** The right panel's edge: 1px of the frame's edge colour (color.neutral.soft) on its left */
export const PANEL_EDGE = { color: { border: { base: '{color.neutral.soft}' } } } as const;
/** The right panel's spacing: 24px in, its parts 18px apart (the md gap of panelColumn) */
export const PANEL_SPACE = { panel: { padding: '24px', border: { width: '{border.width.thin}' } }, space: { gap: { md: '18px' } } } as const;
/**
 * The right panel of a page and its edge, as children of the page's adhoc stage: 384px at the right (on a phone the
 * full width from `phoneY` down), 24px in, its parts 18px apart, and 1px of the frame's edge colour on its left
 */
export function sidePanel(phoneY: string, body: Json): Json {
    const width = `calc(${PANEL_WIDTH} - 1px)`;
    return {
        sideEdge: { component: 'divider', orientation: 'vertical', theme: PANEL_EDGE, placement: { right: narrow('100%', width), y: '0px', width: narrow('0px', '1px'), bottom: '0px' } },
        side: {
            component: 'panel',
            padding: 'none',
            elevation: 'flat',
            theme: PANEL_SPACE,
            // On a phone it scrolls by itself and ends above the agent box, so the box never covers its parts
            scroll: true,
            placement: { right: '0px', y: narrow(phoneY, '0px'), width: narrow('100%', width), bottom: narrow(PHONE_FOOT, '0px') },
            layout: { type: 'column', gap: 'none' },
            children: { body }
        }
    };
}
/** The height of the board area: the window less the frame's top bar (93px on a phone, with the breadcrumb's row) */
export const AREA_HEIGHT = wide('calc(100vh - 93px)', 'calc(100vh - 56px)');
/** What a phone keeps clear at the foot of a page for the frame's agent box (58px, 24px up) */
export const PHONE_FOOT = '92px';
/**
 * Hides a board's canvas on a phone, where the list stands for it: `<D>.onPhone`, which magnetic2's client writes from
 * the window's width (src/magnetic2/client.ts), so no card of the tree sits under the list
 */
export const phoneHidden = (D: string): Json => ({ 'own:hidden': `${D}.onPhone` });
/**
 * The phone list's rows, of one height: tall enough for a card's title and line (68px, artboard Phone: 12px in, 14px
 * and 13px words), or with its kind above them (108px)
 */
export const listRows = (kind: boolean): Json => ({ recordlist: { row: kind ? '108px' : '68px' } });

/** What the board's nodes raise, beside the page's own: the canvas, the tree and the phone's list */
export const BOARD_HEARING: Hearing = {
    'canvas.change': { name: 'view' },
    'canvas.press': { name: 'canvas' },
    'tree.select': { name: 'select' },
    'tree.open': { name: 'open' },
    'tree.layout': { name: 'layout' },
    'cards.select': { name: 'pick', from: 'value.0' }
};

/**
 * What the phone's list (`phoneList`) raises: a head's chevron (`fold`, with the head's id) and a branch's "N more"
 * row (`more`, with the head's id). magnetic2's client folds the list itself (src/magnetic2/client.ts), so a page's
 * script only writes `<data>.list`
 */
export const LIST_HEARING: Hearing = {
    'fold.press': { name: 'fold', from: 'row.id' },
    'unfold.press': { name: 'fold', from: 'row.id' },
    'more.press': { name: 'more', from: 'row.parent' }
};

/**
 * The phone's list form of a board (artboard Phone): `@id cards`, a list of `<D>.list` (src/magnetic2/board/layout.ts,
 * `boardList`, folded by `foldedList`), each row the board's card indented by its depth, a head with a chevron that
 * folds its cards, and a branch's "N more" row. `placement` sets where it sits; it hears `LIST_HEARING`
 */
export function phoneList(D: string, card: Json, placement: Json): Json {
    const indent = (hidden: string): Json => ({ component: 'panel', padding: 'sm', '<-hidden': hidden });
    return {
        component: 'list',
        key: 'id',
        selectable: 'single',
        placement,
        '<-items': `${D}.list`,
        '<-selected': `${D}.selected`,
        row: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center' },
            children: {
                indent1: indent('$row.shallow'),
                indent2: indent('$row.shallow2'),
                unfold: { component: 'button', variant: 'ghost', size: 'sm', icon: 'chevron-right', iconPosition: 'only', _title: m2En('m2.board.unfold'), '<-hidden': '$row.notShut', '@id': 'unfold' },
                fold: { component: 'button', variant: 'ghost', size: 'sm', icon: 'chevron-down', iconPosition: 'only', _title: m2En('m2.board.fold'), '<-hidden': '$row.notOpen', '@id': 'fold' },
                card: { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none' }, '<-hidden': '$row.more', children: { card } },
                more: {
                    component: 'panel',
                    padding: 'sm',
                    '<-hidden': '$row.notMore',
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    children: {
                        count: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.count' },
                        words: { component: 'button', variant: 'link', size: 'sm', _title: m2En('m2.board.more'), '@id': 'more' }
                    }
                }
            }
        },
        '@id': 'cards'
    };
}

/** The id the phone list's card template raises its answers by (the canvas's is `card`) */
export const LIST_CARD = 'listCard';

/** The fields every board page has in its record, beside its own */
export function boardFields(): ModelOperations {
    return [field('onPhone', 'boolean', false), field('nodes', 'array', []), field('links', 'array', []), field('list', 'array', []), field('selected', 'string', ''), field('view', 'object', { x: 0, y: 0, zoom: 1 }), field('title', 'string', '')];
}

export interface BoardPageOptions {
    /** The page's entry in `M2_PAGES` */
    readonly info: M2PageInfo;
    /** What the admin's Pages list calls it */
    readonly title: string;
    /** The board's card types and what its cards answer */
    readonly cards: CardTemplateOptions;
    /** The right panel's parts (src/magnetic2/board/panel.ts), in order */
    readonly panel: Json;
    /** Fields of the page's record beside the board's (`boardFields`) */
    readonly fields?: ModelOperations;
    /** What the page hears beside the board (`BOARD_HEARING`) and its cards' answers */
    readonly hearing?: Hearing;
    /** Node keys a published copy must keep */
    readonly keys?: readonly string[];
    /** Data an admin's draft starts with, for the page's record */
    readonly sample?: Json;
    /** What the canvas is called to a screen reader */
    readonly label?: string;
    /** Draw the lines across the tree always (a flow of screens), not only the selected card's */
    readonly linksAlways?: boolean;
}

/** A board page as the registry takes it: its spec and the table its script hears it by */
export interface BoardPage {
    readonly spec: PageSpec;
    readonly hearing: Hearing;
    /** Its record's data path, `$.data.<level>` */
    readonly data: string;
}

/** A page's record, `$.data.<level>` */
export const dataOf = (info: M2PageInfo): string => `$.data.${info.level}`;

/**
 * A board page (S1-S9): a canvas that pans and zooms with the branch/bus tree of cards on it, the right panel (384 px)
 * beside it, and on a phone the cards as a list under the board's place with the panel below. The page's record
 * (`$.data.<level>`) holds `nodes`, `links` (`branchTree`), `list` (`boardList`), `selected`, `view` and `title`, and the
 * page's own fields; the page hears `BOARD_HEARING`, its cards' answers and its own table
 */
export function boardPage(options: BoardPageOptions): BoardPage {
    const D = dataOf(options.info);
    const hearing: Hearing = { ...BOARD_HEARING, ...LIST_HEARING, ...cardHearing(options.cards), ...cardHearing({ ...options.cards, id: LIST_CARD }), ...(options.hearing ?? {}) };
    const model = options.info.name;
    const card = cardTemplate(options.cards);
    // The list's own card template: the same card, its answers under their own ids, so no @id is two nodes
    const listCard = cardTemplate({ ...options.cards, id: LIST_CARD });
    const spec = pageSpec({
        records: [{ path: D, model }],
        name: options.info.name,
        title: options.title,
        themed: false,
        theme: M2_PAGE_THEME,
        required: hearingIds(hearing),
        keys: ['canvas', 'side', ...(options.keys ?? [])],
        ...(options.sample !== undefined && { sample: { [D]: options.sample } }),
        models: { [model]: [...boardFields(), ...(options.fields ?? [])] },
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
                            canvas: {
                                component: 'viewport',
                                grid: true,
                                theme: { ...BOARD_GRID, ...PANEL_BORDERS },
                                _label: options.label ?? m2En('m2.board.canvas'),
                                placement: { x: '0px', y: '0px', width: wide('0px', `calc(100% - ${PANEL_WIDTH})`), bottom: '0px' },
                                ...phoneHidden(D),
                                '@id': 'canvas',
                                '<-x': `${D}.view.x`,
                                '<-y': `${D}.view.y`,
                                '<-zoom': `${D}.view.zoom`,
                                content: {
                                    component: 'treeDiagram',
                                    _label: options.label ?? m2En('m2.board.canvas'),
                                    '<-nodes': `${D}.nodes`,
                                    '<-links': `${D}.links`,
                                    '<-selected': `${D}.selected`,
                                    ...(options.linksAlways === true && { linksShown: 'always' }),
                                    card,
                                    '@id': 'tree'
                                }
                            },
                            cards: { ...phoneList(D, listCard, { x: '0px', y: '0px', width: narrow('100%', '0px'), height: narrow('45%', '0px') }), theme: { ...PANEL_BORDERS, ...listRows(true) } },
                            ...sidePanel('45%', panelColumn(options.panel))
                        }
                    }
                }
            }
        })
    });
    return { spec, hearing, data: D };
}
