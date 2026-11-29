import type { UiToolDefinition } from '@punyts/stateui-mcp';
import type { PageTheme } from '../pages/PageSpec.js';
import { run } from '../stateui/run.js';

/** The theme of magnetic2's pages, in every workspace that has them */
export const M2_THEME = 'magnetic2';

/**
 * Light: the boards' colours on paper. The accent is the boards' violet; a shared part is `info` (teal), a card waiting
 * for the person is `warning` (amber): the card kinds of src/magnetic2/board/cards.ts read those tokens
 */
const LIGHT: Record<string, string> = {
    'color.surface.base': '#ffffff',
    'color.surface.raised': '#ffffff',
    'color.surface.overlay': '#ffffff',
    'color.surface.sunken': '#f4f4f8',
    'color.text.base': '#1b1c22',
    'color.text.muted': '#5f6172',
    'color.border.base': '#dcdce6',
    'color.border.strong': '#a3a5b4',
    'color.accent.base': '#7c66f2',
    'color.accent.soft': '#ece8ff',
    'color.accent.on': '#ffffff',
    'color.info.base': '#1f8f84',
    'color.info.soft': '#e3f6f3',
    'color.info.on': '#ffffff',
    'color.warning.base': '#b98a12',
    'color.warning.soft': '#fbf3dc',
    'color.warning.on': '#1b1c22',
    'elevation.raised.shadow': '0 1px 3px rgba(20, 20, 40, 0.08)'
};

/** Dark, as the artboards draw it (docs/design/boards) */
const DARK: Record<string, string> = {
    'color.surface.base': '#131418',
    'color.surface.raised': '#1f2128',
    'color.surface.overlay': '#1b1c22',
    'color.surface.sunken': '#17181d',
    'color.text.base': '#ececf1',
    'color.text.muted': '#a3a5b4',
    'color.border.base': '#30333d',
    'color.border.strong': '#5a5d6b',
    'color.accent.base': '#7c66f2',
    'color.accent.soft': '#221f3a',
    'color.accent.on': '#ffffff',
    'color.info.base': '#4cc2b5',
    'color.info.soft': '#17302d',
    'color.info.on': '#0d1a19',
    'color.warning.base': '#f2d58a',
    'color.warning.soft': '#2a2414',
    'color.warning.on': '#1b1c22',
    'elevation.raised.shadow': '0 1px 3px rgba(0, 0, 0, 0.4)'
};

/** The boards' corners and words: cards 12px, controls 8px, labels in the medium weight */
const SHAPE: Record<string, string> = {
    'radius.lg': '12px',
    'radius.md': '8px',
    'text.body.size': '14px'
};

/** Changes when the theme's tokens do */
export const M2_THEME_STAMP = JSON.stringify({ LIGHT, DARK, SHAPE });

/** Makes or updates magnetic2's theme in a workspace with the agent's own tools: the `clean` preset with the boards' tokens and a dark overlay */
export async function ensureM2Theme(tools: readonly UiToolDefinition[]): Promise<void> {
    let existing = await run(tools, 'ui_get', { kind: 'themes', name: M2_THEME }).catch(() => undefined);
    if (existing === undefined) {
        await run(tools, 'ui_theme_create', { name: M2_THEME, preset: 'clean' });
        existing = await run(tools, 'ui_get', { kind: 'themes', name: M2_THEME });
    }
    const hasDark = JSON.stringify(existing['body'] ?? existing).includes('"dark"');
    const operations = [
        ...Object.entries({ ...LIGHT, ...SHAPE }).map(([path, value]) => ({ op: 'set', path, value })),
        ...(hasDark ? [] : [{ op: 'add-overlay', overlay: 'dark', kind: 'mode' }]),
        ...Object.entries(DARK).map(([path, value]) => ({ op: 'set', path, value, overlay: 'dark' }))
    ];
    const revision = existing['revision'];
    await run(tools, 'ui_theme_write', { theme: M2_THEME, ...(typeof revision === 'number' && { expectedRevision: revision }), operations });
}

/** The theme every magnetic2 page names (`PageSpec.theme`) */
export const M2_PAGE_THEME: PageTheme = { name: M2_THEME, stamp: M2_THEME_STAMP, ensure: ensureM2Theme };
