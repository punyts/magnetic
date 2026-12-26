import { hearingIds, pressOf, pressRulesOf, textsOf } from './common.mjs';
import { EDITOR_TEXTS } from './texts.mjs';
/** The app name of the side panel's page, in every workspace that has it */
export const SIDE_APP = 'magnetic-side';
/** The types a model's field takes, as `ui_model_write` takes them */
export const FIELD_TYPES = ['string', 'number', 'integer', 'boolean', 'array', 'object', 'any', 'url'];
/** The methods an endpoint of a connection takes */
export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
/** Hidden while the path holds true: the panel's data is the page's own logic's, so every flag is a link */
const hiddenBy = (path) => ({ '<-hidden': path });
const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
const options = (values) => Object.fromEntries(values.map((value) => [value, { _label: value }]));
const row = (children, hidden) => ({
    component: 'panel',
    padding: 'none',
    layout: { type: 'row', gap: 'sm', align: 'end', wrap: true },
    ...(hidden !== undefined && hiddenBy(hidden)),
    children
});
const column = (children, hidden) => ({
    component: 'panel',
    padding: 'none',
    layout: { type: 'column', gap: 'sm' },
    ...(hidden !== undefined && hiddenBy(hidden)),
    children
});
/** The side's own state: what it opened, its reads and writes, what a button asked for and the logic unit open */
const S = '$.data.side';
const press = pressOf(S);
const pressRules = pressRulesOf(S);
/** A set command */
const set = (target, value) => ({ command: 'set', target, value });
/** The lists whose rows take what is typed, read back from their own items into the side's data */
const TYPED_BACK = [
    set('$.data.form.form.record', '{{ #sdRecord.items }}'),
    set('$.data.dataset.records', '{{ #sdRecords.items }}'),
    set('$.data.model.fields', '{{ #sdFields.items }}')
];

const now = '{{ nowMs() }}';
/** A button's press asks for what its name says (`sideAct`), with the row it is on (`arg`) */
const asks = (name, arg) => [...(arg === undefined ? [] : [set(`${S}.arg`, arg)]), set(`${S}.pressed`, name)];
/** An edit of the logic unit open (`sideUnit`), with the line it is on */
const edits = (go, arg) => [...(arg === undefined ? [] : [set(`${S}.arg`, arg)]), set(`${S}.unitPressed`, go)];
const act = (title, name, hidden, extra = {}) => ({
    component: 'button',
    size: 'sm',
    variant: 'outline',
    _title: title,
    ...hiddenBy(hidden),
    ...Object.fromEntries(Object.entries(extra).filter(([key]) => key !== 'arg')),
    on: { press: asks(name, extra.arg) }
});
const remove = (title, on, hidden) => ({
    component: 'button',
    icon: 'x',
    iconPosition: 'only',
    size: 'sm',
    variant: 'ghost',
    tone: 'danger',
    '<-_title': title,
    ...hiddenBy(hidden),
    on: { press: on }
});
const note = (text, hidden) => ({ component: 'text', textRole: 'caption', muted: true, '<-_text': text, ...hiddenBy(hidden) });
/**
 * The side panel's data by namespace, each with every section hidden: one record at `$.data.<namespace>` with a model
 * of its own (`magnetic-side-<namespace>`), named for the part of the panel its fields are about. A field's name is
 * unique across the namespaces, so the tree names a field alone and `SIDE_FIELDS` says where it is; `sideShow`
 * (stateui-components) writes the same records
 */
export const SIDE_RECORDS = {
    // The part shown: its title, its notes, and which of the things to do with it are offered
    part: {
        title: '',
        note: '',
        detail: '',
        path: '',
        noNote: true,
        noDetail: true,
        noPath: true,
        noNotes: true,
        noActions: true,
        noOpenApp: true,
        noOpenLogic: true,
        noEditTheme: true,
        noMakeDefault: true,
        noRemoveTheme: true,
        noUse: true,
        noOpenConnections: true
    },
    // The screens or functions of the part, each pressed to show it
    links: { links: [], linksTitle: '', noLinks: true },
    // The form that adds something: what is typed (`form`), its labels and choices, and its button
    form: {
        form: { name: '', choice: '', second: '', record: [] },
        formNote: '',
        nameLabel: '',
        choiceLabel: '',
        secondLabel: '',
        choices: {},
        submitText: '',
        noForm: true,
        noName: true,
        noChoice: true,
        noSecond: true,
        noRecord: true
    },
    // A logic unit as a form: its lines, a note (why it shows as JSON, a refusal), who made it, and the switch to JSON and back
    unit: {
        unitLines: [],
        unitNote: '',
        noUnitNote: true,
        madeBy: '',
        noMadeBy: true,
        openPartText: '',
        noJsonSwitch: true,
        noFormSwitch: true,
        noUnit: true,
        noUnitPart: true
    },
    // JSON to edit, and a function's schemas
    code: { code: '', codeLabel: '', noCode: true, noSave: true, noDelete: true, inputs: '', outputs: '', noInputs: true, noOutputs: true },
    // A dataset's records, and the line under them: that there are more, or what a function is
    dataset: { records: [], noRecords: true, more: '', noMore: true },
    // A model's fields
    model: { fields: [], noFields: true },
    // A connection: its base URL, a new secret, its endpoints and what a try answered
    connection: { baseUrl: '', secret: '', noManage: true, noSecret: true, noConnect: true, endpoints: [], noEndpoints: true, tried: '', noTried: true }
};
/** The model of a namespace of the side panel's data */
const modelOf = (namespace) => `${SIDE_APP}-${namespace}`;
/** Where each field of the panel's data is: `title` at `$.data.part.title`, made from the records */
const SIDE_FIELDS = (() => {
    const paths = {};
    for (const [namespace, blank] of Object.entries(SIDE_RECORDS)) {
        for (const name of Object.keys(blank)) {
            if (paths[name] !== undefined)
                throw new Error(`The side panel's field ${name} is in two namespaces`);
            paths[name] = `$.data.${namespace}.${name}`;
        }
    }
    return paths;
})();
/** The data path of a field of the side panel, or of a part of one (`form.name`) */
function s(field) {
    const [name, ...rest] = field.split('.');
    const path = SIDE_FIELDS[name];
    if (path === undefined)
        throw new Error(`The side panel has no field ${String(name)}`);
    return [path, ...rest].join('.');
}
/** What the page script hears of the side panel: nothing; the page reads, shows and writes through its own logic */
export const SIDE_HEARING = {};
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;
/** The kinds, notes and function words of Statenet's nodes the side says (stateui-components' `STATENET_WORDS`) */
const KINDS = ['app', 'state', 'dataset', 'personal', 'model', 'theme', 'module', 'component', 'connection', 'endpoint', 'shared', 'otherApp', 'screen', 'binding', 'record', 'field', 'unit', 'pattern', 'person', 'instance', 'node', 'index', 'token', 'overlay', 'function', 'library'];
const NOTES = ['unused', 'anotherApp', 'more', 'person', 'lastUsed', 'entries', 'token', 'fenced', 'away', 'revision', 'orderedBy', 'held', 'overlaid', 'function', 'ofModel', 'authority', 'shared', 'defaultTheme', 'personal', 'sharedBy', 'anotherOwner', 'otherApp', 'missing'];
/** The keys of the side's own words (stateui-components' `SIDE_WORDS`), besides the logic forms' (`views.logic.*`) */
const OWN_WORDS = [
    'views.create', 'views.name', 'views.noFreeDataset', 'views.dataset', 'views.bindingName', 'views.bindingAuto', 'views.newTheme', 'views.themeName', 'views.preset',
    'views.needModel', 'views.model', 'views.firstRecord', 'views.fieldName', 'views.fieldType', 'views.fieldNameNeeded', 'views.needBinding', 'views.worksOn',
    'views.unitKind', 'views.unitName', 'views.unitBody', 'views.connectionsPage', 'views.note.anotherApp', 'views.uses', 'views.screens', 'views.noScreens',
    'views.note.unused', 'views.note.defaultTheme', 'views.removeThemeConfirm', 'views.placedOn', 'views.componentNote', 'views.notPlaced', 'views.moduleNote',
    'views.fromModule', 'views.removeUnitAsk', 'views.personNote', 'views.instanceNote', 'views.libraryNote', 'views.fn.fixed', 'views.functionNote', 'views.ofModel',
    'views.noFields', 'views.removeRecord', 'views.moreRecords', 'views.newRecord', 'views.add', 'views.removeRecordAsk', 'views.recordEmpty', 'views.removeField',
    'views.addField', 'views.removeFieldAsk', 'views.stateNote', 'views.secretSet', 'views.secretNotSet', 'views.removeEndpoint', 'views.noManage', 'views.addEndpoint',
    'views.endpointName', 'views.method', 'views.endpointPath', 'views.removeEndpointAsk', 'views.notJson', 'views.saving', 'views.saved', 'views.changedElsewhere',
    'views.refused', 'views.themeTaken', 'views.unreachable', 'views.loadFailed', 'views.addTo', 'views.kind.function', 'views.kind.connection', 'views.kind.theme',
    ...['app', 'screen', 'binding', 'theme', 'dataset', 'model', 'module', 'unit'].map((add) => `views.new.${add}`),
    ...['theme', 'dataset', 'model', 'module', 'component', 'connection'].map((kind) => `views.kind.${kind}`),
    ...['machine', 'rule', 'table', 'compute', 'effect'].map((kind) => `views.unit.${kind}`),
    ...['none', 'key', 'oauth-client', 'oauth-code'].map((kind) => `views.auth.${kind}`),
    'views.runs.server', 'views.runs.browser', 'inspect.expressionInvalid', 'inspect.expressionBraces', 'inspect.expressionBrackets', 'inspect.expressionFunction'
];
/**
 * The words the side's functions read, by the name each is read as (a key with `_` for each `.`, and Statenet's own
 * names), each a hidden text of the page (`sdW_<name>`), so the page's locale translates them; `sideWords` gathers them
 */
const WORDS = Object.fromEntries(Object.entries({
    ...Object.fromEntries(KINDS.map((kind) => [`kind_${kind}`, `views.kind.${kind}`])),
    ...Object.fromEntries(NOTES.map((name) => [`note_${name}`, `views.note.${name}`])),
    ...Object.fromEntries(['compute', 'effect', 'expression', 'server', 'browser'].map((name) => [`fn_${name}`, `views.fn.${name}`])),
    ...Object.fromEntries(['machine', 'rule', 'table', 'compute', 'effect'].map((kind) => [`unit_${kind}`, `views.unit.${kind}`])),
    ...Object.fromEntries([...new Set([...OWN_WORDS, ...Object.keys(EDITOR_TEXTS).filter((key) => key.startsWith('views.logic.'))])].map((key) => [key.replace(/[.-]/g, '_'), key]))
}).filter(([, key]) => key in EDITOR_TEXTS));
const W = `${S}.words`;
/** A request's state */
const state = (name) => `${S}.${name}.status.state`;
/** The writes a button asks for, each a request effect of its own */
const WRITES = ['appWrite', 'partWrite', 'screenWrite', 'newApp'];
/** What the side does once a write is answered, by what the button asked (`after.go`) */
const AFTER = `${S}.asked.after`;
/**
 * A write answered: said, the part it made drawn this visit, and what the button asked for after. Answered or refused,
 * the press is let go (`act` emptied, so `sideAct` asks for nothing more): the act holds what was sent, a connection's
 * secret too, and keeps none of it past the answer
 */
const letGo = set(`${S}.act`, {});
const answered = (name) => ({
    [`rules.${name}Loading`]: { when: { path: state(name), is: 'loading' }, do: [set(`${S}.event`, { state: 'loading', at: now })], runs: 'browser' },
    [`rules.${name}Ready`]: {
        when: { path: state(name), is: 'ready' },
        do: [
            set(`${S}.event`, { state: 'ready', at: now }),
            set(`${S}.done`, { value: `{{ ${S}.${name}.value }}`, at: now }),
            set(`${S}.answered`, { name, go: `{{ ${AFTER}.go }}`, id: `{{ ${AFTER}.id }}`, at: now }),
            letGo
        ],
        runs: 'browser'
    },
    // Refused: said; refused because it changed elsewhere, what shows is read again
    [`rules.${name}Error`]: {
        when: { path: state(name), is: 'error' },
        do: [set(`${S}.event`, { state: 'error', error: `{{ ${S}.${name}.error }}`, at: now }), set(`${S}.again`, `{{ ${S}.${name}.error.status == 409 ? nowMs() : ${S}.again }}`), letGo],
        runs: 'browser'
    }
});
const A = `${S}.answered`;
/**
 * The side panel's logic (docs/design/editor-all-stateui.md, 5d). The editor hands it what Statenet asks (`netAsk`:
 * open a card, add under it, close) and what the Logic view asks (`unitAsk`: open a unit or a new one, with the app's
 * scope for the forms). A card opened reads the tree (`graph`) and the part or running state it shows (`sideReads`:
 * `part`, `state`); a screen goes to the Screens view instead. A unit opened reads the logic and starts its form
 * (`sideUnit`). `sideShow` makes what the panel shows from them. A button's press snapshots what the side holds into
 * `act`, and `sideAct` makes the write it asks for (the app at the revision the editor holds, a part at its own, a
 * screen, a new app), the question a removal asks first, where the editor goes or a note; once the write is answered
 * the side closes, reads again or opens what it made. A unit's Save goes through the editor's `logicWrite`, a step of
 * the Undo history. The line at the top says saving, saved or why a write was refused (`sideSaid`)
 */
const SIDE_LOGIC = {
    'computes.sideWords': { inputs: Object.fromEntries(Object.keys(WORDS).map((word) => [word, `#sdW_${word}._text`])), run: fn('sideWords'), outputs: { words: W }, runs: 'browser' },
    // Statenet asks: a card opened or added to, or the side closed
    'rules.netAsk': {
        when: { path: `${S}.netAsk.at` },
        do: [
            set(`${S}.hidden`, `{{ ${S}.netAsk.go == 'close' || ${S}.netAsk.id == '' ? true : false }}`),
            set(`${S}.open`, `{{ ${S}.netAsk.go == 'close' || ${S}.netAsk.id == '' ? ${S}.open : { from: 'net', go: ${S}.netAsk.go, id: ${S}.netAsk.id, at: nowMs() } }}`)
        ],
        runs: 'browser'
    },
    // The Logic view asks: a unit opened, or a new one, read from the logic once more
    'rules.unitAsk': {
        when: { path: `${S}.unitAsk.at` },
        do: [
            set(`${S}.hidden`, false),
            set(`${S}.open`, { from: 'logic', go: `{{ ${S}.unitAsk.go }}`, id: `{{ ${S}.unitAsk.go == 'new' ? ${S}.unitAsk.group + '.' + ${S}.unitAsk.name : ${S}.unitAsk.unit }}`, at: now }),
            set(`${S}.starting`, true),
            set(`${S}.logic.request`, { app: `{{ ${S}.app }}`, at: now })
        ],
        runs: 'browser'
    },
    // What opened: the card Statenet lights, the unit the Logic view lights, and the tree read again
    'rules.opened': {
        when: { path: `${S}.open.at` },
        do: [
            set(`${S}.hidden`, false),
            set(`${S}.node`, `{{ ${S}.open.from == 'net' ? ${S}.open.id : '' }}`),
            set(`${S}.chosen`, `{{ ${S}.open.from == 'logic' ? ${S}.open.id : '' }}`),
            set(`${S}.tried`, null),
            set(`${S}.stale`, now)
        ],
        runs: 'browser'
    },
    // Closed: nothing lit
    'rules.closed': { when: { path: `${S}.hidden`, is: true }, do: [set(`${S}.node`, ''), set(`${S}.chosen`, '')], runs: 'browser' },
    // The app moved on by any writer: the tree again, and the unit open read again to see whether it changed
    'rules.revised': {
        when: { path: `${S}.appRevision`, if: `!${S}.hidden` },
        do: [set(`${S}.stale`, now), set(`${S}.logic.request`, `{{ ${S}.open.from == 'logic' && ${S}.unit.saving == 0 ? { app: ${S}.app, at: nowMs() } : ${S}.logic.request }}`)],
        runs: 'browser'
    },
    'rules.again': { when: { path: `${S}.again` }, do: [set(`${S}.stale`, now)], runs: 'browser' },
    'computes.sideGraph': { inputs: { app: `${S}.app`, stale: `${S}.stale` }, run: fn('viewRead'), outputs: { request: `${S}.graph.request` }, runs: 'browser' },
    'effects.sideGraph': { request: `${S}.graph.request`, method: 'GET', route: '/edit/{app}/views/graph', status: `${S}.graph.status`, value: `${S}.graph.value`, error: `${S}.graph.error` },
    'computes.sideReads': {
        inputs: { app: `${S}.app`, open: `${S}.open`, graph: `${S}.graph.value`, again: `${S}.again` },
        run: fn('sideReads'),
        outputs: { part: `${S}.part.request`, state: `${S}.state.request`, go: `${S}.screenGo` },
        runs: 'browser'
    },
    'effects.sidePart': { request: `${S}.part.request`, method: 'GET', route: '/edit/{app}/views/part', status: `${S}.part.status`, value: `${S}.part.value`, error: `${S}.part.error` },
    'effects.sideState': { request: `${S}.state.request`, method: 'GET', route: '/edit/{app}/views/state', status: `${S}.state.status`, value: `${S}.state.value`, error: `${S}.state.error` },
    'effects.sideLogic': { request: `${S}.logic.request`, method: 'GET', route: '/edit/{app}/views/logic', status: `${S}.logic.status`, value: `${S}.logic.value`, error: `${S}.logic.error` },
    // The units are read in the page from the live app's document, the app's source and the library the editor hands it,
    // with what the server says of them (6x)
    'computes.sideLogicRead': { inputs: { live: `${S}.live`, source: `${S}.source`, library: `${S}.library`, run: `${S}.logic.value` }, run: fn('logicRead'), outputs: { read: `${S}.logicRead` }, runs: 'browser' },
    // A screen opened is shown in the Screens view, not at the side
    'rules.screen': { when: { path: `${S}.screenGo`, if: `${S}.screenGo != null` }, do: [set(`${S}.go`, `{{ ${S}.screenGo }}`), set(`${S}.hidden`, true)], runs: 'browser' },
    // A read refused is said
    ...Object.fromEntries(['graph', 'part', 'state', 'logic'].map((name) => [
        `rules.${name}Refused`,
        { when: { path: state(name), is: 'error' }, do: [set(`${S}.event`, { state: 'error', error: `{{ ${S}.${name}.error }}`, at: now })], runs: 'browser' }
    ])),
    // The logic read: a unit asked for starts its form; the read again after its save, or after the app moved on, keeps it
    'rules.logicRead': {
        when: { path: `${S}.logic.value` },
        do: [
            set(`${S}.unitEdit`, `{{ ${S}.starting ? { go: 'start', at: nowMs(), open: ${S}.unitAsk, logic: ${S}.logicRead, scope: ${S}.unitAsk.scope } : { go: ${S}.unit.saving > 0 ? 'saved' : 'reread', at: nowMs(), logic: ${S}.logicRead, code: $.data.code.code } }}`),
            set(`${S}.starting`, false)
        ],
        runs: 'browser'
    },
    // The unit's form: an edit applied to the state it was, drawn
    'computes.sideUnit': { inputs: { base: `${S}.unitBase`, edit: `${S}.unitEdit`, words: W }, run: fn('sideUnit'), outputs: { unit: `${S}.unit`, request: `${S}.unitRequest` }, runs: 'browser' },
    'rules.unitKept': { when: { path: `${S}.unit` }, do: [set(`${S}.unitBase`, `{{ ${S}.unit }}`)], runs: 'browser' },
    // An edit of the unit pressed, with the lines and the code as typed
    'rules.unitPressed': {
        when: { path: `${S}.unitPressed`, if: `${S}.unitPressed != '' && ${S}.open.from == 'logic'` },
        do: [
            set(`${S}.unitEdit`, { go: `{{ ${S}.unitPressed }}`, id: `{{ ${S}.arg }}`, at: now, rows: '{{ #sdUnitLines.items }}', code: '{{ $.data.code.code }}', app: `{{ ${S}.app }}`, logic: `{{ ${S}.logicRead }}` }),
            set(`${S}.unitPressed`, '')
        ],
        runs: 'browser'
    },
    'rules.unitPressedElsewhere': { when: { path: `${S}.unitPressed`, if: `${S}.unitPressed != '' && ${S}.open.from != 'logic'` }, do: [set(`${S}.unitPressed`, '')], runs: 'browser' },
    // The unit's save, as the editor's logicWrite answers it: said, and the logic read again, or the refusal on its line
    'rules.unitSaving': { when: { path: `${S}.written.status.state`, is: 'loading', if: `${S}.unit.saving > 0` }, do: [set(`${S}.event`, { state: 'loading', at: now })], runs: 'browser' },
    'rules.unitSaved': {
        when: { path: `${S}.written.status.state`, is: 'ready', if: `${S}.unit.saving > 0` },
        do: [set(`${S}.event`, { state: 'ready', at: now }), set(`${S}.logic.request`, { app: `{{ ${S}.app }}`, at: now })],
        runs: 'browser'
    },
    'rules.unitRefused': {
        when: { path: `${S}.written.status.state`, is: 'error', if: `${S}.unit.saving > 0` },
        do: [set(`${S}.unitEdit`, { go: 'refused', at: now, error: `{{ ${S}.written.error }}` })],
        runs: 'browser'
    },
    'computes.sideShow': {
        inputs: { open: `${S}.open`, graph: `${S}.graph.value`, read: `${S}.part.value`, state: `${S}.state.value`, tried: `${S}.tried`, chose: `${S}.chose`, unitState: `${S}.unit`, words: W },
        run: fn('sideShow'),
        outputs: Object.fromEntries(Object.keys(SIDE_RECORDS).map((namespace) => [namespace, `$.data.${namespace}`])),
        runs: 'browser'
    },
    // A button pressed: what the side holds as it was then, so a read again after does not make it again. What is typed
    // in a list's rows is in the list's own items, so they are read back first
    'rules.pressed': {
        when: { path: `${S}.pressed`, if: `${S}.pressed != ''` },
        do: [
            ...TYPED_BACK,
            set(`${S}.act`, {
                name: `{{ ${S}.pressed }}`,
                arg: `{{ ${S}.arg }}`,
                at: now,
                app: `{{ ${S}.app }}`,
                open: `{{ ${S}.open }}`,
                graph: `{{ ${S}.graph.value }}`,
                part: `{{ ${S}.part.value }}`,
                state: `{{ ${S}.state.value }}`,
                form: '{{ $.data.form.form }}',
                code: '{{ $.data.code.code }}',
                records: '{{ $.data.dataset.records }}',
                fields: '{{ $.data.model.fields }}',
                baseUrl: '{{ $.data.connection.baseUrl }}',
                secret: '{{ $.data.connection.secret }}'
            }),
            set(`${S}.pressed`, '')
        ],
        runs: 'browser'
    },
    'computes.sideAct': {
        inputs: { act: `${S}.act`, confirmed: `${S}.confirmed`, words: W },
        run: fn('sideAct'),
        outputs: { ...Object.fromEntries(WRITES.map((name) => [name, `${S}.${name}.request`])), ask: `${S}.asked.ask`, go: `${S}.asked.go`, note: `${S}.asked.note`, after: AFTER },
        runs: 'browser'
    },
    'effects.sideAppWrite': { request: `${S}.appWrite.request`, method: 'POST', route: '/edit/{app}/views/{what}', status: `${S}.appWrite.status`, value: `${S}.appWrite.value`, error: `${S}.appWrite.error`, revision: { at: `${S}.appRevision`, from: 'appRevision' } },
    'effects.sidePartWrite': { request: `${S}.partWrite.request`, method: 'POST', route: '/edit/{app}/views/{what}', status: `${S}.partWrite.status`, value: `${S}.partWrite.value`, error: `${S}.partWrite.error` },
    'effects.sideScreenWrite': { request: `${S}.screenWrite.request`, method: 'POST', route: '/edit/{app}/screens', status: `${S}.screenWrite.status`, value: `${S}.screenWrite.value`, error: `${S}.screenWrite.error`, revision: { at: `${S}.appRevision`, from: 'revision' } },
    'effects.sideNewApp': { request: `${S}.newApp.request`, method: 'POST', route: '/new', status: `${S}.newApp.status`, value: `${S}.newApp.value`, error: `${S}.newApp.error` },
    ...Object.assign({}, ...WRITES.map(answered)),
    // A removal asks first: confirmed, the same act asks for the write
    'rules.ask': { when: { path: `${S}.asked.ask`, if: `${S}.asked.ask != null` }, do: [set(`${S}.question`, `{{ ${S}.asked.ask.question }}`), set('#sdConfirm.open', true)], runs: 'browser' },
    // Somewhere to go: a function of a library opens at the side, anything else is the editor's
    'rules.go': {
        when: { path: `${S}.asked.go`, if: `${S}.asked.go != null` },
        do: [
            set(`${S}.open`, `{{ ${S}.asked.go.to == 'node' ? { from: 'net', go: 'open', id: ${S}.asked.go.id, at: nowMs() } : ${S}.open }}`),
            set(`${S}.go`, `{{ ${S}.asked.go.to == 'node' ? ${S}.go : ${S}.asked.go }}`)
        ],
        runs: 'browser'
    },
    // Once answered: the side closes, reads again, opens what it made, goes to the app made or the connection's page
    'rules.afterClose': { when: { path: `${A}.at`, if: `${A}.go == 'close'` }, do: [set(`${S}.hidden`, true), set(`${S}.again`, now)], runs: 'browser' },
    'rules.afterReopen': { when: { path: `${A}.at`, if: `${A}.go == 'reopen' || ${A}.go == 'stay'` }, do: [set(`${S}.again`, now)], runs: 'browser' },
    'rules.afterOpen': { when: { path: `${A}.at`, if: `${A}.go == 'open'` }, do: [set(`${S}.again`, now), set(`${S}.open`, { from: 'net', go: 'open', id: `{{ ${A}.id }}`, at: now })], runs: 'browser' },
    'rules.afterApp': { when: { path: `${A}.at`, if: `${A}.go == 'app'` }, do: [set(`${S}.go`, { to: 'app', id: `{{ ${S}.done.value.id }}`, at: now })], runs: 'browser' },
    'rules.afterConnection': {
        when: { path: `${A}.at`, if: `${A}.go == 'connection'` },
        do: [
            set(`${S}.go`, `{{ ${S}.done.value.continueTo != null ? { to: 'url', url: ${S}.done.value.continueTo.url, at: nowMs() } : ${S}.go }}`),
            set(`${S}.tried`, `{{ ${S}.done.value.tried != null ? ${S}.done.value.tried : ${S}.tried }}`),
            set(`${S}.again`, `{{ ${S}.done.value.continueTo == null && ${S}.done.value.tried == null ? nowMs() : ${S}.again }}`),
            // The secret typed is the connection's now: the field keeps none
            set('$.data.connection.secret', '')
        ],
        runs: 'browser'
    },
    'computes.sideMade': { inputs: { made: `${S}.made`, done: `${S}.done` }, run: fn('sideMade'), outputs: { next: `${S}.madeNow` }, runs: 'browser' },
    'rules.made': { when: { path: `${S}.madeNow` }, do: [set(`${S}.made`, `{{ ${S}.madeNow }}`)], runs: 'browser' },
    // A choice in the form keeps what is typed and draws the form for it again
    ...pressRules({
        close: () => [set(`${S}.hidden`, true)],
        choose: () => [...TYPED_BACK, set(`${S}.chose`, { form: '{{ $.data.form.form }}', at: now })],
        confirm: () => [set(`${S}.confirmed`, `{{ ${S}.act.at }}`), set('#sdConfirm.open', false)],
        openPart: () => [set(`${S}.go`, { to: 'inspect', path: `{{ ${S}.unit.madeBy.path }}`, screen: `{{ ${S}.unit.madeBy.screen }}`, at: now })]
    }),
    'computes.sideSaid': {
        inputs: { event: `${S}.event`, note: `${S}.asked.note`, words: W },
        run: fn('sideSaid'),
        outputs: Object.fromEntries(['status', 'noStatus', 'refusal', 'noRefusal', 'refusalOpen'].map((name) => [name, `${S}.said.${name}`])),
        runs: 'browser'
    },
    // Saved goes after a moment, keeping the save's time, so a note made since (a button's refusal) stays; a refusal
    // said again opens its line, which the person may have closed
    'rules.savedGone': { when: { path: `${S}.event`, debounce: 1500, if: `${S}.event.state == 'ready'` }, do: [set(`${S}.event`, { state: '', at: `{{ ${S}.event.at }}` })], runs: 'browser' },
    'rules.refused': { when: { path: `${S}.said.refusalOpen` }, do: [set('#sdRefused.open', `{{ ${S}.said.refusalOpen }}`)], runs: 'browser' }
};
/** The side's own state, as its model holds it at first */
const SIDE_STATE = {
    app: '', appRevision: 0, hidden: true, words: {},
    netAsk: { go: '', id: '', at: 0 }, unitAsk: { go: '', unit: '', group: '', name: '', scope: {}, at: 0 },
    open: { from: '', go: '', id: '', at: 0 }, node: '', chosen: '', go: { to: '', at: 0 }, screenGo: null,
    stale: 0, again: 0, graph: {}, part: {}, state: {}, logic: {}, logicRead: null, live: null, source: {}, library: {}, tried: null, chose: null,
    pressed: '', unitPressed: '', press: '', arg: '', act: {}, confirmed: 0, question: '', asked: {},
    appWrite: {}, partWrite: {}, screenWrite: {}, newApp: {}, done: {}, answered: { name: '', go: '', id: '', at: 0 }, event: { state: '', at: 0 },
    made: [], madeNow: [], starting: false, unit: {}, unitBase: {}, unitEdit: {}, unitRequest: null, written: {},
    said: { status: '', noStatus: true, refusal: '', noRefusal: true, refusalOpen: false }
};
const typeOf = (value) => (value === null ? 'any' : Array.isArray(value) ? 'array' : typeof value === 'object' ? 'object' : typeof value);
/**
 * The side panel as a page of Magnetic's (docs/design/magnetic-editor-in-page.md, B4c; editor-all-stateui.md, 5d): what
 * Statenet opens beside a card and the Logic view opens for a unit, read, shown and written through its own logic
 * (`SIDE_LOGIC`). One panel of sections, each shown when the part has it: a record for each part of the panel
 * (`SIDE_RECORDS`), made by `sideShow`. The editor hands it the app, the revision it holds, what Statenet and the Logic
 * view ask, whether it is hidden and how the editor's `logicWrite` stands through its embeddedApp's inputs, and takes
 * back the revision its writes moved on, the card and unit it shows, the parts made this visit, a stamp to read the tree
 * again, the unit's write, whether it is hidden and where the editor goes (`go`: a screen, a theme, the Logic view, an
 * app, the connections page, a page of a connection, a part in the inspector) through its outputs:
 *
 * - The head: `title` and a Close. Notes: `note`, `detail` and `path`. A line of what was said, and a refusal.
 * - Buttons: Open this app, Open in the Logic view, Edit in the Theme view, Make it the default, Remove from the app, Use
 *   in this app, Open Connections.
 * - `links` under `linksTitle`: one record per screen or function (`id`, `label`), pressed to show it.
 * - A form (`form`: `name`, `choice` among `choices`, `second`, and `record`, one record per field of a new record:
 *   `id`, `label`, `value`), sent with its button; a new choice draws it again, keeping what is typed.
 * - Code (`code`, `codeLabel`): edited JSON, sent with Save; Delete. A function's `inputs` and `outputs` schemas.
 * - A dataset's `records`, one record per field of a record: a value changed writes it, Remove removes the record.
 * - A model's `fields`: a type changed or Required switched writes the field, Remove removes it.
 * - A connection: `baseUrl`, a new `secret`, Connect, its `endpoints` with Try and Remove, and what a try answered.
 * - A logic unit as a form (docs/design/magnetic-editor-logic-forms.md): `unitLines`, one record per line, each with
 *   one control shown and its Add, Move up and Remove; Save, Edit as JSON, Back to the form, `unitNote`, and `madeBy`
 *   with a button that opens the part in the inspector.
 *
 * Its source: the editor splits it with what it binds into it (pages.mjs).
 */
export const SIDE_SOURCE = {
    records: [{ path: S, model: SIDE_APP }, ...Object.keys(SIDE_RECORDS).map((namespace) => ({ path: `$.data.${namespace}`, model: modelOf(namespace) }))],
    name: SIDE_APP,
    title: 'Side panel',
    themed: true,
    required: hearingIds(SIDE_HEARING),
    logic: SIDE_LOGIC,
    sample: {
        '$.data.part': { ...SIDE_RECORDS['part'], title: 'stock', note: 'Records of the model item', noNote: false },
        '$.data.dataset': {
            ...SIDE_RECORDS['dataset'],
            records: [
                { id: 'bolt/name', key: 'bolt', keyShown: 'Bolt', field: 'name', value: 'Bolt', label: 'Bolt name', noRemove: false, removeText: 'Remove Bolt' },
                { id: 'bolt/count', key: 'bolt', keyShown: '', field: 'count', value: '12', label: 'Bolt count', noRemove: true, removeText: '' }
            ],
            noRecords: false
        },
        '$.data.unit': {
            ...SIDE_RECORDS['unit'],
            unitLines: [
                { id: 'l1', label: 'When', text: '', value: '', checked: false, options: [], noHeading: false, noNote: true, noChoice: true, noLine: true, noToggle: true, addText: '', noAdd: true, upText: '', noUp: true, removeText: '', noRemove: true },
                { id: 'l2', label: 'When', text: '', value: 'o1', checked: false, options: [{ value: 'o1', label: 'A value changes' }, { value: 'o2', label: 'A part is pressed' }], noHeading: true, noNote: true, noChoice: false, noLine: true, noToggle: true, addText: '', noAdd: true, upText: '', noUp: true, removeText: '', noRemove: true },
                { id: 'l3', label: 'Only if', text: '', value: '$value > 0', checked: false, options: [], noHeading: true, noNote: true, noChoice: true, noLine: false, noToggle: true, addText: '', noAdd: true, upText: '', noUp: true, removeText: 'Remove', noRemove: false },
                { id: 'l4', label: 'Value', text: '', value: '', checked: true, options: [], noHeading: true, noNote: true, noChoice: true, noLine: true, noToggle: false, addText: '', noAdd: true, upText: '', noUp: true, removeText: '', noRemove: true },
                { id: 'l5', label: 'Do', text: '', value: '', checked: false, options: [], noHeading: false, noNote: true, noChoice: true, noLine: true, noToggle: true, addText: 'Add a sentence', noAdd: false, upText: 'Move up', noUp: true, removeText: '', noRemove: true }
            ],
            noUnit: false,
            noUnitPart: false,
            noJsonSwitch: false
        },
        '$.data.form': {
            ...SIDE_RECORDS['form'],
            form: { name: '', choice: '', second: '', record: [{ id: 'name', label: 'name', value: '' }, { id: 'count', label: 'count', value: '' }] },
            noForm: false,
            noRecord: false,
            formNote: 'New record',
            submitText: 'Add'
        }
    },
    models: {
        [SIDE_APP]: Object.entries(SIDE_STATE).map(([name, value]) => field(name, typeOf(value), value)),
        ...Object.fromEntries(Object.entries(SIDE_RECORDS).map(([namespace, blank]) => [modelOf(namespace), Object.entries(blank).map(([name, value]) => field(name, typeOf(value), value))]))
    },
    definition: () => {
        const t = textsOf('en');
        return {
            title: 'Side panel',
            data: { side: { model: SIDE_APP, scope: 'person' }, ...Object.fromEntries(Object.keys(SIDE_RECORDS).map((namespace) => [namespace, { model: modelOf(namespace), scope: 'person' }])) },
            home: {
                component: 'panel',
                elevation: 'raised',
                padding: 'md',
                layout: { type: 'column', gap: 'md' },
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'start' },
                        children: {
                            title: { component: 'text', textRole: 'heading', element: 'h3', placement: { grow: 1 }, '<-_text': s('title') },
                            close: { component: 'button', icon: 'x', iconPosition: 'only', size: 'sm', variant: 'ghost', _title: t['views.close'], on: { press: [press('close')] } }
                        }
                    },
                    status: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${S}.said.status`, '<-hidden': `${S}.said.noStatus` },
                    refused: { component: 'alert', tone: 'danger', '<-_text': `${S}.said.refusal`, dismissible: true, '<-hidden': `${S}.said.noRefusal`, '@id': 'sdRefused' },
                    notes: column({
                        note: note(s('note'), s('noNote')),
                        detail: { component: 'text', '<-_text': s('detail'), '<-hidden': s('noDetail') },
                        path: note(s('path'), s('noPath'))
                    }, s('noNotes')),
                    actions: row({
                        openApp: act(t['views.openApp'], 'openApp', s('noOpenApp'), { variant: 'solid' }),
                        openLogic: act(t['views.openLogic'], 'openLogic', s('noOpenLogic'), { variant: 'solid' }),
                        editTheme: act(t['views.editTheme'], 'editTheme', s('noEditTheme'), { variant: 'solid' }),
                        makeDefault: act(t['views.makeDefault'], 'makeDefault', s('noMakeDefault')),
                        removeTheme: act(t['views.removeTheme'], 'removeTheme', s('noRemoveTheme'), { tone: 'danger' }),
                        use: act(t['views.useInApp'], 'use', s('noUse'), { variant: 'solid' }),
                        openConnections: act(t['views.openConnections'], 'openConnections', s('noOpenConnections'), { variant: 'solid' })
                    }, s('noActions')),
                    linksPart: column({
                        linksTitle: { component: 'text', textRole: 'label', element: 'h4', '<-_text': s('linksTitle') },
                        links: {
                            component: 'list',
                            rowHeight: 'sm',
                            divided: true,
                            placement: { height: '160px' },
                            '<-items': s('links'),
                            row: { component: 'button', size: 'sm', variant: 'ghost', '<-_title': '$row.label', on: { press: asks('link', '$row.id') } }
                        }
                    }, s('noLinks')),
                    unitPart: column({
                        madeByRow: row({
                            madeBy: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, '<-_text': s('madeBy') },
                            openPart: { component: 'button', size: 'sm', variant: 'outline', '<-_title': s('openPartText'), on: { press: [press('openPart')] } }
                        }, s('noMadeBy')),
                        unitNote: note(s('unitNote'), s('noUnitNote')),
                        unitLines: {
                            component: 'list',
                            '@id': 'sdUnitLines',
                            rowHeight: 'xl',
                            '<-items': s('unitLines'),
                            '<-hidden': s('noUnit'),
                            row: {
                                component: 'panel',
                                padding: 'none',
                                layout: { type: 'row', gap: 'sm', align: 'end' },
                                children: {
                                    heading: { component: 'text', textRole: 'label', element: 'h4', placement: { grow: 1 }, '<-_text': '$row.label', ...hiddenBy('$row.noHeading') },
                                    note: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, '<-_text': '$row.text', ...hiddenBy('$row.noNote') },
                                    choice: { component: 'selectField', size: 'sm', placement: { grow: 1 }, '<-_label': '$row.label', '<-options': '$row.options', '<-value': '$row.value', ...hiddenBy('$row.noChoice'), on: { change: edits('choose', '$row.id') } },
                                    line: { component: 'textField', size: 'sm', placement: { grow: 1 }, '<-_label': '$row.label', '<-value': '$row.value', ...hiddenBy('$row.noLine') },
                                    toggle: { component: 'switch', size: 'sm', placement: { grow: 1 }, '<-_label': '$row.label', '<-checked': '$row.checked', ...hiddenBy('$row.noToggle') },
                                    add: { component: 'button', size: 'sm', variant: 'outline', icon: 'plus', '<-_title': '$row.addText', ...hiddenBy('$row.noAdd'), on: { press: edits('add', '$row.id') } },
                                    up: { component: 'button', icon: 'arrow-up', iconPosition: 'only', size: 'sm', variant: 'ghost', '<-_title': '$row.upText', ...hiddenBy('$row.noUp'), on: { press: edits('up', '$row.id') } },
                                    remove: remove('$row.removeText', edits('remove', '$row.id'), '$row.noRemove')
                                }
                            }
                        },
                        unitButtons: row({
                            unitSave: { component: 'button', size: 'sm', variant: 'solid', _title: t['views.save'], ...hiddenBy(s('noUnit')), on: { press: edits('save') } },
                            unitJson: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.logic.editJson'], ...hiddenBy(s('noJsonSwitch')), on: { press: edits('json') } },
                            unitForm: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.logic.backToForm'], ...hiddenBy(s('noFormSwitch')), on: { press: edits('form') } }
                        })
                    }, s('noUnitPart')),
                    codePart: column({
                        code: { component: 'textarea', rows: 12, '<-_label': s('codeLabel'), '<-value': s('code') },
                        buttons: row({
                            save: { component: 'button', size: 'sm', variant: 'solid', _title: t['views.save'], ...hiddenBy(s('noSave')), on: { press: [...asks('save'), ...edits('save')] } },
                            delete: act(t['views.delete'], 'delete', s('noDelete'), { tone: 'danger' })
                        })
                    }, s('noCode')),
                    inputsTitle: { component: 'text', textRole: 'label', element: 'h4', _text: t['views.fn.inputs'], '<-hidden': s('noInputs') },
                    inputs: { component: 'codeBlock', language: 'json', size: 'sm', wrap: true, '<-code': s('inputs'), '<-hidden': s('noInputs') },
                    outputsTitle: { component: 'text', textRole: 'label', element: 'h4', _text: t['views.fn.outputs'], '<-hidden': s('noOutputs') },
                    outputs: { component: 'codeBlock', language: 'json', size: 'sm', wrap: true, '<-code': s('outputs'), '<-hidden': s('noOutputs') },
                    records: {
                        component: 'table',
                        '@id': 'sdRecords',
                        density: 'compact',
                        placement: { height: '280px' },
                        '<-items': s('records'),
                        '<-hidden': s('noRecords'),
                        columns: {
                            key: { _title: t['views.kind.record'], field: 'keyShown', width: '80px' },
                            field: { _title: t['views.kind.field'], field: 'field', width: '90px' },
                            value: { _title: t['views.value'], width: '1fr', cell: { component: 'input', size: 'sm', '<-value': '$row.value', '<-_label': '$row.label', on: { change: asks('cell', '$row.id') } } },
                            remove: { _title: '', width: '40px', cell: remove('$row.removeText', asks('removeRecord', '$row.key'), '$row.noRemove') }
                        }
                    },
                    more: note(s('more'), s('noMore')),
                    fields: {
                        component: 'list',
                        '@id': 'sdFields',
                        rowHeight: 'lg',
                        divided: true,
                        placement: { height: '240px' },
                        '<-items': s('fields'),
                        '<-hidden': s('noFields'),
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'end' },
                            children: {
                                type: { component: 'selectField', size: 'sm', width: '16ch', options: options(FIELD_TYPES), '<-_label': '$row.name', '<-value': '$row.type', on: { change: asks('fieldType', '$row.name') } },
                                required: { component: 'switchField', size: 'sm', _label: t['views.fieldRequired'], '<-checked': '$row.required', on: { change: asks('fieldRequired', '$row.name') } },
                                remove: remove('$row.removeText', asks('removeField', '$row.name'), '$row.noRemove')
                            }
                        }
                    },
                    connection: column({
                        baseUrlRow: row({
                            baseUrl: { component: 'textField', _label: t['views.baseUrl'], placement: { grow: 1 }, '<-value': s('baseUrl') },
                            saveUrl: act(t['views.save'], 'saveUrl', s('noManage'))
                        }),
                        secretRow: row({
                            secret: { component: 'textField', inputType: 'password', _label: t['views.newSecret'], placement: { grow: 1 }, '<-value': s('secret') },
                            keep: act(t['views.keep'], 'keep', s('noSecret'))
                        }, s('noSecret')),
                        connect: act(t['views.connect'], 'connect', s('noConnect'))
                    }, s('noManage')),
                    endpointsPart: column({
                        endpointsTitle: { component: 'text', textRole: 'label', element: 'h4', _text: t['views.endpoints'] },
                        endpoints: {
                            component: 'table',
                            density: 'compact',
                            placement: { height: '200px' },
                            '<-items': s('endpoints'),
                            columns: {
                                name: { _title: t['views.endpointName'], field: 'name', width: '1fr' },
                                does: { _title: t['views.endpointPath'], field: 'does', width: '2fr' },
                                try: { _title: '', width: '64px', cell: act(t['views.try'], 'try', '$row.noManage', { variant: 'ghost', arg: '$row.endpoint' }) },
                                remove: { _title: '', width: '40px', cell: remove('$row.removeText', asks('removeEndpoint', '$row.endpoint'), '$row.noManage') }
                            }
                        },
                        tried: { component: 'codeBlock', size: 'sm', wrap: true, '<-code': s('tried'), '<-hidden': s('noTried') }
                    }, s('noEndpoints')),
                    form: column({
                        formNote: { component: 'text', textRole: 'label', '<-_text': s('formNote') },
                        name: { component: 'textField', '<-_label': s('nameLabel'), '<-value': s('form.name'), '<-hidden': s('noName') },
                        choice: { component: 'selectField', '<-_label': s('choiceLabel'), '<-options': s('choices'), '<-value': s('form.choice'), '<-hidden': s('noChoice'), on: { change: [press('choose')] } },
                        second: { component: 'textField', '<-_label': s('secondLabel'), '<-value': s('form.second'), '<-hidden': s('noSecond') },
                        record: {
                            component: 'list',
                            '@id': 'sdRecord',
                            rowHeight: 'md',
                            placement: { height: '200px' },
                            '<-items': s('form.record'),
                            '<-hidden': s('noRecord'),
                            row: {
                                component: 'panel',
                                padding: 'none',
                                layout: { type: 'row', gap: 'sm', align: 'center' },
                                children: {
                                    label: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.label' },
                                    value: { component: 'input', size: 'sm', placement: { grow: 1 }, '<-value': '$row.value', '<-_label': '$row.label' }
                                }
                            }
                        },
                        submit: { component: 'button', size: 'sm', variant: 'solid', '<-_title': s('submitText'), on: { press: asks('submit') } }
                    }, s('noForm')),
                    // A removal asks first
                    confirm: {
                        component: 'modal',
                        width: 'sm',
                        '@id': 'sdConfirm',
                        _title: t['views.delete'],
                        _closeLabel: t['screens.cancel'],
                        body: { component: 'text', '<-_text': `${S}.question` },
                        footer: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center', justify: 'end' },
                            children: {
                                cancel: { component: 'button', variant: 'ghost', _title: t['screens.cancel'], on: { press: [set('#sdConfirm.open', false)] } },
                                remove: { component: 'button', variant: 'solid', tone: 'danger', _title: t['views.delete'], on: { press: [press('confirm')] } }
                            }
                        }
                    },
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `sdW_${word}` }])) }
                }
            }
        };
    }
};
