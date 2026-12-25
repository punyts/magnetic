import { backPress, backRules, hearingIds, textsOf } from './common.mjs';

/** The app name of the Theme view's page, in every workspace that has it */
export const THEME_APP = 'magnetic-theme';
const T = '$.data.theme';
/** What the page script hears of the Theme view: nothing; Back is the page's output `goBack` (6o) */
export const THEME_HEARING = {};
const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;

/**
 * The layers, in the toolbar's order (stateui-components' `THEME_LAYERS`): each one's name, the kind of part it holds,
 * its icon, how many cards a row holds, and its card's drawing height
 */
const LAYERS = [
    { name: 'themes', kind: 'theme', icon: 'palette', columns: 2, height: 260 },
    { name: 'palettes', kind: 'palette', icon: 'droplet', columns: 3, height: 214 },
    { name: 'typography', kind: 'typography', icon: 'baseline', columns: 3, height: 180 },
    { name: 'shapes', kind: 'shape', icon: 'square', columns: 3, height: 156 },
    { name: 'elevation', kind: 'elevation', icon: 'stack-2', columns: 3, height: 230 },
    { name: 'spacing', kind: 'spacing', icon: 'spacing-horizontal', columns: 3, height: 180 },
    { name: 'motion', kind: 'motion', icon: 'activity', columns: 3, height: 204 },
    { name: 'materials', kind: 'material', icon: 'box', columns: 3, height: 180 },
    { name: 'diagrams', kind: 'diagram', icon: 'git-branch', columns: 3, height: 168 },
    // A presentation is no values to draw: its card says the look properties it sets
    { name: 'presentations', kind: 'presentation', icon: 'adjustments-horizontal', columns: 3, height: 96 }
];
/** The colour roles a palette card shows with their soft and on colours, in order (stateui-components' `THEME_LAYER_ROLES`) */
const ROLES = ['accent', 'secondary', 'tertiary', 'neutral', 'success', 'info', 'warning', 'danger'];
/** How many plain colours (surfaces, text, borders, focus, backdrop) and data colours a palette card shows (`THEME_LAYER_PLAIN`, `THEME_LAYER_DATA`) */
const PLAIN = 12;
const DATA = 8;
/** Where the view opens: the cards' grid at half size, right of the Layers rail */
const HOME_VIEW = { x: 112, y: 96, zoom: 0.5 };
/** The Layers rail: a thin column of icon buttons in the page's corner, like the Screens board's tools */
const LAYERS_PLACEMENT = { x: '24px', y: '96px', width: '56px', z: 2 };

/** The edit panel of a theme's part: at the page's right edge */
const PANEL_PLACEMENT = { x: 'calc(100% - 344px)', y: '96px', width: '320px', z: 2 };

/** The words the layers compute reads, each a hidden text of the page (`thW_<word>`), so the page's locale translates them */
const WORDS = {
    ...Object.fromEntries(LAYERS.map((layer) => [`title_${layer.name}`, `views.layer.${layer.name}`])),
    usedBy: 'views.layerUsedBy',
    names: 'views.layerNames',
    namedBy: 'views.layerNamedBy',
    ownValues: 'views.layerOwnValues',
    unused: 'views.layerUnused',
    themeSets: 'views.layerThemeSets',
    thisApp: 'views.layerThisApp'
};
const wordsOf = (names) => Object.fromEntries(names.map((word) => [word, `#thW_${word}._text`]));
const wordInputs = wordsOf(['usedBy', 'names', 'namedBy', 'ownValues', ...LAYERS.map((layer) => `title_${layer.name}`)]);
const drillWords = wordsOf(['usedBy', 'unused', 'ownValues', 'themeSets', 'thisApp', ...LAYERS.map((layer) => `title_${layer.name}`)]);
/** The layers of a theme's parts: every layer but the themes */
const PART_LAYERS = LAYERS.filter((layer) => layer.kind !== 'theme');

/**
 * The Theme view's logic (docs/design/editor-all-stateui.md, 5a): the page reads the workspace's themes and facets
 * (`themeRead`, from the app and a stamp) and makes each layer's cards from them in the browser (`themeLayers`). A layer
 * chosen shows its cards alone and marks its button. A theme opened (its card's Open, or Statenet's card) shows the drill
 * (`themeDrill`): a card for each of its parts, drawn from its own values; a part's Change opens the edit panel, whose
 * facet chosen is written at the theme's revision (`themeFacetWrite`), and the view is read again once it is
 */
const THEME_LOGIC = {
    ...backRules(T),
    'computes.themeRead': { inputs: { app: `${T}.app`, stale: `${T}.stale` }, run: fn('viewRead'), outputs: { request: `${T}.read.request` }, runs: 'browser' },
    'effects.themeRead': { request: `${T}.read.request`, method: 'GET', route: '/edit/{app}/views/theme', status: `${T}.read.status`, value: `${T}.read.value`, error: `${T}.read.error` },
    'computes.themeLayers': {
        inputs: { read: `${T}.read.value`, ...wordInputs },
        run: fn('themeLayers'),
        outputs: { ...Object.fromEntries(LAYERS.map((layer) => [layer.name, `${T}.layers.${layer.name}`])), titles: `${T}.layers.titles` },
        runs: 'browser'
    },
    'rules.pick': {
        when: { path: `${T}.layer` },
        do: [
            ...LAYERS.flatMap((layer) => [
                { command: 'set', target: `#lb_${layer.name}.variant`, value: `{{ ${T}.layer == '${layer.name}' ? 'soft' : 'ghost' }}` },
                { command: 'set', target: `#ll_${layer.name}.hidden`, value: `{{ ${T}.layer != '${layer.name}' }}` }
            ]),
            { command: 'set', target: '#ll_drill.hidden', value: `{{ ${T}.layer != 'drill' }}` },
            // a layer chosen lets go of the theme open
            { command: 'set', target: `${T}.chosen`, value: `{{ ${T}.layer == 'drill' ? ${T}.chosen : '' }}` },
            { command: 'set', target: `${T}.view`, value: HOME_VIEW }
        ],
        runs: 'browser'
    },
    // A theme opened shows the drill, with no part open
    'rules.drill': {
        when: { path: `${T}.chosen` },
        do: [
            { command: 'set', target: `${T}.part`, value: '' },
            { command: 'set', target: `${T}.layer`, value: `{{ ${T}.chosen == '' ? ${T}.layer : 'drill' }}` }
        ],
        runs: 'browser'
    },
    // The view shown again, or the app moved on by another writer, reads the themes again
    'rules.shown': {
        when: { path: `${T}.shown`, is: 'theme' },
        do: [{ command: 'set', target: `${T}.stale`, value: '{{ nowMs() }}' }],
        runs: 'browser'
    },
    'rules.revised': {
        when: { path: `${T}.appRevision`, if: `${T}.shown == 'theme'` },
        do: [{ command: 'set', target: `${T}.stale`, value: '{{ nowMs() }}' }],
        runs: 'browser'
    },
    // Statenet's card opens a theme
    'rules.opened': {
        when: { path: `${T}.mapSelected` },
        do: [{ command: 'set', target: `${T}.chosen`, value: `{{ ${T}.mapSelected }}` }],
        runs: 'browser'
    },
    'computes.themeDrill': {
        inputs: { read: `${T}.read.value`, chosen: `${T}.chosen`, part: `${T}.part`, ...drillWords },
        run: fn('themeDrill'),
        outputs: { title: `${T}.drill.title`, note: `${T}.drill.note`, parts: `${T}.drill.parts`, partTitle: `${T}.drill.partTitle`, options: `${T}.drill.options`, choice: `${T}.choice`, noPart: '#partPanel.hidden' },
        runs: 'browser'
    },
    'computes.themeFacetWrite': {
        inputs: { app: `${T}.app`, read: `${T}.read.value`, chosen: `${T}.chosen`, part: `${T}.part`, choice: `${T}.choice` },
        run: fn('themeFacetWrite'),
        outputs: { request: `${T}.write.request` },
        runs: 'browser'
    },
    'effects.themeFacetWrite': { request: `${T}.write.request`, method: 'POST', route: '/edit/{app}/views/theme', status: `${T}.write.status`, value: `${T}.write.value`, error: `${T}.write.error` },
    // A write answered reads the view again; a refused one says why in the panel
    'rules.written': {
        when: { path: `${T}.write.status.state` },
        do: [
            { command: 'set', target: '#refused.hidden', value: `{{ ${T}.write.status.state != 'error' }}` },
            { command: 'set', target: `${T}.stale`, value: `{{ ${T}.write.status.state == 'ready' ? nowMs() : ${T}.stale }}` }
        ],
        runs: 'browser'
    }
};

// The cards' drawings: each reads its card's record (`$row`), which `themeLayers` makes
const bound = (x, y, size, link, more = {}) => ({ component: 'drawText', x, y, fontSize: size, '<-_text': link, ...more });
const said = (x, y, size, text, more = {}) => ({ component: 'drawText', x, y, fontSize: size, _text: text, ...more });
const MUTED = { opacity: 0.7 };
const LINE = '{color.border.base}';
const INK = '{color.accent.base}';
/** The record field of each property of a shadow's ring (`<mode><level><ring><field>`, mode `e` light and `n` dark) */
const RING_FIELDS = { x: 'x', y: 'y', width: 'w', height: 'h', opacity: 'o', radius: 'r' };
/** The width the layer rows lay their cards out in; the cards of a layer share it in its columns */
const ROW_WIDTH = 1440;

/**
 * A card in a row panel that gives it its size: a repeat draws its rows at their own size, so the board's cards, which
 * a pannable board never scrolls, take a fixed width and height this way rather than from a virtual grid that scrolls
 */
function sized(node, placement) {
    return { component: 'panel', padding: 'none', passThrough: true, layout: { type: 'row' }, children: { card: { ...node, placement } } };
}

/** One mode's band of swatches: the swatches' height, and where the dark band starts */
const BAND = 92;
const DARK_AT = 14 + BAND + 6;
/** The height the swatches take: the roles' names, then the light band on the light surface, then the dark band on the dark one */
const SWATCHES_HEIGHT = DARK_AT + BAND + 4;
/**
 * A theme's colours in light and in dark, each mode's band drawn on that mode's surface with its hex codes in its text,
 * so a band reads as the mode: each role's base with its on colour over it and its soft colour under it, then the plain
 * colours, then the data colours, each row named at the right
 */
function swatches(t) {
    const swatch = (x, y, width, height, link, radius = 3) => ({ component: 'rect', x, y, width, height, radius, stroke: LINE, strokeWidth: 0.5, '<-fill': link });
    const band = (mode, top) => [
        [`${mode}band`, { component: 'rect', x: -6, y: top, width: 396, height: BAND, radius: 8, stroke: LINE, strokeWidth: 0.5, '<-fill': `$row.${mode}bg` }],
        ...ROLES.flatMap((role, index) => {
            const x = index * 48;
            const n = index + 1;
            return [
                [`${mode}b${n}`, swatch(x, top + 6, 40, 24, `$row.${mode}r${n}`, 5)],
                [`${mode}a${n}`, said(x + 6, top + 23, 11, t['views.layerSample'], { weight: 700, '<-fill': `$row.${mode}o${n}` })],
                [`${mode}f${n}`, swatch(x, top + 32, 40, 7, `$row.${mode}s${n}`, 2)],
                [`${mode}h${n}`, bound(x, top + 49, 7.5, `$row.${mode}x${n}`, { weight: 600, '<-fill': `$row.${mode}tx` })]
            ];
        }),
        ...Array.from({ length: PLAIN }, (_, index) => [`${mode}p${index + 1}`, swatch(index * 32, top + 56, 26, 14, `$row.${mode}p${index + 1}`)]),
        ...Array.from({ length: DATA }, (_, index) => [`${mode}k${index + 1}`, swatch(index * 48, top + 76, 40, 10, `$row.${mode}k${index + 1}`, 2)])
    ];
    return Object.fromEntries([
        ...ROLES.map((role, index) => [`r${index + 1}`, said(index * 48, 8, 8.5, t[`views.role.${role}`], MUTED)]),
        ...band('l', 14),
        ...band('d', DARK_AT),
        // what each row is, at the right of the bands
        ['cr', said(398, 34, 8.5, t['views.coloursRoles'], MUTED)],
        ['cp', said(398, 80, 8.5, t['views.coloursPlain'], MUTED)],
        ['ck', said(398, 98, 8.5, t['views.coloursData'], MUTED)],
        ['cl', said(398, 22, 8.5, t['views.modeLight'], { weight: 600 })],
        ['cd', said(398, DARK_AT + 8, 8.5, t['views.modeDark'], { weight: 600 })]
    ]);
}
const corners = (x, y, size) => Object.fromEntries(['rs', 'rm', 'rl'].map((radius, index) => [`q${index + 1}`, { component: 'rect', x: x + index * (size + 12), y, width: size, height: size, stroke: LINE, strokeWidth: 1.5, fill: 'transparent', '<-radius': `$row.${radius}` }]));
function specimen(t, x, top) {
    return {
        aa: { component: 'drawText', _text: t['views.layerSample'], x: 0, y: top + 24, weight: 700, '<-fontSize': '$row.display' },
        hs: { component: 'drawText', _text: t['views.layerHeading'], x, y: top + 4, weight: 600, '<-fontSize': '$row.heading' },
        bs: { component: 'drawText', _text: t['views.layerBody'], x, y: top + 24, '<-fontSize': '$row.body' }
    };
}
/** The height the shadows take: a light band, then a dark one */
const LEVEL_BAND = 80;
const LEVELS_HEIGHT = LEVEL_BAND * 2 + 6;
/**
 * The three levels of shadow in each mode, from (left, top): a box in the mode's raised surface with its rings in the
 * mode's shadow colour, on a band of the mode's surface, named in its muted text (dark often darkens the shadows)
 */
function levels(t, left, top) {
    const band = (mode, rings, y) => [
        [`${mode}lv`, { component: 'rect', x: left - 6, y, width: 330, height: LEVEL_BAND, radius: 8, stroke: LINE, strokeWidth: 0.5, '<-fill': `$row.${mode}bg` }],
        ...['Raised', 'Overlay', 'Modal'].flatMap((level, index) => {
            const at = index + 1;
            const x = left + index * 108 + 12;
            const shadow = Object.fromEntries([4, 3, 2, 1].map((ring) => [`sh${ring}`, { component: 'rect', '<-fill': `$row.${rings}${at}c`, ...Object.fromEntries(Object.entries(RING_FIELDS).map(([property, suffix]) => [`<-${property}`, `$row.${rings}${at}${ring}${suffix}`])) }]));
            return [
                [`${mode}g${at}`, { component: 'drawGroup', x, y: y + 10, children: { ...shadow, box: { component: 'rect', x: 0, y: 0, width: 72, height: 48, radius: 6, stroke: LINE, strokeWidth: 0.5, '<-fill': `$row.${mode}rs` } } }],
                [`${mode}n${at}`, said(x, y + 72, 9, t[`views.layer${level}`], { '<-fill': `$row.${mode}mu` })]
            ];
        })
    ];
    return Object.fromEntries([...band('l', 'e', top), ...band('d', 'n', top + LEVEL_BAND + 6)]);
}
/** The spacing steps as bars, with the density and steps under them, from (left, top) */
const bars = (left, top) => ({ ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((step) => [`b${step}`, { component: 'rect', x: left, y: top + (step - 1) * 13, height: 9, radius: 2, fill: INK, '<-width': `$row.sw${step}` }])), dn: bound(left, top + 94, 11, '$row.density', MUTED) });
function drawings(t) {
    const box = (width, height, x = 0, y = 0) => ({ x, y, width, height });
    return {
        // a theme: its colours and type at the left, its shadows and spacing at the right
        themes: { viewBox: box(856, 300, -6, -6), children: { ...levels(t, 522, 0), ...bars(522, LEVELS_HEIGHT + 14), ...swatches(t), ...specimen(t, 70, SWATCHES_HEIGHT + 18), ...corners(256, SWATCHES_HEIGHT + 12, 24), fl: bound(0, SWATCHES_HEIGHT + 66, 9, '$row.font', MUTED), sl: bound(70, SWATCHES_HEIGHT + 66, 9, '$row.sizes', MUTED), rl: bound(256, SWATCHES_HEIGHT + 66, 9, '$row.radii', MUTED) } },
        palettes: { viewBox: box(506, SWATCHES_HEIGHT, -6), children: swatches(t) },
        typography: { viewBox: box(320, 76), children: { ...specimen(t, 80, 26), fl: bound(0, 74, 10, '$row.font', { weight: 600 }), sl: bound(120, 74, 10, '$row.sizes', MUTED) } },
        shapes: { viewBox: box(320, 56), children: { ...corners(2, 2, 44), pill: { component: 'rect', x: 180, y: 12, width: 96, height: 28, '<-radius': '$row.rm', fill: 'transparent', stroke: LINE, strokeWidth: 1.5 }, rl: bound(180, 54, 10, '$row.radii', MUTED) } },
        elevation: { viewBox: box(336, LEVELS_HEIGHT, -6), children: levels(t, 0, 0) },
        spacing: { viewBox: box(320, 96), children: bars(0, 0) },
        motion: {
            viewBox: box(320, 84),
            children: {
                frame: { component: 'rect', x: 8, y: 8, width: 104, height: 64, fill: 'transparent', stroke: LINE, strokeWidth: 1 },
                curve: { component: 'path', fill: 'transparent', stroke: INK, strokeWidth: 2.5, '<-d': '$row.curve' },
                ...Object.fromEntries([['bf', 'mf', 12, 0.5], ['bb', 'mb', 30, 0.75], ['bs', 'ms', 48, 1]].map(([key, link, y, opacity]) => [key, { component: 'rect', x: 130, y, height: 10, radius: 3, fill: INK, opacity, '<-width': `$row.${link}` }])),
                dt: bound(130, 76, 10, '$row.dtext', MUTED)
            }
        },
        materials: {
            viewBox: box(320, 76),
            children: Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap((index) => {
                const x = (index - 1) * 54 + 22;
                return [[`m${index}`, { component: 'circle', cx: x, cy: 22, r: 20, stroke: LINE, strokeWidth: 1, '<-fill': `$row.m${index}` }], [`n${index}`, bound(x, 62, 9, `$row.mn${index}`, { anchor: 'middle', ...MUTED })]];
            }))
        },
        diagrams: {
            viewBox: box(320, 64),
            children: {
                step: { component: 'rect', x: 4, y: 8, width: 90, height: 48, radius: 6, strokeWidth: 2, '<-fill': '$row.f1', '<-stroke': '$row.k1' },
                decision: { component: 'polygon', points: [[160, 4], [204, 32], [160, 60], [116, 32]], strokeWidth: 2, '<-fill': '$row.f2', '<-stroke': '$row.k2' },
                event: { component: 'circle', cx: 262, cy: 32, r: 26, strokeWidth: 2, '<-fill': '$row.f3', '<-stroke': '$row.k3' }
            }
        }
    };
}
/** A theme card's action: opens that theme */
let openAction;
/** A part card's action: opens the edit panel on that part */
let editAction;
/**
 * One card of a layer: its title with its action (a theme's Open, a part's Change, or none), its drawing, the shadows'
 * values on elevation, and its note
 */
function card(layer, drawn, action) {
    return {
        component: 'card',
        padding: 'md',
        // Raised, so each card stands on the board as its own shape
        elevation: 'raised',
        layout: { type: 'column', gap: 'sm' },
        children: {
            head: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    label: { component: 'text', textRole: 'label', placement: { grow: 1 }, '<-_text': '$row.label' },
                    ...(action !== undefined && { act: { component: 'button', size: 'sm', variant: 'ghost', tone: 'neutral', icon: action.icon, _title: action.title, on: { press: [action.press] } } })
                }
            },
            ...(drawn[layer.name] !== undefined && { visual: { component: 'drawing', fit: 'width', ...drawn[layer.name] } }),
            ...(layer.name === 'presentations' && { sets: { component: 'text', textRole: 'caption', truncate: 5, '<-_text': '$row.ptext' } }),
            ...(layer.name === 'elevation' && { values: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.stext' } }),
            note: { component: 'text', textRole: 'caption', muted: true, truncate: 2, '<-_text': '$row.note' },
            ...(layer.name === 'themes' && { used: { component: 'text', textRole: 'caption', muted: true, truncate: 1, '<-_text': '$row.used' } })
        }
    };
}

/**
 * The Theme view as a page of Magnetic's (docs/design/editor-all-stateui.md, 5a), a board like the screens board: a
 * canvas that pans and zooms, holding one layer's cards at a time, and the Layers card over it, which chooses the layer.
 * The layers are the workspace's themes and each kind of facet: palettes, typography, shapes, elevation, spacing,
 * motion, materials, diagram styles and presentations (the look properties a theme sets), the workspace's own and the
 * theme org's. Each card draws its values: a theme's
 * colours, type and corners, a palette's roles, a shadow's rings, an easing's curve.
 *
 * The page reads through its own logic (`THEME_LOGIC`). The editor hands it `app`, `appName`, `appRevision`, the
 * view `shown`, `noBack` and `mapSelected` (the theme Statenet opens) through its embeddedApp's inputs, keeps
 * `chosen` and `goBack` (Back pressed) through its outputs. Its data holds `layer` (the one shown), `chosen`, `view` (linked to the canvas), `stale`, the read's
 * holder `read`, and `layers`, each layer's cards and `titles`, each layer's title with its count.
 *
 * Its source: the editor splits it with what it binds into it (pages.mjs).
 */
export const THEME_SOURCE = {
    records: [{ path: T, model: THEME_APP }],
    name: THEME_APP,
    title: 'Theme',
    themed: true,
    required: hearingIds(THEME_HEARING),
    logic: THEME_LOGIC,
    sample: {
        [T]: {
            layers: {
                themes: {
                    p_shop: { id: 'p_shop', name: 'shop', label: 'shop', note: 'Shares nord palette', inApp: true, library: false, font: 'Inter', display: 36, heading: 20, body: 16, sizes: '36 · 20 · 16 · 12 px', rs: 4, rm: 8, rl: 12, radii: '4 · 8 · 12 px' }
                },
                titles: { themes: 'Themes · 1' }
            }
        }
    },
    models: {
        [THEME_APP]: [
            field('app', 'string', ''),
            field('appName', 'string', ''),
            field('appRevision', 'number', 0),
            field('stale', 'number', 0),
            field('shown', 'string', ''),
            field('mapSelected', 'string', ''),
            field('chosen', 'string', ''),
            field('layer', 'string', 'themes'),
            field('view', 'object', HOME_VIEW),
            field('read', 'object', {}),
            // every layer's key is there from the start: the grids and the buttons link them
            field('layers', 'object', { ...Object.fromEntries(LAYERS.map((layer) => [layer.name, {}])), titles: Object.fromEntries(LAYERS.map((layer) => [layer.name, ''])) }),
            field('part', 'string', ''),
            field('choice', 'string', ''),
            // every part's key is there from the start: the drill's grids link them
            field('drill', 'object', { title: '', note: '', parts: Object.fromEntries(PART_LAYERS.map((layer) => [layer.name, {}])), partTitle: '', options: {} }),
            field('write', 'object', { error: { reason: '' } }),
            field('noBack', 'boolean', true),
            field('backPressed', 'boolean', false),
            field('goBack', 'number', 0)
        ]
    },
    definition: () => {
        const t = textsOf('en');
        const drawn = drawings(t);
        openAction = { icon: 'arrow-right', title: t['views.openTheme'], press: { command: 'set', target: `${T}.chosen`, value: '$row.name' } };
        editAction = { icon: 'pencil', title: t['views.changePart'], press: { command: 'set', target: `${T}.part`, value: '$row.kind' } };
        return {
            data: { theme: { model: THEME_APP, scope: 'person' } },
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'adhoc' },
                children: {
                    canvas: {
                        component: 'viewport',
                        grid: true,
                        // The window less the borders around it: the editor's stage, the page's frame and its own panel
                        placement: { x: '0px', y: '0px', width: '100%', height: 'calc(100vh - 7px)' },
                        _label: t['views.themeParts'],
                        '<-x': `${T}.view.x`,
                        '<-y': `${T}.view.y`,
                        '<-zoom': `${T}.view.zoom`,
                        // The layout panels draw no surface (passThrough), so each card stands on the board alone and a press
                        // between cards pans it
                        content: {
                            component: 'panel',
                            padding: 'none',
                            passThrough: true,
                            layout: { type: 'column', gap: 'lg' },
                            children: { ...Object.fromEntries(LAYERS.map((layer, index) => [`l_${layer.name}`, {
                                component: 'panel',
                                padding: 'none',
                                passThrough: true,
                                layout: { type: 'column', gap: 'md' },
                                hidden: index !== 0,
                                '@id': `ll_${layer.name}`,
                                children: {
                                    heading: { component: 'text', textRole: 'title', '<-_text': `${T}.layers.titles.${layer.name}` },
                                    // a row holds the grid at a fixed width, so the cards keep their size at every zoom
                                    cards: {
                                        component: 'panel',
                                        padding: 'none',
                                        passThrough: true,
                                        layout: { type: 'row', gap: 'none' },
                                        children: {
                                            inner: {
                                                component: 'panel',
                                                padding: 'none',
                                                passThrough: true,
                                                placement: { basis: `${ROW_WIDTH}px`, shrink: 0 },
                                                children: {
                                                    grid: { component: 'repeat', direction: 'wrap', gap: 'lg', '<-items': `${T}.layers.${layer.name}`, row: sized(card(layer, drawn, layer.kind === 'theme' ? openAction : undefined), { basis: `${Math.floor((ROW_WIDTH - (layer.columns - 1) * 32) / layer.columns)}px`, shrink: 0, height: `${layer.height + 60}px` }) }
                                                }
                                            }
                                        }
                                    }
                                }
                            }])),
                                // One theme opened: a card for each of its parts
                                l_drill: {
                                    component: 'panel',
                                    padding: 'none',
                                    passThrough: true,
                                    layout: { type: 'column', gap: 'md' },
                                    hidden: true,
                                    '@id': 'll_drill',
                                    children: {
                                        head: {
                                            component: 'panel',
                                            padding: 'none',
                                            passThrough: true,
                                            layout: { type: 'row', gap: 'md', align: 'center' },
                                            children: {
                                                allThemes: { component: 'button', variant: 'ghost', tone: 'neutral', icon: 'arrow-left', _title: t['views.backToThemes'], on: { press: [{ command: 'set', target: `${T}.layer`, value: 'themes' }] } },
                                                title: { component: 'text', textRole: 'title', '<-_text': `${T}.drill.title` },
                                                note: { component: 'text', muted: true, '<-_text': `${T}.drill.note` }
                                            }
                                        },
                                        parts: {
                                            component: 'panel',
                                            padding: 'none',
                                            passThrough: true,
                                            layout: { type: 'row', gap: 'none' },
                                            children: {
                                                inner: {
                                                    component: 'panel',
                                                    padding: 'none',
                                                    passThrough: true,
                                                    placement: { basis: '1360px', shrink: 0 },
                                                    layout: { type: 'grid', cols: 4, gap: 'lg' },
                                                    children: Object.fromEntries(PART_LAYERS.map((layer) => [layer.name, {
                                                        component: 'panel',
                                                        padding: 'none',
                                                        layout: { type: 'column', gap: 'sm' },
                                                        children: {
                                                            kind: { component: 'text', textRole: 'label', muted: true, _text: t[`views.layer.${layer.name}`] },
                                                            grid: { component: 'repeat', direction: 'column', gap: 'md', '<-items': `${T}.drill.parts.${layer.name}`, row: sized(card(layer, drawn, editAction), { grow: 1, height: `${layer.height + 60}px` }) }
                                                        }
                                                    }]))
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    // The edit panel of the part open: the facet it takes, or the theme's own values
                    partPanel: {
                        component: 'card',
                        padding: 'md',
                        elevation: 'raised',
                        placement: PANEL_PLACEMENT,
                        layout: { type: 'column', gap: 'md' },
                        hidden: true,
                        '@id': 'partPanel',
                        children: {
                            head: {
                                component: 'panel',
                                padding: 'none',
                                layout: { type: 'row', gap: 'sm', align: 'center' },
                                children: {
                                    title: { component: 'text', textRole: 'title', placement: { grow: 1 }, '<-_text': `${T}.drill.partTitle` },
                                    close: { component: 'button', size: 'sm', variant: 'ghost', tone: 'neutral', icon: 'x', _title: t['views.closePanel'], on: { press: [{ command: 'set', target: `${T}.part`, value: '' }] } }
                                }
                            },
                            facet: { component: 'selectField', _label: t['views.facetChoice'], '<-options': `${T}.drill.options`, '<-value': `${T}.choice` },
                            note: { component: 'text', textRole: 'caption', muted: true, _text: t['views.facetChoiceNote'] },
                            refused: { component: 'alert', tone: 'danger', hidden: true, '<-_text': `${T}.write.error.reason`, '@id': 'refused' }
                        }
                    },
                    layers: {
                        component: 'card',
                        padding: 'sm',
                        elevation: 'raised',
                        placement: LAYERS_PLACEMENT,
                        layout: { type: 'column', gap: 'sm', align: 'center' },
                        children: {
                            back: { component: 'button', iconPosition: 'only', variant: 'ghost', tone: 'neutral', icon: 'arrow-left', _title: t['views.backToGraph'], hidden: true, '@id': 'back', on: backPress(T) },
                            ...Object.fromEntries(LAYERS.map((layer, index) => [`b_${layer.name}`, {
                                component: 'button',
                                iconPosition: 'only',
                                tone: 'neutral',
                                icon: layer.icon,
                                variant: index === 0 ? 'soft' : 'ghost',
                                '<-_title': `${T}.layers.titles.${layer.name}`,
                                on: { press: [{ command: 'set', target: `${T}.layer`, value: layer.name }] },
                                '@id': `lb_${layer.name}`
                            }]))
                        }
                    },
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `thW_${word}` }])) }
                }
            }
        };
    }
};
