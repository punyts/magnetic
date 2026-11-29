import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations, PageSpec } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, dataOf, field, FLAT_PANELS, narrow, sideFields, sidePanel, wide } from '../board/pages.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2PageInfo } from '../urls.js';
import { panelBody } from './look.js';

type Json = Record<string, unknown>;

/** A text of magnetic2 in English, as a definition writes it (its other languages become locales) */
export const t = m2En;

/**
 * A plain page from the rail (People S8, Plan and billing S11, Sign-in and domains S12): not a board but a column of
 * cards on the board's fill, 24px from the top and 32px from the sides, beside the 384 px right panel; on a phone the
 * panel goes below. The record is `$.data.<level>`, bound to the page's model; every word is the document's
 */
export interface PlainPageOptions {
    readonly info: M2PageInfo;
    readonly title: string;
    /** The column's parts, top to bottom (no gap: a page puts `space(px)` between them) */
    readonly main: Json;
    /** The right panel's parts */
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
        models: { [model]: [...options.fields, field('onPhone', 'boolean', false), ...sideFields()] },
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
                            ...sidePanel('45%', panelBody(options.side), {
                                data: D,
                                mainOnPhone: true,
                                main: {
                                    main: {
                                        component: 'panel',
                                        padding: 'md',
                                        elevation: 'raised',
                                        theme: {
                                            color: { surface: { raised: '{color.surface.sunken}', base: '{color.surface.sunken}' } },
                                            elevation: { raised: { shadow: 'none' } },
                                            panel: { padding: `24px ${wide('16px', '32px')}`, radius: '0px', border: { width: '0px' } },
                                            space: { gap: { md: '0px' } }
                                        },
                                        // It scrolls by itself, so the side panel below it on a phone never covers its parts
                                        scroll: true,
                                        placement: { x: '0px', y: '0px', width: '100%', bottom: narrow('55%', '0px') },
                                        layout: { type: 'column', gap: 'md' },
                                        children: options.main
                                    }
                                }
                            })
                        }
                    }
                }
            }
        })
    });
    return { spec, hearing: options.hearing };
}
