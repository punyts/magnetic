import { COMPONENT_CATEGORIES as CATEGORIES, hearingIds, pageSpec, textsOf } from './common.mjs';

/** The app name of the Components view's page, in every workspace that has it */
export const COMPONENTS_APP = 'magnetic-components';
const C = '$.data.components';
/** What the page script hears of the Components view: nothing; the page reads and writes through its own logic */
export const COMPONENTS_HEARING = {};
const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;

/**
 * The layers, in the rail's order (stateui-components' `COMPONENT_VIEW_LAYERS`): the owner's components, then each
 * category of the library's, each with its icon
 */
const LAYERS = [
    { name: 'mine', icon: 'user' },
    { name: 'layout', icon: 'layout' },
    { name: 'navigation', icon: 'compass' },
    { name: 'forms', icon: 'forms' },
    { name: 'data', icon: 'table' },
    { name: 'feedback', icon: 'bell' },
    { name: 'overlays', icon: 'stack-2' },
    { name: 'content', icon: 'article' },
    { name: 'conversation', icon: 'message' },
    { name: 'graphics', icon: 'shape' }
];
/** Where the view opens: the cards at full size, right of the rail */
const HOME_VIEW = { x: 112, y: 96, zoom: 1 };
/** The rail: a thin column of icon buttons in the page's corner, like the Theme view's */
const LAYERS_PLACEMENT = { x: '24px', y: '96px', width: '56px', z: 2 };
/** Where a refusal shows: over the board, right of the rail */
const REFUSED_PLACEMENT = { x: '112px', y: '24px', width: '520px', z: 3 };
/** The width the layers lay their cards out in, three to a row */
const ROW_WIDTH = 1080;
const CARD = { basis: `${Math.floor((ROW_WIDTH - 2 * 32) / 3)}px`, shrink: 0 };

/** The words the computes read, each a hidden text of the page (`cpW_<word>`), so the page's locale translates them */
const WORDS = {
    ...Object.fromEntries(LAYERS.map((layer) => [`title_${layer.name}`, `components.layer.${layer.name}`])),
    byName: 'components.byName',
    size: 'components.size',
    usedBy: 'components.usedBy',
    unused: 'components.unused'
};
const wordInputs = Object.fromEntries(Object.keys(WORDS).map((word) => [word, `#cpW_${word}._text`]));

/**
 * The Components view's logic (docs/design/components-view.md): the page reads the owner's components
 * (`componentsRead`, from the app and a stamp) and the library's (`libraryRead`), and makes each layer's cards from them
 * in the browser (`componentLayers`). A layer chosen shows its cards alone and marks its button. A component opened
 * shows the drill (`componentDrill`), which fills its forms; a press of Make, a Save or Delete sets `go`, and the write
 * it asks for (`componentWrite`) is posted at the component's revision. The view is read again once a write lands
 */
const COMPONENTS_LOGIC = {
    'computes.componentsRead': { inputs: { app: `${C}.app`, stale: `${C}.stale` }, run: fn('viewRead'), outputs: { request: `${C}.read.request` }, runs: 'browser' },
    'effects.componentsRead': { request: `${C}.read.request`, method: 'GET', route: '/edit/{app}/views/components', status: `${C}.read.status`, value: `${C}.read.value`, error: `${C}.read.error` },
    'computes.libraryRead': { inputs: { app: `${C}.app` }, run: fn('viewRead'), outputs: { request: `${C}.library.request` }, runs: 'browser' },
    'effects.libraryRead': { request: `${C}.library.request`, method: 'GET', route: '/edit/{app}/components', status: `${C}.library.status`, value: `${C}.library.value`, error: `${C}.library.error` },
    'computes.componentLayers': {
        inputs: { read: `${C}.read.value`, library: `${C}.library.value`, ...wordInputs },
        run: fn('componentLayers'),
        outputs: { ...Object.fromEntries(LAYERS.map((layer) => [layer.name, `${C}.layers.${layer.name}`])), titles: `${C}.layers.titles` },
        runs: 'browser'
    },
    'rules.pick': {
        when: { path: `${C}.layer` },
        do: [
            ...LAYERS.flatMap((layer) => [
                { command: 'set', target: `#lb_${layer.name}.variant`, value: `{{ ${C}.layer == '${layer.name}' ? 'soft' : 'ghost' }}` },
                { command: 'set', target: `#ll_${layer.name}.hidden`, value: `{{ ${C}.layer != '${layer.name}' }}` }
            ]),
            { command: 'set', target: '#ll_drill.hidden', value: `{{ ${C}.layer != 'drill' }}` },
            // a layer chosen lets go of the component open
            { command: 'set', target: `${C}.chosen`, value: `{{ ${C}.layer == 'drill' ? ${C}.chosen : '' }}` },
            { command: 'set', target: `${C}.view`, value: HOME_VIEW }
        ],
        runs: 'browser'
    },
    // A component opened shows the drill; none goes back to the owner's components
    'rules.drill': {
        when: { path: `${C}.chosen` },
        do: [{ command: 'set', target: `${C}.layer`, value: `{{ ${C}.chosen == '' ? (${C}.layer == 'drill' ? 'mine' : ${C}.layer) : 'drill' }}` }],
        runs: 'browser'
    },
    'computes.componentDrill': {
        inputs: { read: `${C}.read.value`, chosen: `${C}.chosen`, ...wordInputs },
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
            noDelete: '#delete.hidden'
        },
        runs: 'browser'
    },
    'computes.componentWrite': {
        inputs: { app: `${C}.app`, read: `${C}.read.value`, chosen: `${C}.chosen`, go: `${C}.go`, form: `${C}.form` },
        run: fn('componentWrite'),
        outputs: { request: `${C}.write.request` },
        runs: 'browser'
    },
    'effects.componentWrite': { request: `${C}.write.request`, method: 'POST', route: '/edit/{app}/views/components', status: `${C}.write.status`, value: `${C}.write.value`, error: `${C}.write.error` },
    // A write answered: a refusal says why; a write that landed reads the view again, opens a component made and leaves
    // one deleted; either way the press is spent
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
 * One card of a layer: its name with Open (the owner's components) and its summary; the owner's also say their size and
 * what uses them, the library's show their icon
 */
function card(own, t) {
    return {
        component: 'panel',
        padding: 'none',
        passThrough: true,
        layout: { type: 'row' },
        children: {
            card: {
                component: 'card',
                padding: 'md',
                elevation: 'raised',
                placement: { ...CARD, height: own ? '148px' : '112px' },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            ...(!own && { icon: { component: 'icon', decorative: true, '<-name': '$row.icon' } }),
                            label: { component: 'text', textRole: 'label', placement: { grow: 1 }, '<-_text': '$row.label' },
                            ...(own && { open: { component: 'button', size: 'sm', variant: 'ghost', tone: 'neutral', icon: 'arrow-right', _title: t['components.open'], on: { press: [{ command: 'set', target: `${C}.chosen`, value: '$row.name' }] } } })
                        }
                    },
                    note: caption('$row.note'),
                    ...(own && { size: caption('$row.size'), used: caption('$row.used') })
                }
            }
        }
    };
}

/** A layer's panel: its title (with its count), what it adds over the cards, and its cards */
function layerPanel(layer, index, t, above = {}) {
    return {
        component: 'panel',
        padding: 'none',
        passThrough: true,
        layout: { type: 'column', gap: 'md' },
        hidden: index !== 0,
        '@id': `ll_${layer.name}`,
        children: {
            heading: { component: 'text', textRole: 'title', '<-_text': `${C}.layers.titles.${layer.name}` },
            ...above,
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
                        children: { grid: { component: 'repeat', direction: 'wrap', gap: 'lg', '<-items': `${C}.layers.${layer.name}`, row: card(layer.name === 'mine', t) } }
                    }
                }
            }
        }
    };
}

/** A card of the drill: its heading and what it holds */
function section(title, children, placement) {
    return { component: 'card', padding: 'md', elevation: 'raised', ...(placement !== undefined && { placement }), layout: { type: 'column', gap: 'md' }, children: { heading: { component: 'text', textRole: 'label', _text: title }, ...children } };
}
const actions = (children) => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', justify: 'end' }, children });

/**
 * The Components view as a page of Magnetic's (docs/design/components-view.md), a board like the Theme view: a canvas
 * that pans and zooms, holding one layer's cards at a time, and the rail over it, which chooses the layer. The layers are
 * the owner's components, which New component adds to and Open opens, and the library's nine categories, read only. A
 * component opened shows its tree to edit as JSON, its details (summary, category, purposes), its exposed paths, what
 * uses it, and Delete while nothing does.
 *
 * The page reads and writes through its own logic (`COMPONENTS_LOGIC`); the edge writes only `app` and `stale`. Its data
 * holds `layer`, `chosen`, `view` (linked to the canvas), `stale`, the reads' holders `read` and `library`, `layers`,
 * `drill`, `form` (what the forms hold), `go` (the write asked for), `write` and `failed` (the refusal shown).
 */
export const COMPONENTS = pageSpec({
    records: [{ path: C, model: COMPONENTS_APP }],
    name: COMPONENTS_APP,
    title: 'Components',
    themed: true,
    required: hearingIds(COMPONENTS_HEARING),
    logic: COMPONENTS_LOGIC,
    sample: {
        [C]: {
            layers: {
                mine: { c_price_card: { id: 'c_price_card', name: 'price-card', label: 'price-card', note: 'A price with a buy button', size: '3 parts · 1 exposed', used: 'Used by shop' } },
                titles: { mine: 'Yours · 1' }
            }
        }
    },
    models: {
        [COMPONENTS_APP]: [
            field('app', 'string', ''),
            field('stale', 'number', 0),
            field('chosen', 'string', ''),
            field('layer', 'string', 'mine'),
            field('view', 'object', HOME_VIEW),
            field('read', 'object', {}),
            field('library', 'object', {}),
            // every layer's key is there from the start: the grids and the buttons link them
            field('layers', 'object', { ...Object.fromEntries(LAYERS.map((layer) => [layer.name, {}])), titles: Object.fromEntries(LAYERS.map((layer) => [layer.name, ''])) }),
            field('drill', 'object', { title: '', note: '', exposes: {}, used: '' }),
            field('form', 'object', { name: '', tree: '', summary: '', category: '', purposes: '' }),
            field('go', 'string', ''),
            field('failed', 'string', ''),
            field('write', 'object', { error: { reason: '' } })
        ]
    },
    definition: () => {
        const t = textsOf('en');
        const categories = Object.fromEntries(CATEGORIES.map((category) => [category, { _label: t[`components.layer.${category}`] }]));
        const make = {
            make: {
                component: 'panel',
                padding: 'none',
                passThrough: true,
                layout: { type: 'row', gap: 'none' },
                children: {
                    form: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end' },
                        placement: { basis: '480px', shrink: 0 },
                        children: {
                            name: { component: 'textField', _label: t['components.new'], _placeholder: t['components.namePlaceholder'], placement: { grow: 1 }, '<-value': `${C}.form.name` },
                            go: { component: 'button', variant: 'solid', icon: 'plus', _title: t['components.make'], on: { press: [go('create')] } }
                        }
                    }
                }
            }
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
                        content: {
                            component: 'panel',
                            padding: 'none',
                            passThrough: true,
                            layout: { type: 'column', gap: 'lg' },
                            children: {
                                ...Object.fromEntries(LAYERS.map((layer, index) => [`l_${layer.name}`, layerPanel(layer, index, t, layer.name === 'mine' ? make : {})])),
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
                                                back: { component: 'button', variant: 'ghost', tone: 'neutral', icon: 'arrow-left', _title: t['components.back'], on: { press: [{ command: 'set', target: `${C}.layer`, value: 'mine' }] } },
                                                title: { component: 'text', textRole: 'title', '<-_text': `${C}.drill.title` },
                                                note: { component: 'text', muted: true, '<-_text': `${C}.drill.note` }
                                            }
                                        },
                                        body: {
                                            component: 'panel',
                                            padding: 'none',
                                            passThrough: true,
                                            layout: { type: 'row', gap: 'lg', align: 'start' },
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
                    },
                    refused: { component: 'alert', tone: 'danger', hidden: true, placement: REFUSED_PLACEMENT, '<-_text': `${C}.failed`, '@id': 'refused' },
                    layers: {
                        component: 'card',
                        padding: 'sm',
                        elevation: 'raised',
                        placement: LAYERS_PLACEMENT,
                        layout: { type: 'column', gap: 'sm', align: 'center' },
                        children: Object.fromEntries(LAYERS.map((layer, index) => [`b_${layer.name}`, {
                            component: 'button',
                            iconPosition: 'only',
                            tone: 'neutral',
                            icon: layer.icon,
                            variant: index === 0 ? 'soft' : 'ghost',
                            '<-_title': `${C}.layers.titles.${layer.name}`,
                            on: { press: [{ command: 'set', target: `${C}.layer`, value: layer.name }] },
                            '@id': `lb_${layer.name}`
                        }]))
                    },
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `cpW_${word}` }])) }
                }
            }
        };
    }
});
