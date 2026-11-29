import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, BOARD_GRID, boardFields, dataOf, FLAT_PANELS, PANEL_BORDERS, sidePanel, wide } from '../board/pages.js';
import type { BoardPage } from '../board/pages.js';
import { panelColumn } from '../board/panel.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';

type Json = Record<string, unknown>;

export interface PartsBoardOptions {
    readonly info: M2PageInfo;
    readonly title: string;
    /**
     * The board's parts, placed on the stage over the canvas in the board's pixels (its top left is the stage's): on a
     * phone each gives its own place with `wide`/`narrow` lengths, or moves off the stage
     */
    readonly board: Json;
    /** The right panel's parts, in order; on a phone the panel is below the board from `phoneY` */
    readonly panel: Json;
    readonly phoneY: string;
    readonly fields: ModelOperations;
    readonly hearing: Hearing;
    readonly keys: readonly string[];
    readonly sample: Json;
    readonly label: string;
}

/** What a parts board hears of its canvas */
export const CANVAS_HEARING: Hearing = {
    'canvas.press': { name: 'canvas' }
};

/**
 * A parts board (S5, S6): the canvas with its dot grid, the board's own parts laid over it at the artboards' places
 * (a theme's specimen and app cards, a machine's states and its rules), and the right panel (`SIDE_WIDTH`, shutting to its strip) beside it, which
 * grows to the panel's height so a last row of buttons sits at its foot
 */
export function partsBoardPage(options: PartsBoardOptions): BoardPage {
    const D = dataOf(options.info);
    const hearing: Hearing = { ...CANVAS_HEARING, ...options.hearing };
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
                theme: FLAT_PANELS,
                layout: { type: 'column', gap: 'none' },
                children: {
                    stage: {
                        component: 'panel',
                        padding: 'none',
                        placement: { height: AREA_HEIGHT },
                        layout: { type: 'adhoc' },
                        // The canvas and the board's parts lie in the room the panel leaves, which widens while it is shut
                        children: sidePanel(options.phoneY, panelColumn(options.panel, { placement: { grow: 1 } }), {
                            data: D,
                            mainOnPhone: true,
                            main: {
                                canvas: {
                                    component: 'viewport',
                                    grid: true,
                                    pannable: false,
                                    theme: { ...BOARD_GRID, ...PANEL_BORDERS },
                                    _label: options.label,
                                    placement: { x: '0px', y: '0px', width: wide('0px', '100%'), bottom: '0px' },
                                    '@id': 'canvas'
                                },
                                ...options.board
                            }
                        })
                    }
                }
            }
        })
    });
    return { spec, hearing, data: D };
}
