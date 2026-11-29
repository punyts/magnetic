import { boardPage } from '../board/pages.js';
import { action, actions, kicker, note, row, section, words } from '../board/panel.js';
import { choice, choiceFlags, codeFlags, coded } from '../board/words.js';
import { m2PageScript } from '../client.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { ORG_ROLES } from '../../orgs/Orgs.js';
import { fieldsOf } from './fields.js';
import { RIGHTS } from './server.js';
import { amounts, group, hint, line, money, say, t } from './ui.js';
import { NAME_WORDS, TITLE_CODES, TITLE_WORDS, YOU_CARDS } from './cards.js';

const INFO = M2_PAGES.you;
const D = '$.data.you';

/** The role words of an org, the frame's */
export const ROLE_WORDS = (): Record<string, string> => Object.fromEntries(ORG_ROLES.map((role) => [role, t(`m2.frame.role.${role}`)]));

/** What You's record holds beside the board's when nothing is loaded */
const DEFAULTS = {
    noUse: false,
    title: '',
    ...codeFlags('titleCode', 'use', TITLE_CODES),
    noProfile: true,
    noOrg: true,
    noShare: true,
    noInvite: true,
    noData: true,
    noSignIn: true,
    email: '',
    mode: 'system',
    language: 'en',
    spentMonth: 0,
    spentToday: 0,
    spentTotal: 0,
    limit: 0,
    left: 0,
    noLimit: true,
    unlimited: false,
    avgDay: '',
    daysLeft: '',
    noPace: true,
    days: [],
    byOrg: [],
    byApp: [],
    noBuy: true,
    limitOrg: '',
    noSetLimit: true,
    orgId: '',
    ...choiceFlags('role', 'member', ORG_ROLES),
    noRole: true,
    orgApps: [],
    noAdmin: true,
    shareBy: '',
    ...choiceFlags('right', 'use', RIGHTS),
    inviteBy: '',
    inviteExpires: '',
    ...choiceFlags('inviteRole', 'member', ORG_ROLES),
    instances: '0',
    providers: [],
    sessions: '0'
};

/** The panel's sections: one shows at a time, by the selection */
function panel(): Record<string, unknown> {
    const roles = ROLE_WORDS();
    const list = (path: string, id: string, empty: string): Record<string, unknown> => ({
        component: 'list',
        key: 'id',
        '<-items': path,
        _empty: empty,
        row: { component: 'text', '<-_text': '$row.name' },
        ...(id !== '' && { '@id': id })
    });
    return {
        title: coded(D, `${D}.title`, 'titleCode', TITLE_WORDS(), { textRole: 'heading', element: 'h2' }),
        use: group(
            {
                kicker: kicker(t('m2.person.use.kicker')),
                month: line({ month: money(t('m2.person.use.month'), `${D}.spentMonth`), today: money(t('m2.person.use.today'), `${D}.spentToday`) }),
                left: money(t('m2.person.use.left'), `${D}.left`, `${D}.noLimit`),
                unlimited: hint(t('m2.person.use.unlimited'), `${D}.unlimited`),
                chart: { component: 'chart', type: 'bar', x: 'day', series: { dollars: { _label: t('m2.person.use.series') } }, format: 'currency', currency: 'USD', _title: t('m2.person.use.chart'), '<-records': `${D}.days` },
                pace: section(t('m2.person.use.pace'), { average: row(t('m2.person.use.average'), `${D}.avgDay`), days: row(t('m2.person.use.daysLeft'), `${D}.daysLeft`, `${D}.noPace`) }),
                byOrg: section(t('m2.person.use.byOrg'), { list: amounts(`${D}.byOrg`, t('m2.person.use.none'), NAME_WORDS()) }),
                byApp: section(t('m2.person.use.byApp'), { list: amounts(`${D}.byApp`, t('m2.person.use.none'), NAME_WORDS()) }),
                actions: actions({ buy: action('buy', t('m2.person.use.buy'), 'solid', `${D}.noBuy`), setLimit: action('setLimit', t('m2.person.use.setLimit'), 'outline', `${D}.noSetLimit`) })
            },
            `${D}.noUse`,
            'md'
        ),
        profile: group(
            {
                kicker: kicker(t('m2.person.profile.kicker')),
                email: note(`${D}.email`),
                mode: { component: 'selectField', _label: t('m2.person.profile.mode'), options: { system: { _label: t('m2.person.profile.system') }, light: { _label: t('m2.person.profile.light') }, dark: { _label: t('m2.person.profile.dark') } }, '<-value': `${D}.mode`, '@id': 'mode' },
                language: { component: 'selectField', _label: t('m2.person.profile.language'), options: { en: { _label: 'English' }, de: { _label: 'Deutsch' }, fr: { _label: 'Français' }, es: { _label: 'Español' } }, '<-value': `${D}.language`, '@id': 'language' },
                settings: section(t('m2.person.profile.settings'), {
                    actions: actions({ devices: action('devices', t('m2.person.profile.devices'), 'soft'), connections: action('connections', t('m2.person.profile.connections'), 'soft'), dataSettings: action('dataSettings', t('m2.person.profile.sharedData'), 'soft') })
                }),
                signOut: actions({ signOut: action('signOut', t('m2.person.profile.signOut'), 'outline') })
            },
            `${D}.noProfile`,
            'md'
        ),
        org: group(
            {
                kicker: kicker(t('m2.person.org.kicker')),
                role: line({ label: say(t('m2.person.org.role'), { muted: true }), value: choice(D, 'role', roles) }, `${D}.noRole`),
                apps: section(t('m2.person.org.apps'), { list: list(`${D}.orgApps`, 'orgApps', t('m2.person.org.noApps')) }),
                actions: actions({
                    openOrg: action('openOrg', t('m2.person.org.open')),
                    openPeople: action('openPeople', t('m2.person.org.people'), 'soft', `${D}.noAdmin`),
                    openPlan: action('openPlan', t('m2.person.org.plan'), 'soft', `${D}.noAdmin`),
                    openSignIn: action('openSignIn', t('m2.person.org.signIn'), 'soft', `${D}.noAdmin`)
                })
            },
            `${D}.noOrg`,
            'md'
        ),
        share: group(
            {
                kicker: kicker(t('m2.person.share.kicker')),
                by: row(t('m2.person.share.by'), `${D}.shareBy`),
                right: line({ label: say(t('m2.person.share.right'), { muted: true }), value: choice(D, 'right', { use: t('m2.person.share.use'), view: t('m2.person.share.view'), remix: t('m2.person.share.remix') }) }),
                actions: actions({ accept: action('accept', t('m2.person.share.accept')), reject: action('reject', t('m2.person.share.reject'), 'ghost') })
            },
            `${D}.noShare`,
            'md'
        ),
        invite: group(
            {
                kicker: kicker(t('m2.person.invite.kicker')),
                by: row(t('m2.person.invite.by'), `${D}.inviteBy`),
                role: line({ label: say(t('m2.person.org.role'), { muted: true }), value: choice(D, 'inviteRole', roles) }),
                expires: row(t('m2.person.invite.expires'), `${D}.inviteExpires`),
                actions: actions({ join: action('join', t('m2.person.invite.join')), decline: action('decline', t('m2.person.invite.decline'), 'ghost') })
            },
            `${D}.noInvite`,
            'md'
        ),
        data: group(
            {
                kicker: kicker(t('m2.person.data.kicker')),
                count: row(t('m2.person.data.instances'), `${D}.instances`),
                about: words(t('m2.person.data.about'), { muted: true }),
                actions: actions({ openData: action('openData', t('m2.person.data.open')) })
            },
            `${D}.noData`,
            'md'
        ),
        signIn: group(
            {
                kicker: kicker(t('m2.person.signIn.kicker')),
                providers: section(t('m2.person.signIn.providers'), { list: list(`${D}.providers`, '', t('m2.person.signIn.noProviders')) }),
                sessions: row(t('m2.person.signIn.sessions'), `${D}.sessions`),
                actions: actions({ signInDevices: action('signInDevices', t('m2.person.profile.devices'), 'soft') })
            },
            `${D}.noSignIn`,
            'md'
        )
    };
}

const board = boardPage({
    info: INFO,
    title: `Magnetic 2: ${t('m2.person.you.title')}`,
    cards: YOU_CARDS(),
    panel: panel(),
    fields: fieldsOf(DEFAULTS),
    hearing: {
        'accept.press': { name: 'answerYes', from: `${D}.selected` },
        'reject.press': { name: 'answerNo', from: `${D}.selected` },
        'join.press': { name: 'answerYes', from: `${D}.selected` },
        'decline.press': { name: 'answerNo', from: `${D}.selected` },
        'buy.press': { name: 'buy' },
        'setLimit.press': { name: 'setLimit', from: `${D}.limitOrg` },
        'mode.change': { name: 'mode', from: 'value.value' },
        'language.change': { name: 'language', from: 'value.value' },
        'devices.press': { name: 'leave', send: '/settings/device' },
        'signInDevices.press': { name: 'leave', send: '/settings/device' },
        'connections.press': { name: 'leave', send: '/settings/connections' },
        'dataSettings.press': { name: 'leave', send: '/settings/data' },
        'signOut.press': { name: 'signOut' },
        'openOrg.press': { name: 'openOrg', from: `${D}.orgId` },
        'openPeople.press': { name: 'openAdmin', send: 'people' },
        'openPlan.press': { name: 'openAdmin', send: 'plan' },
        'openSignIn.press': { name: 'openAdmin', send: 'sign-in' },
        'orgApps.select': { name: 'openApp' },
        'openData.press': { name: 'openData' }
    },
    sample: DEFAULTS
});

/**
 * You (S1) with Waiting for you (S13): the person's board. The person at the root; their orgs (and their own apps),
 * what waits for them (shares and invites, amber, answered on the card or in the panel), Your data and Sign-in. The
 * panel shows their agent use (this month, the last 14 days, by org and app, the pace against their limit) unless a
 * card is selected. The script loads the record from `/m2/api/person/you` and calls the endpoints Your apps uses
 */
export const YOU_PAGE: M2Page = {
    spec: board.spec,
    hearing: board.hearing,
    script: m2PageScript(
        INFO.name,
        String.raw`const one = (value) => (Array.isArray(value) ? value[0] : value);
async function load() {
    const query = page.place.query || {};
    const record = await page.get('/m2/api/person/you?' + new URLSearchParams({ sel: query.sel || '', panel: query.panel || '' }));
    page.write(page.data, record);
}
async function answer(id, yes) {
    const text = String(one(id) || '');
    const at = text.indexOf(':');
    const kind = text.slice(0, at);
    const key = encodeURIComponent(text.slice(at + 1));
    if (kind === 'share') await page.post('/shares/' + key + (yes ? '/accept' : '/reject'));
    else if (kind === 'invite') await page.post('/orgs/invites/' + key + (yes ? '/accept' : '/decline'));
    else return;
    page.select('');
}
page.on('route', () => { load().catch(() => undefined); });
page.on('select', (picked) => page.select(picked && picked.id ? picked.id : ''));
page.on('pick', (key) => page.select(String(one(key) || '')));
page.on('canvas', () => page.select(''));
page.on('answerYes', (id) => { answer(id, true).catch(() => undefined); });
page.on('answerNo', (id) => { answer(id, false).catch(() => undefined); });
page.on('buy', () => page.go('/settings/billing'));
page.on('setLimit', (orgId) => { if (orgId) page.go('/m2/orgs/' + encodeURIComponent(orgId) + '/plan'); });
page.on('mode', (mode) => { page.post('/prefs', { mode }).then(() => location.reload(), () => undefined); });
page.on('language', (language) => { page.post('/prefs', { language }).then(() => location.reload(), () => undefined); });
page.on('leave', (url) => page.go(url));
page.on('signOut', () => { fetch('/signout', { method: 'POST' }).finally(() => location.assign('/signin')); });
page.on('openOrg', (orgId) => { if (orgId) page.go('/m2/orgs/' + encodeURIComponent(orgId)); });
page.on('openAdmin', (where) => {
    const orgId = page.known(page.data + '.orgId');
    if (orgId && orgId !== 'me') page.go('/m2/orgs/' + encodeURIComponent(orgId) + '/' + where);
});
page.on('openApp', (key) => {
    const orgId = page.known(page.data + '.orgId') || 'me';
    const appId = one(key);
    if (appId) page.go('/m2/orgs/' + encodeURIComponent(orgId) + '/apps/' + encodeURIComponent(appId));
});
page.on('openData', () => page.go('/m2/data'));
`
    )
};
