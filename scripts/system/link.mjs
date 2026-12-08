// Magnetic's link page: a share link that does not open an app at once (and a device link to copy), with its title,
// why, the way back to Your apps and, for a remix link, the offer to copy the app. The server writes the page's data
// into $.data.link (Magnetic's `linkPageOf`); a remix is a request to the server, which answers the page to go to.
import { answered, brand, centred, field, nodeAt, posted, shownWhile } from './pages.mjs';
import { t } from './texts.mjs';

const L = '$.data.link';
const RAISED = '$.raised.screens.home.children.page.children';

export function linkApp() {
    return {
        name: 'magnetic-link',
        models: {
            'magnetic-linkpage': [field('title', 'string', ''), field('message', 'string', ''), field('remixToken', 'string', ''), field('error', 'string', ''), field('remix', 'object', {})]
        },
        create: {
            name: 'magnetic-link',
            title: 'Magnetic',
            data: { link: { model: 'magnetic-linkpage', scope: 'person' } },
            home: centred({
                // The way back to Your apps sits beside the brand, so it stays on the same line on a phone
                brand: { ...brand(), children: { ...brand().children, home: { component: 'button', variant: 'ghost', size: 'sm', _title: t('link.home') } } },
                title: { component: 'text', textRole: 'title', '<-_text': `${L}.title` },
                message: { component: 'text', '<-_text': `${L}.message` },
                error: { component: 'alert', tone: 'danger', '<-_text': `${L}.error`, hidden: true },
                remix: {
                    component: 'panel',
                    padding: 'none',
                    hidden: true,
                    layout: { type: 'column', gap: 'sm', align: 'start' },
                    children: {
                        remix: { component: 'button', _title: t('link.remix') },
                        note: { component: 'text', textRole: 'caption', _text: t('link.remixNote') }
                    }
                }
            })
        },
        logic: {
            ...shownWhile('error', `${L}.error`, nodeAt('error')),
            ...shownWhile('remix', `${L}.remixToken`, nodeAt('remix')),
            'rules.home': { when: { path: `${RAISED}.brand.children.home.press` }, do: [{ command: 'navigate', target: '/' }] },
            'rules.remix': { when: { path: `${RAISED}.remix.children.remix.press` }, do: [{ command: 'set', target: `${L}.remix`, value: { request: { token: `{{ ${L}.remixToken }}`, at: '{{ now() }}' } } }] },
            ...posted('remix', L, '/s/{token}/remix'),
            ...answered('remix', L)
        },
        sample: {
            [L]: { title: 'Remix Habit tracker', message: 'Alice shared a copy of this app. Remix it to get your own.', remixToken: 'sample' }
        }
    };
}
