import type { Hearing } from '../../http/raised.js';
import { field, FLAT_PANELS, narrow, wide } from '../board/pages.js';
import { choice, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { partsBoardPage } from './board.js';
import { LOGIC_SELECTIONS, TRY_OUTCOMES } from './logicData.js';
import { box, chip, drawing, flow, GROTESK, lookProps, MONO, say, show, SPACER } from './look.js';
import type { Look } from './look.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.logic;
const D = `$.data.${INFO.level}`;

/** The artboard's colours (docs/design/boards/S6-Logic.dc.html) */
const TEXT = '#ececf1';
const MUTED = '#a3a5b4';
const ROW_FILL = '#1b1c22';
const CARD_FILL = '#1f2128';
const EDGE = '#30333d';
const OFF_EDGE = '#4a4d5a';
const LINE = '#5a5d6b';
const VIOLET = '#7c66f2';
const VIOLET_TEXT = '#b3a8ff';
const TEAL_FILL = '#17302d';
const TEAL_TEXT = '#7fd6cc';
/** The width of a space in Inter at 12, 13 and 14 px: the gap between the words of a sentence made of parts */
const SPACE = { 12: 3.36, 13: 3.64, 14: 3.92 } as const;

const words = (key: string, look: Look, extra: Json = {}): Json => say(m2En(key), look, extra);

/** The machine's line over its states: Machine · Order status · starts at New */
const SMALL: Look = { size: 12, color: MUTED, leading: '1.3333' };
const MACHINE_LINE: Json = flow(
    'row',
    SPACE[12],
    {
        machine: words('m2.parts.logic.machineDot', SMALL),
        name: show(`${D}.machineWords`, SMALL),
        starts: words('m2.parts.logic.startsAt', SMALL),
        initial: show(`${D}.startsWords`, SMALL)
    },
    { placement: { x: wide('16px', '32px'), y: wide('16px', '72px') }, '<-hidden': `${D}.noMachine` }
);

/** A pill's rect for one kind: inset by half its line, hidden for the other kinds */
function pillRect(kind: string, at: 'o' | 'p' | 'i', look: Json): Json {
    const inset = at === 'o' ? 0.5 : at === 'p' ? 0.75 : 2.5;
    return {
        component: 'drawRepeat',
        '<-records': `${D}.pills`,
        row: { component: 'rect', [`<-x`]: `$row.${at}x`, [`<-y`]: `$row.${at}y`, width: 144 - 2 * inset, height: 56 - 2 * inset, radius: 28 - inset, '<-hidden': `$row.kindNot_${kind}`, ...look }
    };
}

/** A step's arrow (its line and head) and its label, in the look of picked or not */
function steps(picked: boolean): Json {
    const color = picked ? VIOLET : LINE;
    const hidden = picked ? '$row.notPicked' : '$row.picked';
    return {
        [picked ? 'pickedLines' : 'lines']: { component: 'drawRepeat', '<-records': `${D}.arrows`, row: { component: 'polyline', '<-points': '$row.line', fill: 'transparent', stroke: color, strokeWidth: 2, cap: 'round', join: 'round', '<-hidden': hidden } },
        [picked ? 'pickedHeads' : 'heads']: { component: 'drawRepeat', '<-records': `${D}.arrows`, row: { component: 'polygon', '<-points': '$row.head', fill: color, strokeWidth: 0, '<-hidden': hidden } }
    };
}

function labels(picked: boolean): Json {
    return {
        component: 'drawRepeat',
        '<-records': `${D}.arrows`,
        row: {
            component: 'drawText',
            '<-_text': '$row.label',
            '<-x': '$row.lx',
            '<-y': '$row.ly',
            fontSize: 12,
            fill: picked ? VIOLET_TEXT : MUTED,
            interactive: true,
            '<-_label': '$row.name',
            '<-hidden': picked ? '$row.notPicked' : '$row.picked',
            '@id': picked ? 'pickedStep' : 'step'
        }
    };
}

/** The pill's words: 14 px semibold, muted off the chain */
function pillWords(color: string, hidden: Json): Json {
    return { component: 'drawRepeat', '<-records': `${D}.pills`, row: { component: 'drawText', '<-_text': '$row.words', '<-x': '$row.cx', '<-y': '$row.by', anchor: 'middle', fontSize: 14, weight: 600, fill: color, ...hidden } };
}

/**
 * The machine drawn: the arrows under the pills (an arrow's head reaches under its target), the pills of each kind
 * (a 1 px line, the selected step's target in a 1.5 px violet line, the chain's end a double line, a state off the
 * chain dashed and muted), their words and the steps' labels, which select a step when pressed
 */
const MACHINE: Json = drawing(
    720,
    224,
    m2En('m2.parts.logic.drawing'),
    {
        ...steps(false),
        ...steps(true),
        plain: pillRect('plain', 'o', { fill: CARD_FILL, stroke: EDGE, strokeWidth: 1 }),
        picked: pillRect('picked', 'p', { fill: CARD_FILL, stroke: VIOLET, strokeWidth: 1.5 }),
        end: pillRect('end', 'o', { fill: CARD_FILL, stroke: EDGE, strokeWidth: 1 }),
        endInner: pillRect('end', 'i', { fill: 'transparent', stroke: EDGE, strokeWidth: 1 }),
        off: pillRect('off', 'o', { fill: 'transparent', stroke: OFF_EDGE, strokeWidth: 1, dash: [3, 3] }),
        words: pillWords(TEXT, { '<-hidden': '$row.off' }),
        offWords: pillWords(MUTED, { '<-hidden': '$row.kindNot_off' }),
        labels: labels(false),
        pickedLabels: labels(true)
    },
    {
        viewBox: { x: 32, y: 140, width: 720, height: 224 },
        theme: { drawing: { height: wide('106.68px', '224px'), background: 'transparent' } },
        placement: { x: wide('16px', '32px'), y: wide('40px', '140px'), width: wide('343px', '720px') },
        '<-hidden': `${D}.noMachine`
    }
);

/** A 1 px line across a box */
const DIVIDER: Json = {
    component: 'panel',
    padding: 'none',
    elevation: 'raised',
    theme: { ...FLAT_PANELS, color: { surface: { raised: EDGE } }, elevation: { raised: { shadow: 'none' } }, panel: { border: { width: '0px' }, radius: '0px' } },
    placement: { height: '1px' },
    layout: { type: 'column', gap: 'none' },
    children: {}
};

const ROW_TEXT: Look = { size: 13 };
const ROW_MUTED: Look = { size: 13, color: MUTED };

/** A row of the Rules card: a line over it, the condition muted at the start, what follows 312 px on */
const RULE_ROW: Json = flow('column', 0, {
    line: DIVIDER,
    row: {
        component: 'panel',
        padding: 'none',
        theme: FLAT_PANELS,
        layout: { type: 'adhoc' },
        placement: { height: '35.73px' },
        children: {
            when: flow(
                'row',
                SPACE[13],
                {
                    when: words('m2.parts.logic.when', ROW_MUTED),
                    subject: show('$row.subject', ROW_MUTED),
                    is: words('m2.parts.logic.is', ROW_MUTED, { '<-hidden': '$row.compareNot_is' }),
                    over: words('m2.parts.logic.isOver', ROW_MUTED, { '<-hidden': '$row.compareNot_over' }),
                    under: words('m2.parts.logic.isUnder', ROW_MUTED, { '<-hidden': '$row.compareNot_under' }),
                    value: show('$row.is', ROW_MUTED, { '<-hidden': '$row.noIs' }),
                    changes: words('m2.parts.logic.changes', ROW_MUTED, { '<-hidden': '$row.hasIs' })
                },
                { placement: { x: '14px', center: 'y' }, '<-hidden': '$row.kindNot_rule' }
            ),
            does: show('$row.does', ROW_TEXT, { placement: { x: '326px', center: 'y' }, '<-hidden': '$row.kindNot_rule' }),
            title: show('$row.title', ROW_MUTED, { placement: { x: '14px', center: 'y' }, '<-hidden': '$row.kindNot_table' }),
            lookup: flow(
                'row',
                SPACE[13],
                {
                    lookup: words('m2.parts.logic.lookup', ROW_TEXT),
                    head: show('$row.inputsHead', ROW_TEXT, { '<-hidden': '$row.oneInput' }),
                    and: words('m2.parts.logic.and', ROW_TEXT, { '<-hidden': '$row.oneInput' }),
                    last: show('$row.inputsLast', ROW_TEXT),
                    to: words('m2.parts.logic.to', ROW_TEXT),
                    outputs: show('$row.outputs', ROW_TEXT)
                },
                { placement: { x: '326px', center: 'y' }, '<-hidden': '$row.kindNot_table' }
            )
        }
    }
});

/** The Rules card: its counts, then a row for each rule and lookup table */
const COUNT: Look = { size: 12, color: MUTED };
const RULES: Json = box(
    { fill: CARD_FILL, border: EDGE, radius: 14, padding: '0px' },
    flow('column', 0, {
        head: flow(
            'row',
            SPACE[12],
            {
                title: words('m2.parts.logic.rulesHead', { size: 14, weight: 700 }),
                gap: SPACER,
                rules: show(`${D}.rules`, COUNT),
                ruleWord: countWord(D, 'rules', m2En('m2.parts.logic.ruleOne'), m2En('m2.parts.logic.ruleMany'), lookProps(COUNT)),
                dot: words('m2.parts.logic.dot', COUNT, { '<-hidden': `${D}.noTables` }),
                tables: show(`${D}.tables`, COUNT, { '<-hidden': `${D}.noTables` }),
                tableWord: { ...countWord(D, 'tables', m2En('m2.parts.logic.tableOne'), m2En('m2.parts.logic.tableMany'), lookProps(COUNT)), '<-hidden': `${D}.noTables` }
            },
            { align: 'start', theme: { panel: { padding: '12px 14px' } }, padding: 'md' }
        ),
        rows: {
            component: 'list',
            key: 'id',
            fit: true,
            theme: { recordlist: { row: '36.73px' }, space: { inset: { md: '0px' } } },
            '<-items': `${D}.ruleRows`,
            row: RULE_ROW
        }
    }),
    { placement: { x: wide('-9999px', '32px'), y: '424px', width: '752px', height: '248px' }, '<-hidden': `${D}.noRules` }
);

/** A label over a field or a group: 12 px muted */
const LABEL: Look = { size: 12, color: MUTED };
const HEAD: Look = { size: 14, weight: 600 };

/** A boxed slot of a group: words at the start, a muted note at the end */
function slot(start: Json, end: Json): Json {
    return box({ fill: ROW_FILL, radius: 8, padding: '10px 12px' }, flow('row', 10, { start, gap: SPACER, end }, { align: 'center' }));
}

/** A group's rows, 6 px apart under its heading */
function slots(items: string, row: Json): Json {
    return {
        component: 'list',
        key: 'id',
        fit: true,
        theme: { recordlist: { row: '42.94px' }, space: { inset: { md: '0px' } } },
        '<-items': `${D}.${items}`,
        row: flow('column', 6, { gap: { component: 'panel', padding: 'none', placement: { height: '0px' }, layout: { type: 'column', gap: 'none' }, children: {} }, slot: row })
    };
}

/** The field theme of the panel: a 12 px muted label 6 px over a 1 px box on the row fill, its value in code */
const ONLY_WHEN_THEME: Json = {
    text: { label: { size: '12px', weight: '400', leading: '1.21' }, body: { family: MONO } },
    field: { label: { gap: '6px', color: MUTED }, font: { size: '12.5px', color: '#c9c2ff' } },
    control: { padding: { inline: '12px' }, radius: '8px' },
    color: { surface: { base: ROW_FILL }, border: { strong: EDGE, base: EDGE } },
    size: { control: { md: '36.63px' } }
};

/** A sentence of the tried note: words a space apart, wrapping */
const NOTE: Look = { size: 13, color: TEAL_TEXT, leading: '1.4615' };
const joined = (first: Json, second: Json): Json => flow('row', 0, { first, second });
const sentence = (children: Json, hidden: string): Json => flow('row', SPACE[13], children, { wrap: true, '<-hidden': hidden });
const triedOn = (): Json => ({ tried: words('m2.parts.logic.triedOn', NOTE), record: joined(show(`${D}.tried.name`, NOTE), words('m2.parts.logic.colon', NOTE)) });

/** Two parts side by side, each half of the row less 8 px between them */
const grid2 = (children: Json): Json => ({ component: 'panel', padding: 'none', theme: { ...FLAT_PANELS, space: { gap: { md: '8px' } } }, layout: { type: 'grid', cols: 2, gap: 'md' }, children });

/** The panel's foot: the two buttons, with room under them on a phone for the agent bar that floats over the page's foot */
const footRow = (children: Json): Json => ({ ...grid2(children), padding: 'md', theme: { panel: { border: { width: '0px' }, padding: `0px 0px ${narrow('88px', '0px')} 0px` }, space: { gap: { md: '8px' } } } });

/** A button of the panel's foot: 44 px, the words in the middle */
function footButton(id: string, look: { fill: string; border?: string }, inner: Json, hidden: string): Json {
    return box(
        { fill: look.fill, ...(look.border !== undefined && { border: look.border }), radius: 10, padding: '0px' },
        flow('row', SPACE[14], { before: SPACER, ...inner, after: SPACER }, { align: 'center', placement: { height: look.border === undefined ? '44px' : '42px' } }),
        { interactive: true, '@id': id, '<-hidden': hidden }
    );
}

const SOLID: Look = { size: 14, weight: 600, color: '#ffffff' };
const OUTLINE: Look = { size: 14, weight: 500 };
const TITLE: Look = { size: 26, weight: 600, family: GROTESK };

const PANEL: Json = {
    head: flow(
        'column',
        4,
        {
            kicker: flow('row', SPACE[12], {
                kind: choice(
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
                    lookProps({ size: 12, color: MUTED, caps: true })
                ),
                machine: show(`${D}.machineWords`, { size: 12, color: MUTED, caps: true }, { '<-hidden': `${D}.notStep` })
            }),
            title: show(`${D}.headingWords`, TITLE, { element: 'h2', '<-hidden': `${D}.selNot_module` }),
            other: show(`${D}.heading`, TITLE, { element: 'h2', '<-hidden': `${D}.notOther` }),
            step: flow('row', 7.8, { from: show(`${D}.fromWords`, TITLE, { element: 'h2' }), arrow: words('m2.parts.logic.arrow', TITLE), to: show(`${D}.toWords`, TITLE) }, { '<-hidden': `${D}.notStep` }),
            shared: {
                ...chip(
                    {
                        shared: words('m2.parts.shared', { size: 12, weight: 600, color: TEAL_TEXT }),
                        count: show(`${D}.uses`, { size: 12, weight: 600, color: TEAL_TEXT }),
                        apps: countWord(D, 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), lookProps({ size: 12, weight: 600, color: TEAL_TEXT }))
                    },
                    TEAL_FILL
                ),
                '<-hidden': `${D}.notShared`
            }
        },
        { align: 'start' }
    ),
    readOnly: words('m2.parts.readOnly', { size: 13, color: MUTED }, { '<-hidden': `${D}.canEdit` }),
    trigger: flow(
        'column',
        6,
        {
            label: words('m2.parts.logic.on', LABEL),
            shown: box({ fill: ROW_FILL, border: EDGE, radius: 8, padding: '10px 12px' }, flow('row', 0, { word: show(`${D}.triggerWord`, { size: 14 }) }))
        },
        { '<-hidden': `${D}.notStep` }
    ),
    onlyWhen: { component: 'textField', size: 'md', _label: m2En('m2.parts.logic.onlyWhen'), '<-value': `${D}.form.onlyWhen`, '<-disabled': `${D}.noEdit`, theme: ONLY_WHEN_THEME, '@id': 'stepIf', '<-hidden': `${D}.notStep` },
    then: flow(
        'column',
        0,
        {
            heading: words('m2.parts.logic.thenLabel', HEAD),
            rows: slots('thenRows', slot(show('$row.what', { size: 14 }), show('$row.value', { size: 12, color: MUTED })))
        },
        { '<-hidden': `${D}.noThen` }
    ),
    started: flow(
        'column',
        0,
        {
            heading: words('m2.parts.logic.startedFrom', HEAD),
            rows: slots(
                'started',
                slot(
                    flow('row', SPACE[14], { app: show('$row.app', { size: 14 }), in: words('m2.parts.logic.in', { size: 14 }), screen: show('$row.screen', { size: 14 }) }),
                    flow('row', SPACE[12], { what: show('$row.what', { size: 12, color: MUTED }), kind: show('$row.kind', { size: 12, color: MUTED }) })
                )
            )
        },
        { '<-hidden': `${D}.noStarted` }
    ),
    tried: box(
        { fill: TEAL_FILL, radius: 10, padding: '12px 14px' },
        flow('column', 0, {
            moved: sentence({ ...triedOn(), from: show(`${D}.tried.fromWords`, NOTE), arrow: words('m2.parts.logic.arrow', NOTE), to: joined(show(`${D}.tried.toWords`, NOTE), words('m2.parts.logic.period', NOTE)) }, `${D}.tried.outcomeNot_moved`),
            stayed: sentence({ ...triedOn(), stays: words('m2.parts.logic.stays', NOTE), from: joined(show(`${D}.tried.fromWords`, NOTE), words('m2.parts.logic.period', NOTE)) }, `${D}.tried.outcomeNot_stayed`),
            failed: sentence({ ...triedOn(), failed: words('m2.parts.logic.failed', NOTE), reason: show(`${D}.tried.reason`, NOTE) }, `${D}.tried.outcomeNot_failed`),
            cannot: words('m2.parts.logic.cannot', NOTE, { '<-hidden': `${D}.tried.outcomeNot_cannot` })
        }),
        { '<-hidden': `${D}.notTried` }
    ),
    code: { component: 'textareaField', size: 'sm', rows: 12, _label: m2En('m2.parts.logic.unitJson'), '<-value': `${D}.code`, '<-disabled': `${D}.noEdit`, '@id': 'unitCode', '<-hidden': `${D}.noCode` },
    spacer: SPACER,
    foot: footRow({
        save: footButton('save', { fill: VIOLET }, { save: words('m2.parts.save', SOLID) }, `${D}.noSaveAll`),
        try: footButton(
            'try',
            { fill: 'transparent', border: EDGE },
            {
                tryOn: choice(D, 'article', { a: m2En('m2.parts.logic.tryOnA'), an: m2En('m2.parts.logic.tryOnAn') }, lookProps(OUTLINE)),
                model: show(`${D}.modelWords`, OUTLINE)
            },
            `${D}.noTry`
        )
    })
};

const HEARING: Hearing = {
    'step.press': { name: 'pick', from: 'row.id' },
    'pickedStep.press': { name: 'pick', from: 'row.id' },
    'stepIf.change': { keep: `${D}.form.onlyWhen` },
    'unitCode.change': { keep: `${D}.code` },
    'try.press': { name: 'try' },
    'save.press': { name: 'save' }
};

const SAMPLE: Json = {
    title: 'order-rules',
    name: 'order-rules',
    words: 'Order rules',
    revision: 1,
    heading: 'order-rules',
    headingWords: 'Order rules',
    fromWords: '',
    toWords: '',
    triggerWord: '',
    notStep: true,
    notOther: true,
    machineWords: 'Order status',
    startsWords: 'New',
    noMachine: false,
    pills: {},
    arrows: {},
    ruleRows: [],
    noRules: true,
    rules: 0,
    rulesOne: false,
    rulesMany: true,
    tables: 0,
    tablesOne: false,
    tablesMany: true,
    noTables: true,
    thenRows: [],
    noThen: true,
    modelWords: 'order',
    articleNot_a: true,
    articleNot_an: false,
    uses: 1,
    usesOne: true,
    usesMany: false,
    notShared: true,
    canEdit: true,
    noEdit: false,
    ...Object.fromEntries(LOGIC_SELECTIONS.map((kind) => [`selNot_${kind}`, kind !== 'module'])),
    form: { from: '', to: '', on: '', onlyWhen: '', then: '' },
    code: '',
    noCode: true,
    started: [],
    noStarted: true,
    tryRecords: [],
    tryRecord: '',
    noTry: true,
    tried: { outcome: 'none', record: '', name: '', from: '', to: '', fromWords: '', toWords: '', writes: '', reason: '', ...Object.fromEntries(TRY_OUTCOMES.map((each) => [`outcomeNot_${each}`, each !== 'none'])) },
    notTried: true,
    noSaveAll: true
};

const SCRIPT = String.raw`const D = page.data;
let record = { revision: 0, uses: 0, selected: '', tryRecord: '' };
/** Each load's number: an answer to an older one is dropped */
let asked = 0;
const idOf = (payload) => (typeof payload === 'string' ? payload : payload && typeof payload === 'object' ? (payload.key || payload.id || '') : '');
const params = () => page.place.params;
const api = () => '/m2/api/parts/' + encodeURIComponent(params().orgId) + '/logic/' + encodeURIComponent(params().logic);
const quiet = (promise) => promise.catch(() => undefined);
function write(next) {
    record = next;
    for (const [key, value] of Object.entries(next)) page.write(D + '.' + key, value);
    page.focus([], String(next.words || ''));
}
async function load() {
    const mine = ++asked;
    const answer = await page.get(api() + '?sel=' + encodeURIComponent(page.place.query.sel || '') + '&record=' + encodeURIComponent(record.tryRecord || ''));
    if (mine === asked) write(answer.record);
}
/** The edit of the selection: a step's form, or the unit's definition */
function edit() {
    if (record.selNot_step === false) return { form: page.known(D + '.form') };
    return { code: page.known(D + '.code') };
}
page.on('route', () => quiet(load()));
page.on('save', () => quiet((async () => {
    const mine = ++asked;
    const answer = await page.post(api(), { revision: record.revision, uses: record.uses, sel: record.selected, ...edit() });
    if (mine === asked) write(answer.record);
})()));
page.on('try', () => quiet((async () => {
    if (!record.tryRecord) return;
    const mine = ++asked;
    const answer = await page.post(api() + '/try', { sel: record.selected, record: record.tryRecord });
    if (mine === asked) write(answer.record);
})()));
page.on('pick', (payload) => { const id = idOf(payload); if (id && id.startsWith('step:')) page.select(id); });
page.on('canvas', () => { if (page.place.query.sel) page.select(''); });
`;

/**
 * The Logic page (S6): a logic module's machine drawn as its states and the steps between them (a step's label pressed
 * selects it), its rules and lookup tables as rows of a card, and the panel of the step selected: what it is on, the
 * condition it holds only when (edited in place), what it does, the nodes of the apps that start it, a try on a copy
 * of a record, and Save for every app that uses the module
 */
export function logicPage(): M2Page {
    const board = partsBoardPage({
        info: INFO,
        title: `Magnetic 2: ${m2En('m2.parts.logic.title')}`,
        board: { machineLine: MACHINE_LINE, machine: MACHINE, rules: RULES },
        panel: PANEL,
        phoneY: '160px',
        hearing: HEARING,
        keys: ['machineLine', 'machine', 'rules'],
        sample: SAMPLE,
        label: m2En('m2.parts.logic.board'),
        fields: [
            field('name', 'string', ''),
            field('words', 'string', ''),
            field('revision', 'number', 0),
            field('heading', 'string', ''),
            field('headingWords', 'string', ''),
            field('fromWords', 'string', ''),
            field('toWords', 'string', ''),
            field('triggerWord', 'string', ''),
            field('notStep', 'boolean', true),
            field('notOther', 'boolean', true),
            field('machineWords', 'string', ''),
            field('startsWords', 'string', ''),
            field('noMachine', 'boolean', true),
            field('pills', 'object', {}),
            field('arrows', 'object', {}),
            field('ruleRows', 'array', []),
            field('noRules', 'boolean', true),
            field('rules', 'number', 0),
            field('rulesOne', 'boolean', false),
            field('rulesMany', 'boolean', true),
            field('tables', 'number', 0),
            field('tablesOne', 'boolean', false),
            field('tablesMany', 'boolean', true),
            field('noTables', 'boolean', true),
            field('thenRows', 'array', []),
            field('noThen', 'boolean', true),
            field('modelWords', 'string', ''),
            field('articleNot_a', 'boolean', false),
            field('articleNot_an', 'boolean', true),
            field('uses', 'number', 0),
            field('usesOne', 'boolean', false),
            field('usesMany', 'boolean', true),
            field('notShared', 'boolean', true),
            field('canEdit', 'boolean', false),
            field('noEdit', 'boolean', true),
            ...LOGIC_SELECTIONS.map((kind) => field(`selNot_${kind}`, 'boolean', kind !== 'module')),
            field('form', 'object', { from: '', to: '', on: '', onlyWhen: '', then: '' }),
            field('code', 'string', ''),
            field('noCode', 'boolean', true),
            field('started', 'array', []),
            field('noStarted', 'boolean', true),
            field('tryRecords', 'array', []),
            field('tryRecord', 'string', ''),
            field('noTry', 'boolean', true),
            field('tried', 'object', SAMPLE['tried'] as Json),
            field('notTried', 'boolean', true),
            field('noSaveAll', 'boolean', true)
        ]
    });
    return { spec: board.spec, hearing: board.hearing, script: m2PageScript(INFO.name, SCRIPT) };
}
