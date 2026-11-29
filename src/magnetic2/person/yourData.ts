import { choiceFlags, codeFlags, countFlags } from '../board/words.js';
import { m2PageScript } from '../client.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { personBoard } from './board.js';
import { DATA_CARDS, NAME_CODES, NAME_WORDS, TITLE_CODES, WHEN_CODES, WHEN_WORDS } from './cards.js';
import { fieldsOf } from './fields.js';
import {
    across,
    arrowShapes,
    at,
    LAVENDER,
    avatar,
    block,
    box,
    boxRows,
    CARD,
    CARD_LINE,
    CARD_TITLE,
    counted,
    DASH,
    DOT,
    down,
    FAINT,
    fact,
    foot,
    footButton,
    hide,
    LINK,
    lines,
    NOTE,
    noteBox,
    panelGroup,
    pick,
    polyline,
    pressable,
    sentence,
    say,
    show,
    SP,
    SPACER,
    SUB,
    TITLE,
    top,
    VALUE
} from './look.js';
import type { BoxLook, TextLook } from './look.js';
import { LANGUAGES, MODES } from './server.js';
import { t } from './ui.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.yourData;
const D = '$.data.yourData';

/** What Your data's record holds beside the board's when nothing is loaded */
const DEFAULTS = {
    noOverview: false,
    noInstance: true,
    noPersona: true,
    noConfirm: true,
    title: '',
    ...codeFlags('titleCode', 'yourData', TITLE_CODES),
    name: '',
    initials: '',
    instanceCount: '0',
    ...countFlags('instances', 0),
    personaCount: '0',
    ...countFlags('personas', 0),
    dataOn: true,
    dataOff: false,
    instances: [],
    personas: [],
    noPersonas: true,
    noDefinition: true,
    laidLine: [[4, 76], [45, 76], [45, 4], [13, 4]],
    appId: '',
    orgId: '',
    orgName: '',
    ...codeFlags('orgNameCode', '', NAME_CODES),
    screen: '',
    noScreen: true,
    filterField: '',
    filterValue: '',
    noFilters: true,
    draftCount: '0',
    draftKind: '',
    noDrafts: true,
    noDraftKind: true,
    ...choiceFlags('stateLanguage', '', LANGUAGES),
    noStateLanguage: true,
    ...choiceFlags('stateMode', '', MODES),
    noStateMode: true,
    asPersona: '',
    asOrg: '',
    ...codeFlags('asOrgCode', '', NAME_CODES),
    noAsPersona: true,
    saved: '',
    personaApps: []
};

/** The small cards of the board's right column: 200x48, 6px by 14px in */
const SMALL: BoxLook = { ...CARD, gap: 10 };
/** A selected small card: the soft accent, a 1.5px accent border and 10px corners */
const SMALL_ON: BoxLook = { fill: '{color.accent.soft}', border: 1.5, edge: '{color.accent.base}', radius: 10, padding: '5.5px 14px', gap: 10 };
/** The board's 12px words at 16px (a label, "laid over") */
const LABEL: TextLook = { size: 12, leading: '16px' };

/** A name of data, or the document's words for its code ("Your own apps") */
function named(base: string, field: string, code: string, look: TextLook): Json {
    return across({ name: show(`${base}.${field}`, look, hide(`${base}.${code}Coded`)), words: pick(base, code, NAME_WORDS(), look) });
}

/** A press target of a small card with its plain and its selected look, hidden by the row's `on` and `off` */
function twoLooks(id: string, children: () => Json, placement: Json): Json {
    return pressable(id, SMALL.radius, down({ plain: { ...box(SMALL, 'row', children(), hide('$row.on')), placement: { grow: 1 } }, picked: { ...box(SMALL_ON, 'row', children(), hide('$row.off')), placement: { grow: 1 } } }), placement);
}

/** A column of small cards on the bus, one row of 80 px each: the bus's arrow and the card */
function column(path: string, id: string, content: () => Json, y: number, extra: Json = {}): Json {
    return {
        component: 'list',
        key: 'id',
        fit: true,
        '<-items': path,
        _empty: '',
        theme: { recordlist: { row: '80px' } },
        placement: { x: '444px', y: `${y}px`, width: '232px' },
        row: {
            component: 'panel',
            padding: 'md',
            theme: { panel: { padding: '0px 0px 80px 0px', border: { width: '0px' } } },
            layout: { type: 'adhoc' },
            children: {
                arrow: lines(t('m2.person.board.lines'), 0, 20, 31, 8, arrowShapes([[4, 4], [27, 4]])),
                card: twoLooks(id, () => ({ text: { ...content(), placement: { grow: 1 } } }), at(28, 0, 200, 48))
            }
        },
        ...extra
    };
}

/** The dashed accent line from the selected instance up to its definition: its points are the record's */
function laid(): Json {
    const { points: _points, ...line } = polyline([], { color: '{color.accent.base}', dash: [6, 6] });
    return { ...line, '<-points': `${D}.laidLine` };
}

/** The board (S10), in px of the board: the person, Your data, their instances on a bus and their personas */
function board(): Json {
    const instanceLine = across({ words: say(`${t('m2.person.data.yourInstance')}${DOT}`, CARD_LINE), when: show('$row.when', CARD_LINE, hide('$row.whenCodeCoded')), whenWords: pick('$row', 'whenCode', WHEN_WORDS(), CARD_LINE) });
    const personaLine = across({
        at: say(`${t('m2.person.data.at')}${SP}`, CARD_LINE),
        org: named('$row', 'org', 'orgCode', CARD_LINE),
        dot: say(DOT, CARD_LINE),
        apps: show('$row.apps', CARD_LINE),
        sp: say(SP, CARD_LINE),
        unit: counted('$row', 'apps', t('m2.person.unit.app.one'), t('m2.person.unit.app.many'), CARD_LINE)
    });
    const dataLine = (look: TextLook): Json =>
        across({
            instances: show(`${D}.instanceCount`, look),
            sp: say(SP, look),
            instanceUnit: counted(D, 'instances', t('m2.person.unit.instance.one'), t('m2.person.unit.instance.many'), look),
            dot: say(DOT, look),
            personas: show(`${D}.personaCount`, look),
            sp2: say(SP, look),
            personaUnit: counted(D, 'personas', t('m2.person.unit.persona.one'), t('m2.person.unit.persona.many'), look)
        });
    const dataText = (): Json => ({ text: { ...down({ title: say(t('m2.person.board.yourData'), CARD_TITLE), line: dataLine(CARD_LINE) }), placement: { grow: 1 } } });
    const ghost: TextLook = { ...CARD_TITLE, muted: true };
    const faint: TextLook = { size: 12, leading: '17px', color: FAINT };
    return {
        person: box({ ...CARD, radius: 14, padding: '14px' }, 'adhoc', {
            avatar: avatar(`${D}.initials`, 34, 14, LAVENDER.fill, at(0, 16, 34, 34)),
            text: down({ name: show(`${D}.name`, { size: 16, weight: 600, face: 'heading', leading: '20px' }), owns: say(t('m2.person.data.owns'), { size: 12, muted: true, leading: '15px' }) }, 0, at(44, 15, 86, 35))
        }, at(40, 344, 160, 96)),
        toData: lines(t('m2.person.board.lines'), 196, 388, 55, 8, arrowShapes([[4, 4], [51, 4]])),
        data: pressable(
            'dataCard',
            12,
            down({ plain: { ...box({ ...CARD, padding: '14px' }, 'row', dataText(), hide(`${D}.dataOn`)), placement: { grow: 1 } }, picked: { ...box({ ...CARD, padding: '13.5px 14px', fill: '{color.accent.soft}', border: 1.5, edge: '{color.accent.base}' }, 'row', dataText(), hide(`${D}.dataOff`)), placement: { grow: 1 } } }),
            at(248, 360, 176, 64)
        ),
        toBus: lines(t('m2.person.board.lines'), 420, 388, 32, 8, { line: polyline([[4, 4], [28, 4]]) }),
        bus: lines(t('m2.person.board.lines'), 444, 108, 8, 480, { line: polyline([[4, 4], [4, 476]]) }),
        definition: box(
            { fill: 'transparent', border: 1, edge: DASH, dashed: true, radius: 10, padding: '6px 14px' },
            'row',
            { text: down({ title: show(`${D}.title`, ghost), line: across({ words: say(`${t('m2.person.data.definition')}${DOT}`, faint), org: named(D, 'orgName', 'orgNameCode', faint) }) }) },
            { ...at(472, 16, 200, 48), ...hide(`${D}.noDefinition`) }
        ),
        laidOver: say(t('m2.person.data.laidOver'), { ...LABEL, color: LINK }, { ...at(520, 68, 200, 16), ...hide(`${D}.noDefinition`) }),
        laidLine: lines(t('m2.person.board.lines'), 667, 36, 49, 400, { line: laid() }, hide(`${D}.noDefinition`)),
        instances: column(`${D}.instances`, 'instanceCard', () => down({ title: show('$row.title', CARD_TITLE), line: instanceLine }), 88),
        personasLabel: say(t('m2.person.board.personas'), { ...LABEL, muted: true }, { ...at(472, 464, 200, 16), ...hide(`${D}.noPersonas`) }),
        personas: column(`${D}.personas`, 'personaCard', () => down({ title: show('$row.title', CARD_TITLE), line: personaLine }), 480)
    };
}

/** The panel's groups: Your data, an instance, or a persona */
function panel(): Json {
    const heading = (path: string): Json => show(path, TITLE, { element: 'h2' });
    const languages: Record<string, string> = { en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español' };
    const modes: Record<string, string> = { light: t('m2.person.instance.light'), dark: t('m2.person.instance.dark'), system: t('m2.person.instance.system') };
    const org = (look: TextLook): Json => named(D, 'orgName', 'orgNameCode', look);
    return {
        overview: panelGroup(
            {
                top: top(t('m2.person.data.kicker'), say(t('m2.person.board.yourData'), TITLE, { element: 'h2' }), down({ about: say(t('m2.person.data.about'), SUB) })),
                counts: block(t('m2.person.instance.holds'), {
                    instances: fact(t('m2.person.data.instances'), show(`${D}.instanceCount`, VALUE)),
                    personas: fact(t('m2.person.data.personas'), show(`${D}.personaCount`, VALUE))
                }),
                note: noteBox({ words: say(t('m2.person.data.personasAbout'), NOTE()) })
            },
            `${D}.noOverview`
        ),
        instance: panelGroup(
            {
                top: top(
                    t('m2.person.instance.kicker'),
                    heading(`${D}.title`),
                    sentence({ a: say(t('m2.person.instance.subA'), SUB), org: org(SUB), b: say(t('m2.person.instance.subB'), SUB), c: say(t('m2.person.instance.subC'), SUB) })
                ),
                holds: block(t('m2.person.instance.holds'), {
                    screen: fact(t('m2.person.instance.screen'), show(`${D}.screen`, VALUE), `${D}.noScreen`),
                    filters: fact(t('m2.person.instance.filters'), across({ field: show(`${D}.filterField`, VALUE), is: say(`${SP}${t('m2.person.instance.is')}${SP}`, VALUE), value: show(`${D}.filterValue`, VALUE) }), `${D}.noFilters`),
                    drafts: fact(t('m2.person.instance.drafts'), across({ count: show(`${D}.draftCount`, VALUE), new: say(`${SP}${t('m2.person.instance.new')}${SP}`, VALUE), kind: show(`${D}.draftKind`, VALUE) }), `${D}.noDrafts`),
                    language: fact(t('m2.person.instance.language'), pick(D, 'stateLanguage', languages, VALUE), `${D}.noStateLanguage`),
                    mode: fact(t('m2.person.instance.mode'), pick(D, 'stateMode', modes, VALUE), `${D}.noStateMode`),
                }),
                as: block(
                    t('m2.person.instance.as'),
                    { persona: fact(t('m2.person.instance.persona'), across({ name: show(`${D}.asPersona`, VALUE), at: say(`${SP}${t('m2.person.data.at')}${SP}`, VALUE), org: named(D, 'asOrg', 'asOrgCode', VALUE) })) },
                    `${D}.noAsPersona`
                ),
                note: noteBox({
                    words: sentence({
                        a: say(t('m2.person.instance.noteA'), NOTE()),
                        such: sentence({ words: say(t('m2.person.instance.noteSuch'), NOTE()), kind: show(`${D}.draftKind`, NOTE()), end: say(t('m2.person.instance.noteSuchEnd'), NOTE()) }, hide(`${D}.noDraftKind`)),
                        b: say(t('m2.person.instance.noteB'), NOTE()),
                        org: org(NOTE()),
                        c: say(t('m2.person.instance.noteC'), NOTE())
                    })
                }),
                confirm: noteBox(
                    {
                        title: say(t('m2.person.instance.confirmTitle'), { ...NOTE('amber'), weight: 600 }),
                        words: say(t('m2.person.instance.confirm'), NOTE('amber')),
                        foot: foot({ resetYes: footButton('resetYes', t('m2.person.instance.resetYes'), true), resetNo: footButton('resetNo', t('m2.person.instance.resetNo'), false) })
                    },
                    'amber',
                    `${D}.noConfirm`
                ),
                spacer: SPACER,
                foot: foot({ openApp: footButton('openApp', t('m2.person.instance.open'), true), startOver: footButton('startOver', t('m2.person.instance.startOver'), false) })
            },
            `${D}.noInstance`
        ),
        persona: panelGroup(
            {
                top: top(t('m2.person.persona.kicker'), heading(`${D}.title`), across({ at: say(`${t('m2.person.data.at')}${SP}`, SUB), org: org(SUB) })),
                apps: block(t('m2.person.persona.apps'), { list: boxRows(`${D}.personaApps`) }),
                note: noteBox({ words: say(t('m2.person.persona.about'), NOTE()) })
            },
            `${D}.noPersona`
        )
    };
}

const page = personBoard({
    info: INFO,
    title: `Magnetic 2: ${t('m2.person.yourData.title')}`,
    cards: DATA_CARDS(),
    board: board(),
    size: { width: 760, height: 660 },
    panel: panel(),
    fields: fieldsOf(DEFAULTS),
    hearing: {
        'dataCard.press': { name: 'canvas' },
        'instanceCard.press': { name: 'pick', from: 'row.id' },
        'personaCard.press': { name: 'pick', from: 'row.id' },
        'openApp.press': { name: 'openApp', from: `${D}.appId` },
        'startOver.press': { name: 'startOver' },
        'resetYes.press': { name: 'reset', from: `${D}.appId` },
        'resetNo.press': { name: 'cancel' }
    },
    sample: DEFAULTS
});

/**
 * Your data (S10): what the person did in each app, laid over the app's definition. The person owns Your data; on a
 * bus beside it hang their instances (the selected one with its definition above it, a dashed line between) and their
 * personas, one per model and org with the apps that hold it. The panel says what an instance holds (the last screen,
 * filters, drafts, language and mode), as which persona, opens the app, and starts it over: the person's instance is
 * removed and the app opens as its definition has it
 */
export const YOUR_DATA_PAGE: M2Page = {
    spec: page.spec,
    hearing: page.hearing,
    script: m2PageScript(
        INFO.name,
        String.raw`const one = (value) => (Array.isArray(value) ? value[0] : value);
async function load() {
    const query = page.place.query || {};
    page.write(page.data, await page.get('/m2/api/person/data?' + new URLSearchParams({ sel: query.sel || '', panel: query.panel || '' })));
}
page.on('route', () => { load().catch(() => undefined); });
page.on('pick', (key) => page.select(String(one(key) || '')));
page.on('canvas', () => page.select(''));
page.on('openApp', (appId) => { if (appId) page.go('/apps/' + encodeURIComponent(appId)); });
page.on('startOver', () => page.query('panel', 'reset'));
page.on('cancel', () => page.query('panel', ''));
page.on('reset', (appId) => {
    if (!appId) return;
    page.post('/apps/' + encodeURIComponent(appId) + '/mine/reset').then(() => page.go('/m2/data', { replace: true }), () => undefined);
});
`
    )
};
