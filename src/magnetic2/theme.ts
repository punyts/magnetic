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
    'color.neutral.base': '#5f6172',
    'color.neutral.soft': '#e6e6ee',
    'color.neutral.on': '#ffffff',
    'elevation.raised.shadow': '0 1px 3px rgba(20, 20, 40, 0.08)',
    'elevation.overlay.shadow': '0 8px 24px rgba(20, 20, 40, 0.12)'
};

/** Dark, as the artboards draw it (docs/design/boards). `color.neutral.soft` is the frame's edges (#262833), drawn by dividers */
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
    'color.neutral.base': '#a3a5b4',
    'color.neutral.soft': '#262833',
    'color.neutral.on': '#131418',
    'elevation.raised.shadow': 'none',
    'elevation.overlay.shadow': '0 8px 24px rgba(0, 0, 0, 0.35)'
};

/**
 * The boards' corners and type: cards 12px, controls 8px; Inter for words (14px body, 13px 600 labels, 12px captions),
 * Space Grotesk 600 for headings (26px, the panel's title) and titles (22px, a figure)
 */
const SHAPE: Record<string, string> = {
    'radius.lg': '12px',
    'radius.md': '8px',
    'font.family.sans': "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
    'text.body.size': '14px',
    'text.body.leading': '1.4',
    'text.label.size': '13px',
    'text.label.weight': '600',
    'text.label.leading': '1.3',
    'text.caption.size': '12px',
    'text.caption.leading': '1.4',
    // Caps: 0.06em of a 12px caption
    'caps.tracking': '0.72px',
    'text.heading.family': "'Space Grotesk', Inter, system-ui, sans-serif",
    'text.heading.size': '26px',
    'text.heading.weight': '600',
    'text.heading.leading': '1.2',
    'text.title.family': "'Space Grotesk', Inter, system-ui, sans-serif",
    'text.title.size': '22px',
    'text.title.weight': '600',
    'text.title.leading': '1.2',
    'text.display.family': "'Space Grotesk', Inter, system-ui, sans-serif"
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
    // A write takes at most 50 operations; each is checked against the revision the last one made
    let revision = existing['revision'];
    for (let start = 0; start < operations.length; start += 50) {
        const written = await run(tools, 'ui_theme_write', { theme: M2_THEME, ...(typeof revision === 'number' && { expectedRevision: revision }), operations: operations.slice(start, start + 50) });
        revision = written['revision'];
    }
}

/** The theme every magnetic2 page names (`PageSpec.theme`) */
export const M2_PAGE_THEME: PageTheme = { name: M2_THEME, stamp: M2_THEME_STAMP, ensure: ensureM2Theme };
