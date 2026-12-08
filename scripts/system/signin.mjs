// Magnetic's sign-in page: Magnetic and what it does, why the last sign-in failed, the beta's notice, a button per
// provider, the work email of an org with its own sign-in and, on a development server, a button per test person. The
// server writes what it signs in with into $.data.signin (Magnetic's src/server/startMagnetic.ts, `signInPageOf`); the
// page acts alone: a provider and the work email leave for the server's sign-in pages, a person signs in with a request
// to the server, which answers the page to go to.
import { answered, brand, centred, field, nodeAt, posted, shownWhile } from './pages.mjs';
import { t } from './texts.mjs';

const S = '$.data.signin';

/** Where the presses the logic hears are written: events are state */
const WORK_GO = '$.raised.screens.home.children.page.children.work.children.go.press';

const MODEL = {
    'magnetic-signin': [
        field('error', 'string', ''),
        field('notice', 'string', ''),
        field('providers', 'object', {}),
        field('people', 'object', {}),
        field('peopleKind', 'string', 'dev'),
        field('peopleGo', 'string', '/'),
        field('work', 'boolean', false),
        field('workEmail', 'string', ''),
        field('none', 'boolean', false),
        field('next', 'string', '/'),
        field('provider', 'string', ''),
        field('person', 'string', ''),
        // The request effects' holders: request, status, value and error
        field('dev', 'object', {}),
        field('link', 'object', {})
    ]
};

/** A column of buttons, one per record of `items` (`{ id, label }`); a press writes the record's id at `pressed` */
function buttons(items, variant, pressed) {
    return {
        component: 'list',
        '<-items': items,
        rowHeight: 'md',
        overflow: 'visible',
        row: { component: 'button', variant, width: 'fill', '<-_title': '$row.label', on: { press: { command: 'set', target: pressed, value: '$row.id' } } }
    };
}

/** The sign-in page, as the build makes it with the tools: its models, the app and its logic */
export function signInApp() {
    const person = (kind) => `!empty($trigger) && ${S}.peopleKind == '${kind}'`;
    const failed = (name) => ({
        [`rules.${name}-again`]: {
            when: { path: `${S}.${name}.error`, if: '!empty($trigger)' },
            do: [{ command: 'set', target: `${S}.person`, value: '' }]
        }
    });
    return {
        name: 'magnetic-signin',
        models: MODEL,
        create: {
            name: 'magnetic-signin',
            title: t('signin.title'),
            data: { signin: { model: 'magnetic-signin', scope: 'person' } },
            home: centred({
                brand: brand(),
                tagline: { component: 'text', _text: t('signin.tagline') },
                error: { component: 'alert', tone: 'danger', '<-_text': `${S}.error`, hidden: true },
                // Why someone who signs in now gets no free agent use: the beta is full
                notice: { component: 'alert', tone: 'info', _title: t('signin.betaFull'), '<-_text': `${S}.notice`, hidden: true },
                providers: { ...buttons(`${S}.providers`, 'solid', `${S}.provider`), hidden: true },
                work: {
                    component: 'panel',
                    padding: 'none',
                    hidden: true,
                    layout: { type: 'row', gap: 'sm', align: 'end', wrap: true },
                    children: {
                        email: { component: 'textField', inputType: 'email', placement: { grow: 1 }, _label: t('signin.workTitle'), _placeholder: t('signin.workEmail'), '<-value': `${S}.workEmail` },
                        go: { component: 'button', variant: 'soft', _title: t('signin.workGo') }
                    }
                },
                people: {
                    component: 'panel',
                    padding: 'none',
                    hidden: true,
                    layout: { type: 'column', gap: 'sm' },
                    children: {
                        title: { component: 'text', textRole: 'heading', _text: t('signin.devTitle') },
                        note: { component: 'text', textRole: 'caption', _text: t('signin.devNote') },
                        list: buttons(`${S}.people`, 'soft', `${S}.person`)
                    }
                },
                none: { component: 'text', textRole: 'caption', hidden: true, _text: t('signin.none') }
            })
        },
        logic: {
            // What shows: each part only while the server's data has it
            ...shownWhile('error', `${S}.error`, nodeAt('error')),
            ...shownWhile('notice', `${S}.notice`, nodeAt('notice')),
            ...shownWhile('providers', `${S}.providers`, nodeAt('providers')),
            ...shownWhile('work', `${S}.work`, nodeAt('work')),
            ...shownWhile('people', `${S}.people`, nodeAt('people')),
            ...shownWhile('none', `${S}.none`, nodeAt('none')),
            // A provider and an org's own sign-in are pages of the server
            'rules.provider': {
                when: { path: `${S}.provider`, if: '!empty($trigger)' },
                do: [{ command: 'navigate', target: '/auth/{id}', value: { id: '{{ $trigger }}', next: `{{ ${S}.next }}` } }]
            },
            'rules.work': {
                when: { path: WORK_GO },
                do: [{ command: 'navigate', target: '/signin/sso', value: { email: `{{ ${S}.workEmail }}`, next: `{{ ${S}.next }}` } }]
            },
            // A person: a test person signs in, a link from another device is used, or an agent is allowed. A request
            // replaces its effect's holder, which the server's data does not carry
            'rules.dev-person': { when: { path: `${S}.person`, if: person('dev') }, do: [{ command: 'set', target: `${S}.dev`, value: { request: { user: '{{ $trigger }}', next: `{{ ${S}.next }}`, at: '{{ now() }}' } } }] },
            'rules.link-person': { when: { path: `${S}.person`, if: person('link') }, do: [{ command: 'set', target: `${S}.link`, value: { request: { token: '{{ $trigger }}', next: `{{ ${S}.next }}`, at: '{{ now() }}' } } }] },
            'rules.go-person': { when: { path: `${S}.person`, if: person('go') }, do: [{ command: 'navigate', target: `${S}.peopleGo` }] },
            ...posted('dev', S, '/signin/dev'),
            ...posted('link', S, '/signin/link'),
            ...answered('dev', S),
            ...answered('link', S),
            ...failed('dev'),
            ...failed('link')
        },
        /** What the screenshots show: every part of the page at once */
        sample: {
            [S]: {
                error: 'Why the last sign-in failed shows here',
                notice: 'The beta notice shows here while the beta is full.',
                providers: { p0: { id: 'linkedin', label: 'Sign in with LinkedIn' } },
                people: { u0: { id: 'alice', label: 'Sign in as Alice' }, u1: { id: 'bob', label: 'Sign in as Bob' } },
                work: true
            }
        }
    };
}
