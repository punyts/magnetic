import type { Hearing } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { field } from '../board/pages.js';
import { choice, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { orgBoardPage } from './board.js';
import { allPieces, emptySelection, lineOf, typeWords } from './cards.js';
import type { Unit } from './cards.js';
import { box, clear, flow, halves, INK, say, show, SPACER, textTheme } from './look.js';
import { footButton, head, HEADING, KICKER, label, orgTitle, rowOf, sectionOf, SUBTITLE, TITLE, value, VALUE } from './panel.js';
import { BOARD_JS } from './script.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.data;
const D = `$.data.${INFO.level}`;
const S = `${D}.selection`;
const t = m2En;

/** What Data hears beside the board's own */
export const DATA_HEARING: Hearing = {
    'reviewAll.press': { name: 'reviewAll' },
    'openRecords.press': { name: 'openRecords' },
    'closeRecords.press': { name: 'closeRecords' },
    'connections.press': { name: 'connections' }
};

/** The units of Data's cards */
const DATA_UNITS: readonly Unit[] = ['ownsData', 'shape', 'record', 'service', 'wModel', 'field', 'wConnection', 'call', 'recordsOf'];

/** A list of rows, 6px apart */
function rows(items: string, row: Json, extra: Json = {}): Json {
    return { component: 'list', key: 'id', fit: true, '<-items': items, row, theme: { recordlist: { row: '42.94px' }, space: { gap: { md: '6px', sm: '6px' } } }, ...extra };
}

/** The selected card's head (S9): '<type> of <org>', its name, and for a dataset the apps sharing it */
function selectionHead(): Json {
    const words = { textRole: 'body', caps: true, theme: textTheme(KICKER) };
    return head({
        kicker: flow('row', 0, { type: typeWords(S, words), of: say(t('m2.org.data.of'), KICKER), org: orgTitle(D, KICKER) }, { theme: { text: { body: { size: '12px', weight: '400', leading: '1.21' } }, color: { text: { base: INK.muted } } } }),
        title: show(`${S}.title`, TITLE, { element: 'h2' }),
        line: { ...lineOf(S, SUBTITLE, allPieces(DATA_UNITS)), '<-hidden': `${S}.noLine` },
        shared: {
            component: 'panel',
            padding: 'none',
            theme: clear(),
            layout: { type: 'row', gap: 'none', align: 'start' },
            '<-hidden': `${S}.notShared`,
            children: {
                pill: box({ fill: INK.tealSoft, radius: 999, padding: '3px 10px' }, {
                    words: say(t('m2.org.data.shared'), PILL),
                    count: show(`${S}.uses`, PILL),
                    apps: countWord(S, 'uses', t('m2.org.u.app.one'), t('m2.org.u.app.many'), { textRole: 'body', theme: textTheme(PILL) })
                })
            }
        }
    });
}
const PILL = { size: 12, weight: 600, color: INK.tealChip } as const;

/** Data's panel (S9): the selected card's fields, who may change it, changes waiting and its records; else the org's counts */
function dataPanel(): Json {
    const R = '$row';
    return {
        head: { ...selectionHead(), ...hiddenBy(`${D}.noSelection`) },
        fields: flow(
            'column',
            6,
            {
                heading: flow('row', 0, { words: say(t('m2.org.data.fieldsOf'), HEADING), model: show(`${S}.model`, HEADING) }),
                list: rows(`${S}.fields`, rowOf(show(`${R}.name`, { size: 14 }), flow('row', 0, { type: value(`${R}.type`), required: say(t('m2.org.data.required'), VALUE, { '<-hidden': `${R}.optional` }) }))),
                more: flow('row', 0, { and: say(t('m2.org.data.andMore'), VALUE), count: show(`${S}.moreFields`, VALUE), more: say(t('m2.org.data.more'), VALUE) }, { '<-hidden': `${S}.noMoreFields` })
            },
            { '<-hidden': `${S}.noFields` }
        ),
        rights: sectionOf(t('m2.org.data.rights'), { how: rowOf(choice(S, 'rights', { write: t('m2.org.data.rights.write'), request: t('m2.org.data.rights.request') }, { textRole: 'body', theme: textTheme({ size: 14 }) }), say('', VALUE)) }, { '<-hidden': `${S}.noRights` }),
        waiting: sectionOf(
            t('m2.org.data.waiting'),
            {
                none: say(t('m2.org.data.noWaiting'), VALUE, { '<-hidden': `${S}.hasWaiting` }),
                list: rows(`${S}.waiting`, rowOf(show(`${R}.by`, { size: 14 }), value(`${R}.at`, { ...VALUE, color: INK.amber })), { '<-hidden': `${S}.noWaiting` })
            },
            { '<-hidden': `${S}.typeNot_dataset` }
        ),
        records: sectionOf(
            t('m2.org.data.records'),
            {
                table: { component: 'table', key: 'key', striped: true, _empty: t('m2.org.data.noRecords'), '<-columns': `${S}.columns`, '<-items': `${S}.records` },
                close: footButton('closeRecords', t('m2.org.data.closeRecords'), 'outline')
            },
            { '<-hidden': `${D}.recordsHidden` }
        ),
        calls: sectionOf(t('m2.org.data.calls'), { list: rows(`${S}.calls`, rowOf(show(`${R}.call`, { size: 14 }), say('', VALUE))) }, { '<-hidden': `${S}.noCalls` }),
        org: head(
            {
                kicker: say(t('m2.org.data.kicker'), KICKER),
                title: orgTitle(D),
                counts: flow('column', 6, {
                    datasets: rowOf(label(t('m2.org.data.datasets')), value(`${D}.datasetCount`)),
                    models: rowOf(label(t('m2.org.data.models')), value(`${D}.modelCount`)),
                    connections: rowOf(label(t('m2.org.data.connections')), value(`${D}.connectionCount`))
                }, { theme: { space: { gap: { md: '6px' } } } }),
                manage: say(t('m2.org.data.manageOnly'), VALUE, hiddenBy(`${D}.manages`))
            },
            hiddenBy(`${D}.someSelected`)
        ),
        space: { ...SPACER },
        datasetButtons: halves(8, { open: footButton('openRecords', t('m2.org.data.openRecords'), 'solid', { '<-hidden': `${S}.noRecords` }), review: footButton('reviewAll', t('m2.org.data.reviewAll'), 'outline') }, { '<-hidden': `${S}.typeNot_dataset` }),
        orgButtons: flow('column', 8, { connections: footButton('connections', t('m2.org.data.openConnections'), 'outline') }, { align: 'stretch', ...hiddenBy(`${D}.someSelected`) })
    };
}

/** An empty selection of Data: a card's details with the fields of each kind (`GET /m2/api/org/<org>/data`) */
const DATA_SELECTION: Json = {
    ...emptySelection(),
    kindNot_org: true, kindNot_branch: true, kindNot_model: true, kindNot_dataset: true, kindNot_connection: true,
    noLine: false,
    model: '',
    fields: [],
    noFields: true,
    moreFields: 0,
    noMoreFields: true,
    rightsNot_write: true, rightsNot_request: true,
    requestDays: 0,
    noRights: true,
    waiting: [],
    noWaiting: true,
    hasWaiting: false,
    records: [],
    columns: {},
    noRecords: true,
    calls: [],
    noCalls: true,
    reviewsHref: ''
};

const page = orgBoardPage({
    info: INFO,
    title: t('m2.org.data.title'),
    panel: dataPanel(),
    hearing: DATA_HEARING,
    cards: {
        looks: {
            root: { units: [['ownsData']] },
            branch: { units: [['shape', 'service'], ['record']], types: ['models', 'datasets', 'connections'] },
            leaf: { units: [['wModel', 'wConnection'], ['field', 'call']] },
            shared: { units: [[]] },
            label: { units: [['recordsOf']] }
        }
    },
    tree: { leafWidth: 200, ring: true, links: 'selectedOnly', linkColor: INK.draftEdge },
    fields: [
        field('selection', 'object', DATA_SELECTION),
        field('noSelection', 'boolean', true),
        field('someSelected', 'boolean', false),
        field('recordsShown', 'boolean', false),
        field('recordsHidden', 'boolean', true),
        field('orgName', 'string', ''),
        field('ownSpace', 'boolean', false),
        field('notOwnSpace', 'boolean', true),
        field('manages', 'boolean', false),
        field('noManage', 'boolean', true),
        field('datasetCount', 'number', 0),
        field('modelCount', 'number', 0),
        field('connectionCount', 'number', 0),
        field('connectionsHref', 'string', '')
    ],
    sample: { orgName: 'Northwind', manages: true, noManage: false, datasetCount: 3, modelCount: 4, connectionCount: 1, connectionsHref: '/settings/connections' }
});

/**
 * S9's script: loads the org's data board from `/m2/api/org/<org>/data`, shows the address's selection, opens a
 * dataset's records when the address says `?panel=records`, and goes to the changes waiting or the connections page
 */
const SCRIPT = `${BOARD_JS}let record = {};
async function route(place, force) {
    const answer = await loadBoard('/m2/api/org/' + encodeURIComponent(place.orgId) + '/data', force);
    if (answer) record = answer.record || {};
    const id = selectionOf(place);
    showSelection(id);
    page.write(D + '.someSelected', id !== '' && id !== 'org');
    const shown = place.query.panel === 'records' && id !== '';
    page.write(D + '.recordsShown', shown);
    page.write(D + '.recordsHidden', !shown);
}
page.on('route', (place) => { route(place, false).catch(() => undefined); });
page.on('turnDone', () => { route(page.place, true).catch(() => undefined); });
page.on('reviewAll', () => { page.go('/requests'); });
page.on('openRecords', () => { page.query('panel', 'records'); });
page.on('closeRecords', () => { page.query('panel', ''); });
page.on('connections', () => { if (record.connectionsHref) page.go(record.connectionsHref); });
`;

/** Data (S9): the org's models, datasets and connections. A page of the parts group (`M2_PAGES.data`), built here */
export const DATA_BOARD: M2Page = { spec: page.spec, hearing: page.hearing, script: m2PageScript(INFO.name, SCRIPT) };
