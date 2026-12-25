import { COMPONENT_CATEGORIES as CATEGORIES, hearingIds, textsOf, zoomRules } from './common.mjs';

/** The app name of the Components view's page, in every workspace that has it */
export const COMPONENTS_APP = 'magnetic-components';
const C = '$.data.components';
/** What the page script hears of the Components view: nothing; the page reads and writes through its own logic */
export const COMPONENTS_HEARING = {};
const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;

/**
 * The layers, in the rail's order (stateui-components' `COMPONENT_VIEW_LAYERS`): each category, with its icon, then the
 * components with none
 */
const LAYERS = [
    { name: 'layout', icon: 'layout' },
    { name: 'navigation', icon: 'compass' },
    { name: 'forms', icon: 'forms' },
    { name: 'data', icon: 'table' },
    { name: 'feedback', icon: 'bell' },
    { name: 'overlays', icon: 'stack-2' },
    { name: 'content', icon: 'article' },
    { name: 'conversation', icon: 'message' },
    { name: 'graphics', icon: 'shape' },
    { name: 'none', icon: 'puzzle' }
];
/** Where a card comes from (stateui-components' `COMPONENT_VIEW_MARKS`) */
const MARKS = ['builtin', 'library', 'universal', 'org', 'own', 'app', 'otherApp'];
/** Where the view opens: the cards at full size, right of the rail */
const HOME_VIEW = { x: 112, y: 96, zoom: 1 };
/** Below this zoom the cards say their names alone, as the screens board's do (statenet's `NAMES_BELOW_ZOOM`), until the person sets another */
const NAMES_BELOW_ZOOM = 0.4;
/** A name's size on the screen while the cards say names, and the most a card holds, in the board's pixels */
const NAME_PX = 14;
const NAME_MOST_PX = 40;
/** The rail: a thin column of icon buttons in the page's corner, like the Theme view's */
const LAYERS_PLACEMENT = { x: '24px', y: '96px', width: '56px', z: 2 };
/** The rail's tools, Filter and New component, open beside it */
const TOOL_PLACEMENT = { x: '96px', y: '96px', width: '400px', z: 3 };
/** Where a refusal shows: over the board, right of the rail */
const REFUSED_PLACEMENT = { x: '112px', y: '24px', width: '520px', z: 3 };
/** The board's settings until the person changes them: three lanes, and names alone below 40% */
const SETTINGS = { lanes: 3, namesBelow: NAMES_BELOW_ZOOM };
/** A card's height: the board's row less its gap (stateui-components' `CARD_HEIGHT`) */
const CARD_HEIGHT = '300px';

/** The words the computes read, each a hidden text of the page (`cpW_<word>`), so the page's locale translates them */
const WORDS = {
    ...Object.fromEntries(LAYERS.map((layer) => [`title_${layer.name}`, `components.layer.${layer.name}`])),
    ...Object.fromEntries(MARKS.map((mark) => [`mark_${mark}`, `components.mark.${mark}`])),
    byName: 'components.byName',
    size: 'components.size',
    usedBy: 'components.usedBy',
    unused: 'components.unused'
};
const wordInputs = Object.fromEntries(Object.keys(WORDS).map((word) => [word, `#cpW_${word}._text`]));
/** The rail's tools, each a button that opens its card and closes the others: the board's settings at the top, Filter and New component at the foot */
const TOOLS = [
    { name: 'settings', icon: 'dots', title: 'components.settings' },
    { name: 'filter', icon: 'filter', title: 'components.filter' },
    { name: 'add', icon: 'plus', title: 'components.new' }
];

/**
 * The Components view's logic (docs/design/components-view.md): the page reads the workspace's components with the
 * universal org's (`componentsRead`, from the app and a stamp) and the library's (`libraryRead`), and makes the chosen
 * category's cards from them in the browser (`componentCards`), each marked with where it comes from, the filter
 * applied, laid in the board's three lanes; zoomed out, each card says its name alone. A layer chosen marks its button.
 * A tool of the rail pressed opens its card (Filter, New component) and closes the other. A component opened shows the
 * drill (`componentDrill`), which fills its forms; a press of Make, a Save or Delete sets `go`, and the write it asks for
 * (`componentWrite`) is posted at the component's revision. The view is read again once a write lands
 */
const COMPONENTS_LOGIC = {
    ...zoomRules(C, 'components', [{ command: 'node-command', target: '#canvas', name: 'fit' }]),
    // The view shown again, or the app moved on by any writer, reads the components again
    'rules.shown': { when: { path: `${C}.shown`, is: 'components' }, do: [{ command: 'set', target: `${C}.stale`, value: '{{ nowMs() }}' }], runs: 'browser' },
    'rules.revised': { when: { path: `${C}.appRevision`, if: `${C}.shown == 'components'` }, do: [{ command: 'set', target: `${C}.stale`, value: '{{ nowMs() }}' }], runs: 'browser' },
    'computes.componentsRead': { inputs: { app: `${C}.app`, stale: `${C}.stale` }, run: fn('viewRead'), outputs: { request: `${C}.read.request` }, runs: 'browser' },
    'effects.componentsRead': { request: `${C}.read.request`, method: 'GET', route: '/edit/{app}/views/components', status: `${C}.read.status`, value: `${C}.read.value`, error: `${C}.read.error` },
    'computes.libraryRead': { inputs: { app: `${C}.app` }, run: fn('viewRead'), outputs: { request: `${C}.library.request` }, runs: 'browser' },
    'effects.libraryRead': { request: `${C}.library.request`, method: 'GET', route: '/edit/{app}/components', status: `${C}.library.status`, value: `${C}.library.value`, error: `${C}.library.error` },
    'computes.componentCards': {
        inputs: { read: `${C}.read.value`, library: `${C}.library.value`, layer: `${C}.home`, filter: `${C}.filter`, names: `${C}.names`, lanes: `${C}.settings.lanes`, previews: `${C}.previews.value`, ...wordInputs },
        run: fn('componentCards'),
        outputs: { cards: `${C}.board.cards`, titles: `${C}.board.titles`, title: `${C}.board.title`, empty: `${C}.board.empty`, some: `${C}.board.some`, columns: `${C}.board.lanes`, theme: '#board.theme' },
        runs: 'browser'
    },
    // The board zoomed out past the line says names alone, in type that grows as it zooms out (as far as a card holds
    // it), so a name keeps its size on the screen; zoomed back in, the cards again
    'rules.names': {
        when: { path: `${C}.view` },
        do: [
            { command: 'set', target: `${C}.names`, value: `{{ ${C}.view.zoom < ${C}.settings.namesBelow }}` },
            { command: 'set', target: '#ll_board.theme', value: { text: { display: { size: `{{ ${C}.view.zoom < ${NAME_PX / NAME_MOST_PX} ? ${NAME_MOST_PX} : round(${NAME_PX} / ${C}.view.zoom) }}px` } } } }
        ],
        runs: 'browser'
    },
    // The line moved in the board's settings
    'rules.namesAt': {
        when: { path: `${C}.settings.namesBelow` },
        do: [{ command: 'set', target: `${C}.names`, value: `{{ ${C}.view.zoom < ${C}.settings.namesBelow }}` }],
        runs: 'browser'
    },
    'rules.pick': {
        when: { path: `${C}.layer` },
        do: [
            ...LAYERS.map((layer) => ({ command: 'set', target: `#lb_${layer.name}.variant`, value: `{{ ${C}.layer == '${layer.name}' ? 'soft' : 'ghost' }}` })),
            { command: 'set', target: '#ll_board.hidden', value: `{{ ${C}.layer == 'drill' }}` },
            { command: 'set', target: '#ll_drill.hidden', value: `{{ ${C}.layer != 'drill' }}` },
            // the category the board shows, kept while a component is open so Back returns to it
            { command: 'set', target: `${C}.home`, value: `{{ ${C}.layer == 'drill' ? ${C}.home : ${C}.layer }}` },
            // a layer chosen lets go of the component open, and puts the tools away while one is open
            { command: 'set', target: `${C}.chosen`, value: `{{ ${C}.layer == 'drill' ? ${C}.chosen : '' }}` },
            { command: 'set', target: `${C}.tool`, value: `{{ ${C}.layer == 'drill' ? '' : ${C}.tool }}` },
            { command: 'set', target: `${C}.view`, value: HOME_VIEW }
        ],
        runs: 'browser'
    },
    // A tool pressed opens its card, or closes it when it is open; the press is spent
    'rules.tool': {
        when: { path: `${C}.press` },
        do: [
            { command: 'set', target: `${C}.tool`, value: `{{ ${C}.press == '' ? ${C}.tool : (${C}.tool == ${C}.press ? '' : ${C}.press) }}` },
            { command: 'set', target: `${C}.form.scope`, value: `{{ ${C}.press == 'add' ? 'app' : ${C}.form.scope }}` },
            { command: 'set', target: `${C}.press`, value: '' }
        ],
        runs: 'browser'
    },
    'rules.tools': {
        when: { path: `${C}.tool` },
        do: TOOLS.flatMap((tool) => [
            { command: 'set', target: `#tb_${tool.name}.variant`, value: `{{ ${C}.tool == '${tool.name}' ? 'soft' : 'ghost' }}` },
            { command: 'set', target: `#tc_${tool.name}.hidden`, value: `{{ ${C}.tool != '${tool.name}' }}` }
        ]),
        runs: 'browser'
    },
    // A component opened shows the drill; none goes back to the category it was opened from
    'rules.drill': {
        when: { path: `${C}.chosen` },
        do: [{ command: 'set', target: `${C}.layer`, value: `{{ ${C}.chosen == '' ? (${C}.layer == 'drill' ? ${C}.home : ${C}.layer) : 'drill' }}` }],
        runs: 'browser'
    },
    // The previews of the cards on screen, asked again as the board pans and zooms
    'computes.previewAsk': { inputs: { app: `${C}.app`, cards: `${C}.board.cards`, view: `${C}.view`, names: `${C}.names` }, run: fn('componentPreviewAsk'), outputs: { request: `${C}.previews.request` }, runs: 'browser' },
    'effects.previews': { request: `${C}.previews.request`, method: 'GET', route: '/edit/{app}/views/previews', status: `${C}.previews.status`, value: `${C}.previews.value`, error: `${C}.previews.error` },
    // The component opened, drawn large with its settings; a setting changed redraws it
    'computes.focusAsk': { inputs: { app: `${C}.app`, name: `${C}.chosen` }, run: fn('viewRead'), outputs: { request: `${C}.focus.request` }, runs: 'browser' },
    'effects.focus': { request: `${C}.focus.request`, method: 'GET', route: '/edit/{app}/views/previews', status: `${C}.focus.status`, value: `${C}.focus.value`, error: `${C}.focus.error` },
    'rules.trySettings': {
        when: { path: `${C}.focus.value` },
        do: [{ command: 'set', target: `${C}.trial.settings`, value: `{{ ${C}.focus.value.settings }}` }],
        runs: 'browser'
    },
    // A setting typed is in the list's own rows: they are read back into the settings the trial hears
    'rules.trialTyped': { when: { path: `${C}.trial.typed`, is: true }, do: [{ command: 'set', target: `${C}.trial.settings`, value: '{{ #ctSettings.items }}' }, { command: 'set', target: `${C}.trial.typed`, value: false }], runs: 'browser' },
    'computes.componentTrial': { inputs: { focus: `${C}.focus.value`, settings: `${C}.trial.settings` }, run: fn('componentTrial'), outputs: { node: `${C}.trial.node`, none: `${C}.trial.none`, noSettings: `${C}.trial.noSettings` }, runs: 'browser' },
    'computes.componentDrill': {
        inputs: { read: `${C}.read.value`, chosen: `${C}.chosen`, library: `${C}.library.value`, ...wordInputs },
        run: fn('componentDrill'),
        outputs: {
            title: `${C}.drill.title`,
            note: `${C}.drill.note`,
            exposes: `${C}.drill.exposes`,
            used: `${C}.drill.used`,
            tree: `${C}.form.tree`,
            summary: `${C}.form.summary`,
            category: `${C}.form.category`,
            purposes: `${C}.form.purposes`,
            scope: `${C}.form.scope`,
            noDelete: '#delete.hidden',
            notOwn: '#cd_own.hidden'
        },
        runs: 'browser'
    },
    'computes.componentWrite': {
        inputs: { app: `${C}.app`, read: `${C}.read.value`, chosen: `${C}.chosen`, go: `${C}.go`, form: `${C}.form`, layer: `${C}.home` },
        run: fn('componentWrite'),
        outputs: { request: `${C}.write.request` },
        runs: 'browser'
    },
    'effects.componentWrite': { request: `${C}.write.request`, method: 'POST', route: '/edit/{app}/views/components', status: `${C}.write.status`, value: `${C}.write.value`, error: `${C}.write.error` },
    // A write answered: a refusal says why; a write that landed reads the view again, opens a component made (and puts
    // New component away) and leaves one deleted; either way the press is spent
    'rules.written': {
        when: { path: `${C}.write.status.state` },
        do: [
            // kept apart from the write's status, which moves on once the press is spent
            { command: 'set', target: `${C}.failed`, value: `{{ ${C}.write.status.state == 'error' ? ${C}.write.error.reason : (${C}.write.status.state == 'ready' ? '' : ${C}.failed) }}` },
            { command: 'set', target: `${C}.stale`, value: `{{ ${C}.write.status.state == 'ready' ? nowMs() : ${C}.stale }}` },
            { command: 'set', target: `${C}.form.name`, value: `{{ ${C}.write.status.state == 'ready' && ${C}.go == 'create' ? '' : ${C}.form.name }}` },
            { command: 'set', target: `${C}.chosen`, value: `{{ ${C}.write.status.state != 'ready' ? ${C}.chosen : (${C}.go == 'create' ? ${C}.write.value.component : (${C}.go == 'delete' ? '' : ${C}.chosen)) }}` },
            { command: 'set', target: `${C}.go`, value: `{{ ${C}.write.status.state == 'ready' || ${C}.write.status.state == 'error' ? '' : ${C}.go }}` }
        ],
        runs: 'browser'
    },
    // A layer or a component chosen puts a refusal away
    'rules.calm': {
        when: { path: `${C}.layer` },
        do: [{ command: 'set', target: `${C}.failed`, value: '' }],
        runs: 'browser'
    },
    'rules.refused': {
        when: { path: `${C}.failed` },
        do: [{ command: 'set', target: '#refused.hidden', value: `{{ ${C}.failed == '' }}` }],
        runs: 'browser'
    }
};

/** A press that asks for a write */
const go = (action) => ({ command: 'set', target: `${C}.go`, value: action });
const caption = (link) => ({ component: 'text', textRole: 'caption', muted: true, truncate: 2, '<-_text': link });

/**
 * One card of the board: its name and mark (where it comes from), its summary, and for the workspace's own its
 * size, what uses it and Open. Zoomed out (`brief`) it says its name alone, large
 */
function card(t) {
    const inner = {
        component: 'card',
        padding: 'md',
        elevation: 'raised',
        // a card is placed in its row, the board's row less its gap, as the screens board's tiles are
        placement: { x: '0px', y: '0px', width: '100%', height: CARD_HEIGHT },
        layout: { type: 'column', gap: 'sm' },
        children: {
            name: { component: 'text', textRole: 'display', truncate: 2, '<-_text': '$row.short', '<-hidden': '$row.full' },
            head: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                '<-hidden': '$row.brief',
                children: {
                    label: { component: 'text', textRole: 'label', truncate: 1, placement: { grow: 1 }, '<-_text': '$row.label' },
                    mark: { component: 'badge', size: 'sm', '<-_text': '$row.markLabel' },
                    open: { component: 'button', size: 'sm', variant: 'ghost', tone: 'neutral', iconPosition: 'only', icon: 'arrow-right', _title: t['components.open'], on: { press: [{ command: 'set', target: `${C}.chosen`, value: '$row.name' }] } }
                }
            },
            details: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'none' },
                '<-hidden': '$row.brief',
                children: { note: caption('$row.note'), size: caption('$row.size'), used: caption('$row.used') }
            },
            // the component drawn small in its own box, inert: its events and links are taken out, and the board's
            // name size is not its own
            preview: {
                component: 'nodePreview',
                scale: 0.45,
                _label: t['components.preview'],
                placement: { height: '136px', shrink: 0 },
                theme: { text: { display: { size: '{font.size.8}' } } },
                '<-hidden': '$row.noPreview',
                '<-content': '$row.preview'
            }
        }
    };
    return { component: 'panel', padding: 'none', passThrough: true, layout: { type: 'adhoc' }, children: { card: inner } };
}

/** A card of the drill: its heading and what it holds */
function section(title, children, placement) {
    return { component: 'card', padding: 'md', elevation: 'raised', ...(placement !== undefined && { placement }), layout: { type: 'column', gap: 'md' }, children: { heading: { component: 'text', textRole: 'label', _text: title }, ...children } };
}
const actions = (children) => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', justify: 'end' }, children });

/**
 * The Components view as a page of Magnetic's (docs/design/components-view.md), a board like the screens board: a canvas
 * that pans and zooms, holding one category's components as cards in three lanes, and the rail over it, which chooses
 * the category and holds two tools, Filter (a text and where the components come from) and New component (a name and
 * who may use it, made in the category shown). Every component the app may use is there: built in, the library org's,
 * the universal org's and the workspace's, each card marked with which; zoomed out, the cards say their names alone. A
 * component of the workspace's opened shows its tree to edit as JSON, its details (summary, category, purposes, who may
 * use it), its exposed paths, what uses it, and Delete while nothing does.
 *
 * The page reads and writes through its own logic (`COMPONENTS_LOGIC`); the editor binds `app`, `shown`, `appRevision` and `zoomGo`, and keeps `view` and `write`. Its data
 * holds `layer` (a category or `drill`), `home` (the category shown), `chosen`, `view` (linked to the canvas), `names`,
 * `tool` and `press` (the rail's tools), `filter`, `stale`, the reads' holders `read` and `library`, `board`, `drill`,
 * `form` (what the forms hold), `go` (the write asked for), `write` and `failed` (the refusal shown).
 *
 * Its source: the editor splits it with what it binds into it (pages.mjs).
 */
export const COMPONENTS_SOURCE = {
    records: [{ path: C, model: COMPONENTS_APP }],
    name: COMPONENTS_APP,
    title: 'Components',
    themed: true,
    required: hearingIds(COMPONENTS_HEARING),
    // the editor's zoom runs the commands of the canvas (statenet's ComponentsPage.ts)
    keys: ['canvas'],
    logic: COMPONENTS_LOGIC,
    sample: {
        [C]: {
            board: {
                cards: {
                    c_price_card: { id: 'c_price_card', name: 'price-card', label: 'price-card', short: 'price-card', note: 'A price with a buy button', mark: 'app', markLabel: 'This app', size: '3 parts · 1 exposed', used: 'Used by shop', noOwn: false, preview: null, noPreview: true, brief: false, full: true, column: 'l0', row: 0 },
                    c_panel: { id: 'c_panel', name: 'panel', label: 'panel', short: 'panel', note: 'A box', mark: 'builtin', markLabel: 'Built in', size: '', used: '', noOwn: true, preview: null, noPreview: true, brief: false, full: true, column: 'l1', row: 0 }
                },
                titles: { layout: 'Layout · 2' },
                title: 'Layout · 2',
                lanes: { l0: { _title: '' }, l1: { _title: '' } },
                empty: false,
                some: true
            }
        }
    },
    models: {
        [COMPONENTS_APP]: [
            field('app', 'string', ''),
            field('shown', 'string', ''),
            field('appRevision', 'any', null),
            field('zoomGo', 'object', {}),
            field('stale', 'number', 0),
            field('chosen', 'string', ''),
            field('layer', 'string', 'layout'),
            field('home', 'string', 'layout'),
            field('view', 'object', HOME_VIEW),
            field('names', 'boolean', false),
            field('tool', 'string', ''),
            field('press', 'string', ''),
            field('filter', 'object', { text: '', show: { builtin: true, library: true, universal: true, yours: true, app: true } }),
            field('settings', 'object', SETTINGS),
            field('read', 'object', {}),
            field('library', 'object', {}),
            // every layer's title is there from the start: the rail's buttons link them
            field('board', 'object', { cards: {}, lanes: { l0: { _title: '' }, l1: { _title: '' }, l2: { _title: '' } }, titles: Object.fromEntries(LAYERS.map((layer) => [layer.name, ''])), title: '', empty: true, some: false }),
            field('drill', 'object', { title: '', note: '', exposes: {}, used: '' }),
            field('form', 'object', { name: '', scope: 'app', tree: '', summary: '', category: '', purposes: '' }),
            field('previews', 'object', {}),
            field('focus', 'object', {}),
            field('trial', 'object', { node: null, none: true, noSettings: true, settings: {}, typed: false }),
            field('go', 'string', ''),
            field('failed', 'string', ''),
            field('write', 'object', { error: { reason: '' } })
        ]
    },
    definition: () => {
        const t = textsOf('en');
        const categories = Object.fromEntries(CATEGORIES.map((category) => [category, { _label: t[`components.layer.${category}`] }]));
        const scopes = { app: { _label: t['components.scope.app'] }, owner: { _label: t['components.scope.owner'] } };
        /** The filter's checkboxes, one per group of marks (stateui-components' `COMPONENT_VIEW_FILTERS`) */
        const groups = { builtin: t['components.mark.builtin'], library: t['components.mark.library'], universal: t['components.mark.universal'], yours: t['components.filter.yours'], app: t['components.mark.app'] };
        const toolCard = (name, children) => ({ component: 'card', padding: 'md', elevation: 'raised', hidden: true, placement: TOOL_PLACEMENT, layout: { type: 'column', gap: 'md' }, '@id': `tc_${name}`, children });
        /** The rail's tool buttons: each opens its card */
        const toolButtons = (list) => Object.fromEntries(list.map((tool) => [`t_${tool.name}`, {
            component: 'button',
            iconPosition: 'only',
            tone: 'neutral',
            icon: tool.icon,
            variant: 'ghost',
            _title: t[tool.title],
            on: { press: [{ command: 'set', target: `${C}.press`, value: tool.name }] },
            '@id': `tb_${tool.name}`
        }]));
        const tools = {
            settingsCard: toolCard('settings', {
                heading: { component: 'text', textRole: 'label', _text: t['components.settings'] },
                lanes: { component: 'sliderField', _label: t['components.columns'], min: 1, max: 8, step: 1, showValue: true, '<-value': `${C}.settings.lanes` },
                names: { component: 'sliderField', _label: t['components.namesBelow'], min: 0.1, max: 0.8, step: 0.05, format: 'percent', showValue: true, '<-value': `${C}.settings.namesBelow` }
            }),
            filterCard: toolCard('filter', {
                heading: { component: 'text', textRole: 'label', _text: t['components.filter'] },
                text: { component: 'textField', _label: t['components.filterText'], '<-value': `${C}.filter.text` },
                show: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'column', gap: 'sm' },
                    children: {
                        heading: { component: 'text', textRole: 'label', _text: t['components.filterMark'] },
                        boxes: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'md', wrap: true },
                            children: Object.fromEntries(Object.entries(groups).map(([group, label]) => [group, { component: 'checkField', _label: label, '<-checked': `${C}.filter.show.${group}` }]))
                        }
                    }
                }
            }),
            addCard: toolCard('add', {
                heading: { component: 'text', textRole: 'label', '<-_text': `${C}.board.title` },
                name: { component: 'textField', _label: t['components.new'], _placeholder: t['components.namePlaceholder'], '<-value': `${C}.form.name` },
                scope: { component: 'segmented', _label: t['components.scope'], options: scopes, '<-value': `${C}.form.scope` },
                make: actions({ go: { component: 'button', variant: 'solid', icon: 'plus', _title: t['components.make'], on: { press: [go('create')] } } })
            })
        };
        return {
            data: { components: { model: COMPONENTS_APP, scope: 'person' } },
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
                        _label: t['shell.view.components'],
                        '<-x': `${C}.view.x`,
                        '<-y': `${C}.view.y`,
                        '<-zoom': `${C}.view.zoom`,
                        '@id': 'canvas',
                        // a press on the empty board closes the open tool card
                        on: { press: [{ command: 'set', target: `${C}.tool`, value: '' }] },
                        // Fit and the zoom work in what the editor's corners, the rail, the zoom and the chat bar leave free
                        inset: { top: 96, right: 24, bottom: 96, left: 136 },
                        content: {
                            component: 'panel',
                            padding: 'none',
                            passThrough: true,
                            layout: { type: 'column', gap: 'lg' },
                            children: {
                                // The chosen category's cards, each an item of the board
                                l_board: {
                                    component: 'panel',
                                    padding: 'none',
                                    passThrough: true,
                                    layout: { type: 'column', gap: 'md' },
                                    '@id': 'll_board',
                                    children: {
                                        heading: { component: 'text', textRole: 'title', '<-_text': `${C}.board.title` },
                                        empty: { component: 'text', muted: true, _text: t['components.empty'], '<-hidden': `${C}.board.some` },
                                        board: {
                                            component: 'board',
                                            key: 'id',
                                            columnField: 'column',
                                            orderField: 'row',
                                            labelField: 'label',
                                            bare: true,
                                            movable: false,
                                            '<-columns': `${C}.board.lanes`,
                                            '<-records': `${C}.board.cards`,
                                            card: card(t),
                                            '@id': 'board'
                                        }
                                    }
                                },
                                // One component of the owner's opened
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
                                                back: { component: 'button', variant: 'ghost', tone: 'neutral', icon: 'arrow-left', _title: t['components.back'], on: { press: [{ command: 'set', target: `${C}.chosen`, value: '' }] } },
                                                title: { component: 'text', textRole: 'title', '<-_text': `${C}.drill.title` },
                                                note: { component: 'text', muted: true, '<-_text': `${C}.drill.note` }
                                            }
                                        },
                                        body: {
                                            component: 'panel',
                                            padding: 'none',
                                            passThrough: true,
                                            layout: { type: 'row', gap: 'lg', align: 'start', wrap: true },
                                            children: {
                                                // the component on the left, drawn live; its settings on the right
                                                trial: section(t['components.try'], {
                                                    split: {
                                                        component: 'panel',
                                                        padding: 'none',
                                                        layout: { type: 'row', gap: 'lg', align: 'start' },
                                                        children: {
                                                            stage: { component: 'nodePreview', live: true, scale: 1, _label: t['components.preview'], placement: { grow: 1, basis: '0px', height: '320px' }, theme: { text: { display: { size: '{font.size.8}' } } }, '<-content': `${C}.trial.node` },
                                                            settings: {
                                                                component: 'panel',
                                                                padding: 'none',
                                                                placement: { basis: '280px', shrink: 0 },
                                                                layout: { type: 'column', gap: 'sm' },
                                                                '<-hidden': `${C}.trial.noSettings`,
                                                                children: {
                                                                    note: { component: 'text', textRole: 'caption', muted: true, _text: t['components.trySettings'] },
                                                                    list: {
                                                                        component: 'repeat',
                                                                        '@id': 'ctSettings',
                                                                        direction: 'column',
                                                                        gap: 'sm',
                                                                        '<-items': `${C}.trial.settings`,
                                                                        row: {
                                                                            component: 'panel',
                                                                            padding: 'none',
                                                                            layout: { type: 'column', gap: 'none' },
                                                                            children: {
                                                                                check: { component: 'checkField', '<-_label': '$row.label', '<-checked': '$row.value', '<-hidden': '$row.notBoolean', on: { change: [{ command: 'set', target: `${C}.trial.typed`, value: true }] } },
                                                                                number: { component: 'numberField', '<-_label': '$row.label', '<-value': '$row.value', '<-hidden': '$row.notNumber', on: { change: [{ command: 'set', target: `${C}.trial.typed`, value: true }] } },
                                                                                choice: { component: 'selectField', '<-_label': '$row.label', '<-options': '$row.options', '<-value': '$row.value', '<-hidden': '$row.notChoice', on: { change: [{ command: 'set', target: `${C}.trial.typed`, value: true }] } },
                                                                                text: { component: 'textField', '<-_label': '$row.label', '<-value': '$row.value', '<-hidden': '$row.notText', on: { change: [{ command: 'set', target: `${C}.trial.typed`, value: true }] } }
                                                                            }
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }
                                                }, { basis: '900px', shrink: 1 }),
                                                own: {
                                                    component: 'panel',
                                                    padding: 'none',
                                                    passThrough: true,
                                                    layout: { type: 'row', gap: 'lg', align: 'start', wrap: true },
                                                    '@id': 'cd_own',
                                                    children: {
                                                tree: section(t['components.tree'], {
                                                    editor: { component: 'codeEditor', language: 'json', rows: 28, _label: t['components.tree'], '<-value': `${C}.form.tree` },
                                                    save: actions({ save: { component: 'button', variant: 'solid', icon: 'device-floppy', _title: t['components.saveTree'], on: { press: [go('tree')] } } })
                                                }, { basis: '620px', shrink: 0 }),
                                                side: {
                                                    component: 'panel',
                                                    padding: 'none',
                                                    passThrough: true,
                                                    placement: { basis: '420px', shrink: 0 },
                                                    layout: { type: 'column', gap: 'lg' },
                                                    children: {
                                                        details: section(t['components.details'], {
                                                            summary: { component: 'textField', _label: t['components.summary'], '<-value': `${C}.form.summary` },
                                                            category: { component: 'selectField', _label: t['components.category'], options: categories, '<-value': `${C}.form.category` },
                                                            scope: { component: 'selectField', _label: t['components.scope'], options: { ...scopes, other: { _label: t['components.scope.other'] } }, '<-value': `${C}.form.scope` },
                                                            purposes: { component: 'codeEditor', language: 'text', rows: 5, lineNumbers: false, _label: t['components.purposes'], '<-value': `${C}.form.purposes` },
                                                            save: actions({ save: { component: 'button', variant: 'soft', icon: 'device-floppy', _title: t['components.saveDetails'], on: { press: [go('details')] } } })
                                                        }),
                                                        exposes: section(t['components.exposes'], {
                                                            list: {
                                                                component: 'repeat',
                                                                direction: 'column',
                                                                gap: 'sm',
                                                                '<-items': `${C}.drill.exposes`,
                                                                row: { component: 'panel', padding: 'none', layout: { type: 'column', gap: 'none' }, children: { path: { component: 'text', textRole: 'label', '<-_text': '$row.path' }, description: caption('$row.description') } }
                                                            }
                                                        }),
                                                        used: section(t['components.usedHeading'], {
                                                            used: { component: 'text', '<-_text': `${C}.drill.used` },
                                                            note: { component: 'text', textRole: 'caption', muted: true, _text: t['components.deleteNote'] },
                                                            remove: actions({ delete: { component: 'button', variant: 'soft', tone: 'danger', icon: 'trash', _title: t['components.delete'], hidden: true, '@id': 'delete', on: { press: [go('delete')] } } })
                                                        })
                                                    }
                                                }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    refused: { component: 'alert', tone: 'danger', hidden: true, placement: REFUSED_PLACEMENT, '<-_text': `${C}.failed`, '@id': 'refused' },
                    layers: {
                        component: 'card',
                        padding: 'sm',
                        elevation: 'raised',
                        placement: LAYERS_PLACEMENT,
                        layout: { type: 'column', gap: 'sm', align: 'center' },
                        children: {
                            ...toolButtons(TOOLS.slice(0, 1)),
                            top: { component: 'divider', orientation: 'horizontal' },
                            ...Object.fromEntries(LAYERS.map((layer, index) => [`b_${layer.name}`, {
                                component: 'button',
                                iconPosition: 'only',
                                tone: 'neutral',
                                icon: layer.icon,
                                variant: index === 0 ? 'soft' : 'ghost',
                                '<-_title': `${C}.board.titles.${layer.name}`,
                                on: { press: [{ command: 'set', target: `${C}.layer`, value: layer.name }] },
                                '@id': `lb_${layer.name}`
                            }])),
                            line: { component: 'divider', orientation: 'horizontal' },
                            ...toolButtons(TOOLS.slice(1))
                        }
                    },
                    ...tools,
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `cpW_${word}` }])) }
                }
            }
        };
    }
};
