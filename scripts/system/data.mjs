// Magnetic's Data page (`/settings/data?w=<workspace>&d=<dataset>`, docs/design/magnetic-shared-data.md): a
// workspace's datasets, one of them opened with whom it is shared, Share and Stop sharing, and what people using the
// workspace's apps may do to it; and the datasets other owners shared with the workspace. The server writes them into
// $.data (statenet's src/edge/settings/DataApp.ts, `dataData`) in the person's language; the page acts alone: the
// workspace menu and Open leave for that page, and Share, Stop sharing and Save are requests to the server, whose
// answers say where to go.
import { field, nodeAt, posted, shownWhile } from './pages.mjs';
import { AT, followed, go, pageLogic, pressed, pressWrites, recordModel, saidAlerts, set, settingsScreen, text, whenThere, workspaceChosen, workspaceMenu } from './settingsPage.mjs';
import { DATA_TEXTS, textOf } from './settingsTexts.mjs';

const D = '$.data.dataPage';
const t = (key) => textOf(DATA_TEXTS, `data.${key}`);

const MODEL = {
    'magnetic-data-page': [
        text('notice'),
        text('error'),
        // The workspace shown, the one the server opened, and whether the person manages more than one
        text('workspace'),
        text('workspaceNow'),
        field('several', 'boolean', false),
        field('unavailable', 'boolean', false),
        text('noneLine'),
        text('theirsLine'),
        field('hasTheirs', 'boolean', false),
        // The dataset opened, what it holds, and what people using the workspace's apps may do to it
        field('opened', 'boolean', false),
        text('dataset'),
        text('summary'),
        field('canShare', 'boolean', false),
        text('to'),
        field('rights', 'string', 'write'),
        field('days', 'number', 7),
        text('waitingLine'),
        // The page a dataset's Open leaves for, and the share a Stop sharing press names
        text('go'),
        text('stop'),
        // The request effects' holders: request, status, value and error
        field('share', 'object', {}),
        field('stopShare', 'object', {}),
        field('setting', 'object', {})
    ],
    'magnetic-data-workspace': recordModel(['id', 'name']),
    'magnetic-dataset': recordModel(['id', 'name', 'summary', 'href']),
    'magnetic-data-share': recordModel(['id', 'name']),
    'magnetic-data-theirs': recordModel(['id', 'dataset', 'owner', 'read'])
};

function screen() {
    return settingsScreen(t('title'), t('back'), {
        intro: { component: 'text', muted: true, _text: t('intro') },
        workspace: workspaceMenu(D, t('workspace')),
        unavailable: { component: 'alert', tone: 'info', hidden: true, _text: t('unavailable') },
        ...saidAlerts(D),
        ours: { component: 'text', textRole: 'heading', element: 'h2', _text: t('ours') },
        none: { component: 'text', muted: true, hidden: true, '<-_text': `${D}.noneLine` },
        datasets: {
            component: 'table',
            stackBelow: 'sm',
            '<-items': '$.data.datasets',
            columns: {
                name: { _title: t('column.dataset'), field: 'name' },
                summary: { _title: '', field: 'summary', hideBelow: 'sm' },
                open: { _title: '', width: '96px', cell: { component: 'button', size: 'sm', variant: 'soft', _title: t('open'), on: pressWrites(`${D}.go`) } }
            }
        },
        dataset: {
            component: 'panel',
            bordered: true,
            hidden: true,
            layout: { type: 'column', gap: 'md' },
            children: {
                name: { component: 'text', textRole: 'heading', element: 'h3', '<-_text': `${D}.dataset` },
                summary: { component: 'text', muted: true, '<-_text': `${D}.summary` },
                sharedWith: { component: 'text', textRole: 'label', _text: t('sharedWith') },
                shares: {
                    component: 'list',
                    '<-items': '$.data.shares',
                    overflow: 'visible',
                    divided: true,
                    _empty: t('notShared'),
                    row: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            name: { component: 'text', truncate: 1, placement: { grow: 1 }, '<-_text': '$row.name' },
                            stop: { component: 'button', size: 'sm', variant: 'ghost', tone: 'danger', _title: t('stop'), on: pressWrites(`${D}.stop`, '$row.id') }
                        }
                    }
                },
                share: {
                    component: 'panel',
                    padding: 'none',
                    hidden: true,
                    layout: { type: 'row', gap: 'sm', align: 'end', wrap: true },
                    children: {
                        to: { component: 'textField', maxLength: 200, placement: { grow: 1 }, _label: t('shareWith'), '<-value': `${D}.to` },
                        go: { component: 'button', variant: 'solid', _title: t('share') }
                    }
                },
                users: {
                    component: 'panel',
                    padding: 'none',
                    hidden: true,
                    layout: { type: 'column', gap: 'sm' },
                    children: {
                        title: { component: 'text', textRole: 'label', _text: t('users') },
                        waiting: {
                            component: 'panel',
                            padding: 'none',
                            hidden: true,
                            layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                            children: {
                                line: { component: 'alert', tone: 'warning', placement: { grow: 1 }, '<-_text': `${D}.waitingLine` },
                                review: { component: 'button', size: 'sm', variant: 'soft', _title: t('review') }
                            }
                        },
                        rights: { component: 'radioField', _label: t('users'), titlePosition: 'hidden', '<-value': `${D}.rights`, options: { write: { _label: t('usersWrite') }, request: { _label: t('usersRequest') } } },
                        days: { component: 'numberField', width: '200px', min: 1, max: 30, step: 1, _label: t('requestDays'), '<-value': `${D}.days` },
                        save: { component: 'button', variant: 'outline', _title: t('saveSetting') }
                    }
                }
            }
        },
        theirs: { component: 'text', textRole: 'heading', element: 'h2', _text: t('theirs') },
        theirsLine: { component: 'text', muted: true, hidden: true, '<-_text': `${D}.theirsLine` },
        theirsIntro: { component: 'text', muted: true, hidden: true, _text: t('theirsIntro') },
        shared: {
            component: 'table',
            stackBelow: 'sm',
            hidden: true,
            '<-items': '$.data.theirs',
            columns: {
                dataset: { _title: t('column.dataset'), field: 'dataset' },
                owner: { _title: t('column.owner'), field: 'owner' },
                read: { _title: t('column.read'), field: 'read', hideBelow: 'md', truncate: 2 }
            }
        }
    });
}

export function dataApp() {
    const at = (...keys) => nodeAt('dataset', ...keys);
    return {
        name: 'magnetic-data',
        texts: DATA_TEXTS,
        models: MODEL,
        create: {
            name: 'magnetic-data',
            title: t('title'),
            data: {
                dataPage: { model: 'magnetic-data-page', scope: 'person' },
                workspaces: { model: 'magnetic-data-workspace', scope: 'person' },
                datasets: { model: 'magnetic-dataset', scope: 'person' },
                shares: { model: 'magnetic-data-share', scope: 'person' },
                theirs: { model: 'magnetic-data-theirs', scope: 'person' }
            },
            home: screen()
        },
        logic: {
            ...pageLogic(D, shownWhile),
            ...shownWhile('workspace', `${D}.several`, nodeAt('workspace')),
            ...shownWhile('unavailable', `${D}.unavailable`, nodeAt('unavailable')),
            ...shownWhile('none', `${D}.noneLine`, nodeAt('none')),
            ...shownWhile('dataset', `${D}.opened`, at()),
            ...shownWhile('share', `${D}.canShare`, at('share')),
            ...shownWhile('users', `${D}.canShare`, at('users')),
            ...shownWhile('waiting', `${D}.waitingLine`, at('users', 'waiting')),
            ...shownWhile('theirs-line', `${D}.theirsLine`, nodeAt('theirsLine')),
            ...shownWhile('theirs-intro', `${D}.hasTheirs`, nodeAt('theirsIntro')),
            ...shownWhile('shared', `${D}.hasTheirs`, nodeAt('shared')),
            ...workspaceChosen(D, '/settings/data'),
            ...whenThere('open', `${D}.go`, go(`${D}.go`)),
            'rules.review': { when: { path: pressed('dataset', 'users', 'waiting', 'review') }, do: [go('/requests')] },
            'rules.share': { when: { path: pressed('dataset', 'share', 'go') }, do: [set(`${D}.share.request`, { w: `{{ ${D}.workspace }}`, do: 'share', dataset: `{{ ${D}.dataset }}`, to: `{{ ${D}.to }}`, at: AT })] },
            ...whenThere('stop', `${D}.stop`, set(`${D}.stopShare.request`, { w: `{{ ${D}.workspace }}`, do: 'stop', id: '{{ $trigger }}', at: AT })),
            'rules.setting': {
                when: { path: pressed('dataset', 'users', 'save') },
                do: [set(`${D}.setting.request`, { w: `{{ ${D}.workspace }}`, do: 'setting', dataset: `{{ ${D}.dataset }}`, rights: `{{ ${D}.rights }}`, days: `{{ ${D}.days }}`, at: AT })]
            },
            ...posted('share', D, '/settings/data'),
            ...posted('stopShare', D, '/settings/data'),
            ...posted('setting', D, '/settings/data'),
            ...followed(D, ['share', 'stopShare', 'setting'], [`${D}.stop`])
        },
        sample: {
            [D]: {
                notice: 'price-list is shared with Bob (bob@example.com). Their apps can read it now.',
                error: '',
                workspace: 'w1',
                workspaceNow: 'w1',
                several: true,
                unavailable: false,
                noneLine: '',
                theirsLine: '',
                hasTheirs: true,
                opened: true,
                dataset: 'price-list',
                summary: '12 records · model price',
                canShare: true,
                to: '',
                rights: 'request',
                days: 3,
                waitingLine: '2 changes wait for your approval. Saving their changes at once drops the 2 changes that wait.'
            },
            '$.data.workspaces': { w1: { id: 'w1', name: 'Yours' }, w2: { id: 'w2', name: 'Acme' } },
            '$.data.datasets': {
                'price-list': { id: 'price-list', name: 'price-list', summary: '12 records · model price', href: '/settings/data?w=w1&d=price-list' },
                menu: { id: 'menu', name: 'menu', summary: '4 records · model item', href: '/settings/data?w=w1&d=menu' }
            },
            '$.data.shares': { s1: { id: 's1', name: 'Bob (bob@example.com)' }, s2: { id: 's2', name: 'Acme (org)' } },
            '$.data.theirs': { t1: { id: 't1', dataset: 'stock', owner: 'Carol (carol@example.com)', read: '{"owner":"c-1","dataset":"stock"}' } }
        }
    };
}
