import { hearingIds, pressOf, pressRulesOf, textsOf, zoomRules } from './common.mjs';
/** The app name of Statenet's page, in every workspace that has it */
export const STATENET_APP = 'magnetic-statenet';
/** The node the page finds by its key wherever it is: the viewport, whose commands the editor's zoom runs */
export const STATENET_KEYS = { canvas: 'canvas' };
const N = '$.data.statenet';
/** The status and a refusal: across the top of the window, below the editor's name corner and its rail */
const STATUS_PLACEMENT = { x: 'calc(50% - 180px)', y: '76px', width: '360px' };
const press = pressOf(N);
const pressRules = pressRulesOf(N);
/** What the page script hears of Statenet's page: nothing; the page reads, draws and asks through its own logic */
export const STATENET_HEARING = {};
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;
/** The kinds, notes and function words of the page's cards (stateui-components' `STATENET_WORDS`) */
const KINDS = ['app', 'state', 'dataset', 'personal', 'model', 'theme', 'module', 'component', 'connection', 'endpoint', 'shared', 'otherApp', 'screen', 'binding', 'record', 'field', 'unit', 'pattern', 'person', 'instance', 'node', 'index', 'token', 'overlay', 'function', 'library'];
const NOTES = ['unused', 'anotherApp', 'more', 'person', 'lastUsed', 'entries', 'token', 'fenced', 'away', 'revision', 'orderedBy', 'held', 'overlaid', 'function', 'ofModel', 'authority', 'shared', 'defaultTheme', 'personal', 'sharedBy', 'anotherOwner', 'otherApp', 'missing'];
/** The words the page's computes read, each a hidden text of the page (`snW_<word>`), so the page's locale translates them */
const WORDS = {
    ...Object.fromEntries(KINDS.map((kind) => [`kind_${kind}`, `views.kind.${kind}`])),
    ...Object.fromEntries(NOTES.map((note) => [`note_${note}`, `views.note.${note}`])),
    ...Object.fromEntries(['compute', 'effect', 'expression', 'server', 'browser'].map((name) => [`fn_${name}`, `views.fn.${name}`])),
    ...Object.fromEntries(['machine', 'rule', 'table', 'compute', 'effect'].map((kind) => [`unit_${kind}`, `views.unit.${kind}`])),
    addTo: 'views.addTo',
    showFewer: 'views.showFewer',
    refused: 'views.refused'
};
const words = Object.fromEntries(Object.keys(WORDS).map((word) => [word, `#snW_${word}._text`]));
/** A set command */
const set = (target, value) => ({ command: 'set', target, value });
const now = '{{ nowMs() }}';
/** The page's canvas, whose commands its rules run */
const CANVAS = '#canvas';
/** Fits the tree in view, once, when the person kept no place of their own */
const FIT = [{ command: 'node-command', target: CANVAS, name: 'fit' }, set(`${N}.fitted`, true)];

/**
 * Statenet's logic (docs/design/editor-all-stateui.md, 5d). The page reads the owner's tree (`statenetRead`, from the
 * app and a stamp: the view shown, the app moved on, or a change at the side, `again`) and draws its cards and links
 * (`statenetView`), one branch showing all its parts (`opened`) and the parts made this visit (`made`) drawn too.
 * It reads where the person left the view (`kept`) and keeps it again once a pan or zoom ends (`keep`); with none
 * kept, the tree is fitted once laid out. A card chosen asks the editor to open it at the side, none chosen to close
 * it, and a branch's pill shows its parts or fewer (`statenetPick`, `ask`); a card's + asks the editor to add under it.
 * The line at the top says what the editor said last of a change at the side, or why the tree could not be read
 */
const STATENET_LOGIC = {
    ...zoomRules(N, 'statenet', [{ command: 'node-command', target: '#canvas', name: 'fit' }]),
    'computes.statenetRead': { inputs: { app: `${N}.app`, stale: `${N}.stale` }, run: fn('viewRead'), outputs: { request: `${N}.read.request` }, runs: 'browser' },
    'effects.statenetRead': { request: `${N}.read.request`, method: 'GET', route: '/edit/{app}/views/graph', status: `${N}.read.status`, value: `${N}.read.value`, error: `${N}.read.error` },
    // The view shown again, the app moved on by any writer, or a change at the side reads the tree again
    'rules.shown': { when: { path: `${N}.shown`, is: 'statenet' }, do: [set(`${N}.stale`, now)], runs: 'browser' },
    'rules.revised': { when: { path: `${N}.appRevision`, if: `${N}.shown == 'statenet'` }, do: [set(`${N}.stale`, now)], runs: 'browser' },
    'rules.again': { when: { path: `${N}.again` }, do: [set(`${N}.stale`, now)], runs: 'browser' },
    // Where the person left the view is theirs on the server, so it follows them to any browser: read once a visit
    'rules.place': { when: { path: `${N}.shown`, is: 'statenet', if: `!${N}.placed` }, do: [set(`${N}.kept.request`, { app: `{{ ${N}.app }}`, view: 'statenet', at: now })], runs: 'browser' },
    'effects.statenetKept': { request: `${N}.kept.request`, method: 'GET', route: '/edit/{app}/views/kept', status: `${N}.kept.status`, value: `${N}.kept.value`, error: `${N}.kept.error` },
    'rules.placed': {
        when: { path: `${N}.kept.value` },
        do: [
            set(`${N}.fitted`, `{{ ${N}.kept.value.place != null }}`),
            set(`${N}.view`, `{{ ${N}.kept.value.place != null ? ${N}.kept.value.place : ${N}.view }}`),
            set(`${N}.placed`, true)
        ],
        runs: 'browser'
    },
    // A refused read of the place keeps the view where it is, fitted once laid out
    'rules.notPlaced': { when: { path: `${N}.kept.status.state`, is: 'error' }, do: [set(`${N}.placed`, true)], runs: 'browser' },
    'rules.fit': { when: { path: `${N}.laidOut`, if: `${N}.placed && !${N}.fitted` }, do: FIT, runs: 'browser' },
    'rules.fitPlaced': { when: { path: `${N}.placed`, if: `${N}.placed && !${N}.fitted && size(${N}.nodes) > 0` }, do: FIT, runs: 'browser' },
    // Kept once a run of pans and zooms ends; a refusal only loses the place
    'rules.keep': {
        when: { path: `${N}.view`, debounce: 500, if: `${N}.placed` },
        do: [set(`${N}.keep.request`, { app: `{{ ${N}.app }}`, view: 'statenet', place: `{{ ${N}.view }}` })],
        runs: 'browser'
    },
    'effects.statenetKeep': { request: `${N}.keep.request`, method: 'POST', route: '/edit/{app}/views/kept', status: `${N}.keep.status`, error: `${N}.keep.error` },
    'computes.statenetView': {
        inputs: { read: `${N}.read.value`, opened: `${N}.opened`, made: `${N}.made`, ...words },
        run: fn('statenetView'),
        outputs: { nodes: `${N}.nodes`, links: `${N}.links` },
        runs: 'browser'
    },
    // The card the side shows is the one chosen; the side closed lets it go
    'rules.side': { when: { path: `${N}.side` }, do: [set(`${N}.selected`, `{{ ${N}.side }}`)], runs: 'browser' },
    'computes.statenetPick': { inputs: { selected: `${N}.selected`, opened: `${N}.opened` }, run: fn('statenetPick'), outputs: { open: `${N}.pick.open`, toggle: `${N}.pick.toggle` }, runs: 'browser' },
    'rules.toggle': { when: { path: `${N}.pick.toggle`, if: `${N}.pick.toggle != null` }, do: [set(`${N}.opened`, `{{ ${N}.pick.toggle }}`), set(`${N}.selected`, '')], runs: 'browser' },
    // The card chosen opens at the side, unless the side shows it already: the side's own card (an add opens the branch)
    // comes back as the one chosen, and asking for it again would take the place of the add
    'rules.pick': {
        when: { path: `${N}.pick.open`, if: `${N}.pick.open != null && ${N}.pick.open != ${N}.side` },
        do: [set(`${N}.ask`, { go: `{{ ${N}.pick.open == '' ? 'close' : 'open' }}`, id: `{{ ${N}.pick.open }}`, at: now })],
        runs: 'browser'
    },
    'computes.statenetSaid': {
        inputs: { readStatus: `${N}.read.status`, readError: `${N}.read.error`, ...words },
        run: fn('statenetSaid'),
        outputs: Object.fromEntries(['status', 'noStatus', 'refusal', 'noRefusal', 'refusalOpen'].map((name) => [name, `${N}.said.${name}`])),
        runs: 'browser'
    },
    // A refusal said again opens its line, which the person may have closed
    'rules.refused': { when: { path: `${N}.said.refusalOpen` }, do: [set('#snRefused.open', `{{ ${N}.said.refusalOpen }}`)], runs: 'browser' },
    ...pressRules({
        add: () => [set(`${N}.ask`, { go: 'add', id: `{{ ${N}.adding }}`, at: now })],
        none: () => [set(`${N}.selected`, '')]
    })
};
const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
/**
 * One card of the tree, drawn for each record of `nodes`: the record says how it looks. A branch, the owner and the
 * "N more" pill are pills (`corners`), a part is a raised card with its kind above its label and its note below, flat
 * when the app does not use it, with its label muted; the app being edited is selected (`current`). A part has room
 * around its texts (`padding` md), a pill and a leaf less (sm). A + adds under the record and is named by it (`addLabel`)
 */
function card() {
    return {
        component: 'card',
        '<-padding': '$row.padding',
        '<-corners': '$row.corners',
        '<-elevation': '$row.elevation',
        '<-selected': '$row.current',
        layout: { type: 'row', gap: 'md', align: 'center' },
        children: {
            body: {
                component: 'panel',
                padding: 'none',
                placement: { grow: 1 },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'column', gap: 'none' },
                        children: {
                            kind: { component: 'text', textRole: 'caption', tone: 'accent', caps: true, '<-_text': '$row.kind', '<-hidden': '$row.noKind' },
                            label: { component: 'text', textRole: 'label', '<-_text': '$row.label', '<-muted': '$row.muted' }
                        }
                    },
                    note: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.note', '<-hidden': '$row.noNote' }
                }
            },
            add: {
                component: 'button',
                icon: 'plus',
                iconPosition: 'only',
                size: 'sm',
                variant: 'ghost',
                corners: 'pill',
                tone: 'accent',
                '<-_title': '$row.addLabel',
                '<-hidden': '$row.noAdd',
                on: { press: [set(`${N}.adding`, '$row.id'), press('add')] }
            }
        }
    };
}
/**
 * Statenet as a page of Magnetic's (docs/design/magnetic-statenet-diagram.md): the owner's tree on a canvas that pans and
 * zooms, read and drawn through its own logic (`STATENET_LOGIC`). The editor hands it `app`, `appRevision`, the view
 * `shown`, the card the side shows (`side`), the parts made this
 * visit (`made`), a stamp to read again (`again`) and what its panels cover (`inset`) through its embeddedApp's
 * inputs, and takes back where the view is (`view`) and what the page asks (`ask`: open, close or add, with the card's id)
 * through its outputs. The editor's zoom runs the commands of the node keyed `canvas`
 * (`STATENET_KEYS`), wherever it is
 *
 * Its source: the editor splits it with what it binds into it (pages.mjs).
 */
export const STATENET_SOURCE = {
    records: [{ path: N, model: STATENET_APP }],
    name: STATENET_APP,
    title: 'Statenet',
    themed: true,
    required: hearingIds(STATENET_HEARING),
    logic: STATENET_LOGIC,
    keys: [STATENET_KEYS.canvas],
    sample: {
        [N]: {
            nodes: [
                { id: '$', parent: '', label: '$', kind: '', note: '', noKind: true, noNote: true, noAdd: true, addLabel: '', padding: 'sm', corners: 'pill', elevation: 'flat', current: false, muted: false, wrap: false },
                { id: '$.apps', parent: '$', label: 'apps', kind: '', note: '', noKind: true, noNote: true, noAdd: false, addLabel: 'Add to $.apps', padding: 'sm', corners: 'pill', elevation: 'flat', current: false, muted: false, wrap: false },
                { id: '$.apps.shop', parent: '$.apps', label: 'Shop', kind: 'App', note: 'The authority', noKind: false, noNote: false, noAdd: true, addLabel: '', padding: 'md', corners: 'rounded', elevation: 'raised', current: true, muted: false, wrap: false },
                { id: '$.data', parent: '$', label: 'data', kind: '', note: '', noKind: true, noNote: true, noAdd: false, padding: 'sm', corners: 'pill', elevation: 'flat', current: false, muted: false, wrap: false },
                { id: '$.data.orders', parent: '$.data', label: 'orders', kind: 'Dataset', note: 'Unused', noKind: false, noNote: false, noAdd: true, addLabel: '', padding: 'md', corners: 'rounded', elevation: 'flat', current: false, muted: true, wrap: false }
            ],
            links: [{ from: '$.apps.shop', to: '$.data.orders', kind: 'binding', label: 'Shop binds orders' }]
        }
    },
    models: {
        [STATENET_APP]: [
            field('app', 'string', ''),
            field('appRevision', 'number', 0),
            field('shown', 'string', ''),
            field('side', 'string', ''),
            field('made', 'array', []),
            field('again', 'number', 0),
            field('stale', 'number', 0),
            field('read', 'object', {}),
            field('kept', 'object', {}),
            field('keep', 'object', {}),
            field('placed', 'boolean', false),
            field('fitted', 'boolean', false),
            field('laidOut', 'boolean', false),
            field('opened', 'string', ''),
            field('nodes', 'array', []),
            field('links', 'array', []),
            field('selected', 'string', ''),
            field('pick', 'object', { open: null, toggle: null }),
            field('adding', 'string', ''),
            field('press', 'string', ''),
            field('ask', 'object', { go: '', id: '', at: 0 }),
            field('said', 'object', { status: '', noStatus: true, refusal: '', noRefusal: true, refusalOpen: false }),
            field('view', 'object', { x: 0, y: 0, zoom: 1 }),
            field('inset', 'object', { top: 0, right: 0, bottom: 0, left: 0 }),
            field('zoomGo', 'object', {})
        ]
    },
    definition: () => {
        const t = textsOf('en');
        return {
            title: t['shell.view.statenet'],
            data: { statenet: { model: STATENET_APP, scope: 'person' } },
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'adhoc' },
                children: {
                    [STATENET_KEYS.canvas]: {
                        component: 'viewport',
                        grid: true,
                        // The window less the borders around it: the editor's stage, the page's frame and its own panel
                        placement: { x: '0px', y: '0px', width: '100%', height: 'calc(100vh - 7px)' },
                        _label: t['statenet.canvas'],
                        '<-x': `${N}.view.x`,
                        '<-y': `${N}.view.y`,
                        '<-zoom': `${N}.view.zoom`,
                        '<-inset': `${N}.inset`,
                        '@id': 'canvas',
                        on: { press: [press('none')] },
                        content: {
                            component: 'treeDiagram',
                            _label: t['shell.view.statenet'],
                            twoSided: true,
                            columns: 2,
                            leafBlock: 420,
                            '<-nodes': `${N}.nodes`,
                            '<-links': `${N}.links`,
                            '<-selected': `${N}.selected`,
                            card: card(),
                            // The card chosen is brought into view
                            on: { select: [{ command: 'lookAt', target: '#canvas' }], layout: [set(`${N}.laidOut`, true)] }
                        }
                    },
                    status: {
                        component: 'card',
                        padding: 'sm',
                        corners: 'pill',
                        elevation: 'raised',
                        placement: STATUS_PLACEMENT,
                        '<-hidden': `${N}.said.noStatus`,
                        children: { text: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${N}.said.status` } }
                    },
                    refused: { component: 'alert', tone: 'danger', placement: STATUS_PLACEMENT, '<-_text': `${N}.said.refusal`, dismissible: true, '<-hidden': `${N}.said.noRefusal`, '@id': 'snRefused' },
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `snW_${word}` }])) }
                }
            }
        };
    }
};
