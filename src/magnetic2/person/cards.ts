import type { CardTemplateOptions } from '../board/cards.js';
import { cardCodes } from '../board/cards.js';
import { ORG_ROLES } from '../../orgs/Orgs.js';
import { t } from './ui.js';

/**
 * The cards of the person's boards (You S1 with S13, Your data S10). The server sends data only: names, counts, a
 * role or a kind as codes. Every word on a card (a branch's heading, "Your own apps", "Shared by", "3 apps") is the
 * document's, chosen by those codes, so an admin edits and translates them from /admin/pages
 */

/** The fixed titles a card or the panel shows by code */
export const TITLE_WORDS = (): Record<string, string> => ({
    orgs: t('m2.person.board.orgs'),
    ownApps: t('m2.person.board.ownApps'),
    waiting: t('m2.person.board.waiting'),
    yourData: t('m2.person.board.yourData'),
    dataNote: t('m2.person.board.dataNote'),
    signIn: t('m2.person.board.signIn'),
    use: t('m2.person.board.use'),
    personas: t('m2.person.board.personas'),
    yourInstance: t('m2.person.board.yourInstance')
});
export const TITLE_CODES = Object.keys(TITLE_WORDS());

/** Names the server does not have, by code: an app's own space, spend outside every org, an app no longer reached */
export const NAME_WORDS = (): Record<string, string> => ({
    ownApps: t('m2.person.board.ownApps'),
    elsewhere: t('m2.person.board.elsewhere'),
    otherApp: t('m2.person.board.otherApp'),
    formerMember: t('m2.person.plan.formerMember'),
    allApps: t('m2.person.people.allApps'),
    noApps: t('m2.person.people.noApps')
});
export const NAME_CODES = Object.keys(NAME_WORDS());

const ROLE_LEADS = (): Record<string, string> => Object.fromEntries(ORG_ROLES.map((role) => [role, t(`m2.person.role.${role}`)]));

const UNITS = (): NonNullable<CardTemplateOptions['units']> => ({
    app: { one: t('m2.person.unit.app.one'), many: t('m2.person.unit.app.many') },
    org: { one: t('m2.person.unit.org.one'), many: t('m2.person.unit.org.many') },
    instance: { one: t('m2.person.unit.instance.one'), many: t('m2.person.unit.instance.many') },
    persona: { one: t('m2.person.unit.persona.one'), many: t('m2.person.unit.persona.many') },
    device: { one: t('m2.person.unit.device.one'), many: t('m2.person.unit.device.many') },
    waiting: { one: t('m2.person.unit.waiting.one'), many: t('m2.person.unit.waiting.many') }
});

/** You's cards: its types, titles, leads (a role, "Shared by", "Invited by"), units and a waiting card's answers */
export const YOU_CARDS = (): CardTemplateOptions => ({
    types: {
        person: t('m2.person.type.person'),
        group: t('m2.person.type.group'),
        org: t('m2.person.type.org'),
        data: t('m2.person.type.data'),
        signIn: t('m2.person.type.signIn'),
        share: t('m2.person.type.share'),
        invite: t('m2.person.type.invite')
    },
    titles: TITLE_WORDS(),
    leads: { ...ROLE_LEADS(), sharedBy: t('m2.person.lead.sharedBy'), invitedBy: t('m2.person.lead.invitedBy') },
    units: UNITS(),
    answers: { share: { yes: t('m2.person.share.accept'), no: t('m2.person.share.reject') }, invite: { yes: t('m2.person.invite.join'), no: t('m2.person.invite.decline') } }
});

/** Your data's cards */
export const DATA_CARDS = (): CardTemplateOptions => ({
    types: { root: t('m2.person.type.data'), group: t('m2.person.type.group'), app: t('m2.person.type.app'), instance: t('m2.person.type.instance'), persona: t('m2.person.type.persona') },
    titles: TITLE_WORDS(),
    leads: { ownApps: t('m2.person.board.ownApps') },
    units: UNITS()
});

/** The codes of each board's cards, for `cardRecord` */
export const YOU_CODES = cardCodes(YOU_CARDS());
export const DATA_CODES = cardCodes(DATA_CARDS());

/** When something happened, by code (a date when none fits) */
export const WHEN_WORDS = (): Record<string, string> => ({
    today: t('m2.person.when.today'),
    yesterday: t('m2.person.when.yesterday'),
    thisWeek: t('m2.person.when.thisWeek'),
    lastWeek: t('m2.person.when.lastWeek'),
    empty: t('m2.person.when.empty')
});
export const WHEN_CODES = Object.keys(WHEN_WORDS());
/** The kinds of a card of the stack beside the person on You (S1) */
export const STACK_KINDS = ['org', 'own', 'data', 'signIn'] as const;
/** The kinds of a waiting card (S13) */
export const WAIT_KINDS = ['share', 'invite'] as const;
/** The titles of a stack card the document words, by code */
export const STACK_TITLES = (): Record<string, string> => ({ ownApps: t('m2.person.board.ownApps'), yourData: t('m2.person.board.yourData'), signIn: t('m2.person.board.signIn') });
export const STACK_TITLE_CODES = Object.keys(STACK_TITLES());

/** The avatar tones of a table of people, in turn (S8) */
export const AVATAR_TONES = ['#2e2a4f', '#17302d', '#3a2f17', '#1d2a44', '#33202c', '#232a20'] as const;
/** The tones' codes, as a row carries them */
export const TONE_CODES = AVATAR_TONES.map((_, index) => `t${index}`);
/** The width of People's use meter (each half of its plan card's 714 px, 24 px apart) */
export const PEOPLE_METER = 345;
/** The width of Plan's budget meter (its 368 px card, 18 px in) and of a person's use bar (752 px less name and amount) */
export const PLAN_METER = 330;
export const PERSON_BAR = 474;
/** What SAML and SCIM are at an org, as codes the document words */
export const SAML_STATES = ['none', 'disabled', 'enabled'] as const;
export const SCIM_STATES = ['disabled', 'enabled'] as const;
