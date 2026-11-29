import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, BOARD_HEARING, boardFields, dataOf, narrow, PANEL_WIDTH, wide } from '../board/pages.js';
import type { BoardPage } from '../board/pages.js';
import { panelColumn } from '../board/panel.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';
import { orgCardTemplate } from './cards.js';

type Json = Record<string, unknown>;

export interface OrgBoardOptions {
    readonly info: M2PageInfo;
    readonly title: string;
    /** The right panel's parts, in order */
    readonly panel: Json;
    readonly fields?: ModelOperations;
    readonly hearing?: Hearing;
    readonly keys?: readonly string[];
    readonly sample?: Json;
}

/**
 * A board of the org group (S2, S9, S14), as src/magnetic2/board/pages.ts lays one out: a viewport `@id canvas`
 * around a treeDiagram `@id tree`, the phone's list `@id cards` and the 384 px side panel `side`, with the org's card
 * template (src/magnetic2/org/cards.ts) and the lines across the tree always drawn, teal: a shared part's lines to the
 * apps that use it
 */
export function orgBoardPage(options: OrgBoardOptions): BoardPage {
    const D = dataOf(options.info);
    const hearing: Hearing = { ...BOARD_HEARING, ...(options.hearing ?? {}) };
    const model = options.info.name;
    const card = orgCardTemplate();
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
                                _label: m2En('m2.board.canvas'),
                                placement: { x: '0px', y: '0px', width: wide('0px', `calc(100% - ${PANEL_WIDTH})`), bottom: '0px' },
                                '@id': 'canvas',
                                '<-x': `${D}.view.x`,
                                '<-y': `${D}.view.y`,
                                '<-zoom': `${D}.view.zoom`,
                                content: {
                                    component: 'treeDiagram',
                                    _label: m2En('m2.board.canvas'),
                                    linksShown: 'always',
                                    theme: { treediagram: { link: '{color.info.base}' } },
                                    '<-nodes': `${D}.nodes`,
                                    '<-links': `${D}.links`,
                                    '<-selected': `${D}.selected`,
                                    card,
                                    '@id': 'tree'
                                }
                            },
                            cards: {
                                component: 'list',
                                key: 'id',
                                placement: { x: '0px', y: '0px', width: narrow('100%', '0px'), height: narrow('45%', '0px') },
                                '<-items': `${D}.list`,
                                '<-selected': `${D}.selected`,
                                row: card,
                                '@id': 'cards'
                            },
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
