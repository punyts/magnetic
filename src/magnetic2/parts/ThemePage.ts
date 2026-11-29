import type { Hearing } from '../../http/raised.js';
import { field, FLAT_PANELS, narrow, wide } from '../board/pages.js';
import { choice, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { partsBoardPage } from './board.js';
import { box, chip, drawing, flow, GROTESK, lookProps, MONO, say, show, SPACER } from './look.js';
import type { Look } from './look.js';
import { SPACINGS, THEME_ROWS, WARNING_SURFACES, WARNING_TEXTS } from './themeData.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.theme;
const D = `$.data.${INFO.level}`;

/** The artboard's colours (docs/design/boards/S5-Theme.dc.html) */
const MUTED = '#a3a5b4';
const ROW_FILL = '#1b1c22';
const CARD_FILL = '#1f2128';
const EDGE = '#30333d';
const TEAL_FILL = '#17302d';
const TEAL_TEXT = '#7fd6cc';
const TEAL_SOFT = '#a8d9d3';
const VIOLET = '#7c66f2';
const PICKED = '#2e2a4f';
/** The width of a space in Inter at 12, 13 and 14 px: the gap between the words of a sentence made of parts */
const SPACE = { 12: 3.36, 13: 3.64, 14: 3.92 } as const;

const words = (key: string, look: Look, extra: Json = {}): Json => say(m2En(key), look, extra);

/** One of Light and Dark: bold on the picked fill when it is the mode shown, muted when not */
function modeItem(key: string, id: string, on: string, off: string): Json {
    return box(
        { fill: 'transparent', radius: 6, padding: '4px 12px', selected: PICKED },
        flow('row', 0, { lit: words(key, { size: 12, weight: 600 }, { '<-hidden': off }), dim: words(key, { size: 12, color: MUTED }, { '<-hidden': on }) }),
        { interactive: true, '<-selected': on, '@id': id }
    );
}

/** The mode the board shows the theme in (artboard: over the specimen) */
const TOGGLE: Json = box(
    { fill: CARD_FILL, border: EDGE, radius: 8, padding: '3px' },
    flow('row', 2, { light: modeItem('m2.parts.theme.light', 'showLight', `${D}.showLight`, `${D}.showDark`), dark: modeItem('m2.parts.theme.dark', 'showDark', `${D}.showDark`, `${D}.showLight`) }),
    { placement: { x: wide('16px', '48px'), y: wide('16px', '244px') } }
);

/** The specimen's inner width: 264 less its 1.5px border and 16px padding each side */
const SPEC_INNER = 229;

/** The theme's specimen: its name, four swatches, its fonts and its shape, in the theme's own colours */
const SPECIMEN: Json = box(
    { fill: TEAL_FILL, border: '#4cc2b5', borderWidth: 1.5, radius: 14, padding: '16px' },
    flow('column', 12, {
        head: flow('row', 0, { name: show(`${D}.words`, { size: 18, weight: 700, family: GROTESK }), gap: SPACER, kind: words('m2.parts.theme.kind', { size: 12, color: TEAL_TEXT }) }, { align: 'center' }),
        swatches: drawing(
            SPEC_INNER,
            36,
            m2En('m2.parts.theme.swatches'),
            Object.fromEntries(
                ['c1', 'c2', 'c3', 'c4'].map((swatch, index) => {
                    const width = (SPEC_INNER - 18) / 4;
                    return [swatch, { component: 'rect', x: index * (width + 6), y: 0, width, height: 36, radius: 6, '<-fill': `${D}.spec.${swatch}` }];
                })
            )
        ),
        type: flow('row', 5, { sample: words('m2.parts.theme.sample', { size: 22, family: GROTESK, leading: '1.2727' }), fonts: show(`${D}.spec.fonts`, { size: 14, color: TEAL_SOFT, leading: '1.6429' }) }, { align: 'end' }),
        shape: flow('row', SPACE[12], {
            corners: words('m2.parts.theme.corners', { size: 12, color: TEAL_SOFT }),
            radius: show(`${D}.spec.corners`, { size: 12, color: TEAL_SOFT }),
            spacing: words('m2.parts.theme.spacing', { size: 12, color: TEAL_SOFT }),
            density: choice(`${D}.spec`, 'spacing', Object.fromEntries(SPACINGS.map((code) => [code, m2En(`m2.parts.theme.${code}`)])), lookProps({ size: 12, color: TEAL_SOFT }))
        })
    }),
    { placement: { x: wide('16px', '48px'), y: wide('60px', '296px'), width: '264px', height: '192px' } }
);

/** The preview's size: the app card's inner width, and what its 176px leave under the head */
const PREVIEW_W = 314;
const PREVIEW_H = 130.27;

/** An app's screen in miniature in the theme's colours (artboard S5): its surface, a header, three cards with a bar each */
function preview(): Json {
    const cardW = (PREVIEW_W - 20 - 16) / 3;
    const cardH = PREVIEW_H - 22 - 20;
    const cards = Object.fromEntries(
        [0, 1, 2].flatMap((index) => {
            const x = 10 + index * (cardW + 8);
            return [
                [`card${index + 1}`, { component: 'rect', x: x + 0.5, y: 32.5, width: cardW - 1, height: cardH - 1, radius: 5.5, strokeWidth: 1, '<-fill': '$row.preview.raised', '<-stroke': '$row.preview.border' }],
                [`bar${index + 1}`, { component: 'rect', x: x + 7, y: 32 + cardH - 13, width: (cardW - 14) * [0.4, 0.55, 0.7][index]!, height: 6, radius: 3, '<-fill': `$row.preview.bar${index + 1}` }]
            ];
        })
    );
    return {
        component: 'drawGroup',
        x: 0,
        '<-y': '$row.top',
        children: {
            surface: { component: 'rect', x: 0, y: 0, width: PREVIEW_W, height: PREVIEW_H, radius: 8, '<-fill': '$row.preview.surface' },
            header: { component: 'path', d: `M0 22 V8 A8 8 0 0 1 8 0 H${PREVIEW_W - 8} A8 8 0 0 1 ${PREVIEW_W} 8 V22 Z`, '<-fill': '$row.preview.header' },
            ...cards
        }
    };
}

/** Where the previews sit on the board: inside each app card, past its 1px border, 10px padding and head */
const PREVIEW_X = 452;

/**
 * The previews of the app cards, one drawing over the cards' preview places with a copy for each card (`top` is the
 * card's preview's top in the board's pixels). A drawing inside a list row does not get its `$row` links, so the
 * previews are drawn here, over the list, the way the lines are, and let a press through to the card under them
 */
const PREVIEWS: Json = drawing(
    PREVIEW_W,
    844,
    m2En('m2.parts.theme.preview'),
    { previews: { component: 'drawRepeat', '<-records': `${D}.appCards`, row: preview() } },
    { viewBox: { x: 0, y: 0, width: PREVIEW_W, height: 844 }, passThrough: true, placement: { x: wide('-9999px', `${PREVIEW_X}px`), y: '0px', width: `${PREVIEW_W}px` } }
);

/** The apps that use the theme, a card each with its preview, 208px apart from the board's top */
const APPS: Json = {
    component: 'list',
    key: 'id',
    fit: true,
    theme: { recordlist: { row: '208px' }, space: { inset: { md: '0px' } } },
    placement: { x: wide('-9999px', '440px'), y: '32px', width: '336px', height: 'calc(100% - 32px)' },
    '<-items': `${D}.appCards`,
    row: flow('column', 0, {
        card: box(
            { fill: CARD_FILL, border: EDGE, radius: 12, padding: '10px', selected: '#221f3a', selectedBorder: VIOLET },
            flow('column', 8, {
                head: flow('row', 0, { title: show('$row.title', { size: 13, weight: 700 }), gap: SPACER, modes: show('$row.modes', { size: 12, color: MUTED }) }),
                preview: { component: 'panel', padding: 'none', layout: { type: 'column', gap: 'none' }, placement: { height: `${PREVIEW_H}px` }, children: {} }
            }),
            { interactive: true, '<-selected': '$row.selected', '@id': 'appCard', placement: { height: '176px' } }
        )
    })
};

/** The dashed lines from the specimen to each app card, drawn over the board's x 304 to 448 */
const WIRES: Json = drawing(
    144,
    844,
    m2En('m2.parts.theme.lines'),
    {
        wires: {
            component: 'drawRepeat',
            '<-records': `${D}.wires`,
            row: { component: 'polyline', '<-points': '$row.points', fill: 'transparent', stroke: '#4cc2b5', strokeWidth: 2, dash: [6, 6], cap: 'round', join: 'round' }
        },
        arrows: { component: 'drawRepeat', '<-records': `${D}.arrows`, row: { component: 'polygon', '<-points': '$row.points', fill: '#4cc2b5', strokeWidth: 0 } }
    },
    { viewBox: { x: 304, y: 0, width: 144, height: 844 }, placement: { x: wide('-9999px', '304px'), y: '0px', width: '144px' } }
);

/** A row of the panel: pressed, it opens the editor under the rows for its token */
function tokenRow(code: string, label: Json, value: Json, height: string, swatch?: Json): Json {
    const id = `row${code.charAt(0).toUpperCase()}${code.slice(1)}`;
    return box(
        { fill: ROW_FILL, radius: 8, padding: '0px', selected: '#221f3a' },
        { component: 'panel', padding: 'none', layout: { type: 'adhoc' }, placement: { height }, children: { ...(swatch !== undefined && { swatch }), label, value } },
        { interactive: true, '<-selected': `${D}.rows.${code}.editing`, '@id': id }
    );
}

const rowWord = (code: string): string => m2En(`m2.parts.theme.row.${code}`);

/** A colour's row: a swatch, its name, its hex value */
function colorRow(code: string): Json {
    const swatch = drawing(22, 22, rowWord(code), { swatch: { component: 'rect', x: 0.5, y: 0.5, width: 21, height: 21, radius: 4.5, stroke: '#3a3d49', strokeWidth: 1, '<-fill': `${D}.rows.${code}.paint` } }, { placement: { x: '12px', y: '8px', width: '22px' } });
    return tokenRow(code, say(rowWord(code), { size: 14 }, { placement: { x: '44px', center: 'y' } }), show(`${D}.rows.${code}.value`, { size: 12, color: MUTED, family: MONO }, { placement: { right: '12px', center: 'y' } }), '38px', swatch);
}

/** A type or shape row: its name and its value at the right */
function typeRow(code: string): Json {
    return tokenRow(code, say(rowWord(code), { size: 14 }, { placement: { x: '12px', center: 'y' } }), show(`${D}.rows.${code}.value`, { size: 12, color: MUTED }, { placement: { right: '12px', center: 'y' } }), '36.94px');
}

const COLOR_ROWS = THEME_ROWS.filter((row) => row.color).map((row) => row.code);
const TYPE_ROWS = THEME_ROWS.filter((row) => !row.color).map((row) => row.code);

/** The contrast warning: the first pair under 4.5 to 1, as a sentence of its mode, its words and its ratio */
const WARN: Look = { size: 13, color: '#f2d58a', leading: '1.1815' };
const WARNING: Json = box(
    { fill: '#2a2414', radius: 10, padding: '13.82px 14px' },
    flow(
        'row',
        SPACE[13],
        {
            mode: choice(`${D}.warning`, 'mode', { light: m2En('m2.parts.theme.lightMode'), dark: m2En('m2.parts.theme.darkMode') }, lookProps(WARN)),
            text: choice(`${D}.warning`, 'text', Object.fromEntries(WARNING_TEXTS.map((code) => [code, m2En(`m2.parts.theme.text.${code}`)])), lookProps(WARN)),
            on: words('m2.parts.theme.on', WARN),
            surface: choice(`${D}.warning`, 'surface', Object.fromEntries(WARNING_SURFACES.map((code) => [code, m2En(`m2.parts.theme.tone.${code}`)])), lookProps(WARN)),
            is: words('m2.parts.theme.is', WARN),
            ratio: show(`${D}.warning.ratio`, WARN),
            toOne: words('m2.parts.theme.toOne', WARN),
            needs: words('m2.parts.theme.needs', WARN)
        },
        { wrap: true }
    ),
    { '<-hidden': `${D}.noWarning` }
);

/** The editor of the row pressed: the modes it changes, and its value */
const EDITOR: Json = flow(
    'column',
    8,
    {
        head: flow('row', SPACE[14], {
            change: words('m2.parts.theme.change', { size: 14, weight: 600 }),
            row: choice(D, 'row', Object.fromEntries(THEME_ROWS.map((row) => [row.code, rowWord(row.code)])), lookProps({ size: 14, weight: 600 }))
        }),
        mode: {
            component: 'segmented',
            size: 'sm',
            _label: m2En('m2.parts.theme.editFor'),
            options: { all: { _label: m2En('m2.parts.theme.allModes') }, light: { _label: m2En('m2.parts.theme.light') }, dark: { _label: m2En('m2.parts.theme.dark') } },
            '<-value': `${D}.edit`,
            '<-disabled': `${D}.noEdit`,
            '@id': 'editMode'
        },
        color: { component: 'colorField', size: 'sm', _label: m2En('m2.parts.theme.value'), '<-value': `${D}.editValue`, '<-disabled': `${D}.noEdit`, '@id': 'tokenColor', ...{ '<-hidden': `${D}.rowNotColor` } },
        text: { component: 'textField', size: 'sm', _label: m2En('m2.parts.theme.value'), '<-value': `${D}.editValue`, '<-disabled': `${D}.noEdit`, '@id': 'tokenText', ...{ '<-hidden': `${D}.rowNotText` } }
    },
    { '<-hidden': `${D}.noRow` }
);

/** Two parts side by side, each half of the row less 8 px between them */
const grid2 = (children: Json): Json => ({ component: 'panel', padding: 'none', theme: { ...FLAT_PANELS, space: { gap: { md: '8px' } } }, layout: { type: 'grid', cols: 2, gap: 'md' }, children });

/** The panel's foot: the two buttons, with room under them on a phone for the agent bar that floats over the page's foot */
const footRow = (children: Json): Json => ({ ...grid2(children), padding: 'md', theme: { panel: { border: { width: '0px' }, padding: `0px 0px ${narrow('88px', '0px')} 0px` }, space: { gap: { md: '8px' } } } });

/** A button of the panel's foot: 44px, the words in the middle */
function footButton(id: string, look: { fill: string; border?: string }, inner: Json, hidden: string): Json {
    return box(
        { fill: look.fill, ...(look.border !== undefined && { border: look.border }), radius: 10, padding: '0px' },
        flow('row', SPACE[14], { before: SPACER, ...inner, after: SPACER }, { align: 'center', placement: { height: look.border === undefined ? '44px' : '42px' } }),
        { interactive: true, '@id': id, '<-hidden': hidden }
    );
}

/** The chip's theme with its words a space apart */
const chipTheme = (fill: string, gap: number): Json => ({ ...(chip({}, fill)['theme'] as Json), space: { gap: { md: `${gap}px` } } });

const SOLID: Look = { size: 14, weight: 600, color: '#ffffff' };

const PANEL: Json = {
    head: flow(
        'column',
        4,
        {
            kicker: words('m2.parts.theme.kind', { size: 12, color: MUTED, caps: true }),
            title: show(`${D}.words`, { size: 26, weight: 600, family: GROTESK }, { element: 'h2' }),
            shared: {
                ...chip(
                    {
                        shared: words('m2.parts.shared', { size: 12, weight: 600, color: TEAL_TEXT }),
                        count: show(`${D}.usesCount`, { size: 12, weight: 600, color: TEAL_TEXT }),
                        apps: countWord(D, 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), lookProps({ size: 12, weight: 600, color: TEAL_TEXT }))
                    },
                    TEAL_FILL
                ),
                theme: chipTheme(TEAL_FILL, SPACE[12]),
                ...{ '<-hidden': `${D}.notShared` }
            }
        },
        { align: 'start' }
    ),
    readOnly: words('m2.parts.readOnly', { size: 13, color: MUTED }, { '<-hidden': `${D}.canEdit` }),
    colors: flow('column', 6, { heading: words('m2.parts.theme.colors', { size: 14, weight: 600 }), ...Object.fromEntries(COLOR_ROWS.map((code) => [code, colorRow(code)])) }),
    type: flow('column', 6, { heading: words('m2.parts.theme.type', { size: 14, weight: 600 }), ...Object.fromEntries(TYPE_ROWS.map((code) => [code, typeRow(code)])) }),
    editor: EDITOR,
    warning: WARNING,
    pending: flow(
        'row',
        SPACE[13],
        {
            count: show(`${D}.pending`, { size: 13 }),
            words: words('m2.parts.pending', { size: 13 }),
            gap: SPACER,
            discard: { component: 'button', size: 'sm', variant: 'ghost', _title: m2En('m2.parts.discard'), '@id': 'discard' }
        },
        { align: 'center', ...{ '<-hidden': `${D}.noPending` } }
    ),
    spacer: SPACER,
    foot: footRow({
        all: footButton(
            'saveAll',
            { fill: VIOLET },
            { saveTo: words('m2.parts.theme.saveTo', SOLID), count: show(`${D}.usesCount`, SOLID), apps: countWord(D, 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), lookProps(SOLID)) },
            `${D}.noSaveAll`
        ),
        save: footButton('save', { fill: VIOLET }, { save: words('m2.parts.save', SOLID) }, `${D}.noSingle`),
        copy: footButton('saveCopy', { fill: 'transparent', border: EDGE }, { copy: words('m2.parts.theme.copyOne', { size: 14, weight: 500 }) }, `${D}.noCopy`)
    })
};

const HEARING: Hearing = {
    'showLight.press': { name: 'show', send: 'light' },
    'showDark.press': { name: 'show', send: 'dark' },
    'appCard.press': { name: 'pickApp', from: 'row.id' },
    ...Object.fromEntries(THEME_ROWS.map((row) => [`row${row.code.charAt(0).toUpperCase()}${row.code.slice(1)}.press`, { name: 'row', send: row.code }])),
    'editMode.change': { name: 'editMode' },
    'tokenColor.change': { name: 'token' },
    'tokenText.change': { name: 'token' },
    'discard.press': { name: 'discard' },
    'save.press': { name: 'saveAll' },
    'saveAll.press': { name: 'saveAll' },
    'saveCopy.press': { name: 'saveCopy' }
};

/** The first warning's fields, none shown */
const WARNING_DEFAULT: Json = {
    ratio: '',
    modeNot_light: true,
    modeNot_dark: true,
    ...Object.fromEntries(WARNING_TEXTS.map((code) => [`textNot_${code}`, true])),
    ...Object.fromEntries(WARNING_SURFACES.map((code) => [`surfaceNot_${code}`, true]))
};
const ROW_SAMPLE = { value: '#1d4e89', paint: '#1d4e89', editing: false };
const SAMPLE: Json = {
    title: 'harbor',
    name: 'harbor',
    words: 'Harbor',
    revision: 1,
    show: 'light',
    showLight: true,
    showDark: false,
    edit: 'all',
    uses: 3,
    usesCount: '3',
    usesOne: false,
    usesMany: true,
    notShared: false,
    canEdit: true,
    noEdit: false,
    spec: { c1: '#1d4e89', c2: '#4cc2b5', c3: '#f2c14e', c4: '#f4f1ea', fonts: 'Space Grotesk · Inter', corners: '10', spacingNot_compact: true, spacingNot_normal: false, spacingNot_roomy: true },
    appCards: [],
    wires: [],
    arrows: [],
    rows: Object.fromEntries(THEME_ROWS.map((row) => [row.code, ROW_SAMPLE])),
    row: '',
    noRow: true,
    rowNotColor: true,
    rowNotText: true,
    editToken: '',
    editValue: '',
    warning: WARNING_DEFAULT,
    noWarning: true,
    copyFor: '',
    pending: 0,
    noPending: true,
    noSingle: true,
    noSaveAll: false,
    noCopy: false
};

const SCRIPT = String.raw`const D = page.data;
/** Edits not saved yet: the last value of each token for each mode */
let edits = [];
let loadedFor = '';
let shown = { show: 'light', edit: 'all', row: '' };
let record = { revision: 0, uses: 0, editToken: '', copyFor: '', words: '' };
/** Each load's number: an answer to an older one is dropped, so a save is not undone by a view asked before it */
let asked = 0;
const valueOf = (payload) => (payload !== null && typeof payload === 'object' && 'value' in payload ? payload.value : payload);
const params = () => page.place.params;
const api = () => '/m2/api/parts/' + encodeURIComponent(params().orgId) + '/themes/' + encodeURIComponent(params().theme);
function write(next) {
    record = next;
    for (const [key, value] of Object.entries(next)) page.write(D + '.' + key, value);
    page.focus([], String(next.words || ''));
}
async function load() {
    const mine = ++asked;
    const sel = page.place.query.sel || '';
    const answer = edits.length === 0
        ? await page.get(api() + '?show=' + encodeURIComponent(shown.show) + '&edit=' + encodeURIComponent(shown.edit) + '&row=' + encodeURIComponent(shown.row) + '&sel=' + encodeURIComponent(sel))
        : await page.post(api() + '/view', { show: shown.show, edit: shown.edit, row: shown.row, sel, edits });
    if (mine === asked) write(answer.record);
}
const quiet = (promise) => promise.catch(() => undefined);
page.on('route', (place) => {
    const key = place.params.orgId + '/' + place.params.theme;
    if (key !== loadedFor) {
        loadedFor = key;
        edits = [];
        shown = { show: 'light', edit: 'all', row: '' };
    }
    quiet(load());
});
page.on('show', (mode) => { shown = { ...shown, show: String(mode || 'light') }; quiet(load()); });
page.on('row', (code) => { shown = { ...shown, row: shown.row === code ? '' : String(code || '') }; quiet(load()); });
page.on('editMode', (payload) => { shown = { ...shown, edit: String(valueOf(payload) || 'all') }; quiet(load()); });
page.on('token', (payload) => {
    const value = valueOf(payload);
    if (!record.editToken || value === undefined || value === null || value === '') return;
    edits = edits.filter((each) => !(each.token === record.editToken && each.mode === shown.edit)).concat([{ token: record.editToken, mode: shown.edit, value }]).slice(-20);
    quiet(load());
});
page.on('discard', () => { edits = []; quiet(load()); });
page.on('saveAll', () => quiet((async () => {
    if (edits.length === 0) return;
    const mine = ++asked;
    const answer = await page.post(api(), { revision: record.revision, uses: record.uses, edits, show: shown.show, edit: shown.edit, row: shown.row, sel: page.place.query.sel || '' });
    edits = [];
    if (mine === asked) write(answer.record);
})()));
page.on('saveCopy', () => quiet((async () => {
    if (!record.copyFor) return;
    ++asked;
    const answer = await page.post(api() + '/copy', { app: record.copyFor, edits });
    edits = [];
    page.go('/m2/orgs/' + encodeURIComponent(params().orgId) + '/themes/' + encodeURIComponent(answer.theme));
})()));
page.on('pickApp', (id) => { if (id) page.select('app:' + id); });
page.on('canvas', () => { if (page.place.query.sel) page.select(''); });
`;

/**
 * The Theme page (S5): the theme's specimen in the mode shown (Light, Dark over it), dashed lines to a card of every
 * app that uses it with a preview in the theme's colours, and the panel: the theme's colours, type and corners (a row
 * pressed opens its editor, for all modes or one, whose own value wins there), the first contrast warning, and the
 * save: "Save to N apps" for every app that uses it, or "Copy for one app" (the app card picked, else the first).
 * Edits stay in the page until saved; the server lays them over the theme to draw the board and the warning
 */
export function themePage(): M2Page {
    const board = partsBoardPage({
        info: INFO,
        title: `Magnetic 2: ${m2En('m2.parts.theme.title')}`,
        board: { wires: WIRES, toggle: TOGGLE, specimen: SPECIMEN, apps: APPS, previews: PREVIEWS },
        panel: PANEL,
        phoneY: '276px',
        hearing: HEARING,
        keys: ['toggle', 'specimen', 'apps'],
        sample: SAMPLE,
        label: m2En('m2.parts.theme.board'),
        fields: [
            field('name', 'string', ''),
            field('words', 'string', ''),
            field('revision', 'number', 0),
            field('show', 'string', 'light'),
            field('showLight', 'boolean', true),
            field('showDark', 'boolean', false),
            field('edit', 'string', 'all'),
            field('uses', 'number', 0),
            field('usesCount', 'string', '0'),
            field('usesOne', 'boolean', false),
            field('usesMany', 'boolean', true),
            field('notShared', 'boolean', true),
            field('canEdit', 'boolean', false),
            field('noEdit', 'boolean', true),
            field('spec', 'object', SAMPLE['spec'] as Json),
            field('appCards', 'array', []),
            field('wires', 'array', []),
            field('arrows', 'array', []),
            field('rows', 'object', SAMPLE['rows'] as Json),
            field('row', 'string', ''),
            field('noRow', 'boolean', true),
            field('rowNotColor', 'boolean', true),
            field('rowNotText', 'boolean', true),
            ...THEME_ROWS.map((row) => field(`rowNot_${row.code}`, 'boolean', true)),
            field('editToken', 'string', ''),
            field('editValue', 'string', ''),
            field('colors', 'array', []),
            field('moreColors', 'array', []),
            field('type', 'array', []),
            field('warnings', 'array', []),
            field('noWarnings', 'boolean', true),
            field('warning', 'object', WARNING_DEFAULT),
            field('noWarning', 'boolean', true),
            field('apps', 'array', []),
            field('noApps', 'boolean', true),
            field('hasApps', 'boolean', false),
            field('copyFor', 'string', ''),
            field('pending', 'number', 0),
            field('noPending', 'boolean', true),
            field('noSingle', 'boolean', true),
            field('noSaveAll', 'boolean', true),
            field('noCopy', 'boolean', true),
            field('save', 'object', {})
        ]
    });
    return { spec: board.spec, hearing: board.hearing, script: m2PageScript(INFO.name, SCRIPT) };
}
