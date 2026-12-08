// Magnetic's busy page: a page asked for while its app's instance is still on another server (just after the servers
// restart) says to wait, and loads itself again after three seconds, as Try again does at once. The server writes the
// address asked for into $.data.busy.again (statenet's startEdge.ts, status 503).
import { brand, centred, field } from './pages.mjs';
import { SMALL_PAGES_TEXTS, st } from './smallPagesTexts.mjs';

const B = '$.data.busy';
const RAISED = '$.raised.screens.home.children.page.children';

export function busyApp() {
    return {
        name: 'magnetic-busy',
        texts: SMALL_PAGES_TEXTS,
        models: {
            'magnetic-busypage': [field('again', 'string', '/'), field('phase', 'string', 'waiting')]
        },
        create: {
            name: 'magnetic-busy',
            title: 'Magnetic',
            data: { busy: { model: 'magnetic-busypage', scope: 'person' } },
            home: centred({
                brand: brand(),
                title: { component: 'text', textRole: 'title', element: 'h1', _text: st('busy.title') },
                text: { component: 'text', element: 'p', _text: st('busy.text') },
                again: { component: 'panel', padding: 'none', layout: { type: 'row' }, children: { again: { component: 'button', variant: 'soft', _title: st('busy.again') } } }
            })
        },
        logic: {
            // Three seconds after the page opens it loads the same address again
            'machines.reload': {
                state: `${B}.phase`,
                initial: 'waiting',
                transitions: [{ from: 'waiting', when: { after: 3000 }, to: 'loading', do: [{ command: 'navigate', target: `${B}.again` }] }]
            },
            'rules.again': { when: { path: `${RAISED}.again.children.again.press` }, do: [{ command: 'navigate', target: `${B}.again` }] }
        },
        sample: { [B]: { again: '/' } }
    };
}
