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
/** The right panel's width at its widest, beside a board: a page's parts placed beside it leave this much room */
export const PANEL_WIDTH = '384px';
/** Below this width the frame's rail is a drawer and the right panel narrows, so the board and the agent box keep room */
export const MID = '1100px';
/**
 * The right panel's width above the phone's breakpoint: 384px above `MID`, 320px below it (one clamp, as a size may
 * hold no function inside a function; on a phone the panel inside is the screen's width, `sidePanel`)
 */
export const SIDE_WIDTH = `clamp(320px, (100vw - ${MID}) * 1000, ${PANEL_WIDTH})`;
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
/** The width of the strip a shut right panel leaves, with the button that opens it again */
export const SIDE_STRIP = '44px';
/** The fields of a page whose right panel shuts (`sidePanel` with `data`): which of the panel and its strip shows */
export function sideFields(): ModelOperations {
    return [field('sideShut', 'boolean', false), field('sideOpen', 'boolean', true)];
}
/** The ids of the nodes a shuttable right panel shows or hides, each one's `hidden` toggled by its buttons */
const SIDE_SHUT_IDS = ['side', 'sideWide'] as const;
const SIDE_OPEN_IDS = ['sideStrip', 'sideThin'] as const;

export interface SidePanelOptions {
    /**
     * The page's record (`$.data.<level>`), whose model has `sideFields()` and `onPhone` (`boardFields` has them): the
     * panel then shuts to a strip at its edge and opens again by a button, on a desktop; on a phone it stays below
     * the list. `<data>.sideShut` and `<data>.sideOpen` are the nodes' own state, so a page or its client sets them
     */
    readonly data: string;
    /**
     * The page's parts beside the panel (a board's canvas and what lies over it), each placed in an area of the
     * width the panel leaves (`x`, `y`, `width: 100%`, `bottom`): the area widens when the panel shuts. Without it
     * the parts keep their own places and the panel shuts over them
     */
    readonly main?: Json;
    /** Whether `main` shows on a phone too (a page of parts above the panel), not only the list (a board) */
    readonly mainOnPhone?: boolean;
    /** Parts of the stage drawn over `main` and under the panel (a board's phone list), in that order in the page */
    readonly beside?: Json;
}

/**
 * The right panel of a page, as children of the page's adhoc stage: `SIDE_WIDTH` at the right (384px, 320px below
 * 1100px; on a phone the full width from `phoneY` down), 24px in, its parts 18px apart, and 1px of the frame's edge
 * colour on its left. `side` holds it at that width and the panel inside reaches the screen's left edge on a phone, so no
 * size needs a function inside a function. With `options` it shuts and opens again (`SidePanelOptions`), and `main`
 * is laid beside it
 */
export function sidePanel(phoneY: string, body: Json, options?: SidePanelOptions): Json {
    const D = options?.data;
    const own = (field: 'sideShut' | 'sideOpen', id: string): Json => (D === undefined ? {} : { 'own:hidden': `${D}.${field}`, '@id': id });
    const ids = options?.main === undefined ? [...SIDE_SHUT_IDS, ...SIDE_OPEN_IDS].filter((id) => id !== 'sideWide' && id !== 'sideThin') : [...SIDE_SHUT_IDS, ...SIDE_OPEN_IDS];
    // Each button flips every node of the panel and its strip, so the page needs no script for it
    const toggle = { press: ids.map((id) => ({ command: 'toggle', target: `#${id}.hidden` })) };
    const button = (icon: string, words: string, id: string): Json => ({ component: 'button', variant: 'ghost', size: 'sm', icon, iconPosition: 'only', _title: words, on: toggle, '@id': id });
    // A part as wide as `pad` and nothing else: the room the panel or its strip takes beside `main`, none on a phone
    const spacer = (pad: string, field: 'sideShut' | 'sideOpen', id: string): Json => ({
        component: 'panel',
        padding: 'none',
        elevation: 'flat',
        layout: { type: 'row', gap: 'none', align: 'stretch' },
        ...(D !== undefined && { 'own:hidden': `${D}.onPhone` }),
        children: { room: { component: 'panel', padding: 'md', elevation: 'flat', theme: { panel: { padding: `0px 0px 0px ${pad}`, border: { width: '0px' } } }, ...own(field, id) } }
    });
    return {
        ...(options?.main !== undefined && {
            area: {
                component: 'panel',
                padding: 'none',
                placement: { x: '0px', y: '0px', width: options.mainOnPhone === true ? '100%' : wide('0px', '100%'), bottom: '0px' },
                layout: { type: 'row', gap: 'none', align: 'stretch' },
                children: {
                    main: { component: 'panel', padding: 'none', placement: { grow: 1, height: '100%' }, layout: { type: 'adhoc' }, children: options.main },
                    wide: spacer(SIDE_WIDTH, 'sideShut', 'sideWide'),
                    thin: spacer(SIDE_STRIP, 'sideOpen', 'sideThin')
                }
            }
        }),
        ...options?.beside,
        side: {
            component: 'panel',
            padding: 'none',
            elevation: 'flat',
            theme: { color: { surface: { base: 'transparent' } }, panel: { border: { width: '0px' } } },
            placement: { right: '0px', y: narrow(phoneY, '0px'), width: SIDE_WIDTH, bottom: narrow(PHONE_FOOT, '0px') },
            layout: { type: 'adhoc' },
            ...own('sideShut', 'side'),
            children: {
                edge: { component: 'divider', orientation: 'vertical', theme: PANEL_EDGE, placement: { x: '0px', y: '0px', width: wide('0px', '1px'), bottom: narrow('100%', '0px') } },
                panel: {
                    component: 'panel',
                    padding: 'none',
                    elevation: 'flat',
                    theme: PANEL_SPACE,
                    // On a phone it scrolls by itself and ends above the agent box, so the box never covers its parts
                    scroll: true,
                    // On a phone it reaches from the screen's left edge: `side` is 320px there and a part may not be wider than its area
                    placement: { x: wide('calc(320px - 100vw)', '1px'), right: '0px', y: '0px', bottom: '0px' },
                    layout: { type: 'column', gap: 'none' },
                    children: { body }
                },
                ...(D !== undefined && {
                    // The button that shuts it, on its edge at the top; none on a phone, where the panel stays below the list
                    hideAt: {
                        component: 'panel',
                        padding: 'none',
                        elevation: 'flat',
                        theme: { color: { surface: { base: 'transparent' } } },
                        placement: { x: '-18px', y: '14px', width: '36px', height: '36px', z: 3 },
                        layout: { type: 'column', gap: 'none', align: 'center' },
                        'own:hidden': `${D}.onPhone`,
                        children: { hide: { component: 'panel', padding: 'none', elevation: 'raised', corners: 'pill', layout: { type: 'column', gap: 'none', align: 'center' }, children: { button: button('chevron-right', m2En('m2.board.hideSide'), 'sideHideButton') } } }
                    }
                })
            }
        },
        ...(D !== undefined && {
            // The strip a shut panel leaves at the right: its edge and the button that opens it again
            sideStrip: {
                component: 'panel',
                padding: 'md',
                elevation: 'flat',
                theme: { panel: { padding: '14px 0px 0px 0px', border: { width: '0px' } } },
                placement: { right: '0px', y: '0px', width: SIDE_STRIP, bottom: '0px' },
                layout: { type: 'row', gap: 'none', align: 'start' },
                ...own('sideOpen', 'sideStrip'),
                children: {
                    edge: { component: 'divider', orientation: 'vertical', theme: PANEL_EDGE, placement: { height: '100%' } },
                    show: { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none', align: 'center' }, children: { button: button('chevron-left', m2En('m2.board.showSide'), 'sideShowButton') } }
                }
            }
        })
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
    // A row is the full width of the screen: the card keeps a gap at the right edge, and a branch is a plain card
    // there (its pill shape is for the canvas's bus), so every row of the list looks alike
    const unpill = (node: unknown): unknown => {
        if (Array.isArray(node)) return node.map(unpill);
        if (node === null || typeof node !== 'object') return node;
        return Object.fromEntries(Object.entries(node).filter(([key, value]) => !(key === 'corners' && value === 'pill')).map(([key, value]) => [key, unpill(value)]));
    };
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
                card: { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none' }, '<-hidden': '$row.more', children: { card: unpill(card) } },
                more: {
                    component: 'panel',
                    padding: 'sm',
                    placement: { grow: 1 },
                    '<-hidden': '$row.notMore',
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    children: {
                        count: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.count' },
                        words: { component: 'button', variant: 'link', size: 'sm', _title: m2En('m2.board.more'), '@id': 'more' }
                    }
                },
                end: { component: 'panel', padding: 'sm' }
            }
        },
        '@id': 'cards'
    };
}

/** The canvas node of a board's stage children (`boardPage` lays it beside the panel, in `area`) */
export function boardCanvas(stageChildren: Json): Json {
    const area = stageChildren['area'] as { children: { main: { children: Json } } } | undefined;
    return (area === undefined ? stageChildren['canvas'] : area.children.main.children['canvas']) as Json;
}

/** The id the phone list's card template raises its answers by (the canvas's is `card`) */
export const LIST_CARD = 'listCard';

/** The fields every board page has in its record, beside its own */
export function boardFields(): ModelOperations {
    return [field('onPhone', 'boolean', false), field('nodes', 'array', []), field('links', 'array', []), field('list', 'array', []), field('selected', 'string', ''), field('view', 'object', { x: 0, y: 0, zoom: 1 }), field('title', 'string', ''), ...sideFields()];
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
 * A board page (S1-S9): a canvas that pans and zooms with the branch/bus tree of cards on it, the right panel (`SIDE_WIDTH`)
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
                            ...sidePanel('45%', panelColumn(options.panel), {
                                data: D,
                                // The phone list, drawn over the canvas and under the panel
                                beside: { cards: { ...phoneList(D, listCard, { x: '0px', y: '0px', width: narrow('100%', '0px'), height: narrow('45%', '0px') }), theme: { ...PANEL_BORDERS, ...listRows(true) } } },
                                main: {
                                    canvas: {
                                        component: 'viewport',
                                        grid: true,
                                        theme: { ...BOARD_GRID, ...PANEL_BORDERS },
                                        _label: options.label ?? m2En('m2.board.canvas'),
                                        placement: { x: '0px', y: '0px', width: '100%', bottom: '0px' },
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
                                    }
                                }
                            })
                        }
                    }
                }
            }
        })
    });
    return { spec, hearing, data: D };
}
