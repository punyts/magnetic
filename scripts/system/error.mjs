// Magnetic's error page: an address a browser opens that leads nowhere (404), that the person may not open (401, 403),
// or that failed (any other error) shows this page in place of the server's JSON. The server writes which it is into
// $.data.error as three flags, and for a failure the address to try again (statenet's startEdge.ts, `htmlError`).
import { brand, centred, field } from './pages.mjs';
import { SMALL_PAGES_TEXTS, st } from './smallPagesTexts.mjs';

const E = '$.data.error';
const RAISED = '$.raised.screens.home.children.page.children';

/** One of the three cases: its title and text, shown unless the server's flag hides it */
const kind = (name, hiddenBy) => ({
    component: 'panel',
    padding: 'none',
    '<-hidden': `${E}.${hiddenBy}`,
    layout: { type: 'column', gap: 'md' },
    children: {
        title: { component: 'text', textRole: 'title', element: 'h1', _text: st(`error.${name}Title`) },
        text: { component: 'text', element: 'p', _text: st(`error.${name}Text`) }
    }
});

export function errorApp() {
    return {
        name: 'magnetic-error',
        texts: SMALL_PAGES_TEXTS,
        models: {
            'magnetic-errorpage': [field('notNotFound', 'boolean', false), field('notRefused', 'boolean', true), field('notFailed', 'boolean', true), field('again', 'string', '/')]
        },
        create: {
            name: 'magnetic-error',
            title: 'Magnetic',
            data: { error: { model: 'magnetic-errorpage', scope: 'person' } },
            home: centred({
                brand: brand(),
                notFound: kind('notFound', 'notNotFound'),
                refused: kind('refused', 'notRefused'),
                failed: kind('failed', 'notFailed'),
                actions: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm' },
                    children: {
                        home: { component: 'button', variant: 'soft', tone: 'accent', _title: st('error.home') },
                        again: { component: 'button', variant: 'soft', '<-hidden': `${E}.notFailed`, _title: st('busy.again') }
                    }
                }
            })
        },
        logic: {
            'rules.home': { when: { path: `${RAISED}.actions.children.home.press` }, do: [{ command: 'navigate', target: '/' }] },
            'rules.again': { when: { path: `${RAISED}.actions.children.again.press` }, do: [{ command: 'navigate', target: `${E}.again` }] }
        },
        sample: { [E]: { notNotFound: false, notRefused: true, notFailed: true, again: '/' } }
    };
}
