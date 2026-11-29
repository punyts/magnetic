import type { Hearing } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { field } from '../board/pages.js';
import { action, actions, kicker, row, section, title, words } from '../board/panel.js';
import { choice } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { orgBoardPage } from './board.js';
import { emptySelection, ownOr } from './cards.js';
import { BOARD_JS } from './script.js';
import { selectionPanel } from './OrgBoard.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.data;
const D = `$.data.${INFO.level}`;
const S = `${D}.selection`;
const t = m2En;

/** What Data hears beside the board's own */
export const DATA_HEARING: Hearing = {
    'openCard.press': { name: 'openCard' },
    'review.press': { name: 'review', from: 'row.href' },
    'reviewAll.press': { name: 'reviewAll' },
    'openRecords.press': { name: 'openRecords' },
    'closeRecords.press': { name: 'closeRecords' },
    'connections.press': { name: 'connections' }
};

/** A list of a selection's rows: each row's words from the record's fields */
function rows(items: string, row: Json, hidden: string): Json {
    return { component: 'list', key: 'id', divided: true, '<-items': items, '<-hidden': hidden, row };
}

/** A section of the selection, hidden by a flag of the selected card's details (linked: the selection is one record) */
function sectionOf(heading: string, children: Json, hidden: string): Json {
    return { ...section(heading, children), '<-hidden': hidden };
}

function dataPanel(): Json {
    return {
        selection: selectionPanel(D),
        fields: sectionOf(
            t('m2.org.data.fields'),
            {
                list: rows(
                    `${S}.fields`,
                    {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                        children: {
                            name: { component: 'text', textRole: 'label', '<-_text': '$row.name' },
                            type: { component: 'text', muted: true, '<-_text': '$row.type' },
                            required: { component: 'badge', _text: t('m2.org.data.required'), '<-hidden': '$row.optional' }
                        }
                    },
                    `${S}.noFields`
                )
            },
            `${S}.noFields`
        ),
        rights: sectionOf(
            t('m2.org.data.rights'),
            {
                how: choice(S, 'rights', { write: t('m2.org.data.rights.write'), request: t('m2.org.data.rights.request') }),
                days: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    '<-hidden': `${S}.rightsNot_request`,
                    children: {
                        label: { component: 'text', muted: true, _text: t('m2.org.data.requestDays') },
                        value: { component: 'text', '<-_text': `${S}.requestDays` }
                    }
                }
            },
            `${S}.noRights`
        ),
        waiting: sectionOf(
            t('m2.org.data.waiting'),
            {
                none: words(t('m2.org.data.noWaiting'), { textRole: 'caption', muted: true, '<-hidden': `${S}.hasWaiting` }),
                list: {
                    component: 'list',
                    key: 'id',
                    divided: true,
                    '<-items': `${S}.waiting`,
                    '<-hidden': `${S}.noWaiting`,
                    row: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                        children: {
                            by: { component: 'text', textRole: 'label', '<-_text': '$row.by' },
                            at: { component: 'text', muted: true, '<-_text': '$row.at' },
                            review: { component: 'button', variant: 'soft', _title: t('m2.org.data.review'), '@id': 'review' }
                        }
                    }
                },
                all: { ...action('reviewAll', t('m2.org.data.reviewAll'), 'ghost'), '<-hidden': `${S}.noWaiting` }
            },
            `${S}.kindNot_dataset`
        ),
        records: sectionOf(
            t('m2.org.data.records'),
            {
                open: action('openRecords', t('m2.org.data.openRecords'), 'outline', `${D}.recordsShown`),
                table: {
                    component: 'table',
                    key: 'key',
                    striped: true,
                    _empty: t('m2.org.data.noRecords'),
                    '<-columns': `${S}.columns`,
                    '<-items': `${S}.records`,
                    ...hiddenBy(`${D}.recordsHidden`)
                },
                close: action('closeRecords', t('m2.org.data.closeRecords'), 'ghost', `${D}.recordsHidden`)
            },
            `${S}.noRecords`
        ),
        calls: sectionOf(
            t('m2.org.data.calls'),
            {
                list: rows(`${S}.calls`, { component: 'text', '<-_text': '$row.call' }, `${S}.noCalls`)
            },
            `${S}.noCalls`
        ),
        org: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'sm' },
            ...hiddenBy(`${D}.someSelected`),
            children: {
                kicker: kicker(t('m2.org.data.kicker')),
                title: ownOr(D, `${D}.orgName`, { textRole: 'heading', element: 'h2' }),
                datasets: row(t('m2.org.data.datasets'), `${D}.datasetCount`),
                models: row(t('m2.org.data.models'), `${D}.modelCount`),
                connections: row(t('m2.org.data.connections'), `${D}.connectionCount`),
                manage: words(t('m2.org.data.manageOnly'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.manages`) }),
                actions: actions({ connections: action('connections', t('m2.org.data.openConnections'), 'outline') })
            }
        }
    };
}

/** An empty selection of Data: a card's details with the fields of each kind (`GET /m2/api/org/<org>/data`) */
const DATA_SELECTION: Json = {
    ...emptySelection(),
    kindNot_org: true, kindNot_branch: true, kindNot_model: true, kindNot_dataset: true, kindNot_connection: true,
    model: '',
    fields: [],
    noFields: true,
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
    sample: { orgName: 'Northwind', manages: true, noManage: false, datasetCount: 4, modelCount: 3, connectionCount: 1, connectionsHref: '/settings/connections' }
});

/**
 * S9's script: loads the org's data board from `/m2/api/org/<org>/data`, shows the address's selection, opens a
 * dataset's records when the address says `?panel=records`, and goes to a change's review or the connections page
 */
const SCRIPT = `${BOARD_JS}let record = {};
async function route(place, force) {
    const answer = await loadBoard('/m2/api/org/' + encodeURIComponent(place.orgId) + '/data', force);
    if (answer) record = answer.record || {};
    const id = selectionOf(place);
    showSelection(id);
    page.write(D + '.someSelected', id !== '');
    const shown = place.query.panel === 'records' && id !== '';
    page.write(D + '.recordsShown', shown);
    page.write(D + '.recordsHidden', !shown);
}
page.on('route', (place) => { route(place, false).catch(() => undefined); });
page.on('turnDone', () => { route(page.place, true).catch(() => undefined); });
page.on('review', (href) => { if (typeof href === 'string' && href.startsWith('/requests/')) page.go(href); });
page.on('reviewAll', () => { page.go('/requests'); });
page.on('openRecords', () => { page.query('panel', 'records'); });
page.on('closeRecords', () => { page.query('panel', ''); });
page.on('connections', () => { if (record.connectionsHref) page.go(record.connectionsHref); });
`;

/** Data (S9): the org's models, datasets and connections. A page of the parts group (`M2_PAGES.data`), built here */
export const DATA_BOARD: M2Page = { spec: page.spec, hearing: page.hearing, script: m2PageScript(INFO.name, SCRIPT) };
