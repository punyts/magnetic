// Magnetic's Connections page (`/settings/connections?w=<workspace>&c=<connection>`,
// docs/design/magnetic-connections.md): a workspace's connections to outside APIs, one of them opened with its key or
// client secret, Connect, its endpoints (Try and Remove), Add an endpoint, Change the address or sign-in and Delete; and
// Make a connection. The server writes them into $.data (statenet's src/edge/settings/ConnectionsApp.ts,
// `connectionsData`) in the person's language and never a secret; the page acts alone: the workspace menu and Open
// leave for that page, Connect leaves for the server's page that sends the person on to the provider, Try answers in
// the page, and every other change is a request to the server, whose answer says where to go.
import { factRules, none } from './facts.mjs';
import { field, nodeAt, posted, shownWhile } from './pages.mjs';
import { AT, followed, go, pageLogic, pressed, pressWrites, recordModel, saidAlerts, set, settingsScreen, text, whenThere, workspaceChosen, workspaceMenu } from './settingsPage.mjs';
import { CONNECTIONS_TEXTS, textOf } from './settingsTexts.mjs';

const C = '$.data.connectionPage';
const t = (key) => textOf(CONNECTIONS_TEXTS, `connections.${key}`);

/** The fields of a sign-in, each with its prefix in the page's data (`edit` the opened connection's, `new` Make's) */
const AUTH = ['Kind', 'KeyIn', 'KeyName', 'KeyPrefix', 'ClientId', 'TokenUrl', 'AuthorizeUrl', 'Scope'];
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const ENDPOINT = ['Name', 'Method', 'Path', 'Query', 'Body', 'Records'];

const MODEL = {
    'magnetic-connections': [
        text('notice'),
        text('error'),
        text('workspace'),
        text('workspaceNow'),
        field('several', 'boolean', false),
        // The org turned connections off: why, and Try is off
        text('offLine'),
        field('canTry', 'boolean', true),
        text('noneLine'),
        text('redirectUri'),
        // The connection opened
        field('opened', 'boolean', false),
        text('id'),
        text('name'),
        text('baseUrl'),
        text('authLine'),
        field('hasSecret', 'boolean', false),
        text('secretField'),
        text('secretLabel'),
        text('secretPlaceholder'),
        text('secretValue'),
        field('canConnect', 'boolean', false),
        text('connectLabel'),
        field('noEndpoints', 'boolean', true),
        text('endpoint'),
        text('params'),
        // The answer of the last Try
        text('triedLine'),
        text('triedBody'),
        text('deleteBox'),
        field('confirm', 'boolean', false),
        // The page a connection's Open leaves for, and the endpoint a Remove press names
        text('go'),
        text('drop'),
        // Change the address or sign-in, Add an endpoint and Make a connection, each field as text
        text('editBaseUrl'),
        ...AUTH.map((name) => field(`edit${name}`, 'string', name === 'Kind' ? 'none' : name === 'KeyIn' ? 'header' : '')),
        ...ENDPOINT.map((name) => field(`endpoint${name}`, 'string', name === 'Method' ? 'GET' : '')),
        text('newName'),
        text('newBaseUrl'),
        ...AUTH.map((name) => field(`new${name}`, 'string', name === 'Kind' ? 'none' : name === 'KeyIn' ? 'header' : '')),
        text('newSecret'),
        // The request effects' holders: request, status, value and error
        ...['create', 'secret', 'update', 'addEndpoint', 'removeEndpoint', 'remove', 'try'].map((name) => field(name, 'object', {}))
    ],
    'magnetic-connections-workspace': recordModel(['id', 'name']),
    'magnetic-connection-entry': recordModel(['id', 'name', 'baseUrl', 'href']),
    'magnetic-endpoint': recordModel(['id', 'name', 'call', 'answers'])
};

/** The fields of a sign-in: its kind, then those of a key and those of OAuth 2, each shown only for its kind */
function authFields(prefix) {
    const at = (name) => `${C}.${prefix}${name}`;
    const input = (name, label, extra = {}) => ({ component: 'textField', _label: label, '<-value': at(name), ...extra });
    return {
        kind: {
            component: 'selectField',
            _label: t('signIn'),
            '<-value': at('Kind'),
            options: { none: { _label: t('kind.none') }, key: { _label: t('kind.key') }, 'oauth-client': { _label: t('kind.oauthClient') }, 'oauth-code': { _label: t('kind.oauthCode') } }
        },
        key: {
            component: 'panel',
            variant: 'outline',
            hidden: true,
            layout: { type: 'column', gap: 'sm' },
            children: { heading: { component: 'text', textRole: 'heading', _text: t('forKey') },
                in: { component: 'selectField', _label: t('sentIn'), '<-value': at('KeyIn'), options: { header: { _label: t('in.header') }, query: { _label: t('in.query') } } },
                name: input('KeyName', t('keyName'), { maxLength: 64, _placeholder: 'Authorization' }),
                prefix: input('KeyPrefix', t('keyPrefix'), { maxLength: 40, _placeholder: 'Bearer ' })
            }
        },
        oauth: {
            component: 'panel',
            variant: 'outline',
            hidden: true,
            layout: { type: 'column', gap: 'sm' },
            children: { heading: { component: 'text', textRole: 'heading', _text: t('forOauth') },
                clientId: input('ClientId', t('clientId'), { maxLength: 300 }),
                tokenUrl: input('TokenUrl', t('tokenUrl'), { inputType: 'url', maxLength: 500 }),
                authorizeUrl: input('AuthorizeUrl', t('authorizeUrl'), { inputType: 'url', maxLength: 500 }),
                scope: input('Scope', t('scope'), { maxLength: 500 })
            }
        }
    };
}

/** The rules that show a sign-in's key or OAuth 2 fields only for that kind, at start and on each change */
function authShown(prefix, ...keys) {
    const group = (name) => nodeAt(...keys, name);
    return {
        [`rules.${prefix}-kind`]: {
            when: { path: `${C}.${prefix}Kind` },
            onLoad: true,
            do: [
                { command: 'set', target: `${group('key')}.hidden`, value: "{{ $trigger != 'key' }}" },
                { command: 'set', target: `${group('oauth')}.hidden`, value: "{{ $trigger != 'oauth-client' && $trigger != 'oauth-code' }}" }
            ]
        }
    };
}

/** A sign-in's fields as a request sends them */
const authRequest = (prefix) => ({
    kind: `{{ ${C}.${prefix}Kind }}`,
    keyIn: `{{ ${C}.${prefix}KeyIn }}`,
    keyName: `{{ ${C}.${prefix}KeyName }}`,
    keyPrefix: `{{ ${C}.${prefix}KeyPrefix }}`,
    clientId: `{{ ${C}.${prefix}ClientId }}`,
    tokenUrl: `{{ ${C}.${prefix}TokenUrl }}`,
    authorizeUrl: `{{ ${C}.${prefix}AuthorizeUrl }}`,
    scope: `{{ ${C}.${prefix}Scope }}`
});

const row = (children) => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'end', wrap: true }, children });

function opened() {
    return {
        component: 'panel',
        variant: 'outline',
        hidden: true,
        layout: { type: 'column', gap: 'md' },
        children: {
            name: { component: 'text', textRole: 'heading', element: 'h2', '<-_text': `${C}.name` },
            baseUrl: { component: 'text', truncate: 1, '<-_text': `${C}.baseUrl` },
            auth: { component: 'text', muted: true, '<-_text': `${C}.authLine` },
            secret: {
                ...row({
                    value: { component: 'textField', inputType: 'password', maxLength: 4000, placement: { grow: 1 }, '<-_label': `${C}.secretLabel`, '<-_placeholder': `${C}.secretPlaceholder`, '<-value': `${C}.secretValue` },
                    keep: { component: 'button', variant: 'outline', _title: t('keep') }
                }),
                hidden: true
            },
            connect: { component: 'button', variant: 'solid', hidden: true, '<-_title': `${C}.connectLabel` },
            endpointsTitle: { component: 'text', textRole: 'heading', element: 'h3', _text: t('endpoints') },
            endpoints: {
                component: 'table',
                stackBelow: 'sm',
                '<-items': '$.data.endpoints',
                _empty: t('noEndpoints'),
                columns: {
                    name: { _title: t('column.name'), field: 'name' },
                    call: { _title: t('column.call'), field: 'call', truncate: 2 },
                    answers: { _title: t('column.answers'), field: 'answers', hideBelow: 'md' },
                    remove: { _title: '', width: '104px', cell: { component: 'button', size: 'sm', variant: 'ghost', tone: 'danger', _title: t('remove'), on: pressWrites(`${C}.drop`, '$row.id') } }
                }
            },
            try: {
                component: 'panel',
                padding: 'none',
                hidden: true,
                layout: { type: 'column', gap: 'sm' },
                children: {
                    fields: row({
                        endpoint: { component: 'selectField', width: '200px', _label: t('endpoint'), '<-options': '$.data.endpoints', optionValue: 'id', optionLabel: 'name', '<-value': `${C}.endpoint` },
                        params: { component: 'textField', maxLength: 2000, placement: { grow: 1 }, _label: t('params'), '<-value': `${C}.params` },
                        go: { component: 'button', variant: 'outline', _title: t('try') }
                    }),
                    line: { component: 'text', muted: true, hidden: true, '<-_text': `${C}.triedLine` },
                    answer: { component: 'codeBlock', hidden: true, wrap: true, language: 'JSON', '<-code': `${C}.triedBody` }
                }
            },
            add: {
                component: 'disclosure',
                _title: t('addEndpoint'),
                layout: { type: 'column', gap: 'sm' },
                children: {
                    name: { component: 'textField', required: true, maxLength: 40, pattern: '^[a-z][a-z0-9-]*$', _label: t('name'), _placeholder: 'forecast', '<-value': `${C}.endpointName` },
                    method: { component: 'selectField', _label: t('method'), '<-value': `${C}.endpointMethod`, options: Object.fromEntries(METHODS.map((method) => [method, { _label: method }])) },
                    path: { component: 'textField', required: true, maxLength: 500, _label: t('path'), _placeholder: '/forecast/{city}', '<-value': `${C}.endpointPath` },
                    query: { component: 'textareaField', rows: 3, maxLength: 2000, _label: t('query'), _placeholder: 'units={units}', '<-value': `${C}.endpointQuery` },
                    body: { component: 'textareaField', rows: 3, maxLength: 8000, _label: t('body'), _placeholder: '{"title": "{title}"}', '<-value': `${C}.endpointBody` },
                    records: { component: 'textField', maxLength: 200, _label: t('records'), _placeholder: 'data.items', '<-value': `${C}.endpointRecords` },
                    go: { component: 'button', variant: 'solid', _title: t('addTheEndpoint') }
                }
            },
            change: {
                component: 'disclosure',
                _title: t('change'),
                layout: { type: 'column', gap: 'sm' },
                children: {
                    baseUrl: { component: 'textField', inputType: 'url', required: true, maxLength: 500, _label: t('baseUrl'), '<-value': `${C}.editBaseUrl` },
                    ...authFields('edit'),
                    save: { component: 'button', variant: 'outline', _title: t('save') }
                }
            },
            remove: {
                component: 'disclosure',
                _title: t('deleteTitle'),
                layout: { type: 'column', gap: 'sm' },
                children: {
                    confirm: { component: 'checkField', '<-_label': `${C}.deleteBox`, '<-checked': `${C}.confirm` },
                    go: { component: 'button', variant: 'solid', tone: 'danger', _title: t('delete') }
                }
            }
        }
    };
}

function screen() {
    return settingsScreen(t('title'), t('back'), {
        intro: { component: 'text', muted: true, _text: t('intro') },
        workspace: workspaceMenu(C, t('workspace')),
        off: { component: 'alert', tone: 'warning', hidden: true, '<-_text': `${C}.offLine` },
        ...saidAlerts(C),
        none: { component: 'text', muted: true, hidden: true, '<-_text': `${C}.noneLine` },
        connections: {
            component: 'table',
            stackBelow: 'sm',
            '<-items': '$.data.connections',
            columns: {
                name: { _title: t('column.name'), field: 'name' },
                baseUrl: { _title: t('baseUrl'), field: 'baseUrl', hideBelow: 'sm' },
                open: { _title: '', width: '96px', cell: { component: 'button', size: 'sm', variant: 'soft', _title: t('open'), on: pressWrites(`${C}.go`) } }
            }
        },
        connection: opened(),
        make: {
            component: 'panel',
            variant: 'outline',
            layout: { type: 'column', gap: 'sm' },
            children: { heading: { component: 'text', textRole: 'heading', _text: t('makeTitle') },
                name: { component: 'textField', required: true, maxLength: 40, pattern: '^[a-z][a-z0-9-]*$', _label: t('name'), _placeholder: 'weather', '<-value': `${C}.newName` },
                baseUrl: { component: 'textField', inputType: 'url', required: true, maxLength: 500, _label: t('baseUrl'), _placeholder: 'https://api.example.com/v1', '<-value': `${C}.newBaseUrl` },
                ...authFields('new'),
                secret: { component: 'textField', inputType: 'password', maxLength: 4000, _label: t('secret'), '<-value': `${C}.newSecret` },
                redirect: { component: 'text', muted: true, _text: t('redirect') },
                redirectUri: { component: 'textField', readonly: true, _label: t('redirect'), titlePosition: 'hidden', '<-value': `${C}.redirectUri` },
                go: { component: 'button', variant: 'solid', _title: t('make') }
            }
        }
    });
}

/** A request of a change to the opened connection: the workspace, the change and the connection, with `fields` */
const change = (name, action, fields = {}) => set(`${C}.${name}.request`, { w: `{{ ${C}.workspace }}`, do: action, id: `{{ ${C}.id }}`, ...fields, at: AT });

export function connectionsApp() {
    const at = (...keys) => nodeAt('connection', ...keys);
    const on = (...keys) => pressed('connection', ...keys);
    return {
        name: 'magnetic-connections',
        texts: CONNECTIONS_TEXTS,
        models: MODEL,
        create: {
            name: 'magnetic-connections',
            title: t('title'),
            data: {
                connectionPage: { model: 'magnetic-connections', scope: 'person' },
                workspaces: { model: 'magnetic-connections-workspace', scope: 'person' },
                connections: { model: 'magnetic-connection-entry', scope: 'person' },
                endpoints: { model: 'magnetic-endpoint', scope: 'person' }
            },
            home: screen()
        },
        logic: {
            ...factRules({ [`${C}.hasSecret`]: [`${C}.secretField`, `(${C}.secretField ?? '') != ''`], [`${C}.noEndpoints`]: none('$.data.endpoints') }),
            ...pageLogic(C, shownWhile),
            ...shownWhile('workspace', `${C}.several`, nodeAt('workspace')),
            ...shownWhile('off', `${C}.offLine`, nodeAt('off')),
            ...shownWhile('none', `${C}.noneLine`, nodeAt('none')),
            ...shownWhile('connection', `${C}.opened`, at()),
            ...shownWhile('secret', `${C}.hasSecret`, at('secret')),
            ...shownWhile('connect', `${C}.canConnect`, at('connect')),
            ...shownWhile('try', `${C}.canTry`, at('try')),
            ...shownWhile('try-line', `${C}.triedLine`, at('try', 'line')),
            ...shownWhile('try-answer', `${C}.triedLine`, at('try', 'answer')),
            // A Try's answer shows in the page: what it answered and its body
            ...whenThere('tried', `${C}.try.value.line`, set(`${C}.triedLine`, '{{ $trigger }}'), set(`${C}.triedBody`, `{{ ${C}.try.value.body }}`)),
            ...authShown('edit', 'connection', 'change'),
            ...authShown('new', 'make'),
            ...workspaceChosen(C, '/settings/connections'),
            ...whenThere('open', `${C}.go`, go(`${C}.go`)),
            // Connect leaves for the server's page that starts the sign-in and sends the person on to the provider
            'rules.connect': { when: { path: on('connect') }, do: [go('/settings/connections/connect', { w: `{{ ${C}.workspace }}`, id: `{{ ${C}.id }}` })] },
            'rules.secret': { when: { path: on('secret', 'keep') }, do: [change('secret', 'secret', { field: `{{ ${C}.secretField }}`, value: `{{ ${C}.secretValue }}` })] },
            'rules.try': { when: { path: on('try', 'fields', 'go') }, do: [change('try', 'try', { endpoint: `{{ ${C}.endpoint }}`, params: `{{ ${C}.params }}` })] },
            ...whenThere('drop', `${C}.drop`, change('removeEndpoint', 'removeEndpoint', { endpoint: '{{ $trigger }}' })),
            'rules.add-endpoint': {
                when: { path: on('add', 'go') },
                do: [
                    change('addEndpoint', 'endpoint', {
                        name: `{{ ${C}.endpointName }}`,
                        method: `{{ ${C}.endpointMethod }}`,
                        path: `{{ ${C}.endpointPath }}`,
                        query: `{{ ${C}.endpointQuery }}`,
                        body: `{{ ${C}.endpointBody }}`,
                        records: `{{ ${C}.endpointRecords }}`
                    })
                ]
            },
            'rules.update': { when: { path: on('change', 'save') }, do: [change('update', 'update', { baseUrl: `{{ ${C}.editBaseUrl }}`, ...authRequest('edit') })] },
            'rules.remove': { when: { path: on('remove', 'go') }, do: [change('remove', 'remove', { confirm: `{{ ${C}.confirm }}` })] },
            'rules.create': {
                when: { path: pressed('make', 'go') },
                do: [set(`${C}.create.request`, { w: `{{ ${C}.workspace }}`, do: 'create', name: `{{ ${C}.newName }}`, baseUrl: `{{ ${C}.newBaseUrl }}`, ...authRequest('new'), secret: `{{ ${C}.newSecret }}`, at: AT })]
            },
            ...Object.assign({}, ...['create', 'secret', 'update', 'addEndpoint', 'removeEndpoint', 'remove', 'try'].map((name) => posted(name, C, '/settings/connections'))),
            ...followed(C, ['create', 'secret', 'update', 'addEndpoint', 'removeEndpoint', 'remove', 'try'], [`${C}.drop`])
        },
        sample: {
            [C]: {
                notice: 'The connection weather is made. Add its endpoints.',
                error: '',
                workspace: 'w1',
                workspaceNow: 'w1',
                several: true,
                offLine: '',
                canTry: true,
                noneLine: '',
                redirectUri: 'https://magnetic.example/connections/oauth/callback',
                opened: true,
                id: 'c1',
                name: 'weather',
                baseUrl: 'https://api.weather.example/v1',
                authLine: 'A key in the Authorization header: set.',
                hasSecret: true,
                secretField: 'key',
                secretLabel: 'Key',
                secretPlaceholder: 'Set: type a new one to replace it',
                canConnect: false,
                connectLabel: 'Connect',
                deleteBox: 'Delete weather: apps that call it stop working',
                editBaseUrl: 'https://api.weather.example/v1',
                editKind: 'key',
                editKeyIn: 'header',
                editKeyName: 'Authorization',
                editKeyPrefix: 'Bearer ',
                endpoint: 'today',
                triedLine: 'Answered 200:',
                triedBody: '{"city":"oslo","temperature":4}'
            },
            '$.data.workspaces': { w1: { id: 'w1', name: 'Yours' }, w2: { id: 'w2', name: 'Acme' } },
            '$.data.connections': {
                c1: { id: 'c1', name: 'weather', baseUrl: 'https://api.weather.example/v1', href: '/settings/connections?w=w1&c=c1' },
                c2: { id: 'c2', name: 'crm', baseUrl: 'https://crm.example/api', href: '/settings/connections?w=w1&c=c2' }
            },
            '$.data.endpoints': {
                today: { id: 'today', name: 'today', call: 'GET /today/{city} ?units=metric', answers: 'a value' },
                list: { id: 'list', name: 'list', call: 'GET /items', answers: 'records at data.items' }
            }
        }
    };
}
