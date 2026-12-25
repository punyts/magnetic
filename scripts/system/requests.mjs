// Magnetic's Requests page (`/requests`, and one request at `/requests/<workspace>/<dataset>/<id>`;
// docs/design/statenet-requests.md, R3c): the changes people using the person's apps asked for on the datasets of the
// workspaces they manage, and one of them opened beside the record as it is, with a note, Approve and Reject. The
// server writes them into $.data (statenet's src/edge/settings/RequestsApp.ts, `requestsData`) in the person's
// language; the page acts alone: Open leaves for the request's page, and Approve and Reject are requests to the
// server, whose answers say where to go.
import { field, nodeAt, posted, shownWhile } from './pages.mjs';
import { AT, followed, go, pageLogic, pressed, pressWrites, recordModel, saidAlerts, set, settingsScreen, text, whenThere } from './settingsPage.mjs';
import { REQUESTS_TEXTS, textOf } from './settingsTexts.mjs';

const R = '$.data.requests';
const t = (key) => textOf(REQUESTS_TEXTS, `requests.${key}`);

const MODEL = {
    'magnetic-requests': [
        text('notice'),
        text('error'),
        // The list, or one request opened
        field('listing', 'boolean', true),
        field('opened', 'boolean', false),
        // The request opened: its workspace, dataset and id, and what the page says of it
        text('workspace'),
        text('dataset'),
        text('id'),
        text('detailTitle'),
        text('detailBy'),
        text('heading'),
        text('note'),
        // The page a row's Open leaves for
        text('go'),
        // The request effect's holder: request, status, value and error
        field('decide', 'object', {})
    ],
    'magnetic-request': recordModel(['id', 'dataset', 'by', 'at', 'until', 'href']),
    'magnetic-request-change': recordModel(['id', 'name', 'now', 'asked'])
};

function screen() {
    return settingsScreen(t('title'), t('back'), {
        intro: { component: 'text', muted: true, _text: t('intro') },
        ...saidAlerts(R),
        list: {
            component: 'table',
            stackBelow: 'sm',
            '<-items': '$.data.requestList',
            _empty: t('none'),
            columns: {
                dataset: { _title: t('column.dataset'), field: 'dataset' },
                by: { _title: t('column.by'), field: 'by' },
                at: { _title: t('column.at'), field: 'at', hideBelow: 'md' },
                until: { _title: t('column.until'), field: 'until', hideBelow: 'md' },
                open: { _title: '', width: '96px', cell: { component: 'button', size: 'sm', variant: 'soft', _title: t('open'), on: pressWrites(`${R}.go`) } }
            }
        },
        detail: {
            component: 'panel',
            variant: 'outline',
            hidden: true,
            layout: { type: 'column', gap: 'md' },
            children: {
                title: { component: 'text', textRole: 'heading', element: 'h2', '<-_text': `${R}.detailTitle` },
                by: { component: 'text', muted: true, '<-_text': `${R}.detailBy` },
                heading: { component: 'text', textRole: 'label', '<-_text': `${R}.heading` },
                changes: {
                    component: 'table',
                    stackBelow: 'sm',
                    '<-items': '$.data.changes',
                    columns: {
                        name: { _title: t('field'), field: 'name' },
                        now: { _title: t('now'), field: 'now' },
                        asked: { _title: t('asked'), field: 'asked' }
                    }
                },
                note: { component: 'textareaField', rows: 2, maxLength: 500, _label: t('note'), '<-value': `${R}.note` },
                actions: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm', wrap: true },
                    children: {
                        approve: { component: 'button', variant: 'solid', _title: t('approve') },
                        reject: { component: 'button', variant: 'outline', _title: t('reject') },
                        back: { component: 'button', variant: 'ghost', _title: t('title') }
                    }
                }
            }
        }
    });
}

const decision = (action) => set(`${R}.decide.request`, { w: `{{ ${R}.workspace }}`, d: `{{ ${R}.dataset }}`, id: `{{ ${R}.id }}`, do: action, note: `{{ ${R}.note }}`, at: AT });

export function requestsApp() {
    return {
        name: 'magnetic-requests',
        texts: REQUESTS_TEXTS,
        models: MODEL,
        create: {
            name: 'magnetic-requests',
            title: t('title'),
            data: {
                requests: { model: 'magnetic-requests', scope: 'person' },
                requestList: { model: 'magnetic-request', scope: 'person' },
                changes: { model: 'magnetic-request-change', scope: 'person' }
            },
            home: screen()
        },
        logic: {
            ...pageLogic(R, shownWhile),
            ...shownWhile('list', `${R}.listing`, nodeAt('list')),
            ...shownWhile('detail', `${R}.opened`, nodeAt('detail')),
            ...whenThere('open', `${R}.go`, go(`${R}.go`)),
            'rules.approve': { when: { path: pressed('detail', 'actions', 'approve') }, do: [decision('approve')] },
            'rules.reject': { when: { path: pressed('detail', 'actions', 'reject') }, do: [decision('reject')] },
            'rules.back': { when: { path: pressed('detail', 'actions', 'back') }, do: [go('/requests')] },
            ...posted('decide', R, '/requests/{w}/{d}/{id}'),
            ...followed(R, ['decide'])
        },
        views: {
            opened: { [`${R}.listing`]: false, [`${R}.opened`]: true }
        },
        sample: {
            [R]: {
                notice: 'The change to menu is saved.',
                error: '',
                listing: true,
                opened: false,
                workspace: 'w1',
                dataset: 'menu',
                id: 'r1',
                detailTitle: 'A change to menu',
                detailBy: 'Asked by Bob on 5 Dec 2026, 10:02. It waits until 8 Dec 2026, 10:02.',
                heading: 'The record tea',
                note: ''
            },
            '$.data.requestList': {
                r1: { id: 'r1', dataset: 'menu', by: 'Bob', at: '5 Dec 2026, 10:02', until: '8 Dec 2026, 10:02', href: '/requests/w1/menu/r1' },
                r2: { id: 'r2', dataset: 'prices · Acme', by: 'Carol', at: '5 Dec 2026, 11:40', until: '8 Dec 2026, 11:40', href: '/requests/w2/prices/r2' }
            },
            '$.data.changes': {
                c0: { id: 'c0', name: 'price', now: '3', asked: '4' },
                c1: { id: 'c1', name: 'note', now: '(none)', asked: '"Fresh"' }
            }
        }
    };
}
