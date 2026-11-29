import { ORG_ROLES } from '../../orgs/Orgs.js';
import { hiddenBy } from '../../pages/own.js';
import { action, actions, kicker, row, section, title, words } from '../board/panel.js';
import { choice, choiceFlags, coded, countFlags, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { fieldsOf } from './fields.js';
import { amounts, block, group, hint, line, money, plainPage, say, t, value } from './ui.js';
import { ROLE_WORDS } from './you.js';
import { NAME_WORDS } from './cards.js';

type Json = Record<string, unknown>;

/** A badge of fixed words, hidden by a field */
const badge = (words: string, tone: string, hidden: string): Json => ({ component: 'badge', tone, _text: words, ...(hidden.startsWith('$row.') ? { '<-hidden': hidden } : hiddenBy(hidden)) });

/** A text field the page keeps as it is typed */
const textField = (id: string, label: string, path: string, extra: Json = {}): Json => ({ component: 'textField', _label: label, '<-value': path, '@id': id, ...extra });

/** The options of a role field: each role by the frame's words */
const roleOptions = (): Json => Object.fromEntries(Object.entries(ROLE_WORDS()).map(([role, word]) => [role, { _label: word }]));

/** An org's id from the address of an admin page */
const ORG_OF = String.raw`const orgId = () => page.place.params.orgId;
const one = (value) => (Array.isArray(value) ? value[0] : value);
`;

// People (S8)

const PEOPLE = M2_PAGES.people;
const P = '$.data.people';

const PEOPLE_DEFAULTS = {
    title: '',
    orgId: '',
    selected: '',
    rows: [],
    memberCount: '0',
    ...countFlags('members', 0),
    inviteCount: '0',
    ...countFlags('invites', 0),
    noInvites: true,
    spent: 0,
    budget: 0,
    noBudget: true,
    noInvite: false,
    noInvited: true,
    noMember: true,
    noPending: true,
    panelTitle: '',
    memberRole: 'member',
    memberEmail: '',
    memberJoined: '',
    noScim: true,
    isScim: false,
    pendingExpires: '',
    ...choiceFlags('pendingRole', 'member', ORG_ROLES),
    inviteEmail: '',
    inviteRole: 'member',
    inviteLink: '',
    noLink: true
};

const people = plainPage({
    info: PEOPLE,
    title: `Magnetic 2: ${t('m2.person.people.title')}`,
    main: {
        head: group({
            kicker: kicker(t('m2.person.people.title')),
            title: title(`${P}.title`),
            counts: line({
                members: value(`${P}.memberCount`, { muted: true }),
                membersWord: countWord(P, 'members', t('m2.person.people.member'), t('m2.person.people.members'), { muted: true }),
                invites: line({ count: value(`${P}.inviteCount`, { muted: true }), word: countWord(P, 'invites', t('m2.person.people.invite'), t('m2.person.people.invites'), { muted: true }) }, `${P}.noInvites`)
            })
        }),
        use: block(t('m2.person.people.use'), {
            spent: money(t('m2.person.use.month'), `${P}.spent`),
            meter: { component: 'meter', _label: t('m2.person.plan.limit'), format: 'currency', currency: 'USD', '<-value': `${P}.spent`, '<-max': `${P}.budget`, ...hiddenBy(`${P}.noBudget`) }
        }),
        members: {
            component: 'list',
            key: 'id',
            '<-items': `${P}.rows`,
            '<-selected': `${P}.selected`,
            _empty: t('m2.person.people.empty'),
            '@id': 'members',
            row: {
                component: 'panel',
                padding: 'sm',
                layout: { type: 'row', gap: 'md', align: 'center', wrap: true },
                children: {
                    who: {
                        component: 'panel',
                        padding: 'none',
                        placement: { grow: 1 },
                        layout: { type: 'column', gap: 'none' },
                        children: { name: { component: 'text', textRole: 'label', '<-_text': '$row.name' }, email: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.email' } }
                    },
                    role: choice('$row', 'role', ROLE_WORDS(), { muted: true }),
                    invited: badge(t('m2.person.people.invited'), 'warning', '$row.member'),
                    apps: coded('$row', '$row.apps', 'appsCode', NAME_WORDS(), { textRole: 'caption' }),
                    amount: { component: 'text', textRole: 'label', '<-_text': '$row.amount' }
                }
            }
        }
    },
    side: {
        invite: group(
            {
                kicker: kicker(t('m2.person.people.inviteKicker')),
                email: textField('inviteEmail', t('m2.person.people.email'), `${P}.inviteEmail`, { inputType: 'email' }),
                role: { component: 'selectField', _label: t('m2.person.org.role'), options: roleOptions(), '<-value': `${P}.inviteRole`, '@id': 'inviteRole' },
                actions: actions({ sendInvite: action('sendInvite', t('m2.person.people.send')) }),
                about: hint(t('m2.person.people.inviteAbout'))
            },
            `${P}.noInvite`,
            'md'
        ),
        invited: group(
            {
                kicker: kicker(t('m2.person.people.inviteKicker')),
                sent: words(t('m2.person.people.sent')),
                link: block(t('m2.person.people.linkTitle'), { about: hint(t('m2.person.people.linkAbout')), link: value(`${P}.inviteLink`) }, `${P}.noLink`),
                actions: actions({ another: action('another', t('m2.person.people.another'), 'soft') })
            },
            `${P}.noInvited`,
            'md'
        ),
        member: group(
            {
                kicker: kicker(t('m2.person.people.memberKicker')),
                title: title(`${P}.panelTitle`),
                email: row(t('m2.person.people.email'), `${P}.memberEmail`),
                joined: row(t('m2.person.people.joined'), `${P}.memberJoined`),
                role: { component: 'selectField', _label: t('m2.person.org.role'), options: roleOptions(), '<-value': `${P}.memberRole`, '@id': 'memberRole' },
                scim: hint(t('m2.person.people.scim'), `${P}.noScim`),
                actions: actions({ saveRole: action('saveRole', t('m2.person.people.saveRole')), removeMember: action('removeMember', t('m2.person.people.remove'), 'outline', `${P}.isScim`), closeMember: action('closeMember', t('m2.person.close'), 'ghost') })
            },
            `${P}.noMember`,
            'md'
        ),
        pending: group(
            {
                kicker: kicker(t('m2.person.invite.kicker')),
                title: title(`${P}.panelTitle`),
                role: line({ label: say(t('m2.person.org.role'), { muted: true }), value: choice(P, 'pendingRole', ROLE_WORDS()) }),
                expires: row(t('m2.person.invite.expires'), `${P}.pendingExpires`),
                actions: actions({ closePending: action('closePending', t('m2.person.close'), 'ghost') })
            },
            `${P}.noPending`,
            'md'
        )
    },
    fields: fieldsOf(PEOPLE_DEFAULTS),
    hearing: {
        'members.select': { name: 'pick' },
        'inviteEmail.change': { keep: `${P}.inviteEmail` },
        'inviteRole.change': { keep: `${P}.inviteRole` },
        'sendInvite.press': { name: 'invite', from: P },
        'another.press': { name: 'close' },
        'memberRole.change': { keep: `${P}.memberRole` },
        'saveRole.press': { name: 'saveRole', from: P },
        'removeMember.press': { name: 'remove', from: `${P}.selected` },
        'closeMember.press': { name: 'close' },
        'closePending.press': { name: 'close' }
    },
    sample: PEOPLE_DEFAULTS
});

/**
 * People (S8), a plain page from the rail for an org's admins: its members and open invites with their role, the apps
 * they reach and their agent use this month; the panel invites someone (`POST /orgs/<id>/invites`), changes a member's
 * role or removes them (`/orgs/<id>/members/<user>`)
 */
export const PEOPLE_PAGE: M2Page = {
    spec: people.spec,
    hearing: people.hearing,
    script: m2PageScript(
        PEOPLE.name,
        String.raw`${ORG_OF}async function load() {
    const query = page.place.query || {};
    page.write(page.data, await page.get('/m2/api/person/orgs/' + encodeURIComponent(orgId()) + '/people?' + new URLSearchParams({ sel: query.sel || '', panel: query.panel || '' })));
}
const member = (sel) => String(sel || '').replace(/^member:/, '');
page.on('route', () => { load().catch(() => undefined); });
page.on('pick', (key) => page.select(String(one(key) || '')));
page.on('close', () => { page.select(''); });
page.on('invite', async (form) => {
    const answer = await page.post('/orgs/' + encodeURIComponent(orgId()) + '/invites', { email: String(form.inviteEmail || ''), role: form.inviteRole || 'member', groups: [] }).catch(() => undefined);
    if (!answer) return;
    await load();
    page.write(page.data + '.noInvite', true);
    page.write(page.data + '.noInvited', false);
    if (!answer.mailed) {
        page.write(page.data + '.inviteLink', answer.link);
        page.write(page.data + '.noLink', false);
    }
});
page.on('saveRole', (form) => {
    page.post('/orgs/' + encodeURIComponent(orgId()) + '/members/' + encodeURIComponent(member(form.selected)), { role: form.memberRole }).then(load, () => undefined);
});
page.on('remove', (sel) => {
    page.post('/orgs/' + encodeURIComponent(orgId()) + '/members/' + encodeURIComponent(member(sel)), {}, 'DELETE').then(() => page.select(''), () => undefined);
});
`
    )
};

// Plan and billing (S11)

const PLAN = M2_PAGES.plan;
const L = '$.data.plan';

const PLAN_DEFAULTS = {
    title: '',
    orgId: '',
    spent: 0,
    budget: 0,
    left: 0,
    noBudget: true,
    hasBudget: false,
    over: false,
    notOver: true,
    budgetValue: 0,
    byPerson: [],
    payments: [],
    yours: 0,
    noYours: true,
    noBuy: true,
    noLimitPanel: false,
    noBuyPanel: true
};

const plan = plainPage({
    info: PLAN,
    title: `Magnetic 2: ${t('m2.person.plan.title')}`,
    main: {
        head: group({ kicker: kicker(t('m2.person.plan.title')), title: title(`${L}.title`) }),
        use: block(t('m2.person.people.use'), {
            amounts: line({ spent: money(t('m2.person.use.month'), `${L}.spent`), budget: money(t('m2.person.plan.limit'), `${L}.budget`, `${L}.noBudget`), left: money(t('m2.person.use.left'), `${L}.left`, `${L}.noBudget`) }),
            meter: { component: 'meter', _label: t('m2.person.plan.limit'), format: 'currency', currency: 'USD', '<-value': `${L}.spent`, '<-max': `${L}.budget`, ...hiddenBy(`${L}.noBudget`) },
            noLimit: hint(t('m2.person.plan.noLimit'), `${L}.hasBudget`),
            stops: hint(t('m2.person.plan.stops'), `${L}.noBudget`),
            over: { component: 'alert', tone: 'warning', _text: t('m2.person.plan.over'), ...hiddenBy(`${L}.notOver`) }
        }),
        byPerson: block(t('m2.person.plan.byPerson'), { list: amounts(`${L}.byPerson`, t('m2.person.use.none'), NAME_WORDS()) }),
        payments: block(t('m2.person.plan.payments'), {
            about: hint(t('m2.person.plan.paymentsAbout')),
            list: {
                component: 'list',
                key: 'id',
                '<-items': `${L}.payments`,
                _empty: t('m2.person.plan.noPayments'),
                row: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    children: {
                        date: { component: 'text', '<-_text': '$row.name', placement: { grow: 1 } },
                        kind: choice('$row', 'kind', { payment: t('m2.person.plan.payment'), refund: t('m2.person.plan.refund'), gift: t('m2.person.plan.gift') }, { muted: true }),
                        amount: { component: 'text', textRole: 'label', '<-_text': '$row.amount' }
                    }
                }
            },
            actions: actions({ openBuy: action('openBuy', t('m2.person.use.buy'), 'soft', `${L}.noBuy`) })
        })
    },
    side: {
        limit: group(
            {
                kicker: kicker(t('m2.person.plan.limit')),
                field: { component: 'numberField', _label: t('m2.person.plan.limitField'), format: 'currency', currency: 'USD', min: 0, step: 10, '<-value': `${L}.budgetValue`, '@id': 'budgetValue' },
                about: hint(t('m2.person.plan.stops')),
                actions: actions({ saveBudget: action('saveBudget', t('m2.person.plan.save')), clearBudget: action('clearBudget', t('m2.person.plan.clear'), 'ghost') })
            },
            `${L}.noLimitPanel`,
            'md'
        ),
        buy: group(
            {
                kicker: kicker(t('m2.person.use.buy')),
                yours: money(t('m2.person.plan.yours'), `${L}.yours`, `${L}.noYours`),
                about: words(t('m2.person.plan.buyAbout'), { muted: true }),
                actions: actions({ payStripe: action('payStripe', t('m2.person.plan.pay')), closeBuy: action('closeBuy', t('m2.person.close'), 'ghost') })
            },
            `${L}.noBuyPanel`,
            'md'
        )
    },
    fields: fieldsOf(PLAN_DEFAULTS),
    hearing: {
        'budgetValue.change': { keep: `${L}.budgetValue` },
        'saveBudget.press': { name: 'saveBudget', from: `${L}.budgetValue` },
        'clearBudget.press': { name: 'clearBudget' },
        'openBuy.press': { name: 'openBuy' },
        'payStripe.press': { name: 'pay' },
        'closeBuy.press': { name: 'closeBuy' }
    },
    sample: PLAN_DEFAULTS
});

/**
 * Plan and billing (S11), for an org's admins: the agent's use in the org this month against its monthly limit (the
 * agent stops in the org's apps when it is reached), use by person, the admin's own payments, and the limit set
 * through `POST /orgs/<id>/policy`. Buying agent use goes to the Stripe flow of `/settings/billing`
 */
export const PLAN_PAGE: M2Page = {
    spec: plan.spec,
    hearing: plan.hearing,
    script: m2PageScript(
        PLAN.name,
        String.raw`${ORG_OF}async function load() {
    const query = page.place.query || {};
    page.write(page.data, await page.get('/m2/api/person/orgs/' + encodeURIComponent(orgId()) + '/plan?' + new URLSearchParams({ panel: query.panel || '' })));
}
const policy = (monthlyBudget) => page.post('/orgs/' + encodeURIComponent(orgId()) + '/policy', { monthlyBudget }).then(load, () => undefined);
page.on('route', () => { load().catch(() => undefined); });
page.on('saveBudget', (dollars) => { const amount = Number(dollars); if (Number.isFinite(amount) && amount >= 0) policy(amount); });
page.on('clearBudget', () => policy(null));
page.on('openBuy', () => page.query('panel', 'buy'));
page.on('closeBuy', () => page.query('panel', ''));
page.on('pay', () => page.go('/settings/billing'));
`
    )
};

// Sign-in and domains (S12)

const SIGN_IN = M2_PAGES.signIn;
const S = '$.data.signIn';

const SIGN_IN_DEFAULTS = {
    title: '',
    orgId: '',
    selected: '',
    domains: [],
    noDomains: true,
    noAddPanel: false,
    noDomainPanel: true,
    noSamlPanel: true,
    domain: '',
    recordName: '',
    recordValue: '',
    domainVerified: false,
    domainWaiting: false,
    newDomain: '',
    samlOn: false,
    samlOff: true,
    noSaml: true,
    hasSaml: false,
    samlIdp: '',
    samlRead: '',
    samlError: '',
    noSamlError: true,
    samlEntityId: '',
    metadataUrl: '',
    emailAttribute: '',
    samlEnabled: false,
    noOwner: true,
    isOwner: false,
    scimOn: false,
    scimOff: true,
    scimUsers: '0',
    scimHeld: '0',
    scimGroups: '0',
    scimUsed: '',
    scimToken: '',
    noToken: true,
    noScimOn: true,
    noScimChange: true
};

const signIn = plainPage({
    info: SIGN_IN,
    title: `Magnetic 2: ${t('m2.person.signInPage.title')}`,
    main: {
        head: group({ kicker: kicker(t('m2.person.signInPage.title')), title: title(`${S}.title`) }),
        domains: block(t('m2.person.signInPage.domains'), {
            about: hint(t('m2.person.signInPage.domainsAbout')),
            list: {
                component: 'list',
                key: 'id',
                '<-items': `${S}.domains`,
                '<-selected': `${S}.selected`,
                _empty: t('m2.person.signInPage.noDomains'),
                '@id': 'domains',
                row: {
                    component: 'panel',
                    padding: 'sm',
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    children: {
                        name: { component: 'text', textRole: 'label', '<-_text': '$row.name', placement: { grow: 1 } },
                        verified: badge(t('m2.person.signInPage.verified'), 'success', '$row.waiting'),
                        waiting: badge(t('m2.person.signInPage.waiting'), 'warning', '$row.verified')
                    }
                }
            }
        }),
        saml: block(t('m2.person.signInPage.saml'), {
            status: line({ on: badge(t('m2.person.signInPage.on'), 'success', `${S}.samlOff`), off: badge(t('m2.person.signInPage.off'), 'neutral', `${S}.samlOn`) }),
            idp: row(t('m2.person.signInPage.idp'), `${S}.samlIdp`, `${S}.noSaml`),
            read: row(t('m2.person.signInPage.read'), `${S}.samlRead`, `${S}.noSaml`),
            error: { component: 'alert', tone: 'danger', '<-_text': `${S}.samlError`, ...hiddenBy(`${S}.noSamlError`) },
            entity: row(t('m2.person.signInPage.entityId'), `${S}.samlEntityId`),
            actions: actions({ setUpSaml: action('setUpSaml', t('m2.person.signInPage.setUp'), 'soft', `${S}.noOwner`) })
        }),
        scim: block(t('m2.person.signInPage.scim'), {
            status: line({ on: badge(t('m2.person.signInPage.on'), 'success', `${S}.scimOff`), off: badge(t('m2.person.signInPage.off'), 'neutral', `${S}.scimOn`) }),
            counts: group({ users: row(t('m2.person.signInPage.users'), `${S}.scimUsers`), held: row(t('m2.person.signInPage.held'), `${S}.scimHeld`), groups: row(t('m2.person.signInPage.groups'), `${S}.scimGroups`), used: row(t('m2.person.signInPage.used'), `${S}.scimUsed`) }, `${S}.scimOff`),
            owners: hint(t('m2.person.signInPage.ownersOnly'), `${S}.isOwner`),
            token: block(t('m2.person.signInPage.token'), { about: hint(t('m2.person.signInPage.tokenAbout')), value: value(`${S}.scimToken`) }, `${S}.noToken`),
            actions: actions({
                scimOn: action('scimOn', t('m2.person.signInPage.scimOn'), 'soft', `${S}.noScimOn`),
                scimToken: action('scimToken', t('m2.person.signInPage.newToken'), 'soft', `${S}.noScimChange`),
                scimOff: action('scimOff', t('m2.person.signInPage.scimOff'), 'ghost', `${S}.noScimChange`)
            })
        })
    },
    side: {
        add: group(
            {
                kicker: kicker(t('m2.person.signInPage.addKicker')),
                field: textField('newDomain', t('m2.person.signInPage.domain'), `${S}.newDomain`, { _placeholder: 'example.com' }),
                actions: actions({ addDomain: action('addDomain', t('m2.person.signInPage.add')) }),
                about: hint(t('m2.person.signInPage.addAbout'))
            },
            `${S}.noAddPanel`,
            'md'
        ),
        domain: group(
            {
                kicker: kicker(t('m2.person.signInPage.domainKicker')),
                name: title(`${S}.domain`),
                status: line({ verified: badge(t('m2.person.signInPage.verified'), 'success', `${S}.domainWaiting`), waiting: badge(t('m2.person.signInPage.waiting'), 'warning', `${S}.domainVerified`) }),
                record: section(t('m2.person.signInPage.record'), { name: row(t('m2.person.signInPage.recordName'), `${S}.recordName`), value: row(t('m2.person.signInPage.recordValue'), `${S}.recordValue`) }),
                actions: actions({ verifyDomain: action('verifyDomain', t('m2.person.signInPage.verify'), 'solid', `${S}.domainVerified`), removeDomain: action('removeDomain', t('m2.person.signInPage.remove'), 'outline'), closeDomain: action('closeDomain', t('m2.person.close'), 'ghost') })
            },
            `${S}.noDomainPanel`,
            'md'
        ),
        saml: group(
            {
                kicker: kicker(t('m2.person.signInPage.saml')),
                url: textField('metadataUrl', t('m2.person.signInPage.metadataUrl'), `${S}.metadataUrl`, { inputType: 'url' }),
                email: textField('emailAttribute', t('m2.person.signInPage.emailAttribute'), `${S}.emailAttribute`),
                enabled: { component: 'checkField', _label: t('m2.person.signInPage.enabled'), '<-checked': `${S}.samlEnabled`, '@id': 'samlEnabled' },
                actions: actions({ saveSaml: action('saveSaml', t('m2.person.plan.save')), cancelSaml: action('cancelSaml', t('m2.person.close'), 'ghost') })
            },
            `${S}.noSamlPanel`,
            'md'
        )
    },
    fields: fieldsOf(SIGN_IN_DEFAULTS),
    hearing: {
        'domains.select': { name: 'pick' },
        'newDomain.change': { keep: `${S}.newDomain` },
        'addDomain.press': { name: 'addDomain', from: `${S}.newDomain` },
        'verifyDomain.press': { name: 'verify', from: `${S}.domain` },
        'removeDomain.press': { name: 'removeDomain', from: `${S}.domain` },
        'closeDomain.press': { name: 'close' },
        'setUpSaml.press': { name: 'samlPanel' },
        'metadataUrl.change': { keep: `${S}.metadataUrl` },
        'emailAttribute.change': { keep: `${S}.emailAttribute` },
        'samlEnabled.change': { keep: `${S}.samlEnabled` },
        'saveSaml.press': { name: 'saveSaml', from: S },
        'cancelSaml.press': { name: 'close' },
        'scimOn.press': { name: 'scim', send: 'on' },
        'scimToken.press': { name: 'scim', send: 'token' },
        'scimOff.press': { name: 'scim', send: 'off' }
    },
    sample: SIGN_IN_DEFAULTS
});

/**
 * Sign-in and domains (S12), for an org's admins: its domains with the DNS TXT record that proves each
 * (`/orgs/<id>/domains`), its SAML provider (`/orgs/<id>/saml`, set up by owners) and SCIM with its token
 * (`/m2/api/person/orgs/<id>/scim`, owners only; the token is shown once)
 */
export const SIGN_IN_PAGE: M2Page = {
    spec: signIn.spec,
    hearing: signIn.hearing,
    script: m2PageScript(
        SIGN_IN.name,
        String.raw`${ORG_OF}const base = () => '/orgs/' + encodeURIComponent(orgId());
async function load() {
    const query = page.place.query || {};
    page.write(page.data, await page.get('/m2/api/person/orgs/' + encodeURIComponent(orgId()) + '/sign-in?' + new URLSearchParams({ sel: query.sel || '', panel: query.panel || '' })));
    const saml = await page.get(base() + '/saml').catch(() => undefined);
    if (saml && typeof saml.entityId === 'string') page.write(page.data + '.samlEntityId', saml.entityId);
}
page.on('route', () => { load().catch(() => undefined); });
page.on('pick', (key) => page.select(String(one(key) || '')));
page.on('close', () => { page.select(''); page.query('panel', ''); });
page.on('addDomain', (domain) => {
    page.post(base() + '/domains', { domain: String(domain || '') }).then((added) => page.select('domain:' + (added && added.domain ? added.domain : String(domain || '').trim().toLowerCase())), () => undefined);
});
page.on('verify', (domain) => { if (domain) page.post(base() + '/domains/' + encodeURIComponent(domain) + '/verify').then(load, () => undefined); });
page.on('removeDomain', (domain) => { if (domain) page.post(base() + '/domains/' + encodeURIComponent(domain), {}, 'DELETE').then(() => page.select(''), () => undefined); });
page.on('samlPanel', () => page.query('panel', 'saml'));
page.on('saveSaml', (form) => {
    page.post(base() + '/saml', { metadataUrl: String(form.metadataUrl || ''), metadataXml: '', emailAttribute: String(form.emailAttribute || ''), enabled: form.samlEnabled === true }).then(() => page.query('panel', ''), () => undefined);
});
page.on('scim', async (action) => {
    const answer = await page.post('/m2/api/person/orgs/' + encodeURIComponent(orgId()) + '/scim', { action }).catch(() => undefined);
    if (!answer) return;
    await load();
    if (answer.token) {
        page.write(page.data + '.scimToken', answer.token);
        page.write(page.data + '.noToken', false);
    }
});
`
    )
};
