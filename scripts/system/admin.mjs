// Magnetic's admin pages (`/admin`, `/admin/feedback`, `/admin/people`, `/admin/pages`, `/admin/settings`; docs/design/magnetic-admin.md)
// as one app over five tabs, in English only (admin pages are). The server writes the numbers, the feedback, the
// people and Magnetic's editable pages into $.data (Magnetic's src/server/adminRoutes.ts, `adminData`) with the tab of
// the address; the page acts alone: a filter leaves for the Feedback page with it, and Done, Reopen, Give, Edit, Publish
// and Reset are requests to the server, whose answers say where to go.
import { field, nodeAt as node, posted, shownWhile } from './pages.mjs';

const A = '$.data.admin';

const pressed = (...keys) => `${node(...keys).replace(/^\$\./, '$.raised.')}.press`;
/**
 * A write. A request replaces its effect's holder (request, status, value, error): the server's data carries no holder,
 * and a write below a missing parent is refused
 */
const set = (target, value) => target.endsWith('.request') ? { command: 'set', target: target.slice(0, -'.request'.length), value: { request: value } } : { command: 'set', target, value };
const go = (target, value) => ({ command: 'navigate', target, ...(value !== undefined && { value }) });
const whenThere = (name, path, ...commands) => ({ [`rules.${name}`]: { when: { path, if: '!empty($trigger)' }, do: commands } });
const AT = '{{ now() }}';
/** A row's press writes the row's id at `target` */
const pressWrites = (target, value = '$row.id') => ({ press: { command: 'set', target, value } });

const text = (name) => field(name, 'string', '');
/** The Settings tab's fields: the admin data's field, its label and its hint */
const SITE_FIELDS = [
    ['siteName', 'Name', "The service's name in its texts, and who an invite from the server comes from."],
    ['sitePlaces', 'Beta places', 'Only the first this many people get the free agent use; 0 for everyone.'],
    ['siteTopUps', 'Agent use to buy', 'The dollar amounts people may buy, comma-separated, such as 10, 25, 50.'],
    ['siteBetaOrg', 'Beta org name', 'The name the beta org is made with.'],
    ['siteCompanyOrg', 'Company org name', "The name the company's own org is made with; empty for its slug."],
    ['siteOperator', 'Operator', 'Who runs this server, on the privacy page.'],
    ['siteContact', 'Privacy contact', 'Where privacy requests and feedback go. With the operator, the privacy page shows.']
];
const MODEL = {
    'magnetic-admin': [
        field('section', 'string', 'overview'),
        // The request effects' holders: request, status, value and error
        field('feedback', 'object', {}),
        field('give', 'object', {}),
        field('page', 'object', {}),
        field('settings', 'object', {}),
        text('notice'),
        text('error'),
        text('people'),
        text('peopleThisWeek'),
        text('openFeedback'),
        text('agentToday'),
        text('agentThisMonth'),
        text('paid'),
        text('given'),
        text('freeLine'),
        text('betaLine'),
        text('betaLink'),
        field('status', 'string', 'open'),
        text('statusNow'),
        field('kind', 'string', 'all'),
        text('kindNow'),
        text('back'),
        text('peopleLine'),
        text('giveTo'),
        text('dollars'),
        text('note'),
        text('done'),
        text('reopen'),
        text('editPage'),
        text('publishPage'),
        text('resetPage'),
        // Magnetic's settings as the Settings tab edits them (the dataset 1/data/settings), each as text
        ...SITE_FIELDS.map(([name]) => text(name))
    ],
    'magnetic-feedback': ['id', 'title', 'note', 'text', 'open', 'closed', 'handled'].map((name) => ({ op: 'set', field: name, type: name === 'open' || name === 'closed' ? 'boolean' : 'string' })),
    'magnetic-person': ['id', 'place', 'name', 'email', 'joined', 'free', 'paid', 'given', 'used', 'left'].map((name) => ({ op: 'set', field: name, type: 'string' })),
    'magnetic-page': [
        ...['id', 'title', 'served', 'notes'].map((name) => ({ op: 'set', field: name, type: 'string' })),
        { op: 'set', field: 'noDraft', type: 'boolean' }
    ]
};

/** The height of a feedback or a page row: a heading, a line, two lines and the buttons */
const ROW = 'calc({size.control.md} * 4.5)';
const tab = (title, icon, children) => ({ component: 'panel', padding: 'none', placement: { _tab: title, icon }, layout: { type: 'column', gap: 'md' }, children });
const stat = (label, value) => ({ component: 'stat', _label: label, '<-value': `${A}.${value}` });

function screen() {
    return {
        component: 'panel',
        padding: 'lg',
        layout: { type: 'grid', cols: 12, collapseBelow: 'md' },
        children: {
            page: {
                component: 'panel',
                padding: 'none',
                placement: { col: 2, span: 10 },
                layout: { type: 'column', gap: 'md' },
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            title: { component: 'text', textRole: 'title', element: 'h1', placement: { grow: 1 }, _text: 'Magnetic admin' },
                            home: { component: 'button', variant: 'ghost', size: 'sm', _title: 'Your apps' }
                        }
                    },
                    notice: { component: 'alert', tone: 'success', '<-_text': `${A}.notice`, hidden: true },
                    error: { component: 'alert', tone: 'danger', '<-_text': `${A}.error`, hidden: true },
                    tabs: {
                        component: 'tabs',
                        '<-active': `${A}.section`,
                        children: {
                            overview: tab('Overview', 'chart-bar', {
                                numbers: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'grid', cols: 4, gap: 'md', collapseBelow: 'sm' },
                                    children: {
                                        people: stat('People', 'people'),
                                        week: stat('New this week', 'peopleThisWeek'),
                                        feedback: stat('Open feedback', 'openFeedback'),
                                        today: stat('Agent use today', 'agentToday'),
                                        month: stat('Agent use this month', 'agentThisMonth'),
                                        paid: stat('Paid by people', 'paid'),
                                        given: stat('Given by admins', 'given')
                                    }
                                },
                                free: { component: 'text', textRole: 'caption', '<-_text': `${A}.freeLine` },
                                beta: {
                                    component: 'panel',
                                    bordered: true,
                                    hidden: true,
                                    layout: { type: 'column', gap: 'sm' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: 'Beta' },
                                        line: { component: 'text', '<-_text': `${A}.betaLine` },
                                        link: { component: 'textField', readonly: true, _label: 'Beta link', '<-value': `${A}.betaLink` }
                                    }
                                }
                            }),
                            feedback: tab('Feedback', 'message', {
                                filters: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'row', gap: 'md', wrap: true },
                                    children: {
                                        status: { component: 'segmented', _label: 'Show', '<-value': `${A}.status`, options: { open: { _label: 'Open' }, done: { _label: 'Done' }, all: { _label: 'All' } } },
                                        kind: { component: 'segmented', _label: 'Kind', '<-value': `${A}.kind`, options: { all: { _label: 'Every kind' }, bug: { _label: 'Bugs' }, comment: { _label: 'Comments' }, feature: { _label: 'Feature requests' } } }
                                    }
                                },
                                list: {
                                    component: 'list',
                                    '<-items': '$.data.feedback',
                                    // Rows have one height: the row's texts are cut to it, so a narrow window wraps nothing over the next row
                                    theme: { recordlist: { row: ROW } },
                                    overflow: 'visible',
                                    divided: true,
                                    _empty: 'Nothing here.',
                                    row: {
                                        component: 'panel',
                                        padding: 'sm',
                                        layout: { type: 'column', gap: 'sm' },
                                        children: {
                                            title: { component: 'text', textRole: 'heading', truncate: 1, '<-_text': '$row.title' },
                                            note: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.note' },
                                            said: { component: 'text', truncate: 2, '<-_text': '$row.text' },
                                            actions: {
                                                component: 'panel',
                                                padding: 'none',
                                                layout: { type: 'row', gap: 'sm', align: 'center' },
                                                children: {
                                                    done: { component: 'button', size: 'sm', _title: 'Done', '<-hidden': '$row.closed', on: pressWrites(`${A}.done`) },
                                                    handled: { component: 'text', textRole: 'caption', '<-_text': '$row.handled', '<-hidden': '$row.open' },
                                                    reopen: { component: 'button', size: 'sm', variant: 'ghost', _title: 'Reopen', '<-hidden': '$row.open', on: pressWrites(`${A}.reopen`) }
                                                }
                                            }
                                        }
                                    }
                                }
                            }),
                            people: tab('People', 'users', {
                                about: { component: 'text', textRole: 'caption', '<-_text': `${A}.peopleLine` },
                                give: {
                                    component: 'panel',
                                    bordered: true,
                                    layout: { type: 'column', gap: 'md' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: 'Give agent use' }, description: { component: 'text', textRole: 'caption', muted: true, _text: 'Giving adds agent use to what they have, as a payment would.' }, body: { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'end', wrap: true }, children: {
                                        to: { component: 'selectField', _label: 'Person', '<-options': '$.data.people', optionValue: 'id', optionLabel: 'name', '<-value': `${A}.giveTo`, placement: { grow: 1 } },
                                        dollars: { component: 'textField', _label: 'Dollars', _placeholder: '$', '<-value': `${A}.dollars` },
                                        note: { component: 'textField', _label: 'Why', '<-value': `${A}.note`, placement: { grow: 1 } },
                                        go: { component: 'button', _title: 'Give' }
                                    } } }
                                },
                                table: {
                                    component: 'table',
                                    stackBelow: 'sm',
                                    '<-items': '$.data.people',
                                    striped: true,
                                    columns: {
                                        place: { _title: '#', field: 'place', width: '48px' },
                                        name: { _title: 'Person', field: 'name' },
                                        email: { _title: 'Email', field: 'email', hideBelow: 'md' },
                                        joined: { _title: 'Joined', field: 'joined', hideBelow: 'md' },
                                        free: { _title: 'Free', field: 'free', align: 'end' },
                                        paid: { _title: 'Paid', field: 'paid', align: 'end', hideBelow: 'md' },
                                        given: { _title: 'Given', field: 'given', align: 'end', hideBelow: 'md' },
                                        used: { _title: 'Used', field: 'used', align: 'end' },
                                        left: { _title: 'Left', field: 'left', align: 'end' }
                                    }
                                }
                            }),
                            settings: tab('Settings', 'settings', {
                                about: { component: 'text', textRole: 'caption', _text: "Magnetic's settings, kept as data across new versions of Magnetic. Keys and passwords stay in the server's environment, never here." },
                                form: {
                                    component: 'panel',
                                    bordered: true,
                                    layout: { type: 'column', gap: 'md' },
                                    children: {
                                        ...Object.fromEntries(SITE_FIELDS.map(([name, label, hint]) => [name, { component: 'textField', _label: label, _help: hint, '<-value': `${A}.${name}` }])),
                                        save: { component: 'button', _title: 'Save settings' }
                                    }
                                }
                            }),
                            pages: tab('Pages', 'layout', {
                                about: {
                                    component: 'text',
                                    textRole: 'caption',
                                    _text: "Magnetic's own pages that admins edit, as every new person gets them. Edit opens a draft in the editor; nobody else sees it until you publish it. People who changed their own copy keep theirs. Reset puts a page back to Magnetic's at once."
                                },
                                list: {
                                    component: 'list',
                                    '<-items': '$.data.pages',
                                    theme: { recordlist: { row: ROW } },
                                    overflow: 'visible',
                                    divided: true,
                                    row: {
                                        component: 'panel',
                                        padding: 'sm',
                                        layout: { type: 'column', gap: 'sm' },
                                        children: {
                                            title: { component: 'text', textRole: 'heading', truncate: 1, '<-_text': '$row.title' },
                                            served: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.served' },
                                            notes: { component: 'text', textRole: 'caption', truncate: 2, '<-_text': '$row.notes' },
                                            actions: {
                                                component: 'panel',
                                                padding: 'none',
                                                layout: { type: 'row', gap: 'sm' },
                                                children: {
                                                    edit: { component: 'button', size: 'sm', _title: 'Edit', on: pressWrites(`${A}.editPage`) },
                                                    publish: { component: 'button', size: 'sm', variant: 'soft', _title: 'Publish', '<-hidden': '$row.noDraft', on: pressWrites(`${A}.publishPage`) },
                                                    reset: { component: 'button', size: 'sm', variant: 'ghost', _title: "Reset to Magnetic's", on: pressWrites(`${A}.resetPage`) }
                                                }
                                            }
                                        }
                                    }
                                }
                            })
                        }
                    }
                }
            }
        }
    };
}

export function adminApp() {
    return {
        name: 'magnetic-admin',
        // Admin pages are English only
        languages: [],
        models: MODEL,
        create: {
            name: 'magnetic-admin',
            title: 'Magnetic admin',
            data: {
                admin: { model: 'magnetic-admin', scope: 'person' },
                feedback: { model: 'magnetic-feedback', scope: 'person' },
                people: { model: 'magnetic-person', scope: 'person' },
                pages: { model: 'magnetic-page', scope: 'person' }
            },
            home: screen()
        },
        logic: {
            ...shownWhile('notice', `${A}.notice`, node('notice')),
            ...shownWhile('error', `${A}.error`, node('error')),
            ...shownWhile('beta', `${A}.betaLine`, node('tabs', 'overview', 'beta')),
            'rules.home': { when: { path: pressed('head', 'home') }, do: [go('/')] },
            // A filter leaves for the Feedback page with it
            'rules.status': { when: { path: `${A}.status`, if: `!empty(${A}.statusNow) && $trigger != ${A}.statusNow` }, do: [go('/admin/feedback', { status: '{{ $trigger }}', kind: `{{ ${A}.kind }}` })] },
            'rules.kind': { when: { path: `${A}.kind`, if: `!empty(${A}.kindNow) && $trigger != ${A}.kindNow` }, do: [go('/admin/feedback', { status: `{{ ${A}.status }}`, kind: '{{ $trigger }}' })] },
            // Done and Reopen
            ...whenThere('done', `${A}.done`, set(`${A}.feedback.request`, { id: '{{ $trigger }}', status: 'done', back: `{{ ${A}.back }}`, at: AT })),
            ...whenThere('reopen', `${A}.reopen`, set(`${A}.feedback.request`, { id: '{{ $trigger }}', status: 'open', back: `{{ ${A}.back }}`, at: AT })),
            ...posted('feedback', A, '/admin/feedback/{id}'),
            // Give
            'rules.give': { when: { path: pressed('tabs', 'people', 'give', 'go') }, do: [set(`${A}.give.request`, { id: `{{ ${A}.giveTo }}`, dollars: `{{ ${A}.dollars }}`, note: `{{ ${A}.note }}`, at: AT })] },
            ...posted('give', A, '/admin/people/{id}/give'),
            // Magnetic's pages: Edit, Publish, Reset
            ...whenThere('edit', `${A}.editPage`, set(`${A}.page.request`, { name: '{{ $trigger }}', what: 'edit', at: AT })),
            ...whenThere('publish', `${A}.publishPage`, set(`${A}.page.request`, { name: '{{ $trigger }}', what: 'publish', at: AT })),
            ...whenThere('reset', `${A}.resetPage`, set(`${A}.page.request`, { name: '{{ $trigger }}', what: 'reset', at: AT })),
            ...posted('page', A, '/admin/pages/{name}/{what}'),
            // Settings: saved whole
            'rules.settings': { when: { path: pressed('tabs', 'settings', 'form', 'save') }, do: [set(`${A}.settings.request`, { ...Object.fromEntries(SITE_FIELDS.map(([name]) => [name, `{{ ${A}.${name} }}`])), at: AT })] },
            ...posted('settings', A, '/admin/settings'),
            // Each answer says where to go; a refusal says why, and the same press works again
            ...Object.assign(
                {},
                ...['feedback', 'give', 'page', 'settings'].map((name) => ({
                    ...whenThere(`${name}-next`, `${A}.${name}.value.next`, go(`${A}.${name}.value.next`)),
                    ...whenThere(`${name}-error`, `${A}.${name}.error`, set(`${A}.error`, '{{ $trigger.reason }}'), set(`${A}.done`, ''), set(`${A}.reopen`, ''), set(`${A}.editPage`, ''), set(`${A}.publishPage`, ''), set(`${A}.resetPage`, ''))
                }))
            )
        },
        views: { feedback: { [`${A}.section`]: 'feedback' }, people: { [`${A}.section`]: 'people' }, pages: { [`${A}.section`]: 'pages' }, settings: { [`${A}.section`]: 'settings' } },
        sample: {
            [A]: {
                section: 'overview',
                people: '12',
                peopleThisWeek: '3',
                openFeedback: '2',
                agentToday: '$0.40',
                agentThisMonth: '$12.30 of $500.00',
                paid: '$10.00',
                given: '$3.00',
                freeLine: 'Free agent use: $5.00 once, to the first 100 people to join the beta. 88 places are left. The month’s budget counts only free use.',
                betaLine: '12 of 100 places taken. Hand out this link: people sign in and join the beta org as builders.',
                betaLink: 'https://magnetic.example/beta/abc',
                status: 'open',
                statusNow: 'open',
                kind: 'all',
                kindNow: 'all',
                back: '/admin/feedback?status=open',
                peopleLine: 'In the order they first signed in. That is the order free agent use goes by.',
                siteName: 'Magnetic',
                sitePlaces: '100',
                siteTopUps: '10, 25, 50',
                siteBetaOrg: 'Magnetic beta',
                siteCompanyOrg: '',
                siteOperator: 'Example Ltd',
                siteContact: 'privacy@example.com'
            },
            '$.data.feedback': {
                'f-one': { id: 'f-one', title: 'Bug · Hana', note: '2026-11-29 14:02 UTC · in habit-tracker · 1280×800 · en', text: 'The chart does not redraw after I add a record.', open: true, closed: false, handled: '' },
                'f-two': { id: 'f-two', title: 'Feature request · Nico', note: '2026-11-28 09:15 UTC', text: 'Let me export a dataset as CSV.', open: false, closed: true, handled: 'Done 2026-11-29' }
            },
            '$.data.people': {
                'p-one': { id: 'p-one', place: '1', name: 'Avery', email: 'avery@example.com', joined: '2026-11-01', free: '$5.00', paid: '$0.00', given: '$0.00', used: '$1.20', left: '$3.80' },
                'p-two': { id: 'p-two', place: '2', name: 'Hana', email: 'hana@example.com', joined: '2026-11-02', free: '$5.00', paid: '$10.00', given: '$3.00', used: '$2.40', left: '$15.60' }
            },
            '$.data.pages': {
                'magnetic-editor': { id: 'magnetic-editor', title: 'The editor', served: "Magnetic's own", notes: 'The draft has changes not published.', noDraft: false }
            }
        }
    };
}
