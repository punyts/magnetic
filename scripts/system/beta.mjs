// Magnetic's beta page (`/beta/<code>`; docs/design/magnetic-beta.md): a signed-in person is in the beta, with the free
// agent use it gave them, runs the beta org, or is told the beta is full. The server writes which into $.data.beta
// (statenet's betaRoutes.ts): `state` (in, runs or full) and the values the texts fill in (`amount`, already written as
// dollars, and `places`). The page acts alone: Your apps leaves for `/`.
import { brand, centred, field, nodeAt } from './pages.mjs';
import { SMALL_PAGES_TEXTS, st } from './smallPagesTexts.mjs';

const B = '$.data.beta';
const RAISED = '$.raised.screens.home.children.page.children';

/** A rule that shows a node only while the page's state passes `test`, an expression over `$trigger` */
const shownIn = (name, test) => ({
    [`rules.show-${name}`]: { when: { path: `${B}.state` }, onLoad: true, do: [{ command: 'set', target: `${nodeAt(name)}.hidden`, value: `{{ !(${test}) }}` }] }
});

export function betaApp() {
    const text = (key, extra = {}) => ({ component: 'text', element: 'p', hidden: true, _text: st(key), ...extra });
    return {
        name: 'magnetic-beta',
        texts: SMALL_PAGES_TEXTS,
        models: {
            'magnetic-betapage': [field('state', 'string', ''), field('values', 'object', {})]
        },
        create: {
            name: 'magnetic-beta',
            title: 'Magnetic',
            data: { beta: { model: 'magnetic-betapage', scope: 'person' } },
            home: centred({
                brand: brand(),
                in: { component: 'text', textRole: 'title', element: 'h1', hidden: true, _text: st('beta.in') },
                full: { component: 'text', textRole: 'title', element: 'h1', hidden: true, _text: st('beta.full') },
                // The free agent use, when there is some; else only what to do
                amount: text('beta.inText', { '<-values': `${B}.values` }),
                plain: text('beta.inTextNoAmount'),
                run: text('beta.run'),
                places: text('beta.fullText', { '<-values': `${B}.values` }),
                feedback: text('beta.feedback', { muted: true }),
                apps: { component: 'panel', padding: 'none', layout: { type: 'row' }, children: { apps: { component: 'button', _title: st('beta.apps') } } }
            })
        },
        logic: {
            ...shownIn('in', "$trigger == 'in' || $trigger == 'runs'"),
            ...shownIn('full', "$trigger == 'full'"),
            ...shownIn('amount', `$trigger == 'in' && !empty(${B}.values.amount)`),
            ...shownIn('plain', `$trigger == 'in' && empty(${B}.values.amount)`),
            ...shownIn('run', "$trigger == 'runs'"),
            ...shownIn('places', "$trigger == 'full'"),
            ...shownIn('feedback', "$trigger == 'in'"),
            'rules.apps': { when: { path: `${RAISED}.apps.children.apps.press` }, do: [{ command: 'navigate', target: '/' }] }
        },
        sample: { [B]: { state: 'in', values: { amount: '$5.00' } } },
        views: {
            plain: { [B]: { state: 'in', values: {} } },
            runs: { [B]: { state: 'runs', values: {} } },
            full: { [B]: { state: 'full', values: { places: '100' } } }
        }
    };
}
