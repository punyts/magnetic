import type { Hearing } from '../../http/raised.js';
import { field } from '../board/pages.js';
import { actions, kicker, title, words } from '../board/panel.js';
import { saveBar, saveBarField, saveBarHearing } from '../board/saveBar.js';
import { choice, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { button, fixed, group, line, partsBoardPage, rowText, stack } from './board.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.logic;
const D = `$.data.${INFO.level}`;

const caption = (key: string): Json => fixed(m2En(key), { textRole: 'caption', tone: 'accent', caps: true });
const small = (key: string, extra: Json = {}): Json => fixed(m2En(key), { textRole: 'caption', muted: true, ...extra });
const rowSmall = (path: string, extra: Json = {}): Json => rowText(path, { textRole: 'caption', ...extra });

/** A card of the board, hidden unless the row is its kind */
const card = (kind: string, children: Json, extra: Json = {}): Json => ({
    component: 'card',
    padding: kind === 'step' || kind === 'rules' ? 'sm' : 'md',
    '<-selected': '$row.selected',
    '<-hidden': `$row.kindNot_${kind}`,
    layout: { type: 'column', gap: 'sm' },
    children,
    ...extra
});

/**
 * The cards of the Logic board: the module (teal when apps share it), a machine with the state it starts at, a state
 * (marked where it starts), a step between states as a pill, the Rules heading with its counts, a rule and a lookup
 * table as sentences, and a compute or an effect
 */
function cardTemplate(): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            module: card(
                'module',
                {
                    type: caption('m2.parts.logic.module'),
                    title: rowText('title', { textRole: 'label' }),
                    shared: line(
                        {
                            shared: small('m2.parts.shared', { tone: 'info', muted: false }),
                            count: rowSmall('uses', { tone: 'info' }),
                            apps: countWord('$row', 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), { textRole: 'caption', tone: 'info' })
                        },
                        { '<-hidden': '$row.notShared' }
                    )
                },
                { theme: { color: { surface: { raised: '{color.info.soft}' }, border: { base: '{color.info.base}' } } } }
            ),
            machine: card('machine', {
                type: caption('m2.parts.logic.machine'),
                title: rowText('title', { textRole: 'label' }),
                starts: line({ words: small('m2.parts.logic.startsAt'), state: rowSmall('note') })
            }),
            state: card('state', {
                title: rowText('title', { textRole: 'label' }),
                initial: { component: 'badge', tone: 'accent', _text: m2En('m2.parts.logic.initial'), '<-hidden': '$row.notInitial' }
            }),
            step: card(
                'step',
                {
                    title: rowText('title', { textRole: 'caption' }),
                    any: small('m2.parts.logic.anyState', { '<-hidden': '$row.notAny' })
                },
                { corners: 'pill', elevation: 'flat' }
            ),
            rules: card(
                'rules',
                {
                    head: line({
                        title: fixed(m2En('m2.parts.logic.rulesHead'), { textRole: 'label' }),
                        rules: rowSmall('rules', { muted: true }),
                        ruleWord: countWord('$row', 'rules', m2En('m2.parts.logic.ruleOne'), m2En('m2.parts.logic.ruleMany'), { textRole: 'caption', muted: true }),
                        dot: small('m2.parts.logic.dot', { '<-hidden': '$row.noTables' }),
                        tables: rowSmall('tables', { muted: true, '<-hidden': '$row.noTables' }),
                        tableWord: {
                            ...countWord('$row', 'tables', m2En('m2.parts.logic.tableOne'), m2En('m2.parts.logic.tableMany'), { textRole: 'caption', muted: true }),
                            '<-hidden': '$row.noTables'
                        }
                    })
                },
                { corners: 'pill', elevation: 'flat' }
            ),
            rule: card('rule', {
                type: caption('m2.parts.logic.rule'),
                title: rowText('title', { textRole: 'label' }),
                sentence: line({
                    when: small('m2.parts.logic.when'),
                    trigger: rowSmall('when'),
                    onlyWhen: small('m2.parts.logic.onlyWhenWord', { '<-hidden': '$row.noOnly' }),
                    only: rowSmall('only', { '<-hidden': '$row.noOnly' }),
                    then: small('m2.parts.logic.then'),
                    does: rowSmall('does')
                })
            }),
            table: card('table', {
                type: caption('m2.parts.logic.table'),
                title: rowText('title', { textRole: 'label' }),
                sentence: line({ lookup: small('m2.parts.logic.lookup'), inputs: rowSmall('inputs'), to: small('m2.parts.logic.to'), outputs: rowSmall('outputs') })
            }),
            unit: card('unit', {
                type: choice('$row', 'unit', { computes: m2En('m2.parts.logic.compute'), effects: m2En('m2.parts.logic.effect') }, { textRole: 'caption', tone: 'accent', caps: true }),
                title: rowText('title', { textRole: 'label' })
            })
        }
    };
}

/** A list of sentences from the record */
const sentences = (items: string): Json => ({ component: 'list', key: 'id', '<-items': `${D}.${items}`, row: rowText('text', { textRole: 'caption' }) });

/** The state select of a step's form */
const stateSelect = (id: string, label: string, path: string): Json => ({
    component: 'select',
    size: 'sm',
    _label: m2En(label),
    optionValue: 'id',
    optionLabel: 'name',
    '<-options': `${D}.states`,
    '<-value': `${D}.form.${path}`,
    '<-disabled': `${D}.noEdit`,
    '@id': id
});

const PANEL: Json = {
    kicker: choice(
        D,
        'sel',
        {
            module: m2En('m2.parts.logic.module'),
            machine: m2En('m2.parts.logic.machine'),
            state: m2En('m2.parts.logic.state'),
            step: m2En('m2.parts.logic.stepIn'),
            rules: m2En('m2.parts.logic.rulesHead'),
            rule: m2En('m2.parts.logic.rule'),
            table: m2En('m2.parts.logic.table'),
            unit: m2En('m2.parts.logic.unit')
        },
        { textRole: 'caption', caps: true, muted: true }
    ),
    title: title(`${D}.heading`),
    shared: line(
        {
            shared: fixed(m2En('m2.parts.shared'), { tone: 'info' }),
            count: { component: 'text', tone: 'info', '<-_text': `${D}.uses` },
            apps: countWord(D, 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), { tone: 'info' })
        },
        { '<-hidden': `${D}.notShared` }
    ),
    readOnly: words(m2En('m2.parts.readOnly'), { muted: true, '<-hidden': `${D}.canEdit` }),
    needs: group(m2En('m2.parts.logic.needs'), { list: sentences('needs') }, `${D}.selNot_module`),
    stepsIn: group(m2En('m2.parts.logic.stepsIn'), { list: sentences('stepsIn') }, `${D}.selNot_state`),
    stepsOut: group(m2En('m2.parts.logic.stepsOut'), { list: sentences('stepsOut') }, `${D}.selNot_state`),
    step: stack(
        {
            move: line({
                from: stateSelect('stepFrom', 'm2.parts.logic.from', 'from'),
                arrow: fixed(m2En('m2.parts.logic.arrow')),
                to: stateSelect('stepTo', 'm2.parts.logic.toState', 'to')
            }),
            on: { component: 'textField', size: 'sm', _label: m2En('m2.parts.logic.on'), _help: m2En('m2.parts.logic.onHelp'), '<-value': `${D}.form.on`, '<-disabled': `${D}.noEdit`, '@id': 'stepOn' },
            onlyWhen: { component: 'textField', size: 'sm', _label: m2En('m2.parts.logic.onlyWhen'), '<-value': `${D}.form.onlyWhen`, '<-disabled': `${D}.noEdit`, '@id': 'stepIf' },
            then: group(m2En('m2.parts.logic.thenLabel'), {
                does: sentences('does'),
                code: { component: 'textareaField', size: 'sm', rows: 5, _label: m2En('m2.parts.logic.thenJson'), '<-value': `${D}.form.then`, '<-disabled': `${D}.noEdit`, '@id': 'stepThen' }
            }),
            started: group(m2En('m2.parts.logic.startedFrom'), {
                none: words(m2En('m2.parts.logic.notStarted'), { textRole: 'caption', muted: true, '<-hidden': `${D}.hasStarted` }),
                list: {
                    component: 'list',
                    key: 'id',
                    '<-items': `${D}.started`,
                    row: line({
                        app: rowSmall('app'),
                        in1: small('m2.parts.logic.in'),
                        screen: rowSmall('screen'),
                        in2: small('m2.parts.logic.in'),
                        node: rowSmall('node'),
                        open: { component: 'button', size: 'sm', variant: 'ghost', _title: m2En('m2.parts.open'), '@id': 'openStarter' }
                    })
                }
            }),
            try: group(m2En('m2.parts.logic.tryOn'), {
                none: words(m2En('m2.parts.logic.noRecords'), { textRole: 'caption', muted: true, '<-hidden': `${D}.hasTry` }),
                pick: line(
                    {
                        record: { component: 'select', size: 'sm', _label: m2En('m2.parts.logic.tryRecord'), optionValue: 'id', optionLabel: 'name', '<-options': `${D}.tryRecords`, '<-value': `${D}.tryRecord`, '@id': 'tryRecord' },
                        run: { component: 'button', size: 'sm', variant: 'outline', _title: m2En('m2.parts.logic.try'), '@id': 'try' }
                    },
                    { '<-hidden': `${D}.noTry` }
                ),
                moved: line(
                    {
                        triedOn: small('m2.parts.logic.triedOn', { muted: false }),
                        record: rowlessText(`${D}.tried.record`),
                        colon: small('m2.parts.logic.colon', { muted: false }),
                        from: rowlessText(`${D}.tried.from`),
                        arrow: small('m2.parts.logic.arrow', { muted: false }),
                        to: rowlessText(`${D}.tried.to`, { tone: 'success' }),
                        writes: rowlessText(`${D}.tried.writes`, { muted: true })
                    },
                    { '<-hidden': `${D}.tried.outcomeNot_moved` }
                ),
                stayed: line(
                    {
                        triedOn: small('m2.parts.logic.triedOn', { muted: false }),
                        record: rowlessText(`${D}.tried.record`),
                        colon: small('m2.parts.logic.colon', { muted: false }),
                        stays: small('m2.parts.logic.stays', { muted: false }),
                        from: rowlessText(`${D}.tried.from`),
                        held: small('m2.parts.logic.notHeld', { muted: false })
                    },
                    { '<-hidden': `${D}.tried.outcomeNot_stayed` }
                ),
                failed: line(
                    {
                        triedOn: small('m2.parts.logic.triedOn', { muted: false }),
                        record: rowlessText(`${D}.tried.record`),
                        colon: small('m2.parts.logic.colon', { muted: false }),
                        failed: small('m2.parts.logic.failed', { tone: 'danger', muted: false }),
                        reason: rowlessText(`${D}.tried.reason`, { tone: 'danger' })
                    },
                    { '<-hidden': `${D}.tried.outcomeNot_failed` }
                ),
                cannot: small('m2.parts.logic.cannot', { '<-hidden': `${D}.tried.outcomeNot_cannot` }),
                note: small('m2.parts.logic.tryNote')
            })
        },
        { '<-hidden': `${D}.selNot_step` }
    ),
    code: { component: 'textareaField', size: 'sm', rows: 12, _label: m2En('m2.parts.logic.unitJson'), '<-value': `${D}.code`, '<-disabled': `${D}.noEdit`, '<-hidden': `${D}.noCode`, '@id': 'unitCode' },
    saveBar: saveBar(D),
    actions: actions({
        save: button('save', m2En('m2.parts.save'), 'solid', `${D}.noSingle`),
        discard: button('discard', m2En('m2.parts.discard'), 'ghost', `${D}.noSaveAll`)
    })
};

/** A text of the record (outside a row) */
function rowlessText(path: string, extra: Json = {}): Json {
    return { component: 'text', textRole: 'caption', '<-_text': path, ...extra };
}

const HEARING: Hearing = {
    'stepFrom.change': { keep: `${D}.form.from` },
    'stepTo.change': { keep: `${D}.form.to` },
    'stepOn.change': { keep: `${D}.form.on` },
    'stepIf.change': { keep: `${D}.form.onlyWhen` },
    'stepThen.change': { keep: `${D}.form.then` },
    'unitCode.change': { keep: `${D}.code` },
    'tryRecord.change': { keep: `${D}.tryRecord` },
    'try.press': { name: 'try', from: `${D}.tryRecord` },
    'openStarter.press': { name: 'openStarter', from: 'row.href' },
    'save.press': { name: 'save' },
    'discard.press': { name: 'discard' },
    ...saveBarHearing(D)
};

const SAMPLE: Json = {
    title: 'orders',
    name: 'orders',
    revision: 1,
    heading: 'orders',
    uses: 1,
    usesOne: true,
    usesMany: false,
    notShared: true,
    canEdit: true,
    noEdit: false,
    selNot_module: false, selNot_machine: true, selNot_state: true, selNot_step: true, selNot_rules: true, selNot_rule: true, selNot_table: true, selNot_unit: true,
    form: { from: '', to: '', on: '', onlyWhen: '', then: '' },
    states: [],
    does: [],
    code: '',
    noCode: true,
    stepsIn: [],
    stepsOut: [],
    needs: [{ id: 'orders', text: 'orders · order' }],
    started: [],
    hasStarted: false,
    tryRecords: [],
    tryRecord: '',
    noTry: true,
    hasTry: false,
    tried: { outcome: 'none', record: '', from: '', to: '', writes: '', reason: '', outcomeNot_none: false, outcomeNot_moved: true, outcomeNot_stayed: true, outcomeNot_failed: true, outcomeNot_cannot: true },
    noSingle: true,
    noSaveAll: true
};

const SCRIPT = String.raw`const D = page.data;
let record = { revision: 0, uses: 0 };
const idOf = (payload) => (typeof payload === 'string' ? payload : payload && typeof payload === 'object' ? (payload.id || payload.key || (Array.isArray(payload.keys) ? payload.keys[0] : '') || '') : '');
const params = () => page.place.params;
const api = () => '/m2/api/parts/' + encodeURIComponent(params().orgId) + '/logic/' + encodeURIComponent(params().logic);
const quiet = (promise) => promise.catch(() => undefined);
function write(next) {
    record = next;
    for (const [key, value] of Object.entries(next)) page.write(D + '.' + key, value);
}
async function load() {
    const answer = await page.get(api() + '?sel=' + encodeURIComponent(page.place.query.sel || '') + '&record=' + encodeURIComponent(page.known(D + '.tryRecord') || ''));
    write(answer.record);
}
/** The edit of the selected card: a step's form, or the unit's definition */
function edit() {
    if (record.selNot_step === false) return { form: page.known(D + '.form') };
    return { code: page.known(D + '.code') };
}
page.on('route', () => quiet(load()));
async function save() {
    const answer = await page.post(api(), { revision: record.revision, uses: record.uses, sel: record.selected, ...edit() });
    write(answer.record);
}
page.on('save', () => quiet(save()));
page.on('saveAll', () => quiet(save()));
page.on('discard', () => quiet(load()));
page.on('saveCopy', (appId) => quiet((async () => {
    if (!appId) return;
    const answer = await page.post(api() + '/copy', { app: appId, sel: record.selected, ...edit() });
    page.go('/m2/orgs/' + encodeURIComponent(params().orgId) + '/logic/' + encodeURIComponent(answer.module) + (record.selected ? '?sel=' + encodeURIComponent(record.selected.replace(/^module:[^:]*$/, '')) : ''));
})()));
page.on('try', (key) => quiet((async () => {
    const answer = await page.post(api() + '/try', { sel: record.selected, record: key || record.tryRecord });
    write(answer.record);
})()));
page.on('openStarter', (href) => { if (href) page.go(href); });
page.on('select', (payload) => page.select(idOf(payload)));
page.on('pick', (payload) => page.select(idOf(payload)));
page.on('canvas', () => { if (page.place.query.sel) page.select(''); });
page.on('open', (payload) => page.select(idOf(payload)));
`;

/**
 * The Logic page (S6): a logic module's machines as states and the steps between them, its rules and lookup tables as
 * sentences, its computes and effects; the panel of the selected card: a step's form (from, to, on, only when, then)
 * with the nodes of the apps that start it and a try on a copy of a record, any other unit's definition, a state's
 * steps, the module's needs; saved with the panel's Save for a module one app uses, or the save bar for a shared one
 */
export function logicPage(): M2Page {
    const board = partsBoardPage({
        info: INFO,
        title: `Magnetic 2: ${m2En('m2.parts.logic.title')}`,
        card: cardTemplate(),
        panel: PANEL,
        hearing: HEARING,
        keys: ['body'],
        sample: SAMPLE,
        label: m2En('m2.parts.logic.board'),
        fields: [
            field('name', 'string', ''),
            field('revision', 'number', 0),
            field('heading', 'string', ''),
            field('uses', 'number', 0),
            field('usesOne', 'boolean', false),
            field('usesMany', 'boolean', true),
            field('notShared', 'boolean', true),
            field('canEdit', 'boolean', false),
            field('noEdit', 'boolean', true),
            field('selNot_module', 'boolean', false),
            field('selNot_machine', 'boolean', true),
            field('selNot_state', 'boolean', true),
            field('selNot_step', 'boolean', true),
            field('selNot_rules', 'boolean', true),
            field('selNot_rule', 'boolean', true),
            field('selNot_table', 'boolean', true),
            field('selNot_unit', 'boolean', true),
            field('form', 'object', { from: '', to: '', on: '', onlyWhen: '', then: '' }),
            field('states', 'array', []),
            field('does', 'array', []),
            field('noDoes', 'boolean', true),
            field('code', 'string', ''),
            field('noCode', 'boolean', true),
            field('stepsIn', 'array', []),
            field('stepsOut', 'array', []),
            field('needs', 'array', []),
            field('noNeeds', 'boolean', true),
            field('started', 'array', []),
            field('noStarted', 'boolean', true),
            field('hasStarted', 'boolean', false),
            field('tryRecords', 'array', []),
            field('tryRecord', 'string', ''),
            field('noTry', 'boolean', true),
            field('hasTry', 'boolean', false),
            field('tried', 'object', { outcome: 'none', record: '', from: '', to: '', writes: '', reason: '', outcomeNot_none: false, outcomeNot_moved: true, outcomeNot_stayed: true, outcomeNot_failed: true, outcomeNot_cannot: true }),
            field('notTried', 'boolean', true),
            field('noSingle', 'boolean', true),
            field('noSaveAll', 'boolean', true),
            saveBarField()
        ]
    });
    return { spec: board.spec, hearing: board.hearing, script: m2PageScript(INFO.name, SCRIPT) };
}
