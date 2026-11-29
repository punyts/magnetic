import type { Hearing } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { field } from '../board/pages.js';
import { action, actions, kicker, panelColumn, row, section, title, words } from '../board/panel.js';
import { choice, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { orgBoardPage } from './board.js';
import { emptySelection, factsRow, typeWords, ownOr } from './cards.js';
import { BOARD_JS } from './script.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.org;
const D = `$.data.${INFO.level}`;
const t = m2En;

/** What the org board hears beside the board's own (src/magnetic2/board/pages.ts, `BOARD_HEARING`) */
export const ORG_BOARD_HEARING: Hearing = {
    'openCard.press': { name: 'openCard' },
    'defaultTheme.change': { keep: `${D}.defaultTheme`, name: 'defaultTheme', from: `${D}.defaultTheme` },
    'invite.press': { name: 'invite' },
    'orgSettings.press': { name: 'orgSettings' }
};

/** The selected card, above the org's own panel: what it is, its counts, the apps that use it, and Open */
export function selectionPanel(base: string): Json {
    const S = `${base}.selection`;
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        ...hiddenBy(`${base}.noSelection`),
        children: {
            type: typeWords(S, { textRole: 'caption', caps: true, muted: true }),
            title: title(`${S}.title`),
            facts: factsRow(S, { textRole: 'body' }),
            note: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${S}.note`, '<-hidden': `${S}.noNote` },
            usedBy: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                '<-hidden': `${S}.noUsedBy`,
                children: {
                    label: { component: 'text', muted: true, _text: t('m2.board.usedBy') },
                    count: { component: 'text', tone: 'info', '<-_text': `${S}.uses` },
                    words: countWord(S, 'uses', t('m2.board.app'), t('m2.board.apps'), { tone: 'info' }),
                    names: { component: 'text', '<-_text': `${S}.usedBy` }
                }
            },
            open: { component: 'button', variant: 'solid', _title: t('m2.org.panel.open'), '@id': 'openCard', '<-hidden': `${S}.noHref` },
            rule: { component: 'divider' }
        }
    };
}

/** The org's own panel: its name and the person's role, the defaults for new apps, this month, warnings, actions */
function orgPanel(): Json {
    return {
        selection: selectionPanel(D),
        kicker: kicker(t('m2.org.panel.kicker')),
        title: ownOr(D, `${D}.orgName`, { textRole: 'heading', element: 'h2' }),
        role: choice(D, 'role', { owner: t('m2.org.role.owner'), admin: t('m2.org.role.admin'), builder: t('m2.org.role.builder'), member: t('m2.org.role.member'), own: t('m2.org.role.own') }, { muted: true }),
        defaults: section(t('m2.org.defaults.heading'), {
            theme: {
                component: 'selectField',
                _label: t('m2.org.defaults.theme'),
                optionValue: 'id',
                optionLabel: 'name',
                '<-options': `${D}.themes`,
                '<-value': `${D}.defaultTheme`,
                '@id': 'defaultTheme',
                ...hiddenBy(`${D}.noEditDefaults`)
            },
            themeShown: row(t('m2.org.defaults.theme'), `${D}.themeShown`, `${D}.editDefaults`),
            noTheme: words(t('m2.org.defaults.noTheme'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.noTheme`) }),
            languages: row(t('m2.org.defaults.languages'), `${D}.languages`),
            makers: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    label: { component: 'text', muted: true, _text: t('m2.org.defaults.makers') },
                    who: choice(D, 'role', { owner: t('m2.org.defaults.builders'), admin: t('m2.org.defaults.builders'), builder: t('m2.org.defaults.builders'), member: t('m2.org.defaults.builders'), own: t('m2.org.defaults.you') })
                }
            }
        }),
        month: section(
            t('m2.org.month.heading'),
            {
                numbers: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'md', align: 'start' },
                    children: {
                        spent: { component: 'stat', format: 'currency', currency: 'USD', fractionDigits: 2, _label: t('m2.org.month.spent'), '<-value': `${D}.spent` },
                        requests: { component: 'stat', format: 'number', _label: t('m2.org.month.requests'), '<-value': `${D}.requests` }
                    }
                }
            },
            `${D}.noMonth`
        ),
        warnings: section(
            t('m2.org.warnings.heading'),
            {
                list: {
                    component: 'list',
                    key: 'id',
                    '<-items': `${D}.warnings`,
                    row: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                        children: {
                            language: { component: 'text', tone: 'warning', textRole: 'label', '<-_text': '$row.name' },
                            count: { component: 'text', tone: 'warning', '<-_text': '$row.missing' },
                            words: countWord('$row', 'missing', t('m2.org.warnings.one'), t('m2.org.warnings.many'), { tone: 'warning' })
                        }
                    }
                },
                why: words(t('m2.org.warnings.why'), { textRole: 'caption', muted: true })
            },
            `${D}.noWarnings`
        ),
        actions: { ...actions({ invite: action('invite', t('m2.org.actions.invite')), settings: action('orgSettings', t('m2.org.actions.settings'), 'outline') }), ...hiddenBy(`${D}.noOrgActions`) }
    };
}

const ROLE_SAMPLE = { roleNot_owner: false, roleNot_admin: true, roleNot_builder: true, roleNot_member: true, roleNot_own: true };

const page = orgBoardPage({
    info: INFO,
    title: t('m2.org.org.title'),
    panel: orgPanel(),
    hearing: ORG_BOARD_HEARING,
    fields: [
        field('selection', 'object', emptySelection()),
        field('noSelection', 'boolean', true),
        field('orgName', 'string', ''),
        field('ownSpace', 'boolean', false),
        field('notOwnSpace', 'boolean', true),
        ...Object.entries(ROLE_SAMPLE).map(([name, value]) => field(name, 'boolean', value)),
        field('themes', 'array', []),
        field('defaultTheme', 'string', ''),
        field('themeShown', 'string', ''),
        field('noTheme', 'boolean', true),
        field('languages', 'string', ''),
        field('editDefaults', 'boolean', false),
        field('noEditDefaults', 'boolean', true),
        field('spent', 'number', 0),
        field('requests', 'number', 0),
        field('noMonth', 'boolean', true),
        field('warnings', 'array', []),
        field('noWarnings', 'boolean', true),
        field('noOrgActions', 'boolean', true)
    ],
    sample: {
        orgName: 'Northwind',
        ...ROLE_SAMPLE,
        themes: [{ id: 'harbor', name: 'harbor' }],
        defaultTheme: 'harbor',
        languages: 'en, de, fr',
        editDefaults: true,
        noEditDefaults: false,
        spent: 371,
        requests: 1284,
        noMonth: false,
        warnings: [{ id: 'wfr', name: 'Français', missing: 14, missingOne: false, missingMany: true }],
        noWarnings: false,
        noOrgActions: false
    }
});

/**
 * S2's script: loads the org's board from `/m2/api/org/<org>/board` on every address of a new org, shows the address's
 * selection, opens a card where its details say, saves the theme for new apps, and goes to People's invite or the org
 * settings
 */
const SCRIPT = `${BOARD_JS}let links = {};
async function route(place, force) {
    const answer = await loadBoard('/m2/api/org/' + encodeURIComponent(place.orgId) + '/board', force);
    if (answer) links = answer.links || {};
    showSelection(selectionOf(place));
}
page.on('route', (place) => { route(place, false).catch(() => undefined); });
page.on('turnDone', () => { route(page.place, true).catch(() => undefined); });
page.on('defaultTheme', async (theme) => {
    const saved = await page.post('/m2/api/org/' + encodeURIComponent(page.place.orgId) + '/defaults', { theme: theme || '' }).catch(() => undefined);
    if (saved) { page.write(D + '.themeShown', saved.theme); page.write(D + '.noTheme', saved.theme !== ''); }
});
page.on('invite', () => { if (links.invite) page.go(links.invite); });
page.on('orgSettings', () => { if (links.settings) page.go(links.settings); });
`;

/** The org board (S2) */
export const ORG_BOARD: M2Page = { spec: page.spec, hearing: page.hearing, script: m2PageScript(INFO.name, SCRIPT) };
