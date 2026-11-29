import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, BOARD_GRID, BOARD_HEARING, boardFields, dataOf, FLAT_PANELS, LIST_HEARING, listRows, narrow, PANEL_BORDERS, phoneHidden, phoneList, sidePanel } from '../board/pages.js';
import type { BoardPage } from '../board/pages.js';
import { panelColumn } from '../board/panel.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';
import { orgCardTemplate } from './cards.js';
import type { OrgTemplateOptions } from './cards.js';

type Json = Record<string, unknown>;

/** How an org board's tree draws (docs/design/boards S2, S9, S14) */
export interface OrgTreeLook {
    /** A leaf's width (px): 300 on the org board, 200 on Data */
    readonly leafWidth: number;
    /** The selected card's ring: S9 2px 3px out; none on S2 and S14 */
    readonly ring?: boolean;
    /** The lines across the tree: always (S2's shared parts) or only the selected card's (S9) */
    readonly links: 'always' | 'selectedOnly';
    /** Their colour */
    readonly linkColor: string;
    /** S14: the board dimmed behind the new app (lines and grid at 65%) */
    readonly dim?: boolean;
}

export interface OrgBoardOptions {
    readonly info: M2PageInfo;
    readonly title: string;
    /** The right panel's parts, in order */
    readonly panel: Json;
    readonly cards: OrgTemplateOptions;
    readonly tree: OrgTreeLook;
    readonly fields?: ModelOperations;
    readonly hearing?: Hearing;
    readonly keys?: readonly string[];
    readonly sample?: Json;
}

/** The board's lines: 2px, round, 6px dashes; the lines and grid of S14 at 65% over the board */
function treeTheme(look: OrgTreeLook): Json {
    return {
        treediagram: {
            edge: look.dim === true ? '#41434e' : '{color.border.strong}',
            selected: look.dim === true ? '#5749a6' : '{color.accent.base}',
            link: look.linkColor,
            radius: '10px',
            line: { width: '2px', dash: '6px 6px', lit: '2px' },
            outline: look.ring === true ? { width: '2px', offset: '3px' } : { width: '0px', offset: '0px' },
            root: { width: '160px', height: '96px' },
            branch: { width: '176px', height: '64px' },
            leaf: { width: `${look.leafWidth}px`, height: '48px' }
        }
    };
}

/** S14's grid: its fill and dots at 65% over the board */
const DIM_GRID = { viewport: { dot: '#222429', grid: '24px', height: '100%' }, color: { surface: { sunken: '#16171b' } } } as const;

/**
 * The panel's column at the artboards' measures inside the shared side panel, whose 1px border runs round it (the
 * artboards' only on the left): no border of its own, and 24px in at the left, less the side panel's border elsewhere
 */
const PANEL_FIT = { ...FLAT_PANELS, panel: { padding: '22px 22px 24px 24px', border: { width: '0px' } } } as const;

/**
 * A board of the org group (S2, S9, S14), as src/magnetic2/board/pages.ts lays one out: a viewport `@id canvas`
 * around a treeDiagram `@id tree` with bus edges and each card at its own place (the server's `x`, `y`), the phone's
 * list `@id cards` (`phoneList`) and the 384 px side panel, with the org's card template (src/magnetic2/org/cards.ts)
 */
export function orgBoardPage(options: OrgBoardOptions): BoardPage {
    const D = dataOf(options.info);
    const hearing: Hearing = { ...BOARD_HEARING, ...LIST_HEARING, ...(options.hearing ?? {}) };
    const model = options.info.name;
    const card = orgCardTemplate(options.cards);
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
                            ...sidePanel('45%', panelColumn(options.panel, { placement: { grow: 1 }, theme: PANEL_FIT }), {
                                data: D,
                                // The phone list, drawn over the canvas and under the panel
                                beside: { cards: { ...phoneList(D, card, { x: '0px', y: '0px', width: narrow('100%', '0px'), height: narrow('45%', '0px') }), theme: { ...PANEL_BORDERS, ...listRows(false) } } },
                                main: {
                                    canvas: {
                                        component: 'viewport',
                                        grid: true,
                                        theme: options.tree.dim === true ? DIM_GRID : BOARD_GRID,
                                        _label: m2En('m2.board.canvas'),
                                        placement: { x: '0px', y: '0px', width: '100%', bottom: '0px' },
                                        ...phoneHidden(D),
                                        '@id': 'canvas',
                                        '<-x': `${D}.view.x`,
                                        '<-y': `${D}.view.y`,
                                        '<-zoom': `${D}.view.zoom`,
                                        content: {
                                            component: 'treeDiagram',
                                            _label: m2En('m2.board.canvas'),
                                            edgeStyle: 'bus',
                                            xField: 'x',
                                            yField: 'y',
                                            edgeField: 'edge',
                                            leafBlock: 600,
                                            blockGap: 8,
                                            linksShown: options.tree.links,
                                            theme: treeTheme(options.tree),
                                            '<-nodes': `${D}.nodes`,
                                            '<-links': `${D}.links`,
                                            '<-selected': `${D}.selected`,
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
