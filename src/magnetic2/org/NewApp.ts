import type { Hearing } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { field } from '../board/pages.js';
import { kicker, row, section, title, words } from '../board/panel.js';
import { m2PageScript } from '../client.js';
import { ownOr } from './cards.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { orgBoardPage } from './board.js';
import { BOARD_JS } from './script.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.newApp;
const D = `$.data.${INFO.level}`;
const t = m2En;

/** What New app hears beside the board's own: the name, description and starter it keeps, and the two ways to make it */
export const NEW_APP_HEARING: Hearing = {
    'appName.change': { keep: `${D}.appName` },
    'describe.change': { keep: `${D}.describe` },
    'starter.change': { keep: `${D}.starter` },
    'makeAgent.press': { name: 'make', send: 'agent' },
    'makeHand.press': { name: 'make', send: 'hand' }
};

/** The starters offered: a blank screen, or one of the library's app patterns (the server's `STARTER_PATTERNS`) */
const STARTERS: Json = {
    blank: { _label: t('m2.org.new.starter.blank'), _description: t('m2.org.new.starter.blankHint') },
    'side-navigation': { _label: t('m2.org.new.starter.side'), _description: t('m2.org.new.starter.sideHint') },
    'top-navigation': { _label: t('m2.org.new.starter.top'), _description: t('m2.org.new.starter.topHint') },
    settings: { _label: t('m2.org.new.starter.settings'), _description: t('m2.org.new.starter.settingsHint') }
};

function newAppPanel(): Json {
    return {
        kicker: kicker(t('m2.org.new.kicker')),
        title: ownOr(D, `${D}.orgName`, { textRole: 'heading', element: 'h2' }),
        heading: { component: 'text', textRole: 'label', _text: t('m2.org.new.heading') },
        appName: { component: 'textField', _label: t('m2.org.new.name'), _placeholder: t('m2.org.new.namePlaceholder'), required: true, maxLength: 64, '<-value': `${D}.appName`, '@id': 'appName' },
        describe: { component: 'textareaField', _label: t('m2.org.new.describe'), _placeholder: t('m2.org.new.describePlaceholder'), rows: 4, autoGrow: true, maxLength: 4000, '<-value': `${D}.describe`, '@id': 'describe' },
        starter: { component: 'radioField', _label: t('m2.org.new.starter'), appearance: 'card', options: STARTERS, '<-value': `${D}.starter`, '@id': 'starter' },
        uses: section(t('m2.org.new.uses'), {
            theme: row(t('m2.org.new.usesTheme'), `${D}.useTheme`, `${D}.noUseTheme`),
            data: row(t('m2.org.new.usesData'), `${D}.useData`, `${D}.noUseData`),
            languages: row(t('m2.org.new.usesLanguages'), `${D}.useLanguages`)
        }),
        make: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'sm' },
            ...hiddenBy(`${D}.noBuild`),
            children: {
                agent: { component: 'button', variant: 'solid', _title: t('m2.org.new.makeAgent'), '@id': 'makeAgent' },
                hand: { component: 'button', variant: 'outline', _title: t('m2.org.new.makeHand'), '@id': 'makeHand' },
                hint: words(t('m2.org.new.makeHint'), { textRole: 'caption', muted: true })
            }
        },
        cannot: words(t('m2.org.new.cannot'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.builds`) })
    };
}

const page = orgBoardPage({
    info: INFO,
    title: t('m2.org.newApp.title'),
    panel: newAppPanel(),
    hearing: NEW_APP_HEARING,
    fields: [
        field('orgName', 'string', ''),
        field('ownSpace', 'boolean', false),
        field('notOwnSpace', 'boolean', true),
        field('appName', 'string', ''),
        field('describe', 'string', ''),
        field('starter', 'string', 'blank'),
        field('useTheme', 'string', ''),
        field('noUseTheme', 'boolean', true),
        field('useData', 'string', ''),
        field('noUseData', 'boolean', true),
        field('useLanguages', 'string', ''),
        field('builds', 'boolean', false),
        field('noBuild', 'boolean', true)
    ],
    sample: {
        orgName: 'Northwind',
        appName: 'Field visits',
        describe: 'Plan and log site visits',
        starter: 'side-navigation',
        useTheme: 'harbor',
        noUseTheme: false,
        useData: 'customers',
        noUseData: false,
        useLanguages: 'en, de',
        builds: true,
        noBuild: false
    }
});

/**
 * S14's script: loads the org board with the dashed new card from `/m2/api/org/<org>/new`, then makes the app by the
 * existing endpoint: by hand opens it, with the agent it also sends the description as the app's first turn and opens
 * the agent's thread. The agent box's words, sent here, make the app with them as its description
 */
const SCRIPT = `${BOARD_JS}let making = false;
page.on('route', (place) => {
    loadBoard('/m2/api/org/' + encodeURIComponent(place.orgId) + '/new', false).then(() => showSelection('new:app')).catch(() => undefined);
});
async function make(how, text) {
    if (making) return;
    making = true;
    try {
        const describe = String(text || page.known(D + '.describe') || '').trim();
        const name = String(page.known(D + '.appName') || '').trim() || describe.split(/\\s+/).slice(0, 4).join(' ');
        const made = await page.post('/m2/api/org/' + encodeURIComponent(page.place.orgId) + '/apps', { name, pattern: page.known(D + '.starter') || 'blank' });
        if (how === 'agent' && describe !== '') {
            await page.post('/edit/' + encodeURIComponent(made.id) + '/turns', { text: describe, focus: [] }).catch(() => undefined);
            page.go(made.href + '?agent=thread');
        } else page.go(made.href);
    } catch {
        // the frame's notice shows the refusal
    } finally {
        making = false;
    }
}
page.on('make', (how) => { make(how).catch(() => undefined); });
page.on('agentSend', (words) => { make('agent', words).catch(() => undefined); return true; });
`;

/** New app (S14) */
export const NEW_APP: M2Page = { spec: page.spec, hearing: page.hearing, script: m2PageScript(INFO.name, SCRIPT) };
