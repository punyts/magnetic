import { action, actions, row, section, words } from '../board/panel.js';
import { choiceFlags, codeFlags, countFlags } from '../board/words.js';
import { m2PageScript } from '../client.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { ORG_ROLES } from '../../orgs/Orgs.js';
import { personBoard } from './board.js';
import { NAME_WORDS, STACK_TITLES, TITLE_CODES, WHEN_CODES, WHEN_WORDS, YOU_CARDS } from './cards.js';
import { fieldsOf } from './fields.js';
import {
    across,
    AMBER,
    arrowhead,
    arrowShapes,
    at,
    LAVENDER,
    LINE,
    avatar,
    block,
    box,
    CARD,
    CARD_LINE,
    CARD_TITLE,
    chosen,
    counted,
    DASH,
    DOT,
    down,
    fact,
    FLAT,
    foot,
    footButton,
    hide,
    lines,
    NOTE,
    noteBox,
    panelGroup,
    pick,
    polyline,
    pressable,
    say,
    sentence,
    show,
    SP,
    SPACER,
    SUB,
    TITLE,
    top,
    VALUE,
    boxRows,
    chip
} from './look.js';
import type { TextLook } from './look.js';
import { RIGHTS } from './server.js';
import { t } from './ui.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.you;
const D = '$.data.you';

/** The role words of an org, the frame's (owner, admin, editor, viewer) */
export const ROLE_WORDS = (): Record<string, string> => Object.fromEntries(ORG_ROLES.map((role) => [role, t(`m2.frame.role.${role}`)]));
/** The bars of the last 14 days */
export const BAR_COUNT = 14;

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
    noNewOrg: true,
    newOrgName: '',
    newOrgSlug: '',
    name: '',
    initials: '',
    orgCount: '0',
    ...countFlags('orgs', 0),
    appCount: '0',
    ...countFlags('apps', 0),
    waitCount: '0',
    ...countFlags('waits', 0),
    noWaiting: true,
    hasWaiting: false,
    stack: [],
    waiting: [],
    ...Object.fromEntries(Array.from({ length: BAR_COUNT }, (_, index) => [`barY${index}`, 100])),
    barFrom: '',
    email: '',
    mode: 'system',
    language: 'en',
    spent: '',
    limitText: '',
    noLimit: true,
    resetDate: '',
    projected: '',
    noPace: true,
    noPassNote: true,
    passDate: '',
    byOrg: [],
    noByOrg: true,
    byApp: [],
    noByApp: true,
    hasSpend: true,
    noBuy: true,
    limitOrg: '',
    noSetLimit: true,
    orgId: '',
    ...choiceFlags('role', 'member', ORG_ROLES),
    noRole: true,
    orgApps: [],
    noAdmin: true,
    shareBy: '',
    shareByFirst: '',
    shareWhen: '',
    ...codeFlags('shareWhenCode', '', WHEN_CODES),
    ...choiceFlags('right', 'use', RIGHTS),
    inviteBy: '',
    inviteExpires: '',
    ...choiceFlags('inviteRole', 'member', ORG_ROLES),
    instances: '0',
    providers: [],
    sessions: '0'
};

const MUTED13: TextLook = { size: 13, muted: true };
const AMBER12: TextLook = { size: 12, leading: '17px', color: AMBER.words };

/** A stack card's line, by its kind */
function stackLine(): Json {
    const n = (field: string): Json => show(`$row.${field}`, CARD_LINE);
    const sp = say(SP, CARD_LINE);
    return down({
        org: across(
            { kind: say(`${t('m2.person.type.org')}${DOT}`, CARD_LINE), role: pick('$row', 'role', ROLE_WORDS(), CARD_LINE), dot: say(DOT, CARD_LINE), count: n('apps'), sp, unit: counted('$row', 'apps', t('m2.person.unit.app.one'), t('m2.person.unit.app.many'), CARD_LINE) },
            0,
            hide('$row.kindNot_org')
        ),
        own: across({ count: n('apps'), sp, unit: counted('$row', 'apps', t('m2.person.unit.app.one'), t('m2.person.unit.app.many'), CARD_LINE) }, 0, hide('$row.kindNot_own')),
        data: across(
            {
                personas: n('personas'),
                sp,
                personaUnit: counted('$row', 'personas', t('m2.person.unit.persona.one'), t('m2.person.unit.persona.many'), CARD_LINE),
                dot: say(DOT, CARD_LINE),
                instances: n('instances'),
                sp2: say(SP, CARD_LINE),
                instanceUnit: counted('$row', 'instances', t('m2.person.unit.instance.one'), t('m2.person.unit.instance.many'), CARD_LINE)
            },
            0,
            hide('$row.kindNot_data')
        ),
        signIn: across({ providers: n('providers'), dot: say(DOT, CARD_LINE), devices: n('devices'), sp, unit: counted('$row', 'devices', t('m2.person.word.device.one'), t('m2.person.word.device.many'), CARD_LINE) }, 0, hide('$row.kindNot_signIn'))
    });
}

/** A card's title: its name, or the document's words for its code */
function cardTitle(look: TextLook, codes: Readonly<Record<string, string>>): Json {
    return across({ name: show('$row.title', look, hide('$row.titleCodeCoded')), words: pick('$row', 'titleCode', codes, look) });
}

/** A press target of a card with its plain and its selected look, hidden by the row's `on` and `off` */
function twoLooks(id: string, look: Parameters<typeof box>[0], picked: Parameters<typeof box>[0], children: () => Json, placement: Json): Json {
    return pressable(id, look.radius, down({ plain: { ...box(look, 'row', children(), hide('$row.on')), placement: { grow: 1 } }, picked: { ...box(picked, 'row', children(), hide('$row.off')), placement: { grow: 1 } } }), placement);
}

/** One chip of an org's apps, from the row's `chip<n>` */
const appChip = (index: number): Json => chip(show(`$row.chip${index}`, { size: 12 }), false, hide(`$row.noChip${index}`));

/** The cards beside the person, one row of 104 px each: the bus, an arrow and the card, and an org's apps */
function stack(): Json {
    const content = (): Json => ({ text: { ...down({ title: cardTitle(CARD_TITLE, STACK_TITLES()), line: stackLine() }), placement: { grow: 1 } } });
    return {
        component: 'list',
        key: 'id',
        fit: true,
        '<-items': `${D}.stack`,
        _empty: '',
        theme: { recordlist: { row: '104px' } },
        placement: { x: '284px', y: '112px', width: '520px' },
        row: {
            component: 'panel',
            padding: 'md',
            theme: { panel: { padding: '0px 0px 104px 0px', border: { width: '0px' } } },
            layout: { type: 'adhoc' },
            children: {
                up: box({ fill: '#5a5d6b', radius: 0, padding: '0px' }, 'row', {}, { ...at(3, 0, 2, 28), ...hide('$row.first') }),
                down: box({ fill: '#5a5d6b', radius: 0, padding: '0px' }, 'row', {}, { ...at(3, 28, 2, 76), ...hide('$row.last') }),
                arrow: lines(t('m2.person.board.lines'), 0, 24, 39, 8, arrowShapes([[4, 4], [35, 4]])),
                card: twoLooks('stackCard', { ...CARD, padding: '10px 14px' }, { ...chosen(CARD), padding: '9.5px 14px' }, content, at(36, 0, 240, 56)),
                appsArrow: lines(t('m2.person.board.lines'), 272, 24, 39, 8, arrowShapes([[4, 4], [35, 4]]), hide('$row.noChips')),
                apps: {
                    ...box({ fill: 'transparent', border: 1, edge: DASH, dashed: true, radius: 10, padding: '6px 12px', gap: 6 }, 'row', {}, { ...at(308, 0, 200, 56), ...hide('$row.noChips') }),
                    children: {
                        body: { component: 'panel', padding: 'none', theme: { panel: { border: { width: '0px' }, padding: '0px' }, space: { gap: { md: '6px' } } }, layout: { type: 'row', gap: 'md', align: 'center', wrap: true }, placement: { grow: 1 }, children: { one: appChip(1), two: appChip(2), three: appChip(3) } }
                    }
                }
            }
        }
    };
}

/** An answer button of a waiting card: solid on the accent, or a ghost in an amber outline; an icon or a pill of words */
function answer(id: string, solid: boolean, content: { icon: string } | { words: string }, title: string): Json {
    const icon = 'icon' in content;
    const button: Json = {
        component: 'button',
        _title: title,
        variant: solid ? 'solid' : 'ghost',
        tone: solid ? 'accent' : 'neutral',
        ...(icon ? { icon: content.icon, iconPosition: 'only' } : {}),
        theme: {
            size: { control: { md: icon ? (solid ? '32px' : '30px') : solid ? '25px' : '23px' } },
            radius: { md: icon ? '8px' : '999px' },
            button: { font: { size: '12px', weight: solid ? '600' : '400' }, padding: { inline: solid ? '10px' : '9px' } },
            ...(!solid && { color: { neutral: { base: AMBER.words } } })
        },
        '@id': id
    };
    if (solid) return button;
    return box({ fill: 'transparent', border: 1, edge: AMBER.edge, radius: icon ? 8 : 999, padding: '0px' }, 'row', { button });
}

/** What waits for the person, one row of 120 px each: the dashed amber line from the person and the card with its answers */
function waiting(): Json {
    const dash = { color: AMBER.line, dash: [6, 6] };
    const amber = { fill: AMBER.soft, border: 1.5, edge: AMBER.line, radius: 12, padding: '21.5px 14px', gap: 12 };
    const content = (): Json => ({
        text: {
            ...down({
                title: show('$row.title', CARD_TITLE),
                share: across({ words: say(`${t('m2.person.wait.shared')}${SP}`, AMBER12), by: show('$row.by', AMBER12) }, 0, hide('$row.kindNot_share')),
                invite: across({ words: say(`${t('m2.person.wait.invites')}${SP}`, AMBER12), role: pick('$row', 'role', ROLE_WORDS(), AMBER12) }, 0, hide('$row.kindNot_invite'))
            }),
            placement: { grow: 1 }
        },
        shareAnswers: across({ yes: answer('acceptCard', true, { icon: 'check' }, t('m2.person.share.accept')), no: answer('rejectCard', false, { icon: 'x' }, t('m2.person.share.reject')) }, 6, hide('$row.kindNot_share')),
        inviteAnswers: across({ yes: answer('joinCard', true, { words: t('m2.person.invite.join') }, t('m2.person.invite.join')), no: answer('declineCard', false, { words: t('m2.person.invite.decline') }, t('m2.person.invite.decline')) }, 6, hide('$row.kindNot_invite'))
    });
    return {
        component: 'list',
        key: 'id',
        fit: true,
        '<-items': `${D}.waiting`,
        _empty: '',
        theme: { recordlist: { row: '120px' } },
        placement: { x: '144px', y: '432px', width: '504px' },
        ...hide(`${D}.noWaiting`),
        row: {
            component: 'panel',
            padding: 'md',
            theme: { panel: { padding: '0px 0px 120px 0px', border: { width: '0px' } } },
            layout: { type: 'adhoc' },
            children: {
                fromPerson: lines(t('m2.person.board.lines'), 0, 0, 179, 76, { line: polyline([[4, 4], [4, 72], [175, 72]], dash) }, hide('$row.notFirst')),
                fromAbove: lines(t('m2.person.board.lines'), 0, 0, 179, 76, { line: polyline([[4, 0], [4, 72], [175, 72]], dash) }, hide('$row.first')),
                onward: lines(t('m2.person.board.lines'), 0, 72, 8, 48, { line: polyline([[4, 0], [4, 48]], dash) }, hide('$row.last')),
                outline: box({ fill: 'transparent', border: 2, edge: '{color.accent.base}', radius: 17, padding: '0px' }, 'row', {}, { ...at(171, 27, 330, 90), ...hide('$row.off') }),
                card: pressable('waitCard', 12, box(amber, 'row', content()), at(176, 32, 320, 80))
            }
        }
    };
}

/** The agent use of the last 14 days (S1): its bars, the oldest day and today */
function useCard(): Json {
    const pitch = (494 - 8 * (BAR_COUNT - 1)) / BAR_COUNT;
    const bars = Object.fromEntries(
        Array.from({ length: BAR_COUNT }, (_, index) => [
            `bar${index}`,
            // Each bar runs past the drawing's foot, so only its top corners show round
            { component: 'rect', x: Math.round(index * (pitch + 8) * 1000) / 1000, width: Math.round(pitch * 1000) / 1000, height: 103, radius: 3, '<-y': `${D}.barY${index}`, fill: index === BAR_COUNT - 1 ? '{color.accent.base}' : '#4a4373', strokeWidth: 0 }
        ])
    );
    return box(
        { fill: '{color.surface.raised}', border: 1, radius: 14, padding: '16px', gap: 10 },
        'column',
        {
            head: across({ title: say(t('m2.person.use.fortnight'), { weight: 600 }, { placement: { grow: 1 } }), spent: show(`${D}.spent`, MUTED13), of: say(`${SP}${t('m2.person.use.of')}${SP}`, MUTED13, hide(`${D}.noLimit`)), limit: show(`${D}.limitText`, MUTED13, hide(`${D}.noLimit`)) }),
            bars: {
                component: 'drawing',
                _title: t('m2.person.use.chart'),
                viewBox: { x: 0, y: 0, width: 494, height: 101 },
                fit: 'stretch',
                theme: { drawing: { height: '101px', background: 'transparent' } },
                children: { ...bars, foot: { component: 'rect', x: 0, y: 100, width: 494, height: 1, fill: '{color.border.base}', strokeWidth: 0 } }
            },
            days: across({ from: show(`${D}.barFrom`, { size: 12, muted: true }, { placement: { grow: 1 } }), today: say(t('m2.person.use.today'), { size: 12, muted: true }) })
        },
        { placement: { height: '176px' } }
    );
}

/** A flat panel that draws nothing: `padding` holds it open (its parts placed over it, an adhoc one) */
const room = (padding: string, layout: Json, children: Json, extra: Json = {}): Json => ({ component: 'panel', padding: 'md', elevation: 'flat', theme: { panel: { padding, border: { width: '0px' } }, color: { surface: { base: 'transparent' } } }, layout, children, ...extra });

/**
 * The agent use (S1) under the person, below the stack however many cards it has: a column from 96px down whose first
 * row is as tall as the stack (an empty list of its rows, 104px each) or 448px, whichever is taller, so the chart is at
 * 544px or 32px under the stack's last card. The line from the person runs down that row to the chart
 */
function useColumn(): Json {
    return down(
        {
            above: {
                component: 'panel',
                padding: 'none',
                theme: FLAT(0),
                layout: { type: 'row', gap: 'md', align: 'stretch' },
                children: {
                    // The line from the person's foot (432px) down to the chart: a 2px stem that grows with the row, at least
                    // 104px, centred in 8px above the arrowhead, 96px in; a column of no wider parts than those 8px
                    line: room('336px 0px 0px 96px', { type: 'column', gap: 'none', align: 'stretch' }, {
                        stem: room('0px 3px', { type: 'row', gap: 'none', align: 'stretch' }, { stem: box({ fill: LINE, radius: 0, padding: '104px 0px 0px 2px' }, 'row', {}) }, { placement: { grow: 1 } }),
                        head: { ...lines(t('m2.person.board.lines'), 0, 0, 8, 8, { head: arrowhead([4, 0], [4, 4]) }), placement: { height: '8px' } }
                    }),
                    stack: {
                        component: 'list',
                        key: 'id',
                        fit: true,
                        '<-items': `${D}.stack`,
                        _empty: '',
                        theme: { recordlist: { row: '104px' }, color: { surface: { base: 'transparent' } } },
                        placement: { grow: 1 },
                        row: room('0px 0px 104px 0px', { type: 'column', gap: 'none' }, {})
                    }
                }
            },
            use: useCard()
        },
        0,
        { placement: { x: '48px', y: '96px', width: '528px' }, ...hide(`${D}.hasWaiting`) }
    );
}

/** The board (S1, and S13 when something waits), in px of the board */
function board(): Json {
    const name: TextLook = { size: 17, weight: 600, face: 'heading', leading: '22px' };
    return {
        toStack: lines(t('m2.person.board.lines'), 244, 376, 48, 8, { line: polyline([[4, 4], [44, 4]]) }),
        // Under the rest, so its empty rows never take a press meant for a card
        use: useColumn(),
        person: pressable(
            'personCard',
            14,
            box({ fill: '{color.accent.soft}', border: 1.5, edge: '{color.accent.base}', radius: 14, padding: '16px 16px 93px', gap: 12 }, 'adhoc', {
                avatar: avatar(`${D}.initials`, 40, 14, LAVENDER.fill, at(0, 18, 40, 40)),
                text: down({
                    name: show(`${D}.name`, name),
                    reach: across(
                        { orgs: show(`${D}.orgCount`, MUTED13), sp: say(SP, MUTED13), orgUnit: counted(D, 'orgs', t('m2.person.unit.org.one'), t('m2.person.unit.org.many'), MUTED13), dot: say(DOT, MUTED13), apps: show(`${D}.appCount`, MUTED13), sp2: say(SP, MUTED13), appUnit: counted(D, 'apps', t('m2.person.unit.app.one'), t('m2.person.unit.app.many'), MUTED13) },
                        0,
                        hide(`${D}.hasWaiting`)
                    ),
                    waits: across({ count: show(`${D}.waitCount`, { size: 13, color: AMBER.words }), sp: say(SP, { size: 13, color: AMBER.words }), unit: counted(D, 'waits', t('m2.person.unit.waiting.one'), t('m2.person.unit.waiting.many'), { size: 13, color: AMBER.words }) }, 0, hide(`${D}.noWaiting`))
                }, 0, at(52, 19, 113, 39))
            }),
            at(48, 324, 200, 112)
        ),
        stack: stack(),
        waiting: waiting()
    };
}

/** A row of a by-org or by-app list: a name, the document's words for a code, and "apps" after an org's name */
const spendName = (): Json =>
    across({ name: show('$row.name', {}, hide('$row.nameCodeCoded')), words: pick('$row', 'nameCode', NAME_WORDS()), grouped: say(`${SP}${t('m2.person.use.groupApps')}`, {}, hide('$row.notGrouped')) });

/** The panel's groups: one shows at a time, by the selection */
function panel(): Json {
    const roles = ROLE_WORDS();
    const heading = (path: string): Json => show(path, TITLE, { element: 'h2' });
    const list = (path: string, id: string, empty: string): Json => ({ component: 'list', key: 'id', fit: true, '<-items': path, _empty: empty, row: { component: 'text', '<-_text': '$row.name' }, ...(id !== '' && { '@id': id }) });
    return {
        use: panelGroup(
            {
                top: top(
                    t('m2.person.use.month'),
                    across({ spent: show(`${D}.spent`, TITLE, { element: 'h2' }), of: say(`${SP}${t('m2.person.use.of')}${SP}`, TITLE, hide(`${D}.noLimit`)), limit: show(`${D}.limitText`, TITLE, hide(`${D}.noLimit`)) }),
                    sentence({ resets: say(`${t('m2.person.use.resets')} `, SUB), date: show(`${D}.resetDate`, SUB), pace: sentence({ about: say(`${SP}· ${t('m2.person.use.about')} `, SUB), projected: show(`${D}.projected`, SUB), at: say(`${SP}${t('m2.person.use.atPace')}`, SUB) }, hide(`${D}.noPace`)) })
                ),
                noUseYet: say(t('m2.person.use.none'), SUB, hide(`${D}.hasSpend`)),
                byOrg: block(t('m2.person.use.byOrg'), { list: boxRows(`${D}.byOrg`, spendName()) }, `${D}.noByOrg`),
                byApp: block(t('m2.person.use.byApp'), { list: boxRows(`${D}.byApp`, spendName()) }, `${D}.noByApp`),
                pass: noteBox(
                    { words: sentence({ a: say(`${t('m2.person.use.passA')} `, NOTE('amber')), limit: show(`${D}.limitText`, NOTE('amber')), b: say(`${SP}${t('m2.person.use.passB')} `, NOTE('amber')), date: show(`${D}.passDate`, NOTE('amber')), c: say(`. ${t('m2.person.use.passC')}`, NOTE('amber')) }) },
                    'amber',
                    `${D}.noPassNote`
                ),
                spacer: SPACER,
                foot: foot({ buy: footButton('buy', t('m2.person.use.buy'), true, `${D}.noBuy`), setLimit: footButton('setLimit', t('m2.person.use.setLimit'), false, `${D}.noSetLimit`) })
            },
            `${D}.noUse`
        ),
        profile: panelGroup(
            {
                top: top(t('m2.person.profile.kicker'), heading(`${D}.title`), show(`${D}.email`, SUB)),
                mode: { component: 'selectField', _label: t('m2.person.profile.mode'), options: { system: { _label: t('m2.person.profile.system') }, light: { _label: t('m2.person.profile.light') }, dark: { _label: t('m2.person.profile.dark') } }, '<-value': `${D}.mode`, '@id': 'mode' },
                language: { component: 'selectField', _label: t('m2.person.profile.language'), options: { en: { _label: 'English' }, de: { _label: 'Deutsch' }, fr: { _label: 'Français' }, es: { _label: 'Español' } }, '<-value': `${D}.language`, '@id': 'language' },
                settings: section(t('m2.person.profile.settings'), {
                    actions: actions({ devices: action('devices', t('m2.person.profile.devices'), 'soft'), connections: action('connections', t('m2.person.profile.connections'), 'soft'), dataSettings: action('dataSettings', t('m2.person.profile.sharedData'), 'soft') })
                }),
                spacer: SPACER,
                foot: foot({ signOut: footButton('signOut', t('m2.person.profile.signOut'), false) })
            },
            `${D}.noProfile`
        ),
        org: panelGroup(
            {
                top: top(t('m2.person.org.kicker'), across({ name: heading(`${D}.title`), words: pick(D, 'titleCode', { ownApps: t('m2.person.board.ownApps') }, TITLE) }), across({ role: pick(D, 'role', roles, SUB) }, 0, hide(`${D}.noRole`))),
                apps: block(t('m2.person.org.apps'), { list: list(`${D}.orgApps`, 'orgApps', t('m2.person.org.noApps')) }),
                admin: actions({
                    openPeople: action('openPeople', t('m2.person.org.people'), 'soft', `${D}.noAdmin`),
                    openPlan: action('openPlan', t('m2.person.org.plan'), 'soft', `${D}.noAdmin`),
                    openSignIn: action('openSignIn', t('m2.person.org.signIn'), 'soft', `${D}.noAdmin`)
                }),
                spacer: SPACER,
                foot: foot({ openOrg: footButton('openOrg', t('m2.person.org.open'), true) })
            },
            `${D}.noOrg`
        ),
        share: panelGroup(
            {
                top: top(
                    t('m2.person.share.kicker'),
                    heading(`${D}.title`),
                    across({ by: show(`${D}.shareBy`, SUB), dot: say(DOT, SUB), when: show(`${D}.shareWhen`, SUB, hide(`${D}.shareWhenCodeCoded`)), whenWords: pick(D, 'shareWhenCode', WHEN_WORDS(), SUB) })
                ),
                preview: box({ fill: '#f4f1ea', radius: 12, padding: '10px', gap: 6 }, 'column', {
                    bar: box({ fill: '#3a6b35', radius: 4, padding: '0px' }, 'row', {}, { placement: { height: '16px' } }),
                    page: { ...box({ fill: '#ffffff', border: 1, edge: '#e3ded2', radius: 6, padding: '0px' }, 'row', {}), placement: { grow: 1 } }
                }, { placement: { height: '150px' } }),
                gives: block(t('m2.person.share.gives'), {
                    use: fact(t('m2.person.share.useApp'), pick(D, 'right', { use: t('m2.person.share.use'), view: t('m2.person.share.view'), remix: t('m2.person.share.remix') }, VALUE)),
                    instance: fact(t('m2.person.share.instance'), say(t('m2.person.share.onlyYou'), VALUE)),
                    data: fact(t('m2.person.share.data'), across({ stays: say(`${t('m2.person.share.stays')}${SP}`, VALUE), by: show(`${D}.shareByFirst`, VALUE), mark: say(t('m2.person.share.possessive'), VALUE) }))
                }),
                spacer: SPACER,
                foot: foot({ accept: footButton('accept', t('m2.person.share.accept'), true), reject: footButton('reject', t('m2.person.share.reject'), false) })
            },
            `${D}.noShare`
        ),
        invite: panelGroup(
            {
                top: top(t('m2.person.invite.kicker'), heading(`${D}.title`), across({ by: show(`${D}.inviteBy`, SUB), dot: say(DOT, SUB), expires: say(`${t('m2.person.invite.expires')}${SP}`, SUB), date: show(`${D}.inviteExpires`, SUB) })),
                gives: block(t('m2.person.invite.gives'), { role: fact(t('m2.person.invite.role'), pick(D, 'inviteRole', roles, VALUE)) }),
                spacer: SPACER,
                foot: foot({ join: footButton('join', t('m2.person.invite.join'), true), decline: footButton('decline', t('m2.person.invite.decline'), false) })
            },
            `${D}.noInvite`
        ),
        data: panelGroup(
            {
                top: top(t('m2.person.data.kicker'), say(t('m2.person.board.yourData'), TITLE, { element: 'h2' })),
                count: row(t('m2.person.data.instances'), `${D}.instances`),
                about: words(t('m2.person.data.about'), { muted: true }),
                spacer: SPACER,
                foot: foot({ openData: footButton('openData', t('m2.person.data.open'), true) })
            },
            `${D}.noData`
        ),
        signIn: panelGroup(
            {
                top: top(t('m2.person.signIn.kicker'), say(t('m2.person.board.signIn'), TITLE, { element: 'h2' })),
                providers: block(t('m2.person.signIn.providers'), { list: list(`${D}.providers`, '', t('m2.person.signIn.noProviders')) }),
                sessions: row(t('m2.person.signIn.sessions'), `${D}.sessions`),
                spacer: SPACER,
                foot: foot({ signInDevices: footButton('signInDevices', t('m2.person.profile.devices'), false) })
            },
            `${D}.noSignIn`
        ),
        newOrg: panelGroup(
            {
                top: top(t('m2.person.newOrg.kicker'), say(t('m2.person.newOrg.title'), TITLE, { element: 'h2' })),
                about: words(t('m2.person.newOrg.about'), { muted: true }),
                name: { component: 'textField', _label: t('m2.person.newOrg.name'), '<-value': `${D}.newOrgName`, '@id': 'newOrgName' },
                slug: { component: 'textField', _label: t('m2.person.newOrg.slug'), _placeholder: 'acme', '<-value': `${D}.newOrgSlug`, '@id': 'newOrgSlug' },
                spacer: SPACER,
                foot: foot({ makeOrg: footButton('makeOrg', t('m2.person.newOrg.make'), true), cancelOrg: footButton('cancelOrg', t('m2.person.newOrg.cancel'), false) })
            },
            `${D}.noNewOrg`
        )
    };
}

const page = personBoard({
    info: INFO,
    title: `Magnetic 2: ${t('m2.person.you.title')}`,
    cards: YOU_CARDS(),
    board: board(),
    size: { width: 816, height: 788 },
    panel: panel(),
    fields: fieldsOf(DEFAULTS),
    hearing: {
        'personCard.press': { name: 'pick', send: 'person' },
        'stackCard.press': { name: 'pick', from: 'row.id' },
        'waitCard.press': { name: 'pick', from: 'row.id' },
        'acceptCard.press': { name: 'answerYes', from: 'row.id' },
        'rejectCard.press': { name: 'answerNo', from: 'row.id' },
        'joinCard.press': { name: 'answerYes', from: 'row.id' },
        'declineCard.press': { name: 'answerNo', from: 'row.id' },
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
        'openData.press': { name: 'openData' },
        'newOrgName.change': { keep: `${D}.newOrgName` },
        'newOrgSlug.change': { keep: `${D}.newOrgSlug` },
        'makeOrg.press': { name: 'makeOrg' },
        'cancelOrg.press': { name: 'cancelOrg' }
    },
    sample: DEFAULTS
});

/**
 * You (S1) with Waiting for you (S13): the person's board. The person at the left; beside them, on a bus, their orgs
 * (an org's apps as chips), their own apps, Your data and Sign-in; their agent use of the last 14 days under them; and
 * what waits for them (shares and invites, amber, answered on the card or in the panel) in place of the agent use, the
 * apps and Sign-in. The panel shows their agent use this month (by org and by app, the pace against their limit) unless
 * a card is selected. The script loads the record from `/m2/api/person/you` and calls the endpoints Your apps uses
 */
export const YOU_PAGE: M2Page = {
    spec: page.spec,
    hearing: page.hearing,
    script: m2PageScript(
        INFO.name,
        String.raw`const one = (value) => (Array.isArray(value) ? value[0] : value);
// The record last written: a select raises change when the page writes its value, which is not the person choosing
let shown = {};
async function load() {
    const query = page.place.query || {};
    const record = await page.get('/m2/api/person/you?' + new URLSearchParams({ sel: query.sel || '', panel: query.panel || '' }));
    shown = record;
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
page.on('route', () => { load().catch((error) => console.error(error)); });
page.on('pick', (key) => page.select(String(one(key) || '')));
page.on('canvas', () => page.select(''));
page.on('answerYes', (id) => { answer(id, true).catch(() => undefined); });
page.on('answerNo', (id) => { answer(id, false).catch(() => undefined); });
page.on('buy', () => page.go('/settings/billing'));
page.on('setLimit', (orgId) => { if (orgId) page.go('/m2/orgs/' + encodeURIComponent(orgId) + '/plan'); });
page.on('mode', (mode) => { if (!mode || mode === shown.mode) return; page.post('/prefs', { mode }).then(() => location.reload(), () => undefined); });
page.on('language', (language) => { if (!language || language === shown.language) return; page.post('/prefs', { language }).then(() => location.reload(), () => undefined); });
page.on('leave', (url) => page.go(url));
page.on('signOut', () => { fetch('/signout', { method: 'POST' }).finally(() => location.assign('/signin')); });
page.on('openOrg', (orgId) => { if (orgId) page.go('/m2/orgs/' + encodeURIComponent(orgId)); });
page.on('openAdmin', (where) => {
    const orgId = page.known(page.data + '.orgId');
    if (orgId && orgId !== 'me') page.go('/m2/orgs/' + encodeURIComponent(orgId) + '/' + where);
});
// New org (the rail's + New org): POST /orgs as /settings/orgs does, then the new org's board
page.on('makeOrg', async () => {
    const name = String(page.known(page.data + '.newOrgName') || '').trim();
    const slug = String(page.known(page.data + '.newOrgSlug') || '').trim();
    const org = await page.post('/orgs', { name, slug }).catch(() => undefined);
    if (org && org.id) page.go('/m2/orgs/' + encodeURIComponent(org.id));
});
page.on('cancelOrg', () => page.query('panel', ''));
page.on('openApp', (key) => {
    const orgId = page.known(page.data + '.orgId') || 'me';
    const appId = one(key);
    if (appId) page.go('/m2/orgs/' + encodeURIComponent(orgId) + '/apps/' + encodeURIComponent(appId));
});
page.on('openData', () => page.go('/m2/data'));
`
    )
};
