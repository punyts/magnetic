import { backPress, backRules, hearingIds, pressOf, pressRulesOf, textsOf } from './common.mjs';
/** The app name of the Logic view's page, in every workspace that has it */
export const LOGIC_APP = 'magnetic-logic';
/** The groups of a logic module's units and the kind of unit each holds, in the order New offers them */
export const UNIT_GROUPS = { machines: 'machine', rules: 'rule', tables: 'table', computes: 'compute', effects: 'effect' };
/** The groups of a logic module's units */
export const LOGIC_GROUPS = Object.keys(UNIT_GROUPS);
/** Where a unit runs: the lanes, in the order they show */
export const LANES = ['server', 'browser'];
const L = '$.data.logic';
const press = pressOf(L);
const pressRules = pressRulesOf(L);
/** What the page script hears of the Logic view: nothing; Back is the page's output `goBack` (6o) */
export const LOGIC_HEARING = {};
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;
/** The words the page's computes read (stateui-components' `LOGIC_WORDS`), each a hidden text of the page (`lgW_<word>`), so the page's locale translates them */
const WORDS = {
    ...Object.fromEntries(Object.values(UNIT_GROUPS).concat('guard').map((kind) => [kind, `views.unit.${kind}`])),
    ...Object.fromEntries(['reads', 'writes', 'was', 'after', 'when', 'runsWhenPressed', 'unitFailed', 'fromModule', 'mustServer', 'unitNameNeeded', 'unitTaken', 'saving', 'saved', 'refused', 'changedElsewhere'].map((word) => [word, `views.${word}`])),
    deleteConfirm: 'views.deleteUnitConfirm'
};
const words = Object.fromEntries(Object.keys(WORDS).map((word) => [word, `#lgW_${word}._text`]));
/** A set command */
const set = (target, value) => ({ command: 'set', target, value });
const now = '{{ nowMs() }}';
const written = `${L}.written.status.state`;

/**
 * The Logic view's logic (docs/design/editor-all-stateui.md, 5c). The page reads the app's units and the screens'
 * handlers (`logicRead`, from the app and a stamp) and draws a card per unit in its lane (`logicView`). A card moved
 * to the other lane, by its button or dragged on the board, and a unit deleted once the dialog confirms it are a write
 * (`logicWrite`) the editor sends through its own write effect (`logicWrite`), at the revision it holds and as a step
 * of its Undo history; a move the page refuses (a module's unit, one that must stay on the server) puts the card back.
 * New names the unit as typed (`logicNew`) and asks the editor to open it at the side, as a card pressed does (`ask`).
 * The line at the top says what happened last (`logicSaid`), and what the editor said of the unit open at the side
 */
const LOGIC_LOGIC = {
    ...backRules(L),
    // What the server says of the units (their last failures, the connections, the functions); the units themselves are
    // read in the page from the live app's document, the app's source and the library the editor hands it (6x)
    'computes.logicRun': { inputs: { app: `${L}.app`, stale: `${L}.stale` }, run: fn('viewRead'), outputs: { request: `${L}.run.request` }, runs: 'browser' },
    'effects.logicRun': { request: `${L}.run.request`, method: 'GET', route: '/edit/{app}/views/logic', status: `${L}.run.status`, value: `${L}.run.value`, error: `${L}.run.error` },
    'computes.logicRead': { inputs: { live: `${L}.live`, source: `${L}.source`, library: `${L}.library`, run: `${L}.run.value` }, run: fn('logicRead'), outputs: { read: `${L}.read.value` }, runs: 'browser' },
    // The view shown again, or the app moved on by any writer, reads the server's side again
    'rules.shown': { when: { path: `${L}.shown`, is: 'logic' }, do: [set(`${L}.stale`, now)], runs: 'browser' },
    'rules.revised': { when: { path: `${L}.appRevision`, if: `${L}.shown == 'logic'` }, do: [set(`${L}.stale`, now)], runs: 'browser' },
    'computes.logicView': {
        inputs: { read: `${L}.read.value`, chosen: `${L}.chosen`, redraw: `${L}.redraw`, ...words },
        run: fn('logicView'),
        outputs: Object.fromEntries(['units', 'handlers', 'hasUnits', 'noHandlers'].map((name) => [name, `${L}.view.${name}`])),
        runs: 'browser'
    },
    'computes.logicWrite': {
        inputs: { app: `${L}.app`, read: `${L}.read.value`, cards: `${L}.view.units`, deleting: `${L}.deleting`, go: `${L}.go`, ...words },
        run: fn('logicWrite'),
        outputs: { request: `${L}.write.request`, refusal: `${L}.writing.refusal`, question: `${L}.writing.question` },
        runs: 'browser'
    },
    // A card's button writes its lane in the board's own records: the cards are read back from them
    'rules.moved': { when: { path: `${L}.moved`, is: true }, do: [set(`${L}.view.units`, '{{ #lgLanes.records }}'), set(`${L}.moved`, false)], runs: 'browser' },
    // A move refused is said, and its card goes back to its lane
    'rules.moveRefused': {
        when: { path: `${L}.writing.refusal`, if: `${L}.writing.refusal != ''` },
        do: [set(`${L}.mine`, `{{ ${L}.writing.refusal }}`), set(`${L}.mineAt`, now), set(`${L}.redraw`, now)],
        runs: 'browser'
    },
    // A write answered lets go of what was asked; one refused puts the cards back and reads the logic again
    'rules.written': {
        when: { path: written, if: `${written} == 'ready' || ${written} == 'error'` },
        do: [
            set(`${L}.go`, ''),
            set(`${L}.deleting`, ''),
            set(`${L}.redraw`, `{{ ${written} == 'error' ? nowMs() : ${L}.redraw }}`),
            set(`${L}.stale`, `{{ ${written} == 'error' ? nowMs() : ${L}.stale }}`)
        ],
        runs: 'browser'
    },
    'computes.logicNew': { inputs: { read: `${L}.read.value`, kind: `${L}.group`, typed: `${L}.unitName`, ...words }, run: fn('logicNew'), outputs: { group: `${L}.new.group`, name: `${L}.new.name`, refusal: `${L}.new.refusal` }, runs: 'browser' },
    'computes.logicSaid': {
        inputs: { write: `${L}.written.status`, writeError: `${L}.written.error`, mine: `${L}.mine`, mineAt: `${L}.mineAt`, ...words },
        run: fn('logicSaid'),
        outputs: Object.fromEntries(['status', 'refusal', 'noRefusal', 'refusalOpen'].map((name) => [name, `${L}.said.${name}`])),
        runs: 'browser'
    },
    // A refusal said again opens its line, which the person may have closed
    'rules.refused': { when: { path: `${L}.said.refusalOpen` }, do: [set('#lgRefused.open', `{{ ${L}.said.refusalOpen }}`)], runs: 'browser' }
};
/** Asks the editor to open a unit at the side: one of the app's (unit), or a new one (group and name) */
const ask = (go, unit, group, name) => [set(`${L}.ask.go`, go), set(`${L}.ask.unit`, unit), set(`${L}.ask.group`, group), set(`${L}.ask.name`, name), set(`${L}.ask.at`, now)];
/** New: the name typed opens a new unit at the side, or the line says why it cannot */
const CREATE = [
    set(`${L}.mine`, `{{ ${L}.new.refusal }}`),
    set(`${L}.mineAt`, now),
    ...ask(`{{ ${L}.new.refusal == '' ? 'new' : '' }}`, '', `{{ ${L}.new.group }}`, `{{ ${L}.new.name }}`),
    set(`${L}.unitName`, `{{ ${L}.new.refusal == '' ? '' : ${L}.unitName }}`)
];
// What a press asks (`press`): an `on` entry writes its name, and the rule computes what it does, then lets it go
Object.assign(LOGIC_LOGIC, pressRules({
    create: () => CREATE,
    open: () => ask('open', `{{ ${L}.pressed }}`, '', ''),
    closed: () => [set(`${L}.deleting`, `{{ ${L}.go == 'delete' ? ${L}.deleting : '' }}`)]
}));

const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
const action = (icon, title, hidden, press, tone) => ({
    component: 'button',
    icon,
    iconPosition: 'only',
    size: 'sm',
    variant: 'ghost',
    _title: title,
    '<-hidden': hidden,
    ...(tone !== undefined && { tone }),
    on: { press }
});
/**
 * One unit's card in its lane, drawn for each record of `units`: its name as the card's title, its kind, what it does in a
 * line and the paths it reads and writes, and why its last run failed when it did. Pressing it asks the editor to open it at the side; its buttons move it to the other lane (as a drag on the board
 * does) and delete it, after the dialog confirms. They
 * sit in the card's row itself, since a panel that does not grow sizes to nothing there. A unit from a logic module the
 * app uses has neither (`fixed`); one that must stay on the server cannot go to the browser
 */
function unitCard(t) {
    return {
        component: 'card',
        interactive: true,
        padding: 'sm',
        '<-selected': '$row.chosen',
        '<-_title': '$row.title',
        layout: { type: 'row', gap: 'sm', align: 'start' },
        on: { press: [set(`${L}.pressed`, '$row.id'), press('open')] },
        children: {
            body: {
                component: 'panel',
                padding: 'none',
                placement: { grow: 1 },
                layout: { type: 'column', gap: 'none' },
                children: {
                    kind: { component: 'text', textRole: 'caption', tone: 'accent', caps: true, '<-_text': '$row.kind' },
                    does: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.does' },
                    paths: { component: 'text', textRole: 'caption', muted: true, truncate: 1, '<-_text': '$row.paths' },
                    failed: { component: 'text', textRole: 'caption', tone: 'danger', truncate: 2, '<-_text': '$row.failure', '<-hidden': '$row.noFailure' }
                }
            },
            // The lane is written in the board's own records, which `rules.moved` reads back into the cards the write hears
            toServer: action('chevron-left', t['views.moveToServer'], '$row.noServer', [set('$row.runs', 'server'), set(`${L}.moved`, true)]),
            toBrowser: action('chevron-right', t['views.moveToBrowser'], '$row.noBrowser', [set('$row.runs', 'browser'), set(`${L}.moved`, true)]),
            delete: action('trash', t['views.delete'], '$row.fixed', [set(`${L}.deleting`, '$row.id'), set('#lgConfirm.open', true)], 'danger')
        }
    };
}
/**
 * The Logic view as a page of Magnetic's (docs/design/magnetic-editor-in-page.md, B4b): the app's units in two lanes,
 * Server and Browser, and the screens' handlers below. The page reads and writes through its own logic (`LOGIC_LOGIC`).
 * The editor hands it `app`, `appRevision`, the view `shown`, `noBack`, the unit open at the side (`chosen`),
 * and how its write effect stands (`written`) through its embeddedApp's inputs,
 * and takes the page's write (`write.request`) and what it asks (`ask`) and `goBack` (Back
 * pressed) through its outputs. Its data holds the read's holder `read`, what it shows (`view`), the kind and name of a new
 * unit (`group`, `unitName`, `new`), the unit Delete was pressed for (`deleting`), the delete confirmed (`go`),
 * what the write says (`writing`), its own refusal (`mine` at `mineAt`) and the line it says (`said`)
 *
 * Its source: the editor splits it with what it binds into it (pages.mjs).
 */
export const LOGIC_SOURCE = {
    records: [{ path: L, model: LOGIC_APP }],
    name: LOGIC_APP,
    title: 'Logic',
    themed: true,
    required: hearingIds(LOGIC_HEARING),
    logic: LOGIC_LOGIC,
    sample: {
        [L]: {
            view: {
                units: [
                    { id: 'machines.checkout', runs: 'server', order: 1, kind: 'Machine', title: 'checkout', does: 'idle → paying when $.data.cart.pay', paths: 'reads $.data.cart', chosen: false, fixed: false, noServer: true, noBrowser: true, failure: '', noFailure: true },
                    { id: 'rules.total', runs: 'browser', order: 1, kind: 'Rule', title: 'total', does: 'when $.data.cart.items → set', paths: 'writes $.data.cart.total', chosen: false, fixed: false, noServer: false, noBrowser: true, failure: 'Failed when it last ran: "increment" needs numbers', noFailure: false }
                ],
                handlers: [{ id: 'h1', screen: 'cart', does: '.pay · press → set $.data.cart.paying' }],
                hasUnits: true,
                noHandlers: false
            }
        }
    },
    models: {
        [LOGIC_APP]: [
            field('app', 'string', ''),
            field('appRevision', 'number', 0),
            field('shown', 'string', ''),
            field('noBack', 'boolean', true),
            field('backPressed', 'boolean', false),
            field('goBack', 'number', 0),
            field('chosen', 'string', ''),
            field('written', 'object', {}),
            field('stale', 'number', 0),
            field('read', 'object', {}),
            field('run', 'object', {}),
            field('live', 'any'),
            field('source', 'object', {}),
            field('library', 'object', {}),
            field('redraw', 'number', 0),
            field('moved', 'boolean', false),
            field('view', 'object', { units: [], handlers: [], hasUnits: true, noHandlers: true }),
            field('group', 'string', 'rules'),
            field('unitName', 'string', ''),
            field('new', 'object', { group: 'rules', name: '', refusal: '' }),
            field('deleting', 'string', ''),
            field('go', 'string', ''),
            field('write', 'object', {}),
            field('writing', 'object', { refusal: '', question: '' }),
            field('mine', 'string', ''),
            field('mineAt', 'number', 0),
            field('said', 'object', { status: '', refusal: '', noRefusal: true, refusalOpen: false }),
            field('ask', 'object', { go: '', unit: '', group: '', name: '', at: 0 }),
            field('press', 'string', ''),
            field('pressed', 'string', '')
        ]
    },
    definition: () => {
        const t = textsOf('en');
        return {
            title: t['shell.view.logic'],
            data: { logic: { model: LOGIC_APP, scope: 'person' } },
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
                            back: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.backToGraph'], hidden: true, '@id': 'back', on: backPress(L) },
                            group: {
                                component: 'selectField',
                                _label: t['views.unitKind'],
                                width: '18ch',
                                size: 'sm',
                                options: Object.fromEntries(Object.entries(UNIT_GROUPS).map(([group, kind]) => [group, { _label: t[`views.unit.${kind}`] }])),
                                '<-value': `${L}.group`
                            },
                            unitName: { component: 'textField', _label: t['views.unitName'], width: '18ch', size: 'sm', '<-value': `${L}.unitName` },
                            create: { component: 'button', size: 'sm', icon: 'plus', _title: t['views.newUnit'], on: { press: [press('create')] } },
                            status: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, align: 'end', '<-_text': `${L}.said.status` }
                        }
                    },
                    refused: { component: 'alert', tone: 'danger', '<-_text': `${L}.said.refusal`, dismissible: true, '<-hidden': `${L}.said.noRefusal`, '@id': 'lgRefused' },
                    none: { component: 'text', muted: true, _text: t['views.noUnits'], '<-hidden': `${L}.view.hasUnits` },
                    notes: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'md' },
                        children: {
                            server: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, _text: t['views.lane.server'] },
                            browser: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, _text: t['views.lane.browser'] }
                        }
                    },
                    lanes: {
                        component: 'board',
                        '@id': 'lgLanes',
                        columnField: 'runs',
                        orderField: 'order',
                        labelField: 'title',
                        cardHeight: 'lg',
                        theme: { board: { column: '440px', height: '420px' } },
                        columns: Object.fromEntries(LANES.map((lane) => [lane, { _title: t[`views.runs.${lane}`] }])),
                        '<-records': `${L}.view.units`,
                        card: unitCard(t)
                    },
                    handlersTitle: { component: 'text', textRole: 'label', _text: t['views.handlers'], '<-hidden': `${L}.view.noHandlers` },
                    handlersNote: { component: 'text', textRole: 'caption', muted: true, _text: t['views.handlersNote'], '<-hidden': `${L}.view.noHandlers` },
                    handlers: {
                        component: 'list',
                        divided: true,
                        placement: { height: '160px' },
                        '<-hidden': `${L}.view.noHandlers`,
                        '<-items': `${L}.view.handlers`,
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center' },
                            children: {
                                screen: { component: 'text', textRole: 'label', '<-_text': '$row.screen' },
                                does: { component: 'text', truncate: 1, placement: { grow: 1 }, '<-_text': '$row.does' }
                            }
                        }
                    },
                    // Delete, confirmed with the unit's name; closed without Delete, it lets go of the unit
                    confirm: {
                        component: 'modal',
                        width: 'sm',
                        _title: t['views.delete'],
                        _closeLabel: t['screens.cancel'],
                        '@id': 'lgConfirm',
                        on: { close: [press('closed')] },
                        body: { component: 'text', '<-_text': `${L}.writing.question` },
                        footer: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center', justify: 'end' },
                            children: {
                                cancel: { component: 'button', variant: 'ghost', _title: t['screens.cancel'], on: { press: [set('#lgConfirm.open', false), set(`${L}.deleting`, '')] } },
                                remove: { component: 'button', variant: 'solid', tone: 'danger', _title: t['views.delete'], on: { press: [set(`${L}.go`, 'delete'), set('#lgConfirm.open', false)] } }
                            }
                        }
                    },
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `lgW_${word}` }])) }
                }
            }
        };
    }
};
