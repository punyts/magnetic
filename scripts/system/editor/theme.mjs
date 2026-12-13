import { hearingIds, hiddenBy, pageSpec, textsOf } from './common.mjs';
import { DIAGRAM_SLOTS } from '@punyts/stateui-app/core';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SEED_OWNERS, seedDirOf } from '@punyts/statenet';

/** The theme org's themes (statenet's seed of owner 5): each one's part name and summary; its facets are not themes an app lists */
const THEMES_DIR = join(seedDirOf(SEED_OWNERS.themes), 'theme');
const THEMES = readdirSync(THEMES_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({ name: file.slice(0, -'.json'.length), state: JSON.parse(readFileSync(join(THEMES_DIR, file), 'utf8')) }))
    .filter(({ state }) => state.facet === undefined)
    .map(({ name, state }) => ({ name, summary: state.summary }));
/** The kinds of facet a theme names (docs/design/theme-facets.md), in the order they apply */
export const FACET_KINDS = ['palette', 'typography', 'spacing', 'shape', 'elevation', 'motion', 'diagram'];
/** The app name of the Theme view's page, in every workspace that has it */
export const THEME_APP = 'magnetic-theme';

/**
 * A drawing of a box in each diagram slot (docs/design/shape-colour-slots.md), with a dot in its second tone and a square
 * in its third below it, so the shape colors facet shows its effect on a shape's body and its parts
 */
function slotSample() {
    const children = {};
    DIAGRAM_SLOTS.forEach((slot, index) => {
        const x = index * 64;
        children[`b${slot}`] = { component: 'rect', x, y: 0, width: 56, height: 28, radius: 4, fill: `{diagram.${slot}.fill}`, stroke: `{diagram.${slot}.stroke}`, strokeWidth: 1.5 };
        children[`t${slot}`] = { component: 'drawText', _text: slot, x: x + 28, y: 14, fontSize: 10, anchor: 'middle', baseline: 'middle', fill: `{diagram.${slot}.text}` };
        children[`s${slot}`] = { component: 'circle', cx: x + 19, cy: 42, r: 7, fill: `{diagram.${slot}.fill2}`, stroke: `{diagram.${slot}.stroke2}`, strokeWidth: 1.5 };
        children[`h${slot}`] = { component: 'rect', x: x + 30, y: 35, width: 14, height: 14, radius: 2, fill: `{diagram.${slot}.fill3}`, stroke: `{diagram.${slot}.stroke3}`, strokeWidth: 1.5 };
    });
    return { component: 'drawing', _title: 'Shape colors', viewBox: { x: -2, y: -2, width: DIAGRAM_SLOTS.length * 64, height: 54 }, fit: 'width', children };
}
/** The modes the page shows a column and a specimen for: the modes every theme has */
export const THEME_MODES = ['light', 'dark', 'contrast'];
/**
 * The theme org's themes a new theme starts from: the preset name `ui_theme_create` takes (the last segment of the
 * theme's name) and its title (its summary up to the colon), a proper noun in every language. zinc, the neutral one,
 * comes first, as the edge's default, then the platforms, shadcn/ui's and the editors' themes, as the edge lists them
 */
function rankOf(preset) {
    return preset.name === 'zinc' ? -1 : ['platform', 'shadcn', 'editor'].indexOf(preset.subject);
}
export const THEME_PRESETS = THEMES.map((theme) => {
    const [, subject, name] = theme.name.split('.');
    return { name, subject, title: theme.summary.slice(0, theme.summary.indexOf(':')) };
}).sort((a, b) => rankOf(a) - rankOf(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
const T = '$.data.theme';
/**
 * What the page script hears of the Theme view (src/http/raised.ts): a token's value cell sends its row with the new
 * value in the field of its column, and the preset and the new theme's name are kept as they change, for Create and Clone
 */
export const THEME_HEARING = {
    'back.press': { name: 'back' },
    'choose.change': { name: 'choose' },
    'makeDefault.press': { name: 'default' },
    'clone.press': { name: 'clone' },
    'cloneShared.press': { name: 'clone' },
    'remove.press': { name: 'remove' },
    'add.change': { name: 'add' },
    'newName.change': { keep: '$.data.theme.newName' },
    'preset.change': { keep: '$.data.theme.preset' },
    'create.press': { name: 'create', from: '$.data.theme.preset' },
    'editAll.press': { name: 'editAll' },
    'refused.close': { name: 'dismiss' },
    ...Object.fromEntries(FACET_KINDS.map((kind) => [`${kind}Facet.change`, { name: `${kind}Facet` }])),
    ...Object.fromEntries(['all', ...THEME_MODES].map((column) => [`${column}Value.change`, { name: 'token', from: 'row', merge: column }]))
};
const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
/**
 * One token's value for all modes (`all`) or in one mode, edited in place: the value the theme sets there, or empty with
 * the value it shows as the placeholder. A change sends the whole record, its new value in the field of the column. A
 * mode's cell is disabled for a token no mode may set (`modesLocked`), the value for all modes by `locked`
 */
function valueCell(column) {
    return {
        component: 'input',
        '<-value': `$row.${column}`,
        '<-_placeholder': `$row.${column}Shown`,
        '<-_label': `$row.${column}Label`,
        '<-disabled': column === 'all' ? '$row.locked' : '$row.modesLocked',
        '@id': `${column}Value`
    };
}
/**
 * The theme in one mode, drawn with its own colours: its surface, border and text, and a button in its accent. The
 * colours are the theme's values, not tokens of the page's own theme
 */
function specimen(mode, title, text, button) {
    const at = `${T}.specimens.${mode}`;
    return {
        component: 'drawing',
        viewBox: { x: 0, y: 0, width: 240, height: 120 },
        _title: title,
        children: {
            surface: { component: 'rect', x: 1, y: 1, width: 238, height: 118, radius: 12, '<-fill': `${at}.surface`, '<-stroke': `${at}.border` },
            title: { component: 'drawText', _text: title, x: 16, y: 30, fontSize: 16, '<-fill': `${at}.text` },
            sample: { component: 'drawText', _text: text, x: 16, y: 54, fontSize: 9, '<-fill': `${at}.text` },
            pill: { component: 'rect', x: 16, y: 74, width: 84, height: 28, radius: 14, '<-fill': `${at}.accent` },
            label: { component: 'drawText', _text: button, x: 58, y: 88, anchor: 'middle', baseline: 'middle', fontSize: 11, '<-fill': `${at}.accentOn` }
        }
    };
}
const tool = (title, id, hidden, extra = {}) => ({
    component: 'button',
    size: 'sm',
    variant: 'outline',
    _title: title,
    ...(hidden !== undefined && hiddenBy(hidden)),
    ...extra,
    '@id': id
});
/**
 * The Theme view as a page of Magnetic's (docs/design/magnetic-editor-in-page.md, B4b): the app's themes, the chosen one
 * as a specimen per mode above its tokens, each token's value for all modes and in each mode, edited in place. The page
 * script (`views.ts`) drives it through `$.data.theme` and hears it through the ids of its nodes only (`THEME_HEARING`):
 *
 * - It writes `themes` (the app's themes as options, keyed by name), `chosen`, `others` (the workspace's themes the app
 *   does not use, as options), `specimens` (per mode: `surface`, `border`, `text`, `accent`, `accentOn`),
 *   `tokens` (one record per token: `id` its path, `group`, `name`, `all` and each mode's value set by the theme, with
 *   `<column>Shown` and `<column>Label`, `locked` and `modesLocked`: shared, or a token no mode may set), `sharedText` (other apps use the theme), what is
 *   hidden (`noTheme` and `hasTheme`, `notShared`, `noDefault`, `noClone`, `noRemove`, `noOthers`, `noBack`), `status`
 *   (saving, saved) and `refusal` with `noRefusal` (why a change was refused; the person can close it, `dismiss`, and
 *   `refusalOpen` opens it again for the next one).
 * - It hears `choose` with a theme's name, `token` with a token's record once a value is changed, `editAll` (edit a
 *   shared theme for every app), `clone`, `default`, `remove`, `add` with a theme's name, `create` with the preset
 *   and `back` (to Statenet). The name typed beside the preset (`newName`) is the new theme's: Create needs it, and
 *   Clone takes it, or else a free name made from the theme's and the app's.
 */
export const THEME = pageSpec({
    records: [{ path: T, model: THEME_APP }],
    name: THEME_APP,
    title: 'Theme',
    themed: true,
    required: hearingIds(THEME_HEARING),
    sample: {
        [T]: {
            themes: { shop: { _label: '★ shop' } },
            chosen: 'shop',
            others: {},
            noOthers: true,
            specimens: Object.fromEntries(THEME_MODES.map((mode) => [mode, mode === 'light' ? { surface: '#ffffff', border: '#d0d0d0', text: '#111111', accent: '#3d5afe', accentOn: '#ffffff' } : { surface: '#15171c', border: '#3a3d45', text: '#f2f2f2', accent: '#8c9eff', accentOn: '#111111' }])),
            tokens: [
                { id: 'color.accent.base', group: 'color', name: 'accent.base', all: '#3d5afe', allShown: '', allLabel: 'color.accent.base', light: '', lightShown: '#3d5afe', lightLabel: 'color.accent.base light', dark: '#8c9eff', darkShown: '', darkLabel: 'color.accent.base dark', contrast: '', contrastShown: '#0000ee', contrastLabel: 'color.accent.base contrast', locked: false, modesLocked: false }
            ]
        }
    },
    models: {
        [THEME_APP]: [
            field('themes', 'object', {}),
            field('chosen', 'string', ''),
            field('others', 'object', {}),
            field('adding', 'string', ''),
            field('newName', 'string', ''),
            field('preset', 'string', THEME_PRESETS[0].name),
            field('specimens', 'object', Object.fromEntries(THEME_MODES.map((mode) => [mode, { surface: '#ffffff', border: '#d0d0d0', text: '#111111', accent: '#3d5afe', accentOn: '#ffffff' }]))),
            field('tokens', 'array', []),
            field('notShared', 'boolean', true),
            field('sharedText', 'string', ''),
            field('noTheme', 'boolean', false),
            field('hasTheme', 'boolean', true),
            field('noDefault', 'boolean', true),
            field('noClone', 'boolean', true),
            field('noRemove', 'boolean', true),
            field('noOthers', 'boolean', true),
            field('status', 'string', ''),
            field('refusal', 'string', ''),
            field('noRefusal', 'boolean', true),
            field('refusalOpen', 'boolean', true),
            field('noBack', 'boolean', true),
            field('facetsLocked', 'boolean', false),
            ...FACET_KINDS.flatMap((kind) => [field(`${kind}Facets`, 'object', {}), field(`${kind}Facet`, 'string', '-')])
        ]
    },
    definition: () => {
        const t = textsOf('en');
        const modeTitle = (mode) => t[`views.mode.${mode}`];
        return {
            title: t['shell.view.theme'],
            data: { theme: { model: THEME_APP, scope: 'person' } },
            home: {
                component: 'panel',
                elevation: 'raised',
                padding: 'md',
                layout: { type: 'column', gap: 'md' },
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', wrap: true },
                        children: {
                            back: tool(t['views.backToGraph'], 'back', `${T}.noBack`),
                            choose: {
                                component: 'selectField',
                                _label: t['shell.view.theme'],
                                width: '24ch',
                                size: 'sm',
                                '<-options': `${T}.themes`,
                                '<-value': `${T}.chosen`,
                                'own:hidden': `${T}.noTheme`,
                                '@id': 'choose'
                            },
                            makeDefault: tool(t['views.makeDefault'], 'makeDefault', `${T}.noDefault`),
                            clone: tool(t['views.cloneForApp'], 'clone', `${T}.noClone`),
                            remove: tool(t['views.removeTheme'], 'remove', `${T}.noRemove`, { tone: 'danger' }),
                            add: {
                                component: 'selectField',
                                _label: t['views.addTheme'],
                                width: '22ch',
                                size: 'sm',
                                '<-options': `${T}.others`,
                                '<-value': `${T}.adding`,
                                'own:hidden': `${T}.noOthers`,
                                '@id': 'add'
                            },
                            newName: { component: 'textField', _label: t['views.cloneName'], width: '20ch', size: 'sm', '<-value': `${T}.newName`, '@id': 'newName' },
                            preset: {
                                component: 'selectField',
                                _label: t['views.preset'],
                                width: '16ch',
                                size: 'sm',
                                options: Object.fromEntries(THEME_PRESETS.map((preset) => [preset.name, { _label: preset.title }])),
                                '<-value': `${T}.preset`,
                                '@id': 'preset'
                            },
                            create: tool(t['views.newTheme'], 'create'),
                            status: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, align: 'end', '<-_text': `${T}.status` }
                        }
                    },
                    refused: { component: 'alert', tone: 'danger', '<-_text': `${T}.refusal`, dismissible: true, 'own:hidden': `${T}.noRefusal`, 'own:open': `${T}.refusalOpen`, '@id': 'refused' },
                    none: { component: 'text', muted: true, _text: t['views.noTheme'], 'own:hidden': `${T}.hasTheme` },
                    shared: {
                        component: 'alert',
                        tone: 'info',
                        '<-_text': `${T}.sharedText`,
                        'own:hidden': `${T}.notShared`,
                        actions: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm' },
                            children: {
                                editAll: tool(t['views.editForAll'], 'editAll'),
                                cloneShared: tool(t['views.cloneForApp'], 'cloneShared')
                            }
                        }
                    },
                    facets: {
                        component: 'panel',
                        padding: 'none',
                        'own:hidden': `${T}.noTheme`,
                        layout: { type: 'row', gap: 'sm', wrap: true },
                        children: Object.fromEntries(FACET_KINDS.map((kind) => [`${kind}Facet`, {
                            component: 'selectField',
                            _label: t[`views.facet.${kind}`],
                            width: '18ch',
                            size: 'sm',
                            '<-options': `${T}.${kind}Facets`,
                            '<-value': `${T}.${kind}Facet`,
                            '<-disabled': `${T}.facetsLocked`,
                            '@id': `${kind}Facet`
                        }]))
                    },
                    colours: {
                        component: 'panel',
                        padding: 'none',
                        'own:hidden': `${T}.noTheme`,
                        layout: { type: 'column', gap: 'sm' },
                        children: {
                            // the badges wrap in a row; the slots drawing takes the panel's whole width below them
                            badges: {
                                component: 'panel',
                                padding: 'none',
                                layout: { type: 'row', gap: 'sm', wrap: true, align: 'center' },
                                children: {
                                    ...Object.fromEntries(['accent', 'secondary', 'tertiary'].map((tone) => [tone, { component: 'badge', tone, _text: tone }])),
                                    ...Object.fromEntries(['1', '2', '3', '4', '5', '6', '7', '8'].map((category) => [`c${category}`, { component: 'badge', category, _text: category }]))
                                }
                            },
                            slots: slotSample()
                        }
                    },
                    specimens: {
                        component: 'panel',
                        padding: 'none',
                        'own:hidden': `${T}.noTheme`,
                        layout: { type: 'grid', cols: 3, gap: 'md', collapseBelow: 'md' },
                        children: Object.fromEntries(THEME_MODES.map((mode) => [mode, specimen(mode, modeTitle(mode), t['views.specimenText'], t['views.specimenButton'])]))
                    },
                    tokens: {
                        component: 'table',
                        stackBelow: 'sm',
                        _empty: t['views.noTheme'],
                        placement: { height: '480px' },
                        'own:hidden': `${T}.noTheme`,
                        '<-items': `${T}.tokens`,
                        columns: {
                            group: { _title: '', field: 'group', width: '100px' },
                            name: { _title: t['views.token'], field: 'name', width: '2fr' },
                            all: { _title: t['views.allModes'], width: '1fr', cell: valueCell('all') },
                            ...Object.fromEntries(THEME_MODES.map((mode) => [mode, { _title: modeTitle(mode), width: '1fr', cell: valueCell(mode) }]))
                        }
                    }
                }
            }
        };
    }
});
