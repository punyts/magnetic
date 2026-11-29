import { ORG_ROLES } from '../../orgs/Orgs.js';
import { choiceFlags, countFlags } from '../board/words.js';
import { m2PageScript } from '../client.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { AVATAR_TONES, NAME_WORDS, PEOPLE_METER, PERSON_BAR, PLAN_METER, SAML_STATES, SCIM_STATES } from './cards.js';
import { fieldsOf } from './fields.js';
import {
    AMBER,
    across,
    at,
    block,
    box,
    chip,
    counted,
    DOT,
    down,
    fact,
    FLAT,
    foot,
    footButton,
    hide,
    KICKER,
    LAVENDER,
    LINK,
    MONO,
    NOTE,
    noteBox,
    PAGE_CARD,
    PAGE_TITLE,
    panelGroup,
    pick,
    pressable,
    roundel,
    say,
    show,
    SP,
    sentence,
    SPACER,
    SUB,
    TITLE,
    top,
    VALUE
} from './look.js';
import type { BoxLook, TextLook } from './look.js';
import { narrow } from '../board/pages.js';
import { plainPage, t } from './ui.js';

type Json = Record<string, unknown>;

/** A meter's track and a person's use bar */
const TRACK = '#2a2c36';
const USE_BAR = '#6b5fc0';
/** The colour of a verified domain */
const VERIFIED = '#7fd6cc';
/** The mono words of an address the panel shows */
const ADDRESS = '#c9c2ff';

/** The role words of a table and the invite's chips: Owner, Admin, Editor, Viewer */
const ROLE_NAMES = (): Record<string, string> => Object.fromEntries(ORG_ROLES.map((role) => [role, t(`m2.person.people.role.${role}`)]));

/** An org's id from the address of an admin page */
const ORG_OF = String.raw`const orgId = () => page.place.params.orgId;
const one = (value) => (Array.isArray(value) ? value[0] : value);
`;

/** Empty px between a column's parts */
const space = (px: number): Json => ({ component: 'panel', padding: 'none', theme: FLAT(0), placement: { height: `${px}px` } });

/** The page's title row, 40 px: Space Grotesk 22 px at the start, muted 13 px words at the end */
function titleRow(title: Json, end: Json = {}): Json {
    return across({ title: { ...title, placement: { grow: 1 } }, ...end }, 0, { placement: { height: '40px' } });
}

/** A row of cells placed at x, y in px, `height` px tall (an adhoc panel; its padding gives it the height) */
function cells(height: number, children: Json): Json {
    return { component: 'panel', padding: 'md', theme: { panel: { padding: `0px 0px ${height}px 0px`, border: { width: '0px' } } }, layout: { type: 'adhoc' }, children };
}

/** A 1px rule across a card, in the border colour */
const RULE: Json = box({ fill: '{color.border.base}', radius: 0, padding: '0px' }, 'row', {}, { placement: { height: '1px' } });

/** A 6px meter `width` px wide: the track and the value's bar, its length the record's `path` (px of `width`) */
function meter(path: string, width: number, color: string, extra: Json = {}): Json {
    return {
        component: 'drawing',
        _title: t('m2.person.people.useKicker'),
        viewBox: { x: 0, y: 0, width, height: 6 },
        fit: 'stretch',
        theme: { drawing: { height: '6px', background: 'transparent' } },
        children: {
            track: { component: 'rect', x: 0, y: 0, width, height: 6, radius: 3, fill: TRACK, strokeWidth: 0 },
            value: { component: 'rect', x: 0, y: 0, '<-width': path, height: 6, radius: 3, fill: color, strokeWidth: 0 }
        },
        ...extra
    };
}

/** A card of a plain page: the raised fill, 1px border, 14px corners, a column of parts */
const card = (padding: string, gap: number, children: Json, extra: Json = {}): Json => box(PAGE_CARD(padding, gap), 'column', children, extra);

/** A list of a card's rows, each `height` px with its rule above */
function rows(path: string, height: number, content: Json, id?: string): Json {
    const body = box({ fill: 'transparent', radius: 0, padding: '0px' }, 'column', { rule: RULE, content: { ...content, placement: { grow: 1 } } });
    return {
        component: 'list',
        key: 'id',
        fit: true,
        '<-items': path,
        _empty: '',
        theme: { recordlist: { row: `${height}px` } },
        row: id === undefined ? body : pressable(id, 0, body)
    };
}

/** A text field with the artboards' label above it: muted 12px words, 6px apart */
function textField(id: string, label: string, path: string, extra: Json = {}): Json {
    return { component: 'textField', _label: label, '<-value': path, '@id': id, ...extra };
}

/** A small pill button: solid on the accent, or a ghost in a 1px outline; 12px words, 5px by 10px in */
function pill(id: string, words: string, solid: boolean, hidden?: string): Json {
    const button: Json = {
        component: 'button',
        _title: words,
        variant: solid ? 'solid' : 'ghost',
        tone: solid ? 'accent' : 'neutral',
        theme: {
            size: { control: { md: solid ? '25px' : '23px' } },
            radius: { md: '999px' },
            button: { font: { size: '12px', weight: solid ? '600' : '400' }, padding: { inline: solid ? '10px' : '9px' } },
            ...(!solid && { color: { neutral: { base: '{color.text.base}' } } })
        },
        '@id': id
    };
    if (solid) return { ...button, ...hide(hidden) };
    return box({ fill: '{color.surface.raised}', border: 1, edge: '{color.border.base}', radius: 999, padding: '0px' }, 'row', { button }, hide(hidden));
}

/** A labelled box of read-only mono words (an address to copy) */
function readOnly(label: string, path: string): Json {
    return down({ label: say(label, { size: 12, muted: true }), value: box({ fill: '{color.surface.overlay}', border: 1, radius: 8, padding: '10px 12px' }, 'row', { words: show(path, { size: 12.5, face: 'mono', color: ADDRESS }) }) }, 6);
}

// People (S8)

const PEOPLE = M2_PAGES.people;
const P = '$.data.people';

const PEOPLE_DEFAULTS = {
    title: '',
    orgId: '',
    selected: '',
    rows: [],
    peopleCount: '0',
    ...countFlags('people', 0),
    ownerCount: '0',
    ...countFlags('owners', 0),
    spentText: '',
    limitText: '',
    noBudget: true,
    hasBudget: false,
    useBar: 0,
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
    inviteRole: 'builder',
    ...choiceFlags('inviteRole', 'builder', ORG_ROLES),
    ...Object.fromEntries(ORG_ROLES.map((role) => [`inviteRoleIs_${role}`, role === 'builder'])),
    inviteLink: '',
    noLink: true
};

/** A person's avatar in the table: 30 px, initials at 12 px 600 on the row's tone */
function toneAvatar(): Json {
    return Object.fromEntries(
        AVATAR_TONES.map((fill, index) => [
            `tone${index}`,
            roundel(show('$row.initials', { size: 12, weight: 600, leading: '30px', align: 'center' }), 30, fill, { ...at(16, 12, 30, 30), ...hide(`$row.toneNot_t${index}`) })
        ])
    );
}

/** The table's columns, x and width: 2fr 1fr 1.6fr 0.8fr of 718 px, 12 px apart, 16 px in */
const COLUMNS = [[16, 253], [281, 126], [419, 202], [633, 101]] as const;
const col = (index: number, y: number, height: number): Json => at(COLUMNS[index]?.[0] ?? 0, y, COLUMNS[index]?.[1] ?? 0, height);
const CELL: TextLook = { size: 13 };

const people = plainPage({
    info: PEOPLE,
    title: `Magnetic 2: ${t('m2.person.people.title')}`,
    main: {
        head: titleRow(across({ words: say(t('m2.person.people.heading'), PAGE_TITLE), org: show(`${P}.title`, PAGE_TITLE) }), {
            counts: across({
                people: show(`${P}.peopleCount`, SUB),
                sp: say(SP, SUB),
                peopleUnit: counted(P, 'people', t('m2.person.people.person.one'), t('m2.person.people.person.many'), SUB),
                dot: say(DOT, SUB),
                owners: show(`${P}.ownerCount`, SUB),
                sp2: say(SP, SUB),
                ownerUnit: counted(P, 'owners', t('m2.person.people.owner.one'), t('m2.person.people.owner.many'), SUB)
            })
        }),
        gap1: space(12),
        table: card(
            '0px',
            0,
            {
                head: cells(39, {
                    person: say(t('m2.person.people.col.person'), KICKER, col(0, 12, 15)),
                    role: say(t('m2.person.people.col.role'), KICKER, col(1, 12, 15)),
                    apps: say(t('m2.person.people.col.apps'), KICKER, col(2, 12, 15)),
                    use: say(t('m2.person.people.col.use'), { ...KICKER, align: 'end' }, col(3, 12, 15))
                }),
                list: rows(
                    `${P}.rows`,
                    55,
                    cells(54, {
                        ...toneAvatar(),
                        person: across({ name: show('$row.name', { size: 13, weight: 600 }), you: say(`${SP}${t('m2.person.people.you')}`, { size: 13, weight: 600 }, hide('$row.notYou')) }, 0, at(56, 19, 213, 16)),
                        role: down({ role: pick('$row', 'role', ROLE_NAMES(), CELL), invited: say(t('m2.person.people.invited'), CELL, hide('$row.member')) }, 0, col(1, 19, 16)),
                        apps: across({ names: show('$row.apps', { ...CELL, muted: true }, hide('$row.appsCodeCoded')), words: pick('$row', 'appsCode', NAME_WORDS(), { ...CELL, muted: true }) }, 0, col(2, 19, 16)),
                        use: down({ amount: show('$row.amount', { ...CELL, align: 'end' }, hide('$row.invited')), none: say(t('m2.person.people.none'), { ...CELL, align: 'end' }, hide('$row.member')) }, 0, col(3, 19, 16))
                    }),
                    'memberRow'
                )
            },
            { placement: { height: '404px' } }
        ),
        gap2: space(24),
        plan: card(
            '18px',
            0,
            {
                halves: across(
                    {
                        limit: down(
                            {
                                kicker: say(t('m2.person.people.limitKicker'), KICKER),
                                value: show(`${P}.limitText`, PAGE_TITLE, hide(`${P}.noBudget`)),
                                none: say(t('m2.person.people.noLimit'), PAGE_TITLE, hide(`${P}.hasBudget`)),
                                where: say(t('m2.person.people.limitWhere'), SUB)
                            },
                            6,
                            { placement: { grow: 1 } }
                        ),
                        use: down(
                            {
                                kicker: say(t('m2.person.people.useKicker'), KICKER),
                                amount: across({ spent: show(`${P}.spentText`, { ...PAGE_TITLE, leading: '28px' }), of: say(`${SP}${t('m2.person.use.of')}${SP}`, { size: 14, muted: true }, hide(`${P}.noBudget`)), limit: show(`${P}.limitText`, { size: 14, muted: true }, hide(`${P}.noBudget`)) }, 0, { layout: { type: 'row', gap: 'md', align: 'end' } }),
                                meter: meter(`${P}.useBar`, PEOPLE_METER, AMBER.line, hide(`${P}.noBudget`)),
                                shared: say(t('m2.person.people.shared'), { size: 12, muted: true })
                            },
                            8,
                            { placement: { grow: 1 } }
                        )
                    },
                    24,
                    { layout: { type: 'row', gap: 'md', align: 'start' } }
                )
            },
            { placement: { height: '176px' } }
        )
    },
    side: {
        invite: panelGroup(
            {
                top: top(t('m2.person.people.inviteTop'), say(t('m2.person.people.addPerson'), TITLE, { element: 'h2' })),
                email: textField('inviteEmail', t('m2.person.people.email'), `${P}.inviteEmail`, { inputType: 'email', _placeholder: 'name@company.com' }),
                role: block(t('m2.person.people.roleHeading'), {
                    chips: across(
                        Object.fromEntries(
                            ORG_ROLES.map((role) => [
                                role,
                                pressable(
                                    `invite_${role}`,
                                    999,
                                    down({
                                        plain: chip(say(ROLE_NAMES()[role] ?? role, { size: 12 }), false, hide(`${P}.inviteRoleIs_${role}`)),
                                        picked: chip(say(ROLE_NAMES()[role] ?? role, { size: 12, weight: 600 }), true, hide(`${P}.inviteRoleNot_${role}`))
                                    })
                                )
                            ])
                        ),
                        6
                    )
                }),
                note: noteBox({ words: say(t('m2.person.people.inviteNote'), NOTE()) }),
                spacer: SPACER,
                foot: foot({ sendInvite: footButton('sendInvite', t('m2.person.people.send'), true) })
            },
            `${P}.noInvite`
        ),
        invited: panelGroup(
            {
                top: top(t('m2.person.people.inviteTop'), say(t('m2.person.people.sent'), TITLE, { element: 'h2' })),
                link: block(t('m2.person.people.linkTitle'), { about: say(t('m2.person.people.linkAbout'), SUB), link: box({ fill: '{color.surface.overlay}', border: 1, radius: 8, padding: '10px 12px' }, 'row', { words: show(`${P}.inviteLink`, { size: 12.5, face: 'mono', color: ADDRESS }) }) }, `${P}.noLink`),
                spacer: SPACER,
                foot: foot({ another: footButton('another', t('m2.person.people.another'), false) })
            },
            `${P}.noInvited`
        ),
        member: panelGroup(
            {
                top: top(t('m2.person.people.memberKicker'), show(`${P}.panelTitle`, TITLE, { element: 'h2' }), show(`${P}.memberEmail`, SUB)),
                joined: block(t('m2.person.people.memberKicker'), { joined: fact(t('m2.person.people.joined'), show(`${P}.memberJoined`, VALUE)) }),
                role: { component: 'selectField', _label: t('m2.person.org.role'), options: Object.fromEntries(Object.entries(ROLE_NAMES()).map(([role, word]) => [role, { _label: word }])), '<-value': `${P}.memberRole`, '@id': 'memberRole' },
                scim: noteBox({ words: say(t('m2.person.people.scim'), NOTE()) }, 'accent', `${P}.noScim`),
                spacer: SPACER,
                foot: foot({ saveRole: footButton('saveRole', t('m2.person.people.saveRole'), true), removeMember: footButton('removeMember', t('m2.person.people.remove'), false, `${P}.isScim`) })
            },
            `${P}.noMember`
        ),
        pending: panelGroup(
            {
                top: top(t('m2.person.invite.kicker'), show(`${P}.panelTitle`, TITLE, { element: 'h2' })),
                facts: block(t('m2.person.invite.kicker'), {
                    role: fact(t('m2.person.org.role'), pick(P, 'pendingRole', ROLE_NAMES(), VALUE)),
                    expires: fact(t('m2.person.invite.expires'), show(`${P}.pendingExpires`, VALUE))
                }),
                spacer: SPACER,
                foot: foot({ closePending: footButton('closePending', t('m2.person.close'), false) })
            },
            `${P}.noPending`
        )
    },
    fields: fieldsOf(PEOPLE_DEFAULTS),
    hearing: {
        'memberRow.press': { name: 'pick', from: 'row.id' },
        'inviteEmail.change': { keep: `${P}.inviteEmail` },
        ...Object.fromEntries(ORG_ROLES.map((role) => [`invite_${role}.press`, { name: 'role', send: role }])),
        'sendInvite.press': { name: 'invite', from: P },
        'another.press': { name: 'close' },
        'memberRole.change': { keep: `${P}.memberRole` },
        'saveRole.press': { name: 'saveRole', from: P },
        'removeMember.press': { name: 'remove', from: `${P}.selected` },
        'closePending.press': { name: 'close' }
    },
    sample: PEOPLE_DEFAULTS
});

/**
 * People (S8), a plain page from the rail for an org's admins: a table of its members and open invites with their
 * role, the apps they reach and their agent use this month, and a card of the org's monthly limit and its use; the
 * panel invites someone (`POST /orgs/<id>/invites`), changes a member's role or removes them (`/orgs/<id>/members/<user>`)
 */
export const PEOPLE_PAGE: M2Page = {
    spec: people.spec,
    hearing: people.hearing,
    script: m2PageScript(
        PEOPLE.name,
        String.raw`${ORG_OF}const ROLES = ${JSON.stringify(ORG_ROLES)};
async function load() {
    const query = page.place.query || {};
    page.write(page.data, await page.get('/m2/api/person/orgs/' + encodeURIComponent(orgId()) + '/people?' + new URLSearchParams({ sel: query.sel || '', panel: query.panel || '' })));
}
const member = (sel) => String(sel || '').replace(/^member:/, '');
page.on('route', () => { load().catch(() => undefined); });
page.on('pick', (key) => page.select(String(one(key) || '')));
page.on('close', () => { page.select(''); });
page.on('role', (role) => {
    page.write(page.data + '.inviteRole', role);
    for (const each of ROLES) {
        page.write(page.data + '.inviteRoleIs_' + each, each === role);
        page.write(page.data + '.inviteRoleNot_' + each, each !== role);
    }
});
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
/** The buy panel's three amount tiles */
const TILES = ['A', 'B', 'C'] as const;

const PLAN_DEFAULTS = {
    title: '',
    orgId: '',
    spentText: '',
    limitText: '',
    leftText: '',
    noBudget: true,
    hasBudget: false,
    budgetBar: 0,
    budgetValue: 0,
    byPerson: [],
    payments: [],
    yoursText: '',
    noYours: true,
    noBuy: true,
    noLimitPanel: false,
    noBuyPanel: true,
    ...tileFields()
};

/** The buy panel's amount tiles: up to three, from the server's offer, one picked */
function tileFields(): Record<string, unknown> {
    return { payAmount: '', noPay: true, ...Object.fromEntries(TILES.flatMap((tile) => [[`tile${tile}`, ''], [`noTile${tile}`, true], [`tile${tile}On`, false], [`tile${tile}Off`, true]])) };
}

const BIG: TextLook = { size: 28, weight: 600, face: 'heading' };
/** The pay button's words: white 14px 600 */
const PAY: TextLook = { size: 14, weight: 600, leading: '20px', color: '#ffffff' };
/** An amount tile, plain or picked (the lavender fill and a 1.5px accent border) */
const TILE: BoxLook = { fill: '#1b1c22', border: 1, edge: '#30333d', radius: 10, padding: '14px 0px' };
const TILE_ON: BoxLook = { fill: LAVENDER.fill, border: 1.5, edge: '{color.accent.base}', radius: 10, padding: '13.5px 0px' };

/** One amount tile: a pressable box whose words are the amount, picked or not */
function tile(name: (typeof TILES)[number]): Json {
    const words = (): Json => ({ words: { ...show(`${L}.tile${name}`, { weight: 600, align: 'center' }), placement: { grow: 1 } } });
    return pressable(
        `tile${name}`,
        10,
        down({ plain: box(TILE, 'row', words(), hide(`${L}.tile${name}On`)), picked: box(TILE_ON, 'row', words(), hide(`${L}.tile${name}Off`)) }),
        hide(`${L}.noTile${name}`)
    );
}

const plan = plainPage({
    info: PLAN,
    title: `Magnetic 2: ${t('m2.person.plan.title')}`,
    main: {
        head: titleRow(say(t('m2.person.plan.title'), PAGE_TITLE), { org: show(`${L}.title`, SUB) }),
        gap1: space(12),
        cards: across(
            {
                budget: card(
                    '18px',
                    8,
                    {
                        kicker: say(t('m2.person.plan.budgetKicker'), KICKER),
                        amount: across({ spent: show(`${L}.spentText`, BIG), of: say(`${SP}${t('m2.person.use.of')}${SP}`, { size: 15, muted: true }, hide(`${L}.noBudget`)), limit: show(`${L}.limitText`, { size: 15, muted: true }, hide(`${L}.noBudget`)) }, 0, { layout: { type: 'row', gap: 'md', align: 'end' } }),
                        meter: meter(`${L}.budgetBar`, PLAN_METER, AMBER.line, hide(`${L}.noBudget`)),
                        left: across({ left: show(`${L}.leftText`, { size: 12, muted: true }), word: say(`${SP}${t('m2.person.plan.leftWord')}`, { size: 12, muted: true }) }, 0, hide(`${L}.noBudget`)),
                        noLimit: say(t('m2.person.plan.noLimit'), { size: 12, muted: true }, hide(`${L}.hasBudget`))
                    },
                    { placement: { height: '168px' } }
                ),
                limits: card(
                    '18px',
                    8,
                    {
                        kicker: say(t('m2.person.plan.limitsKicker'), KICKER),
                        limit: fact(t('m2.person.plan.limit'), across({ value: show(`${L}.limitText`, VALUE, hide(`${L}.noBudget`)), month: say(`${SP}${t('m2.person.plan.aMonth')}`, VALUE, hide(`${L}.noBudget`)), none: say(t('m2.person.plan.none'), VALUE, hide(`${L}.hasBudget`)) })),
                        runsOut: fact(t('m2.person.plan.runsOut'), say(t('m2.person.plan.agentStops'), VALUE))
                    },
                    { placement: { height: '168px' } }
                )
            },
            16,
            { layout: { type: 'grid', cols: 2, gap: 'md', collapseBelow: 'md' } }
        ),
        gap2: space(16),
        byPerson: card('0px', 0, {
            head: box({ fill: 'transparent', radius: 0, padding: '12px 16px' }, 'row', { words: say(t('m2.person.plan.useByPerson'), { weight: 600 }) }),
            empty: box({ fill: 'transparent', radius: 0, padding: '10px 16px' }, 'row', { words: say(t('m2.person.use.none'), { ...CELL, muted: true }) }, hide(`${L}.hasUse`)),
            list: rows(
                `${L}.byPerson`,
                37,
                cells(36, {
                    name: across({ name: show('$row.name', CELL, hide('$row.nameCodeCoded')), words: pick('$row', 'nameCode', NAME_WORDS(), CELL) }, 0, at(16, 10, 160, 16)),
                    bar: { ...meter('$row.bar', PERSON_BAR, USE_BAR), ...at(188, 15, PERSON_BAR, 6) },
                    amount: show('$row.amount', { ...CELL, align: 'end' }, at(674, 10, 60, 16))
                })
            )
        }, { placement: { height: '260px' } }),
        gap3: space(16),
        payments: card('0px', 0, {
            head: box({ fill: 'transparent', radius: 0, padding: '12px 16px' }, 'row', { words: say(t('m2.person.plan.paymentsShort'), { weight: 600 }) }),
            list: rows(
                `${L}.payments`,
                37,
                cells(36, {
                    date: show('$row.name', { ...CELL, muted: true }, at(16, 10, 100, 16)),
                    kind: { ...pick('$row', 'kind', { payment: t('m2.person.plan.payment'), refund: t('m2.person.plan.refund'), gift: t('m2.person.plan.gift') }, CELL), ...at(128, 10, 400, 16) },
                    amount: show('$row.amount', { ...CELL, align: 'end' }, at(634, 10, 100, 16))
                })
            ),
            empty: box({ fill: 'transparent', radius: 0, padding: '10px 16px' }, 'row', { words: say(t('m2.person.plan.noPayments'), { ...CELL, muted: true }) }, hide(`${L}.hasPayments`))
        }, { placement: { height: '196px' } })
    },
    side: {
        limit: panelGroup(
            {
                top: top(t('m2.person.plan.limitKicker'), say(t('m2.person.plan.limit'), TITLE, { element: 'h2' })),
                field: { component: 'numberField', _label: t('m2.person.plan.limitField'), format: 'currency', currency: 'USD', min: 0, step: 10, '<-value': `${L}.budgetValue`, '@id': 'budgetValue' },
                note: noteBox({ words: say(t('m2.person.plan.stops'), NOTE()) }),
                spacer: SPACER,
                foot: foot({ saveBudget: footButton('saveBudget', t('m2.person.plan.save'), true), clearBudget: footButton('clearBudget', t('m2.person.plan.clear'), false) }),
                buy: foot({ openBuy: footButton('openBuy', t('m2.person.use.buy'), false) }, `${L}.noBuy`)
            },
            `${L}.noLimitPanel`
        ),
        buy: panelGroup(
            {
                top: top(t('m2.person.plan.buyKicker'), say(t('m2.person.plan.moreUse'), TITLE, { element: 'h2' }), say(t('m2.person.plan.paymentsAbout'), SUB)),
                tiles: across(Object.fromEntries(TILES.map((name) => [`tile${name}`, tile(name)])), 8, { layout: { type: 'grid', cols: 3, gap: 'md' } }),
                note: noteBox({ words: say(t('m2.person.plan.stripeNote'), NOTE()) }),
                yours: block(t('m2.person.plan.payments'), { yours: fact(t('m2.person.plan.yours'), show(`${L}.yoursText`, VALUE)) }, `${L}.noYours`),
                spacer: SPACER,
                foot: foot({
                    payStripe: pressable(
                        'payStripe',
                        10,
                        box({ fill: '{color.accent.base}', radius: 10, padding: '12px 16px' }, 'row', {
                            before: SPACER,
                            words: sentence({ a: say(t('m2.person.plan.payA'), PAY), amount: show(`${L}.payAmount`, PAY), b: say(t('m2.person.plan.payB'), PAY) }),
                            after: SPACER
                        }, { layout: { type: 'row', align: 'center' } }),
                        { placement: { grow: 1 }, ...hide(`${L}.noPay`) }
                    ),
                    closeBuy: footButton('closeBuy', t('m2.person.close'), false)
                })
            },
            `${L}.noBuyPanel`
        )
    },
    fields: fieldsOf({ ...PLAN_DEFAULTS, hasPayments: false, hasUse: false }),
    hearing: {
        'budgetValue.change': { keep: `${L}.budgetValue` },
        'saveBudget.press': { name: 'saveBudget', from: `${L}.budgetValue` },
        'clearBudget.press': { name: 'clearBudget' },
        'openBuy.press': { name: 'openBuy' },
        'payStripe.press': { name: 'pay' },
        'tileA.press': { name: 'tileA' },
        'tileB.press': { name: 'tileB' },
        'tileC.press': { name: 'tileC' },
        'closeBuy.press': { name: 'closeBuy' }
    },
    sample: { ...PLAN_DEFAULTS, hasPayments: false, hasUse: false }
});

/**
 * Plan and billing (S11), for an org's admins: the agent's use in the org this month against its monthly limit (the
 * agent stops in the org's apps when it is reached), use by person, the org's payments (none: what a person buys is theirs in every org), and the limit set
 * through `POST /orgs/<id>/policy`. Buying agent use picks one of the amounts `/settings/billing/offer` lists and goes to
 * the Stripe Checkout that `POST /settings/billing/checkout` starts
 */
export const PLAN_PAGE: M2Page = {
    spec: plan.spec,
    hearing: plan.hearing,
    script: m2PageScript(
        PLAN.name,
        String.raw`${ORG_OF}let amounts;
let picked;
function tiles() {
    const shown = (amounts || []).slice(0, 3);
    const tiles = { payAmount: picked === undefined ? '' : '$' + picked, noPay: picked === undefined };
    ['A', 'B', 'C'].forEach((name, index) => {
        const amount = shown[index];
        tiles['tile' + name] = amount === undefined ? '' : '$' + amount;
        tiles['noTile' + name] = amount === undefined;
        tiles['tile' + name + 'On'] = amount !== undefined && amount === picked;
        tiles['tile' + name + 'Off'] = amount === undefined || amount !== picked;
    });
    return tiles;
}
async function load() {
    const query = page.place.query || {};
    const record = await page.get('/m2/api/person/orgs/' + encodeURIComponent(orgId()) + '/plan?' + new URLSearchParams({ panel: query.panel || '' }));
    if (amounts === undefined && record.noBuy === false) {
        amounts = (await page.get('/settings/billing/offer').catch(() => ({ amounts: [] }))).amounts.slice(0, 3);
        picked = amounts.includes(25) ? 25 : amounts[Math.floor((amounts.length - 1) / 2)];
    }
    page.write(page.data, { ...record, ...tiles() });
}
const pick = (index) => { if (amounts && amounts[index] !== undefined) { picked = amounts[index]; for (const [key, value] of Object.entries(tiles())) page.write(page.data + '.' + key, value); } };
page.on('tileA', () => pick(0));
page.on('tileB', () => pick(1));
page.on('tileC', () => pick(2));
const policy = (monthlyBudget) => page.post('/orgs/' + encodeURIComponent(orgId()) + '/policy', { monthlyBudget }).then(load, () => undefined);
page.on('route', () => { load().catch(() => undefined); });
page.on('saveBudget', (dollars) => { const amount = Number(dollars); if (Number.isFinite(amount) && amount >= 0) policy(amount); });
page.on('clearBudget', () => policy(null));
page.on('openBuy', () => page.query('panel', 'buy'));
page.on('closeBuy', () => page.query('panel', ''));
page.on('pay', () => {
    if (picked === undefined) return;
    page.post('/settings/billing/checkout', { amount: picked }).then((answer) => location.assign(answer.url), () => undefined);
});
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
    samlPicked: false,
    samlUnpicked: true,
    domain: '',
    recordName: '',
    recordValue: '',
    domainVerified: false,
    domainWaiting: false,
    newDomain: '',
    ...choiceFlags('samlState', 'none', SAML_STATES),
    ...choiceFlags('scimState', 'disabled', SCIM_STATES),
    samlError: '',
    noSamlError: true,
    samlEntityId: '',
    samlSignInAddress: '',
    metadataUrl: '',
    emailAttribute: '',
    samlEnabled: false,
    noOwner: true,
    verifiedDomains: '',
    noVerified: true,
    scimToken: '',
    noToken: true,
    noScimOn: true,
    noScimChange: true
};

/** A sign-in card (SAML, SCIM): 368x220, 18 px in, its parts 10 px apart, and its buttons at the foot */
function signInCard(kicker: string, name: string, words: Json, buttons: Json, look: BoxLook, extra: Json = {}): Json {
    return box(look, 'column', { kicker: say(kicker, KICKER), name: say(name, { size: 18, weight: 600 }), words, spacer: SPACER, buttons: across(buttons, 8) }, { placement: { height: '220px' }, ...extra });
}

const STATUS: TextLook = { size: 13, leading: '19px', muted: true };

const signIn = plainPage({
    info: SIGN_IN,
    title: `Magnetic 2: ${t('m2.person.signInPage.title')}`,
    main: {
        head: titleRow(say(t('m2.person.signInPage.title'), PAGE_TITLE)),
        gap1: space(12),
        domains: card('0px', 0, {
            head: box({ fill: 'transparent', radius: 0, padding: '12px 16px', gap: 12 }, 'row', { words: say(t('m2.person.signInPage.domains'), { weight: 600 }, { placement: { grow: 1 } }), about: across({ a: say(t('m2.person.signInPage.domainsAboutA'), { size: 12, muted: true }), org: show(`${S}.title`, { size: 12, muted: true }), b: say(t('m2.person.signInPage.domainsAboutB'), { size: 12, muted: true }) }, 3) }),
            list: rows(
                `${S}.domains`,
                41,
                box({ fill: 'transparent', radius: 0, padding: '12px 16px', gap: 12 }, 'row', {
                    name: show('$row.name', { ...CELL, face: 'mono' }, { placement: { grow: 1 } }),
                    verified: say(t('m2.person.signInPage.verifiedShort'), { ...CELL, color: VERIFIED }, hide('$row.waiting')),
                    waiting: say(t('m2.person.signInPage.waitingLong'), { ...CELL, color: AMBER.words }, hide('$row.verified'))
                }),
                'domainRow'
            ),
            add: pressable('addRow', 0, box({ fill: 'transparent', radius: 0, padding: '0px' }, 'column', { rule: RULE, words: box({ fill: 'transparent', radius: 0, padding: '12px 16px' }, 'row', { words: say(t('m2.person.signInPage.addRow'), { ...CELL, color: LINK }) }) }))
        }, { placement: { height: narrow('216px', '188px') } }),
        gap2: space(16),
        cards: across(
            {
                saml: down({
                    plain: signInCard(
                        t('m2.person.signInPage.sso'),
                        t('m2.person.signInPage.saml'),
                        pick(S, 'samlState', { none: t('m2.person.signInPage.samlNone'), disabled: t('m2.person.signInPage.samlOffWords'), enabled: t('m2.person.signInPage.samlOnWords') }, STATUS),
                        { setUpSaml: pill('setUpSaml', t('m2.person.signInPage.setUp'), true, `${S}.noOwner`) },
                        PAGE_CARD('18px', 10),
                        hide(`${S}.samlPicked`)
                    ),
                    picked: signInCard(
                        t('m2.person.signInPage.sso'),
                        t('m2.person.signInPage.saml'),
                        pick(S, 'samlState', { none: t('m2.person.signInPage.samlNone'), disabled: t('m2.person.signInPage.samlOffWords'), enabled: t('m2.person.signInPage.samlOnWords') }, STATUS),
                        { setUpSamlPicked: pill('setUpSamlPicked', t('m2.person.signInPage.setUp'), true, `${S}.noOwner`) },
                        { ...PAGE_CARD('18px', 10), fill: '{color.accent.soft}', border: 1.5, edge: '{color.accent.base}' },
                        hide(`${S}.samlUnpicked`)
                    )
                }),
                scim: signInCard(
                    t('m2.person.signInPage.provisioning'),
                    t('m2.person.signInPage.scim'),
                    pick(S, 'scimState', { disabled: t('m2.person.signInPage.scimOffWords'), enabled: t('m2.person.signInPage.scimOnWords') }, STATUS),
                    {
                        scimOn: pill('scimOn', t('m2.person.signInPage.makeToken'), false, `${S}.noScimOn`),
                        scimToken: pill('scimToken', t('m2.person.signInPage.newToken'), false, `${S}.noScimChange`),
                        scimOff: pill('scimOff', t('m2.person.signInPage.scimOff'), false, `${S}.noScimChange`)
                    },
                    PAGE_CARD('18px', 10)
                )
            },
            16,
            { layout: { type: 'grid', cols: 2, gap: 'md', collapseBelow: 'md' } }
        ),
        gap3: space(16),
        token: noteBox({ title: say(t('m2.person.signInPage.token'), { ...NOTE(), weight: 600 }), about: say(t('m2.person.signInPage.tokenAbout'), NOTE()), value: show(`${S}.scimToken`, { size: 12.5, face: 'mono', color: ADDRESS }) }, 'accent', `${S}.noToken`)
    },
    side: {
        add: panelGroup(
            {
                top: top(t('m2.person.signInPage.domains'), say(t('m2.person.signInPage.addKicker'), TITLE, { element: 'h2' })),
                field: textField('newDomain', t('m2.person.signInPage.domain'), `${S}.newDomain`, { _placeholder: 'example.com' }),
                note: noteBox({ words: say(t('m2.person.signInPage.addAbout'), NOTE()) }),
                spacer: SPACER,
                foot: foot({ addDomain: footButton('addDomain', t('m2.person.signInPage.add'), true) })
            },
            `${S}.noAddPanel`
        ),
        domain: panelGroup(
            {
                top: top(
                    t('m2.person.signInPage.domainKicker'),
                    show(`${S}.domain`, { ...TITLE, face: undefined, size: 22 }, { element: 'h2', theme: { text: { body: { size: '22px', weight: '600', leading: '1.27', family: MONO } } } }),
                    down({ verified: say(t('m2.person.signInPage.verifiedShort'), { size: 13, color: VERIFIED }, hide(`${S}.domainWaiting`)), waiting: say(t('m2.person.signInPage.waitingLong'), { size: 13, color: AMBER.words }, hide(`${S}.domainVerified`)) })
                ),
                record: block(t('m2.person.signInPage.record'), {
                    name: fact(t('m2.person.signInPage.recordName'), show(`${S}.recordName`, { ...VALUE, face: 'mono' })),
                    value: fact(t('m2.person.signInPage.recordValue'), show(`${S}.recordValue`, { ...VALUE, face: 'mono' }))
                }),
                spacer: SPACER,
                foot: foot({ verifyDomain: footButton('verifyDomain', t('m2.person.signInPage.verify'), true, `${S}.domainVerified`), removeDomain: footButton('removeDomain', t('m2.person.signInPage.remove'), false) })
            },
            `${S}.noDomainPanel`
        ),
        saml: panelGroup(
            {
                top: top(t('m2.person.signInPage.sso'), say(t('m2.person.signInPage.setUp'), TITLE, { element: 'h2' })),
                address: readOnly(t('m2.person.signInPage.signInAddress'), `${S}.samlSignInAddress`),
                entity: readOnly(t('m2.person.signInPage.entityShort'), `${S}.samlEntityId`),
                url: textField('metadataUrl', t('m2.person.signInPage.metadataAddress'), `${S}.metadataUrl`, { inputType: 'url', _placeholder: 'https://idp.example/metadata' }),
                email: textField('emailAttribute', t('m2.person.signInPage.emailAttribute'), `${S}.emailAttribute`),
                enabled: { component: 'checkField', _label: t('m2.person.signInPage.enabled'), '<-checked': `${S}.samlEnabled`, '@id': 'samlEnabled' },
                error: noteBox({ words: show(`${S}.samlError`, NOTE('amber')) }, 'amber', `${S}.noSamlError`),
                then: block(t('m2.person.signInPage.then'), { domains: fact(t('m2.person.signInPage.signsIn'), show(`${S}.verifiedDomains`, VALUE)) }, `${S}.noVerified`),
                spacer: SPACER,
                foot: foot({ saveSaml: footButton('saveSaml', t('m2.person.signInPage.saveTest'), true), cancelSaml: footButton('cancelSaml', t('m2.person.signInPage.cancel'), false) })
            },
            `${S}.noSamlPanel`
        )
    },
    fields: fieldsOf(SIGN_IN_DEFAULTS),
    hearing: {
        'domainRow.press': { name: 'pick', from: 'row.id' },
        'addRow.press': { name: 'close' },
        'newDomain.change': { keep: `${S}.newDomain` },
        'addDomain.press': { name: 'addDomain', from: `${S}.newDomain` },
        'verifyDomain.press': { name: 'verify', from: `${S}.domain` },
        'removeDomain.press': { name: 'removeDomain', from: `${S}.domain` },
        'setUpSaml.press': { name: 'samlPanel' },
        'setUpSamlPicked.press': { name: 'samlPanel' },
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
    // The address the provider sends people back to is the entity ID itself (/auth/saml/<org>)
    if (saml && typeof saml.entityId === 'string') { page.write(page.data + '.samlEntityId', saml.entityId); page.write(page.data + '.samlSignInAddress', saml.entityId); }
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

