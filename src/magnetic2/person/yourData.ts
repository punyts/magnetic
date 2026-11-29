import { boardPage } from '../board/pages.js';
import { action, actions, kicker, row, section, words } from '../board/panel.js';
import { codeFlags, coded } from '../board/words.js';
import { DATA_CARDS, NAME_CODES, NAME_WORDS, TITLE_CODES, TITLE_WORDS } from './cards.js';
import { m2PageScript } from '../client.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { fieldsOf } from './fields.js';
import { amounts, block, group, line, say, t } from './ui.js';

const INFO = M2_PAGES.yourData;
const D = '$.data.yourData';

/** What Your data's record holds beside the board's when nothing is loaded */
const DEFAULTS = {
    noOverview: false,
    noInstance: true,
    noPersona: true,
    noConfirm: true,
    appId: '',
    orgId: '',
    orgName: '',
    title: '',
    ...codeFlags('titleCode', 'yourData', TITLE_CODES),
    ...codeFlags('orgNameCode', '', NAME_CODES),
    screen: '',
    saved: '',
    records: '0',
    bindings: [],
    noBindings: true,
    personaApps: [],
    instanceCount: '0',
    personaCount: '0'
};

function panel(): Record<string, unknown> {
    return {
        title: coded(D, `${D}.title`, 'titleCode', TITLE_WORDS(), { textRole: 'heading', element: 'h2' }),
        overview: group(
            {
                kicker: kicker(t('m2.person.data.kicker')),
                instances: row(t('m2.person.data.instances'), `${D}.instanceCount`),
                personas: row(t('m2.person.data.personas'), `${D}.personaCount`),
                about: words(t('m2.person.data.about'), { muted: true }),
                personasAbout: words(t('m2.person.data.personasAbout'), { muted: true })
            },
            `${D}.noOverview`,
            'md'
        ),
        instance: group(
            {
                kicker: kicker(t('m2.person.instance.kicker')),
                org: line({ label: say(t('m2.person.instance.where'), { muted: true }), value: coded(D, `${D}.orgName`, 'orgNameCode', NAME_WORDS()) }),
                screen: row(t('m2.person.instance.screen'), `${D}.screen`),
                saved: row(t('m2.person.instance.saved'), `${D}.saved`),
                records: row(t('m2.person.instance.records'), `${D}.records`),
                holds: section(t('m2.person.instance.holds'), { list: amounts(`${D}.bindings`, t('m2.person.instance.nothing')) }),
                about: words(t('m2.person.instance.about'), { muted: true }),
                actions: actions({ openApp: action('openApp', t('m2.person.instance.open')), startOver: action('startOver', t('m2.person.instance.startOver'), 'outline') }),
                confirm: block(
                    t('m2.person.instance.confirmTitle'),
                    {
                        words: words(t('m2.person.instance.confirm'), { muted: true }),
                        actions: actions({ resetYes: action('resetYes', t('m2.person.instance.resetYes')), resetNo: action('resetNo', t('m2.person.instance.resetNo'), 'ghost') })
                    },
                    `${D}.noConfirm`
                )
            },
            `${D}.noInstance`,
            'md'
        ),
        persona: group(
            {
                kicker: kicker(t('m2.person.persona.kicker')),
                about: words(t('m2.person.persona.about'), { muted: true }),
                apps: section(t('m2.person.persona.apps'), { list: amounts(`${D}.personaApps`, t('m2.person.instance.nothing')) })
            },
            `${D}.noPersona`,
            'md'
        )
    };
}

const board = boardPage({
    info: INFO,
    title: `Magnetic 2: ${t('m2.person.yourData.title')}`,
    cards: DATA_CARDS(),
    panel: panel(),
    fields: fieldsOf(DEFAULTS),
    hearing: {
        'openApp.press': { name: 'openApp', from: `${D}.appId` },
        'startOver.press': { name: 'startOver' },
        'resetYes.press': { name: 'reset', from: `${D}.appId` },
        'resetNo.press': { name: 'cancel' }
    },
    sample: DEFAULTS
});

/**
 * Your data (S10): what the person did in each app, laid over the app's definition. Each app they have state in is a
 * card with their instance hanging from it; their personas (bindings of their own records, by model) are a branch of
 * shared cards with the apps that hold them. The panel says what an instance holds, opens the app, and starts it over:
 * the person's instance is removed and the app opens as its definition has it
 */
export const YOUR_DATA_PAGE: M2Page = {
    spec: board.spec,
    hearing: board.hearing,
    script: m2PageScript(
        INFO.name,
        String.raw`const one = (value) => (Array.isArray(value) ? value[0] : value);
async function load() {
    const query = page.place.query || {};
    page.write(page.data, await page.get('/m2/api/person/data?' + new URLSearchParams({ sel: query.sel || '', panel: query.panel || '' })));
}
page.on('route', () => { load().catch(() => undefined); });
page.on('select', (picked) => page.select(picked && picked.id ? picked.id : ''));
page.on('pick', (key) => page.select(String(one(key) || '')));
page.on('canvas', () => page.select(''));
page.on('openApp', (appId) => { if (appId) page.go('/apps/' + encodeURIComponent(appId)); });
page.on('startOver', () => page.query('panel', 'reset'));
page.on('cancel', () => page.query('panel', ''));
page.on('reset', (appId) => {
    if (!appId) return;
    page.post('/apps/' + encodeURIComponent(appId) + '/mine/reset').then(() => page.go('/m2/data', { replace: true }), () => undefined);
});
`
    )
};
