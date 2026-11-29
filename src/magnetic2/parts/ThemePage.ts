import type { Hearing } from '../../http/raised.js';
import { field } from '../board/pages.js';
import { actions, kicker, title, words } from '../board/panel.js';
import { saveBar, saveBarField, saveBarHearing } from '../board/saveBar.js';
import { countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { button, fixed, group, line, partsBoardPage, rowText } from './board.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.theme;
const D = `$.data.${INFO.level}`;

/** A theme drawn in its own colours, not the page's: four swatches */
const swatches = (): Json => ({
    component: 'drawing',
    viewBox: { x: 0, y: 0, width: 160, height: 28 },
    _title: m2En('m2.parts.theme.swatches'),
    children: Object.fromEntries(['c1', 'c2', 'c3', 'c4'].map((swatch, index) => [swatch, { component: 'rect', x: index * 40, y: 0, width: 34, height: 28, radius: 6, '<-fill': `$row.swatches.${swatch}` }]))
});

/** An app's screen in miniature in the theme's colours: its surface, a header in the accent, three cards with bars */
const preview = (): Json => {
    const cards = Object.fromEntries(
        [0, 1, 2].flatMap((index) => {
            const x = 10 + index * 62;
            return [
                [`card${index + 1}`, { component: 'rect', x, y: 30, width: 56, height: 72, radius: 6, '<-fill': '$row.preview.raised', '<-stroke': '$row.preview.border' }],
                [`text${index + 1}`, { component: 'rect', x: x + 8, y: 40, width: 28, height: 5, radius: 2, '<-fill': '$row.preview.text' }],
                [`bar${index + 1}`, { component: 'rect', x: x + 8, y: 84, width: 40, height: 8, radius: 4, '<-fill': `$row.preview.bar${index + 1}` }]
            ];
        })
    );
    return {
        component: 'drawing',
        viewBox: { x: 0, y: 0, width: 200, height: 112 },
        _title: m2En('m2.parts.theme.preview'),
        children: {
            surface: { component: 'rect', x: 1, y: 1, width: 198, height: 110, radius: 8, '<-fill': '$row.preview.surface', '<-stroke': '$row.preview.border' },
            header: { component: 'rect', x: 1, y: 1, width: 198, height: 18, radius: 8, '<-fill': '$row.preview.header' },
            ...cards
        }
    };
};

/** The two cards of the board: the theme's specimen and an app's preview, each hidden unless the row is its kind */
function cardTemplate(): Json {
    const caption = (words: string): Json => fixed(words, { textRole: 'caption', tone: 'accent', caps: true });
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            theme: {
                component: 'card',
                padding: 'md',
                '<-selected': '$row.selected',
                '<-hidden': '$row.kindNot_theme',
                theme: { color: { surface: { raised: '{color.info.soft}' }, border: { base: '{color.info.base}' } } },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    type: caption(m2En('m2.parts.theme.kind')),
                    title: rowText('title', { textRole: 'label' }),
                    swatches: swatches(),
                    fonts: line({ sample: fixed(m2En('m2.parts.theme.sample'), { textRole: 'label' }), names: rowText('fonts', { textRole: 'caption', muted: true }) }),
                    shape: line({
                        corners: fixed(m2En('m2.parts.theme.corners'), { textRole: 'caption', muted: true }),
                        radius: rowText('corners', { textRole: 'caption', muted: true }),
                        spacing: fixed(m2En('m2.parts.theme.spacing'), { textRole: 'caption', muted: true }),
                        density: rowText('density', { textRole: 'caption', muted: true })
                    }),
                    shared: line(
                        {
                            shared: fixed(m2En('m2.parts.shared'), { textRole: 'caption', tone: 'info' }),
                            count: rowText('uses', { textRole: 'caption', tone: 'info' }),
                            apps: countWord('$row', 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), { textRole: 'caption', tone: 'info' })
                        },
                        { '<-hidden': '$row.notShared' }
                    )
                }
            },
            app: {
                component: 'card',
                padding: 'md',
                '<-selected': '$row.selected',
                '<-hidden': '$row.kindNot_app',
                layout: { type: 'column', gap: 'sm' },
                children: {
                    type: caption(m2En('m2.parts.theme.app')),
                    title: rowText('title', { textRole: 'label' }),
                    note: rowText('note', { textRole: 'caption', muted: true }),
                    preview: preview()
                }
            }
        }
    };
}

/** A token's row in the panel: a colour field, or a text field for a font, a radius or a density */
function tokenList(items: string, id: string, input: 'colorField' | 'textField'): Json {
    return {
        component: 'list',
        key: 'id',
        '<-items': `${D}.${items}`,
        row: {
            component: input,
            size: 'sm',
            '<-_label': '$row.label',
            '<-value': '$row.value',
            '<-disabled': `${D}.noEdit`,
            '@id': id
        }
    };
}

/** The contrast warnings: each pair under 4.5 to 1 in a mode, as a sentence of the pair's tokens and its ratio */
function warningList(): Json {
    const part = (path: string, extra: Json = {}): Json => rowText(path, { textRole: 'caption', ...extra });
    const word = (key: string): Json => fixed(m2En(key), { textRole: 'caption' });
    return {
        component: 'list',
        key: 'id',
        '<-items': `${D}.warnings`,
        row: {
            component: 'card',
            padding: 'sm',
            elevation: 'flat',
            theme: { color: { surface: { raised: '{color.warning.soft}' }, border: { base: '{color.warning.base}' } } },
            layout: { type: 'column', gap: 'none' },
            children: {
                sentence: line({
                    mode: part('mode', { caps: true }),
                    modeWord: word('m2.parts.theme.mode'),
                    text: part('text'),
                    on: word('m2.parts.theme.on'),
                    surface: part('surface'),
                    is: word('m2.parts.theme.is'),
                    ratio: part('ratio', { tone: 'warning' }),
                    under: word('m2.parts.theme.under')
                })
            }
        }
    };
}

const PANEL: Json = {
    kicker: kicker(m2En('m2.parts.theme.kind')),
    title: title(`${D}.title`),
    shared: line(
        {
            shared: fixed(m2En('m2.parts.shared'), { tone: 'info' }),
            count: { component: 'text', tone: 'info', '<-_text': `${D}.uses` },
            apps: countWord(D, 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), { tone: 'info' })
        },
        { '<-hidden': `${D}.notShared` }
    ),
    readOnly: words(m2En('m2.parts.readOnly'), { muted: true, '<-hidden': `${D}.canEdit` }),
    editFor: group(m2En('m2.parts.theme.editFor'), {
        mode: {
            component: 'segmented',
            size: 'sm',
            _label: m2En('m2.parts.theme.editFor'),
            options: { all: { _label: m2En('m2.parts.theme.allModes') }, light: { _label: m2En('m2.parts.theme.light') }, dark: { _label: m2En('m2.parts.theme.dark') } },
            '<-value': `${D}.edit`,
            '@id': 'editMode'
        },
        note: words(m2En('m2.parts.theme.modeNote'), { textRole: 'caption', muted: true })
    }),
    colors: group(m2En('m2.parts.theme.colors'), {
        main: tokenList('colors', 'tokenColor', 'colorField'),
        more: {
            component: 'disclosure',
            _title: m2En('m2.parts.theme.everyColor'),
            layout: { type: 'column', gap: 'sm' },
            children: { list: tokenList('moreColors', 'moreColor', 'colorField') }
        }
    }),
    type: group(m2En('m2.parts.theme.type'), { list: tokenList('type', 'tokenText', 'textField') }),
    contrast: group(m2En('m2.parts.theme.contrast'), { list: warningList() }, `${D}.noWarnings`),
    apps: group(m2En('m2.parts.usedBy'), {
        none: words(m2En('m2.parts.noApps'), { muted: true, '<-hidden': `${D}.hasApps` }),
        list: {
            component: 'list',
            key: 'id',
            '<-items': `${D}.apps`,
            row: line({ title: rowText('title'), open: { component: 'button', size: 'sm', variant: 'ghost', _title: m2En('m2.parts.open'), '@id': 'openApp' } })
        }
    }),
    pending: line(
        {
            count: { component: 'text', textRole: 'caption', '<-_text': `${D}.pending` },
            words: fixed(m2En('m2.parts.pending'), { textRole: 'caption' }),
            discard: { component: 'button', size: 'sm', variant: 'ghost', _title: m2En('m2.parts.discard'), '@id': 'discard' }
        },
        { '<-hidden': `${D}.noPending` }
    ),
    saveBar: saveBar(D),
    actions: actions({ save: button('save', m2En('m2.parts.save'), 'solid', `${D}.noSingle`) })
};

/** The mode the board shows the theme in, over the board's top left */
const OVER: Json = {
    component: 'segmented',
    size: 'sm',
    _label: m2En('m2.parts.theme.showMode'),
    options: { light: { _label: m2En('m2.parts.theme.light') }, dark: { _label: m2En('m2.parts.theme.dark') } },
    placement: { x: '16px', y: '16px', z: 10 },
    '<-value': `${D}.show`,
    '@id': 'specimen'
};

const HEARING: Hearing = {
    'specimen.change': { name: 'show' },
    'editMode.change': { name: 'editMode' },
    'tokenColor.change': { name: 'token', from: 'row', merge: 'value' },
    'moreColor.change': { name: 'token', from: 'row', merge: 'value' },
    'tokenText.change': { name: 'token', from: 'row', merge: 'value' },
    'openApp.press': { name: 'openApp', from: 'row.id' },
    'discard.press': { name: 'discard' },
    'save.press': { name: 'save' },
    ...saveBarHearing(D)
};

const SAMPLE_ROW = { id: 'color.accent.base', label: 'accent.base', value: '#17302d', set: true };
const SAMPLE: Json = {
    title: 'harbor',
    name: 'harbor',
    revision: 1,
    show: 'light',
    edit: 'all',
    uses: 2,
    usesOne: false,
    usesMany: true,
    notShared: false,
    canEdit: true,
    noEdit: false,
    colors: [SAMPLE_ROW],
    moreColors: [],
    type: [{ id: 'radius.md', label: 'radius.md', value: '10px', set: true }],
    warnings: [],
    noWarnings: true,
    apps: [],
    noApps: true,
    hasApps: false,
    pending: 0,
    noPending: true,
    noSingle: true
};

const SCRIPT = String.raw`const D = page.data;
/** Edits not saved yet: the last value of each token for each mode */
let edits = [];
let loadedFor = '';
let shown = { show: 'light', edit: 'all' };
let record = { revision: 0, uses: 0 };
const valueOf = (payload) => (payload !== null && typeof payload === 'object' && 'value' in payload ? payload.value : payload);
const idOf = (payload) => (typeof payload === 'string' ? payload : payload && typeof payload === 'object' ? (payload.id || payload.key || (Array.isArray(payload.keys) ? payload.keys[0] : '') || '') : '');
const params = () => page.place.params;
const api = () => '/m2/api/parts/' + encodeURIComponent(params().orgId) + '/themes/' + encodeURIComponent(params().theme);
const appUrl = (id) => '/m2/orgs/' + encodeURIComponent(params().orgId) + '/apps/' + encodeURIComponent(id);
function write(next) {
    record = next;
    for (const [key, value] of Object.entries(next)) page.write(D + '.' + key, value);
}
async function load() {
    const sel = page.place.query.sel || '';
    const answer = edits.length === 0
        ? await page.get(api() + '?show=' + encodeURIComponent(shown.show) + '&edit=' + encodeURIComponent(shown.edit) + '&sel=' + encodeURIComponent(sel))
        : await page.post(api() + '/view', { show: shown.show, edit: shown.edit, sel, edits });
    write(answer.record);
}
const quiet = (promise) => promise.catch(() => undefined);
page.on('route', (place) => {
    const key = place.params.orgId + '/' + place.params.theme;
    if (key !== loadedFor) {
        loadedFor = key;
        edits = [];
    }
    quiet(load());
});
page.on('show', (payload) => { shown = { ...shown, show: String(valueOf(payload) || 'light') }; quiet(load()); });
page.on('editMode', (payload) => { shown = { ...shown, edit: String(valueOf(payload) || 'all') }; quiet(load()); });
page.on('token', (row) => {
    if (!row || typeof row.id !== 'string' || row.value === undefined || row.value === '') return;
    edits = edits.filter((each) => !(each.token === row.id && each.mode === shown.edit)).concat([{ token: row.id, mode: shown.edit, value: row.value }]).slice(-20);
    quiet(load());
});
page.on('discard', () => { edits = []; quiet(load()); });
async function saveAll() {
    if (edits.length === 0) return;
    const answer = await page.post(api(), { revision: record.revision, uses: record.uses, edits, show: shown.show, edit: shown.edit, sel: page.place.query.sel || '' });
    edits = [];
    write(answer.record);
}
page.on('save', () => quiet(saveAll()));
page.on('saveAll', () => quiet(saveAll()));
page.on('saveCopy', (appId) => quiet((async () => {
    if (!appId) return;
    const answer = await page.post(api() + '/copy', { app: appId, edits });
    edits = [];
    page.go('/m2/orgs/' + encodeURIComponent(params().orgId) + '/themes/' + encodeURIComponent(answer.theme));
})()));
page.on('select', (payload) => page.select(idOf(payload)));
page.on('pick', (payload) => page.select(idOf(payload)));
page.on('canvas', () => { if (page.place.query.sel) page.select(''); });
page.on('open', (payload) => { const id = idOf(payload); if (id.startsWith('app:')) page.go(appUrl(id.slice(4))); });
page.on('openApp', (id) => { if (id) page.go(appUrl(id)); });
`;

/**
 * The Theme page (S5): the theme's specimen card beside a preview of every app that uses it in the mode shown (Light,
 * Dark over the board), and the panel: the theme's colours, type and shape in the mode being changed (all modes, or
 * one, whose own value wins there), the contrast warnings, the apps that use it, and the save: the panel's Save for a
 * theme one app uses, the save bar ("Save to N apps", "Copy for one app") for a shared one. Edits stay in the page
 * until saved; the server lays them over the theme to draw the board and the warnings
 */
export function themePage(): M2Page {
    const board = partsBoardPage({
        info: INFO,
        title: `Magnetic 2: ${m2En('m2.parts.theme.title')}`,
        card: cardTemplate(),
        panel: PANEL,
        over: OVER,
        hearing: HEARING,
        keys: ['over', 'body'],
        sample: SAMPLE,
        label: m2En('m2.parts.theme.board'),
        fields: [
            field('name', 'string', ''),
            field('revision', 'number', 0),
            field('show', 'string', 'light'),
            field('edit', 'string', 'all'),
            field('uses', 'number', 0),
            field('usesOne', 'boolean', false),
            field('usesMany', 'boolean', true),
            field('notShared', 'boolean', true),
            field('canEdit', 'boolean', false),
            field('noEdit', 'boolean', true),
            field('colors', 'array', []),
            field('moreColors', 'array', []),
            field('type', 'array', []),
            field('warnings', 'array', []),
            field('noWarnings', 'boolean', true),
            field('apps', 'array', []),
            field('noApps', 'boolean', true),
            field('hasApps', 'boolean', false),
            field('pending', 'number', 0),
            field('noPending', 'boolean', true),
            field('noSingle', 'boolean', true),
            saveBarField()
        ]
    });
    return { spec: board.spec, hearing: board.hearing, script: m2PageScript(INFO.name, SCRIPT) };
}
