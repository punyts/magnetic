import type { Hearing } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { field } from '../board/pages.js';
import { choice, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { orgBoardPage } from './board.js';
import { emptySelection } from './cards.js';
import type { Unit } from './cards.js';
import { box, flow, halves, say, show, textTheme } from './look.js';
import { foot, footButton, head, KICKER, label, orgTitle, rowOf, sectionOf, selectionPanel, SUBTITLE, tile, value, VALUE, WARN, warning } from './panel.js';
import { BOARD_JS } from './script.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.org;
const D = `$.data.${INFO.level}`;
const t = m2En;

/** What the org board hears beside the board's own (src/magnetic2/board/pages.ts, `BOARD_HEARING`) */
export const ORG_BOARD_HEARING: Hearing = {
    'openCard.press': { name: 'openCard' },
    'invite.press': { name: 'invite' },
    'orgSettings.press': { name: 'orgSettings' }
};

/** The units of the org board's cards */
export const ORG_UNITS: readonly Unit[] = ['app', 'person', 'screen', 'hours', 'minutes', 'days', 'yesterday', 'justNow', 'theme', 'logic', 'wTheme', 'wLogic', 'sharedBy', 'rule', 'machine', 'language', 'percent', 'dataset', 'model'];

/** A language short of texts (S2): '<name> is <n> texts short. Visitors who pick <name> see English there.' */
function warningRow(): Json {
    const R = '$row';
    const words = (key: string): Json => say(t(key), WARN);
    return warning({
        name: show(`${R}.name`, WARN),
        is: words('m2.org.warnings.is'),
        count: show(`${R}.missing`, WARN),
        short: countWord(R, 'missing', t('m2.org.warnings.one'), t('m2.org.warnings.many'), { textRole: 'body', theme: textTheme(WARN) }),
        again: show(`${R}.name`, WARN),
        see: words('m2.org.warnings.see')
    });
}

/** The org's own panel (S2): its name and the person's role, the defaults for new apps, this month, warnings, actions */
function orgPanel(): Json {
    return {
        selection: selectionPanel(D, ORG_UNITS),
        head: head({
            kicker: say(t('m2.org.panel.kicker'), KICKER),
            title: orgTitle(D),
            role: choice(D, 'role', { owner: t('m2.org.role.owner'), admin: t('m2.org.role.admin'), builder: t('m2.org.role.builder'), member: t('m2.org.role.member'), own: t('m2.org.role.own') }, { textRole: 'body', theme: textTheme(SUBTITLE) })
        }),
        defaults: sectionOf(t('m2.org.defaults.heading'), {
            theme: rowOf(label(t('m2.org.defaults.theme')), flow('row', 0, { name: value(`${D}.themeShown`), none: say(t('m2.org.defaults.noTheme'), VALUE, hiddenBy(`${D}.noTheme`)) })),
            languages: rowOf(label(t('m2.org.defaults.languages')), value(`${D}.languages`)),
            makers: rowOf(
                label(t('m2.org.defaults.makers')),
                choice(D, 'role', { owner: t('m2.org.defaults.builders'), admin: t('m2.org.defaults.builders'), builder: t('m2.org.defaults.builders'), member: t('m2.org.defaults.builders'), own: t('m2.org.defaults.you') }, { textRole: 'body', theme: textTheme(VALUE) })
            )
        }),
        month: sectionOf(t('m2.org.month.heading'), { tiles: halves(8, { spent: tile(`${D}.spentShown`, t('m2.org.month.spent')), requests: tile(`${D}.requestsShown`, t('m2.org.month.requests')) }) }, hiddenBy(`${D}.noMonth`)),
        // a list's rows are one height: a warning's two 19px lines 12px in, and 8px to the next
        warnings: { component: 'list', key: 'id', fit: true, '<-items': `${D}.warnings`, row: box({ fill: 'transparent', radius: 0, padding: '0px 0px 8px' }, { warning: warningRow() }, { direction: 'column', align: 'stretch' }), theme: { recordlist: { row: '70px' } }, ...hiddenBy(`${D}.noWarnings`) },
        ...foot({ invite: footButton('invite', t('m2.org.actions.invite'), 'solid'), settings: footButton('orgSettings', t('m2.org.actions.settings'), 'outline') }, hiddenBy(`${D}.noOrgActions`))
    };
}

const ROLE_SAMPLE = { roleNot_owner: false, roleNot_admin: true, roleNot_builder: true, roleNot_member: true, roleNot_own: true };

const page = orgBoardPage({
    info: INFO,
    title: t('m2.org.org.title'),
    panel: orgPanel(),
    hearing: ORG_BOARD_HEARING,
    cards: {
        looks: {
            root: { units: [['app'], ['person']] },
            branch: { units: [['app', 'theme', 'language', 'dataset'], ['logic', 'percent', 'model']], types: ['apps', 'parts', 'locale', 'data'] },
            leaf: { units: [['screen', 'wTheme', 'wLogic'], ['hours', 'minutes', 'days', 'yesterday', 'justNow', 'rule', 'machine'], ['machine']] },
            shared: { units: [['wTheme', 'wLogic'], ['sharedBy', 'rule', 'machine'], ['machine']] },
            chip: { units: [['percent']] },
            chipWarn: { units: [['percent']] },
            chipData: {},
            chipShared: { units: [['app']] }
        },
        rootSelects: true,
        swatches: true
    },
    tree: { leafWidth: 300, links: 'always', linkColor: '{color.info.base}' },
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
        field('spentShown', 'string', ''),
        field('requests', 'number', 0),
        field('requestsShown', 'string', ''),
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
        themeShown: 'harbor',
        noTheme: true,
        languages: 'en, de, fr',
        editDefaults: true,
        noEditDefaults: false,
        spent: 371,
        spentShown: '$371',
        requests: 1284,
        requestsShown: '1,284',
        noMonth: false,
        warnings: [{ id: 'wfr', name: 'French', missing: 14, missingOne: false, missingMany: true }],
        noWarnings: false,
        noOrgActions: false
    }
});

/**
 * S2's script: loads the org's board from `/m2/api/org/<org>/board` on every address of a new org, shows the address's
 * selection, opens a card where its details say, and goes to People's invite or the org settings
 */
const SCRIPT = `${BOARD_JS}let links = {};
async function route(place, force) {
    const answer = await loadBoard('/m2/api/org/' + encodeURIComponent(place.orgId) + '/board', force);
    if (answer) links = answer.links || {};
    showSelection(selectionOf(place));
}
page.on('route', (place) => { route(place, false).catch(() => undefined); });
page.on('turnDone', () => { route(page.place, true).catch(() => undefined); });
page.on('invite', () => { if (links.invite) page.go(links.invite); });
page.on('orgSettings', () => { if (links.settings) page.go(links.settings); });
`;

/** The org board (S2) */
export const ORG_BOARD: M2Page = { spec: page.spec, hearing: page.hearing, script: m2PageScript(INFO.name, SCRIPT) };
