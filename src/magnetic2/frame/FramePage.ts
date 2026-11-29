import { LOGO_SVG } from '../../http/logo.js';
import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { PageSpec } from '../../pages/PageSpec.js';
import { ORG_ROLES } from '../../orgs/Orgs.js';
import { field, MID, narrow, wide, FLAT_PANELS, SIDE_STRIP } from '../board/pages.js';
import { choice } from '../board/words.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import { M2_FRAME } from '../urls.js';

type Json = Record<string, unknown>;

/** The frame's record */
export const F = '$.data.frame';

/**
 * The levels with an agent box, each with its own placeholder (the artboards': "Ask the agent: add a screen" on an app);
 * the agent box has one composer per level and `F.askNot_<code>` shows the level's (`choiceFlags('ask', …)`)
 */
export const ASK_LEVELS = ['you', 'yourData', 'org', 'newApp', 'data', 'app', 'screen', 'turn', 'theme', 'logic', 'locale'] as const;

/** What the frame's script hears (src/magnetic2/client.ts, `FRAME`) */
export const FRAME_HEARING: Hearing = {
    ...railHearing('rail'),
    ...railHearing('menu'),
    'railToggle.press': { name: 'railOpen' },
    'railCollapse.press': { name: 'railCollapse' },
    'menuDrawer.close': { name: 'railClose' },
    'crumbYou.press': { name: 'crumbYou' },
    'crumbData.press': { name: 'crumbData' },
    'crumbOrg.press': { name: 'crumbOrg' },
    'crumbOwn.press': { name: 'crumbOrg' },
    'crumbApp.press': { name: 'crumbApp' },
    'crumbParts.press': { name: 'crumbOrg' },
    ...crumbHearing('p'),
    'pCrumbYouOrg.press': { name: 'crumbYou' },
    'find.search': { name: 'find' },
    'phoneFind.press': { name: 'findToggle' },
    'phoneFindBox.search': { name: 'find' },
    'back.press': { name: 'back' },
    'phonePublish.press': { name: 'publish' },
    'newApp.press': { name: 'newApp' },
    'preview.press': { name: 'preview' },
    'publish.press': { name: 'publish' },
    'addLanguage.press': { name: 'addLanguage' },
    'newDataset.press': { name: 'newDataset' },
    ...Object.fromEntries(ASK_LEVELS.flatMap((code) => [[`ask_${code}.send`, { name: 'send' }], [`ask_${code}.stop`, { name: 'stop' }]])),
    'threadOpen.press': { name: 'threadOpen' },
    'threadClose.press': { name: 'threadClose' },
    'notice.close': { name: 'dismiss' }
};

/** What the phone's copy of the breadcrumb raises, its ids prefixed */
function crumbHearing(prefix: string): Hearing {
    return {
        [`${prefix}CrumbYou.press`]: { name: 'crumbYou' },
        [`${prefix}CrumbData.press`]: { name: 'crumbData' },
        [`${prefix}CrumbOrg.press`]: { name: 'crumbOrg' },
        [`${prefix}CrumbOwn.press`]: { name: 'crumbOrg' },
        [`${prefix}CrumbApp.press`]: { name: 'crumbApp' },
        [`${prefix}CrumbParts.press`]: { name: 'crumbOrg' }
    };
}

/** What a rail's entries raise, by the prefix of their ids: the rail beside the board, or its copy in the phone's menu. An org's entries carry its id */
function railHearing(prefix: string): Hearing {
    return {
        [`${prefix}Me.press`]: { name: 'me' },
        [`${prefix}Org.press`]: { name: 'org', from: 'row.id' },
        [`${prefix}OpenOrg.press`]: { name: 'openOrg' },
        [`${prefix}Board.press`]: { name: 'openOrg' },
        [`${prefix}People.press`]: { name: 'people' },
        [`${prefix}Plan.press`]: { name: 'plan' },
        [`${prefix}SignIn.press`]: { name: 'signIn' },
        [`${prefix}NewOrg.press`]: { name: 'newOrg' }
    };
}

/** The node keys the frame's script and server need wherever an admin moves them: the board area */
export const FRAME_KEYS = { board: 'board' } as const;

/** Magnetic's logo, as a page with no network for images shows it */
const LOGO = `data:image/svg+xml;base64,${Buffer.from(LOGO_SVG).toString('base64')}`;

const ROLE_WORDS = Object.fromEntries(ORG_ROLES.map((role) => [role, m2En(`m2.frame.role.${role}`)]));

/** The last crumb's fixed words, by the level's code (`F.level`); the levels that end in a name show `F.names.level` */
const LEVEL_WORDS: Readonly<Record<string, string>> = {
    yourData: m2En('m2.frame.crumb.yourData'),
    newApp: m2En('m2.frame.crumb.newApp'),
    people: m2En('m2.frame.crumb.people'),
    plan: m2En('m2.frame.crumb.plan'),
    signIn: m2En('m2.frame.crumb.signIn'),
    appSettings: m2En('m2.frame.crumb.settings'),
    turn: m2En('m2.frame.crumb.turn'),
    data: m2En('m2.frame.crumb.data'),
    locale: m2En('m2.frame.crumb.locale')
};
/** The codes of the last crumb's fixed words (`choiceFlags('level', …)`) */
export const FRAME_LEVEL_CODES: readonly string[] = Object.keys(LEVEL_WORDS);

const t = m2En;

/**
 * Below this width (and on a phone) the rail is not beside the board: the top bar's menu button opens it in the drawer,
 * so the board keeps room beside its right panel. At or above it the same button hides the rail and shows it again
 */
const RAIL_BELOW = '1100px';
/** `wide` at the rail's width: `below` under `RAIL_BELOW` (and on a phone), `above` from it; `below` must be the smaller */
const railWide = (below: string, above: string): string => `clamp(${below}, (100vw - ${RAIL_BELOW}) * 1000, ${above})`;
/** The rail's width where it stands beside the board, 0px where it does not */
const RAIL_WIDTH = railWide('0px', '240px');
/** The agent's thread: its height, and the room under the board it takes with the agent box under it (100px from the foot, 12px apart) */
const THREAD_HEIGHT = 'min(320px, 40vh)';
const THREAD_ROOM = 'min(432px, calc(40vh + 112px))';
/**
 * How far the agent box and its thread keep from the board's right edge: 32px past the page's right panel, which is
 * 384px above `MID` and 320px below it (`SIDE_WIDTH`), or past its 44px strip while it is shut; 12px on a phone
 */
const besidePanel = (shut: boolean): string => wide('12px', shut ? `calc(${SIDE_STRIP} + 32px)` : `clamp(352px, (100vw - ${MID}) * 1000, 416px)`);
/** Where the agent box sits (56px, 32px in from the board's side and foot), beside the right panel open or shut */
export const agentAt = (shut: boolean): Json => ({ x: wide('12px', '32px'), right: besidePanel(shut), bottom: wide('24px', '32px'), height: narrow('58px', '56px'), z: 2 });
/** Where the agent's thread sits, above the agent box */
export const threadAt = (shut: boolean): Json => ({ x: wide('12px', '32px'), right: besidePanel(shut), bottom: '100px', height: THREAD_HEIGHT, z: 2 });
const hidden = (name: string): Json => ({ 'own:hidden': `${F}.${name}` });

/**
 * The frame's edges, as the artboards draw them: 1px lines of the edge colour, `color.neutral.soft` set as the
 * divider's own border colour, so nothing inside a frame part takes it
 */
const EDGE: Json = { color: { border: { base: '{color.neutral.soft}' } } };
const edge = (orientation: 'horizontal' | 'vertical', placement: Json, extra: Json = {}): Json => ({ component: 'divider', orientation, theme: EDGE, placement, ...extra });

/** The selected rail entry: the accent's soft fill, the body's words, no mark */
const SELECTED: Json = { fill: '{color.accent.soft}', color: '{color.text.base}', mark: '0px' };
/** An org's page in the rail: 7px by 10px, 24px in, 13px muted words */
const SUB_ITEM: Json = { menuitem: { height: '0px', padding: { block: '7px', start: '24px', end: '10px' }, size: '13px', color: '{color.text.muted}', selected: SELECTED } };
/** A row of the rail: 8px by 10px */
const ROW_ITEM: Json = { menuitem: { height: '0px', padding: { block: '8px', start: '10px', end: '10px' }, selected: SELECTED } };
const subItem = (id: string, words: string, selected: string, extra: Json = {}): Json => ({ component: 'menuItem', _label: words, '<-selected': selected, theme: SUB_ITEM, '@id': id, ...extra });

/** A breadcrumb's link: the muted words of a level above */
const crumbLink = (id: string, extra: Json): Json => ({ component: 'link', plain: true, tone: 'neutral', theme: { color: { neutral: { base: '{color.text.muted}' } } }, '@id': id, ...extra });
/**
 * The breadcrumb's last crumb, the level shown: the body's colour, 14px 600. It grows, so it alone takes the squeeze
 * when the bar is short, on one line with an ellipsis; the crumbs above keep their words
 */
const LAST: Json = { textRole: 'label', truncate: 1, placement: { grow: 1 }, theme: { text: { label: { size: '14px' } } } };
const SEP: Json = { component: 'text', muted: true, _text: '›' };

/** A level's action: 36px, 16px in, 600 13px */
const ACTION: Json = { button: { padding: { inline: '16px' }, font: { size: '13px', weight: '600' } } };
/** An outlined action: 14px in, 500 13px, the controls' border and the body's words */
const ACTION_OUTLINE: Json = { button: { padding: { inline: '14px' }, font: { size: '13px', weight: '500' } }, color: { neutral: { base: '{color.text.base}' } } };

/** A square button of the phone's top bar: 40px, 10px corners, on the raised surface, its icon 18px */
const PHONE_SQUARE: Json = { color: { neutral: { base: '{color.surface.raised}', on: '{color.text.base}' } }, radius: { md: '10px' }, size: { control: { md: '40px' }, icon: { sm: '18px', md: '18px' } }, button: { padding: { inline: '0px' } } };

/**
 * The breadcrumb's crumbs: every crumb with its words and separators, the flags (`F.c*`) pick the level's. `prefix` is
 * '' for the top bar's and `p` for the phone's, which starts with You at an org's levels and is 13px
 */
function crumbNodes(prefix: string): Json {
    const id = (name: string): string => (prefix === '' ? `crumb${name}` : `${prefix}Crumb${name}`);
    const last: Json = prefix === '' ? LAST : { ...LAST, theme: { text: { label: { size: '13px' } } } };
    const link = (name: string, extra: Json): Json => crumbLink(id(name), prefix === '' ? extra : { ...extra, theme: { color: { neutral: { base: '{color.text.muted}' } }, text: { body: { size: '13px' } } } });
    return {
        ...(prefix === '' ? {} : { youOrg: link('YouOrg', { _text: t('m2.frame.crumb.you'), ...hidden('cYouPhone') }), sepYou: { ...SEP, ...hidden('cYouPhone') } }),
        you: link('You', { _text: t('m2.frame.crumb.you'), ...hidden('cYouLink') }),
        youLast: { component: 'text', ...last, _text: t('m2.frame.crumb.you'), ...hidden('cYouLast') },
        sepData: { ...SEP, ...hidden('cSepData') },
        yourData: link('Data', { _text: t('m2.frame.crumb.yourData'), ...hidden('cDataLink') }),
        org: link('Org', { '<-_text': `${F}.names.org`, ...hidden('cOrgLink') }),
        own: link('Own', { _text: t('m2.frame.ownSpace'), ...hidden('cOwnLink') }),
        orgLast: { component: 'text', ...last, '<-_text': `${F}.names.org`, ...hidden('cOrgLast') },
        ownLast: { component: 'text', ...last, _text: t('m2.frame.ownSpace'), ...hidden('cOwnLast') },
        sepApp: { ...SEP, ...hidden('cSepApp') },
        app: link('App', { '<-_text': `${F}.names.app`, ...hidden('cAppLink') }),
        appLast: { component: 'text', ...last, '<-_text': `${F}.names.app`, ...hidden('cAppLast') },
        sepParts: { ...SEP, ...hidden('cSepParts') },
        parts: link('Parts', { _text: t('m2.frame.crumb.parts'), ...hidden('cParts') }),
        sepLevel: { ...SEP, ...hidden('cSepLevel') },
        levelName: { component: 'text', ...last, '<-_text': `${F}.names.level`, ...hidden('cLevelName') },
        levelWords: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'none', align: 'center' },
            placement: { grow: 1 },
            ...hidden('cLevelWords'),
            children: Object.fromEntries(Object.entries(LEVEL_WORDS).map(([code, words]) => [`level_${code}`, { component: 'text', ...last, _text: words, ...hidden(`levelNot_${code}`) }]))
        }
    };
}

/** The top bar (56px, 24px in): the logo and the wordmark (196px), the breadcrumb, Find (260 by 36) and the level's actions. On a phone the breadcrumb is a second row */
function topBar(): Json {
    return {
        brand: {
            component: 'panel',
            padding: 'none',
            theme: { space: { gap: { md: '10px' } } },
            placement: { x: wide('-1000px', '24px'), y: '0px', width: '196px', height: '56px' },
            layout: { type: 'row', gap: 'md', align: 'center' },
            children: {
                logo: { component: 'image', src: LOGO, decorative: true, ratio: '1:1', fit: 'contain', placement: { height: '28px' } },
                name: { component: 'text', textRole: 'heading', _text: t('m2.frame.title'), theme: { text: { heading: { size: '17px' } } } },
                gap: { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'row', gap: 'none' }, children: {} },
                // Hides the rail and shows it again; below `RAIL_BELOW` it opens the rail in the drawer
                railCollapse: { component: 'button', variant: 'ghost', tone: 'neutral', size: 'sm', icon: 'layout-sidebar', iconPosition: 'only', _title: t('m2.frame.railToggle'), theme: { color: { neutral: { base: '{color.text.muted}' } } }, '@id': 'railCollapse' }
            }
        },
        // On a phone (artboard Phone) the top row is the logo and the level's name (20px), then search and the profile button
        phoneBrand: {
            component: 'panel',
            padding: 'none',
            theme: { space: { gap: { md: '10px' } } },
            placement: { x: narrow('16px', '-1000px'), y: '14px', width: narrow('calc(100vw - 132px)', '0px'), height: '40px' },
            layout: { type: 'row', gap: 'md', align: 'center', wrap: false },
            ...hidden('atScreen'),
            children: {
                logo: { component: 'image', src: LOGO, decorative: true, ratio: '1:1', fit: 'contain', placement: { height: '28px' } },
                name: { component: 'text', textRole: 'heading', '<-_text': `${F}.title`, truncate: 1, theme: { text: { heading: { size: '20px' } } } }
            }
        },
        // Search on a phone: 40px, 10px corners, on the raised surface; it opens Find over the breadcrumb's row
        phoneFind: { component: 'button', variant: 'solid', tone: 'neutral', icon: 'search', iconPosition: 'only', _title: t('m2.frame.search'), theme: PHONE_SQUARE, placement: { x: narrow('calc(100vw - 106px)', '-200px'), y: '14px', width: '40px', height: '40px', z: 4 }, '@id': 'phoneFind', ...hidden('atScreen') },
        phoneFindBox: { component: 'searchBox', _label: t('m2.frame.find'), _placeholder: t('m2.frame.findPlaceholder'), theme: { color: { surface: { base: '{color.surface.overlay}' } } }, placement: { x: narrow('16px', '-2000px'), y: '56px', width: narrow('calc(100vw - 32px)', '0px'), height: '32px', z: 5 }, '@id': 'phoneFindBox', ...hidden('findShut') },
        // The breadcrumb and the level's actions share the bar right of the brand: the actions keep their width, the breadcrumb takes the rest
        bar: {
            component: 'panel',
            padding: 'none',
            theme: { space: { gap: { lg: '20px' } } },
            placement: { x: wide('-2000px', '240px'), y: '0px', width: wide('0px', 'calc(100vw - 264px)'), height: '56px' },
            layout: { type: 'row', gap: 'lg', align: 'center', wrap: false },
            children: {
                crumbs: {
                    component: 'panel',
                    padding: 'none',
                    landmark: 'navigation',
                    _label: t('m2.frame.where'),
                    placement: { grow: 1 },
                    layout: { type: 'row', gap: 'md', align: 'center', wrap: false },
                    children: crumbNodes('')
                },
                // The actions sit in the bar itself: a panel here would be a size container, as wide as nothing
                find: { component: 'searchBox', _label: t('m2.frame.find'), _placeholder: t('m2.frame.findPlaceholder'), theme: { color: { surface: { base: '{color.surface.overlay}' } }, control: { width: { max: railWide('200px', '260px') } } }, '@id': 'find' },
                preview: { component: 'button', variant: 'outline', tone: 'neutral', _title: t('m2.frame.preview'), theme: ACTION_OUTLINE, '@id': 'preview', ...hidden('noPreview') },
                newApp: { component: 'button', variant: 'solid', _title: t('m2.frame.newApp'), theme: ACTION, '@id': 'newApp', ...hidden('noNewApp') },
                publish: { component: 'button', variant: 'solid', _title: t('m2.frame.publish'), theme: ACTION, '@id': 'publish', ...hidden('noPublish') },
                addLanguage: { component: 'button', variant: 'outline', tone: 'neutral', _title: t('m2.frame.addLanguage'), theme: ACTION_OUTLINE, '@id': 'addLanguage', ...hidden('noAddLanguage') },
                newDataset: { component: 'button', variant: 'solid', _title: t('m2.frame.newDataset'), theme: ACTION, '@id': 'newDataset', ...hidden('noNewDataset') }
            }
        },
        // The phone's breadcrumb, the second row: 13px, 6px apart, from You at an org's levels too
        phoneCrumbs: {
            component: 'panel',
            padding: 'none',
            landmark: 'navigation',
            _label: t('m2.frame.where'),
            theme: { space: { gap: { md: '6px' } }, text: { body: { size: '13px' } } },
            placement: { x: narrow('16px', '-2000px'), y: '64px', width: narrow('calc(100vw - 32px)', '0px'), height: '18px' },
            layout: { type: 'row', gap: 'md', align: 'center', wrap: false },
            ...hidden('atScreen'),
            children: crumbNodes('p')
        },
        // A screen on a phone (artboard Phone2): back to the app, the org and the app over the screen's name, and Publish
        screenBar: {
            component: 'panel',
            padding: 'none',
            theme: { space: { gap: { md: '12px' } } },
            placement: { x: narrow('16px', '-2000px'), y: '12px', width: narrow('calc(100vw - 32px)', '0px'), height: '40px' },
            layout: { type: 'row', gap: 'md', align: 'center', wrap: false },
            ...hidden('noScreenBar'),
            children: {
                back: { component: 'button', variant: 'solid', tone: 'neutral', icon: 'chevron-left', iconPosition: 'only', _title: t('m2.frame.back'), theme: PHONE_SQUARE, placement: { height: '40px' }, '@id': 'back' },
                where: {
                    component: 'panel',
                    padding: 'none',
                    placement: { grow: 1 },
                    layout: { type: 'column', gap: 'none' },
                    children: {
                        above: {
                            component: 'panel',
                            padding: 'none',
                            theme: { space: { gap: { sm: '4px' } } },
                            layout: { type: 'row', gap: 'sm', align: 'center', wrap: false },
                            children: {
                                org: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${F}.names.org`, ...hidden('cOrgLink') },
                                own: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.frame.ownSpace'), ...hidden('cOwnLink') },
                                sep: { component: 'text', textRole: 'caption', muted: true, _text: '›' },
                                app: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${F}.names.app`, truncate: 1 }
                            }
                        },
                        name: { component: 'text', textRole: 'label', '<-_text': `${F}.names.level`, truncate: 1, theme: { text: { label: { size: '15px' } } } }
                    }
                },
                publish: { component: 'button', variant: 'solid', _title: t('m2.frame.publish'), theme: { radius: { md: '10px' }, size: { control: { md: '40px' } }, button: { padding: { inline: '14px' }, font: { size: '14px', weight: '600' } } }, '@id': 'phonePublish' }
            }
        },
        topEdge: edge('horizontal', { x: '0px', y: narrow('92px', '55px'), right: '0px', height: '1px' })
    };
}

/** The boards' lavender, of the person's initials and the agent box's chip: no semantic token has it, so it is the one literal colour of the frame */
const LAVENDER = { fill: '#2e2a4f', on: '#d4ceff' } as const;
/** The person's initials on the boards' lavender: 28px */
/** The phone's profile button: 40px round, 600 14px initials on the boards' lavender */
const PROFILE_BUTTON: Json = { color: { accent: { base: LAVENDER.fill, on: LAVENDER.on } }, radius: { md: '20px' }, button: { padding: { inline: '0px' }, font: { size: '14px', weight: '600' } } };
const AVATAR: Json = { color: { surface: { sunken: LAVENDER.fill }, text: { base: LAVENDER.on } }, size: { control: { sm: '28px', md: '28px' } } };
/** The meter's figures: the label's size in the regular weight */
const METER_WORDS: Json = { text: { label: { weight: '400' } } };
/** The meter's amber, a literal beside the lavender: the theme's warning is the amber of words (#f2d58a) */
const METER_FILL = '#f2c14e';

/**
 * The rail (240px, 20px by 12px, 4px apart): the person, the orgs with their role, the open org's pages (its board,
 * and for an owner or admin its people, plan and sign-in), a new org, and agent use at the foot
 */
function rail(prefix: string, outer: Json): Json {
    return {
        component: 'panel',
        padding: 'md',
        theme: { panel: { padding: '20px 12px' }, space: { gap: { sm: '4px' } } },
        layout: { type: 'column', gap: 'sm' },
        ...outer,
        children: {
            me: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'adhoc' },
                placement: { height: '50px' },
                children: {
                    row: {
                        component: 'menuItem',
                        _label: ' ',
                        '<-selected': `${F}.atPerson`,
                        theme: { menuitem: { ...(ROW_ITEM['menuitem'] as Json), height: '50px', padding: { block: '8px', start: '48px', end: '10px' } } },
                        placement: { x: '0px', y: '0px', right: '0px', height: '50px' },
                        '@id': `${prefix}Me`
                    },
                    avatar: { component: 'avatar', size: 'sm', '<-_name': `${F}.person.mark`, '<-src': `${F}.person.picture`, theme: AVATAR, placement: { x: '10px', y: '11px', width: '28px', height: '28px', z: 1 } },
                    name: { component: 'text', textRole: 'label', '<-_text': `${F}.person.name`, theme: { text: { label: { weight: '700', leading: '1.31' } } }, placement: { x: '48px', y: '8px', z: 1 } },
                    profile: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.frame.yourProfile'), theme: { text: { caption: { leading: '1.42' } } }, placement: { x: '48px', y: '25px', z: 1 } }
                }
            },
            heading: {
                component: 'panel',
                padding: 'md',
                theme: { panel: { padding: '16px 10px 6px' } },
                layout: { type: 'column', gap: 'none' },
                children: { words: { component: 'text', textRole: 'caption', caps: true, _text: t('m2.frame.orgs'), theme: { text: { caption: { size: '11px', leading: '1.28' } }, caps: { tracking: '0.88px' }, color: { text: { muted: '{color.border.strong}' } } }, muted: true } }
            },
            // The open org with its pages, then the others, one 37px row each (a list's rows are one height)
            open: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                ...hidden('noOpen'),
                children: {
                    head: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'adhoc' },
                    placement: { height: '37px' },
                    children: {
                        name: { component: 'menuItem', '<-_label': `${F}.open.name`, theme: { ...ROW_ITEM, text: { body: { weight: '600' } } }, placement: { x: '0px', y: '0px', right: '0px', height: '37px' }, '@id': `${prefix}OpenOrg` },
                        role: { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'none', align: 'center' }, placement: { right: '10px', y: '10px', z: 1 }, children: Object.fromEntries(Object.entries(ROLE_WORDS).map(([code, word]) => [`role_${code}`, { component: 'text', textRole: 'caption', muted: true, _text: word, ...hidden(`open.roleNot_${code}`) }])) }
                    }
                },
                    board: subItem(`${prefix}Board`, t('m2.frame.board'), `${F}.open.onBoard`),
                    people: subItem(`${prefix}People`, t('m2.frame.people'), `${F}.open.onPeople`, { ...hidden('open.notAdmin'), '<-shortcut': `${F}.open.people` }),
                    plan: subItem(`${prefix}Plan`, t('m2.frame.plan'), `${F}.open.onPlan`, hidden('open.notAdmin')),
                    signIn: subItem(`${prefix}SignIn`, t('m2.frame.signIn'), `${F}.open.onSignIn`, hidden('open.notAdmin'))
                }
            },
            orgs: {
                component: 'list',
                key: 'id',
                fit: true,
                theme: { recordlist: { row: '41px' } },
                '<-items': `${F}.orgs`,
                ...hidden('noOrgs'),
                row: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'adhoc' },
                    children: {
                        name: { component: 'menuItem', '<-_label': '$row.name', theme: { ...ROW_ITEM, text: { body: { weight: '600' } } }, placement: { x: '0px', y: '0px', right: '0px', height: '37px' }, '@id': `${prefix}Org` },
                        role: { ...choice('$row', 'role', ROLE_WORDS, { textRole: 'caption', muted: true }), placement: { right: '10px', y: '10px', z: 1 } }
                    }
                }
            },
            newOrg: { component: 'menuItem', _label: t('m2.frame.newOrg'), theme: { menuitem: { ...(ROW_ITEM['menuitem'] as Json), color: '{color.text.muted}' } }, '@id': `${prefix}NewOrg` },
            rest: { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none' }, children: {} },
            use: {
                component: 'card',
                padding: 'md',
                elevation: 'flat',
                theme: { card: { padding: '14px', radius: '12px' }, space: { gap: { md: '8px' } } },
                layout: { type: 'column', gap: 'md' },
                ...hidden('noMeter'),
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            label: { component: 'text', textRole: 'label', _text: t('m2.frame.agentUse'), theme: { text: { label: { weight: '700' } } }, placement: { grow: 1 } },
                            spent: { component: 'text', textRole: 'label', muted: true, '<-_text': `${F}.meter.spent`, theme: METER_WORDS },
                            of: { component: 'text', textRole: 'label', muted: true, _text: '/', theme: METER_WORDS },
                            limit: { component: 'text', textRole: 'label', muted: true, '<-_text': `${F}.meter.limit`, theme: METER_WORDS }
                        }
                    },
                    meter: {
                        component: 'meter',
                        _label: t('m2.frame.agentUse'),
                        '<-value': `${F}.meter.value`,
                        '<-max': `${F}.meter.max`,
                        theme: { meter: { gap: '0px', height: '6px', good: METER_FILL, warning: METER_FILL, track: '{color.border.base}' }, text: { caption: { size: '0px' } } }
                    },
                    resets: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        ...hidden('noResets'),
                        children: {
                            words: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.frame.resetsOn') },
                            date: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${F}.meter.resets` }
                        }
                    }
                }
            },
            noLimit: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.frame.noLimit'), ...hidden('noLimit') }
        }
    };
}

/**
 * Where the boards are, under the top bar: room for the rail where it stands beside the board (none while it is hidden,
 * below `RAIL_BELOW` and on a phone), then the board, an embedded site page the frame's script serves by name, with
 * the agent box and its thread over its foot. While the thread is open the board ends above it, so it hides nothing
 */
function boardArea(): Json {
    return {
        component: 'panel',
        padding: 'none',
        placement: { x: '0px', y: narrow('93px', '56px'), right: '0px', bottom: '0px' },
        layout: { type: 'row', gap: 'none', align: 'stretch', wrap: false },
        children: {
            railRoom: { component: 'panel', padding: 'md', theme: { panel: { padding: `0px 0px 0px ${RAIL_WIDTH}` } }, layout: { type: 'column', gap: 'none' }, children: {}, ...hidden('railShut') },
            main: {
                component: 'panel',
                padding: 'none',
                placement: { grow: 1, height: '100%' },
                layout: { type: 'adhoc' },
                children: {
                    boards: {
                        component: 'panel',
                        padding: 'none',
                        placement: { x: '0px', y: '0px', right: '0px', bottom: '0px' },
                        layout: { type: 'column', gap: 'none' },
                        children: {
                            // While a page loads the embed shows nothing: no label in its middle
                            [FRAME_KEYS.board]: { component: 'embeddedApp', live: true, fill: true, _label: t('m2.frame.board.label'), '<-app': `${F}.page`, theme: { embed: { border: 'transparent', radius: '0px', fill: '{color.surface.sunken}', label: 'transparent' } }, placement: { grow: 1 } },
                            threadRoom: { component: 'panel', padding: 'md', theme: { panel: { padding: `${THREAD_ROOM} 0px 0px` } }, layout: { type: 'column', gap: 'none' }, children: {}, ...hidden('noThread') }
                        }
                    },
                    thread: thread(),
                    agent: agentBox()
                }
            }
        }
    };
}

/** The agent box's chip: on the boards' lavender, 12px 600, 10px in (11px, 8px in on a phone) */
const CHIP: Json = { color: { neutral: { soft: LAVENDER.fill, base: LAVENDER.on } }, text: { label: { size: wide('11px', '12px'), weight: '600' } }, space: { inset: { md: wide('8px', '10px') } }, chip: { max: railWide('120px', '240px') } };

/** The agent box's ask at one level: the level's placeholder, and a send button of 40px (44px on a phone) with the 18px arrow */
function ask(code: (typeof ASK_LEVELS)[number]): Json {
    return {
        component: 'composer',
        attach: false,
        sendIcon: 'arrow-right',
        _label: t('m2.frame.askAgent'),
        _placeholder: t(`m2.frame.ask.${code}`),
        '<-value': `${F}.ask`,
        '<-streaming': `${F}.streaming`,
        '<-disabled': `${F}.askOff`,
        placement: { grow: 1 },
        theme: {
            composer: { border: 'transparent', fill: 'transparent', padding: '0px', radius: '0px' },
            // The send button keeps the accent while the ask is empty, as the artboards draw it
            color: { surface: { sunken: '{color.accent.base}' }, text: { disabled: '{color.accent.on}' } },
            size: { control: { md: narrow('44px', '40px') }, icon: { sm: '18px' } },
            radius: { full: narrow('12px', '10px') },
            space: { inset: { sm: '0px' } }
        },
        '@id': `ask_${code}`,
        ...hidden(`askNot_${code}`)
    };
}

/**
 * The agent box (56px, 32px in from the board's sides and foot, 14px corners): the chip of what it asks about, then
 * the ask and its send button (40px). On a phone it spans the foot
 */
function agentBox(): Json {
    return {
        component: 'panel',
        padding: 'md',
        bordered: true,
        elevation: 'raised',
        theme: { panel: { padding: `${narrow('6px', '0px')} ${wide('6px', '8px')} ${narrow('6px', '0px')} 12px`, radius: narrow('16px', '14px'), border: { width: '{border.width.thin}' } }, elevation: { raised: { shadow: '{elevation.overlay.shadow}' } }, space: { gap: { lg: '10px' } } },
        // Its place follows the right panel: magnetic2's client writes `agentAt` when the panel shuts or opens
        'own:placement': `${F}.agentAt`,
        layout: { type: 'row', gap: 'lg', align: 'center', wrap: false },
        ...hidden('noAgent'),
        children: {
            scope: { component: 'chip', '<-_text': `${F}.scope`, theme: CHIP, ...hidden('noScope') },
            you: { component: 'chip', _text: t('m2.frame.crumb.you'), theme: CHIP, ...hidden('noScopeYou') },
            // One ask per level, each with the level's placeholder from the document; the level's flag shows its own
            ...Object.fromEntries(ASK_LEVELS.map((code) => [`ask_${code}`, ask(code)])),
            // The thread's button, only where the rail stands beside the board; narrower a turn sent opens the thread (the frame's script folds that into the flag)
            thread: { component: 'button', variant: 'ghost', size: 'sm', _title: t('m2.frame.thread'), '@id': 'threadOpen', ...hidden('noThreadButton') }
        }
    };
}

/** The agent's thread (S15), over the board above the agent box, while the address has `agent=thread` */
function thread(): Json {
    return {
        component: 'card',
        padding: 'md',
        elevation: 'overlay',
        theme: { card: { radius: '14px' } },
        'own:placement': `${F}.threadAt`,
        layout: { type: 'column', gap: 'sm' },
        ...hidden('noThread'),
        children: {
            head: {
                component: 'panel',
                padding: 'none',
                // flat, so without this it paints the base surface as a dark bar on the card
                theme: { color: { surface: { base: 'transparent' } } },
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    title: { component: 'text', textRole: 'label', _text: t('m2.frame.thread'), placement: { grow: 1 } },
                    close: { component: 'button', variant: 'ghost', size: 'sm', _title: t('m2.frame.closeThread'), '@id': 'threadClose' }
                }
            },
            messages: {
                component: 'messageList',
                key: 'id',
                '<-records': `${F}.messages`,
                placement: { grow: 1 },
                // Each message once, as S15 draws it: the person's on the right on the boards' lavender, the agent's on
                // the left on the overlay surface, each with its author over its words (the list's own avatar, words and time are dropped)
                row: {
                    component: 'panel',
                    padding: 'none',
                    theme: { color: { surface: { base: 'transparent' } } },
                    layout: { type: 'column', gap: 'none' },
                    children: {
                        avatar: null,
                        content: null,
                        mine: bubble('end', LAVENDER.fill, '$row.notMine'),
                        theirs: bubble('start', '{color.surface.overlay}', '$row.mine')
                    }
                }
            }
        }
    };
}

/** A message of the thread: up to 82% wide at one side, 10px by 14px, 12px corners, 12px under it; its author 11px muted over 13.5px words */
function bubble(side: 'start' | 'end', fill: string, hiddenBy: string): Json {
    return {
        component: 'panel',
        padding: 'md',
        theme: { panel: { padding: side === 'end' ? '0px 0px 12px 18%' : '0px 18% 12px 0px' }, color: { surface: { base: 'transparent' } } },
        layout: { type: 'column', gap: 'none', align: side },
        '<-hidden': hiddenBy,
        children: {
            words: {
                component: 'panel',
                padding: 'md',
                theme: { panel: { padding: '10px 14px', radius: '12px' }, space: { gap: { sm: '2px' } }, color: { surface: { base: fill } } },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    author: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.author', theme: { text: { caption: { size: '11px' } } } },
                    text: { component: 'text', '<-_text': '$row.text', theme: { text: { body: { size: '13.5px', leading: '1.48' } } } }
                }
            }
        }
    };
}

/**
 * The frame around every page of magnetic2 (docs/design/magnetic-boards.md), placed as the artboards place it at
 * 1440 by 900: the top bar (56px), the rail (240px), the board area where the current page is mounted (its right
 * panel is the page's own, and the agent box keeps beside it open or shut), the agent box and its thread, and a notice. Below 760px the rail is a drawer the
 * top bar's menu button opens, the breadcrumb is a second row and the agent box spans the foot. Its script is
 * magnetic2's core (src/magnetic2/client.ts), which writes `$.data.frame` from the server's frame data
 * (src/magnetic2/frame/frameData.ts): names, codes and flags; every word is here
 */
export const FRAME: PageSpec = pageSpec({
    records: [{ path: F, model: M2_FRAME }],
    name: M2_FRAME,
    title: 'Magnetic 2: frame',
    themed: false,
    theme: M2_PAGE_THEME,
    required: hearingIds(FRAME_HEARING),
    keys: [FRAME_KEYS.board],
    sample: {
        [F]: {
            person: { name: 'Avery', initials: 'AV', mark: 'A V', picture: '' },
            ...Object.fromEntries(ASK_LEVELS.map((code) => [`askNot_${code}`, code !== 'app'])),
            cYouPhone: false,
            atScreen: false,
            noScreenBar: true,
            findShut: true,
            open: { id: 'o0', name: 'Northwind', people: '6', notAdmin: false, onBoard: true, onPeople: false, onPlan: false, onSignIn: false, roleNot_owner: false, roleNot_admin: true, roleNot_builder: true, roleNot_member: true },
            orgs: [{ id: 'o1', name: 'Beta lab', roleNot_owner: true, roleNot_admin: true, roleNot_builder: false, roleNot_member: true }],
            noOpen: false,
            noOrgs: false,
            names: { org: 'Northwind', app: 'Orders desk', level: 'Home' },
            meter: { value: 412, max: 500, spent: '$412', limit: '$500', resets: '1 December' },
            scope: 'Orders desk',
            atPerson: false,
            cYouLink: true,
            cYouLast: true,
            cSepData: true,
            cDataLink: true,
            cOrgLink: false,
            cOwnLink: true,
            cOrgLast: true,
            cOwnLast: true,
            cSepApp: false,
            cAppLink: false,
            cAppLast: true,
            cSepParts: true,
            cParts: true,
            cSepLevel: false,
            cLevelName: false,
            cLevelWords: true,
            noMeter: false,
            noResets: false,
            noLimit: true,
            noNewApp: true,
            noPreview: false,
            noPublish: false,
            noAddLanguage: true,
            noNewDataset: true,
            noAgent: false,
            noScope: false,
            noScopeYou: true,
            noThreadButton: false,
            noThread: true,
            noNotice: true,
            railShut: false,
            panelShut: false
        }
    },
    models: {
        [M2_FRAME]: [
            field('page', 'string', ''),
            field('title', 'string', ''),
            field('appId', 'string', ''),
            field('crumbLinks', 'object', {}),
            field('names', 'object', { org: '', app: '', level: '' }),
            ...FRAME_LEVEL_CODES.map((code) => field(`levelNot_${code}`, 'boolean', true)),
            field('words', 'object', {}),
            field('person', 'object', { name: '', initials: '', mark: '', picture: '' }),
            ...ASK_LEVELS.map((code) => field(`askNot_${code}`, 'boolean', true)),
            field('cYouPhone', 'boolean', true),
            field('atScreen', 'boolean', false),
            field('noScreenBar', 'boolean', true),
            field('findShut', 'boolean', true),
            field('open', 'object', { id: '', name: '', people: '', notAdmin: true, onBoard: false, onPeople: false, onPlan: false, onSignIn: false, ...Object.fromEntries(ORG_ROLES.map((role) => [`roleNot_${role}`, true])) }),
            field('orgs', 'array', []),
            field('noOpen', 'boolean', true),
            field('noOrgs', 'boolean', true),
            field('atPerson', 'boolean', false),
            field('meter', 'object', { value: 0, max: 0, spent: '', limit: '', resets: '' }),
            field('scope', 'string', ''),
            field('ask', 'string', ''),
            field('askOff', 'boolean', true),
            field('streaming', 'boolean', false),
            field('messages', 'array', []),
            field('notice', 'string', ''),
            ...['cYouLink', 'cYouLast', 'cSepData', 'cDataLink', 'cOrgLink', 'cOwnLink', 'cOrgLast', 'cOwnLast', 'cSepApp', 'cAppLink', 'cAppLast', 'cSepParts', 'cParts', 'cSepLevel', 'cLevelName', 'cLevelWords'].map((name) => field(name, 'boolean', true)),
            field('noMeter', 'boolean', true),
            field('noResets', 'boolean', true),
            field('noLimit', 'boolean', false),
            field('noNewApp', 'boolean', true),
            field('noPreview', 'boolean', true),
            field('noPublish', 'boolean', true),
            field('noAddLanguage', 'boolean', true),
            field('noNewDataset', 'boolean', true),
            field('noAgent', 'boolean', false),
            field('noScope', 'boolean', true),
            field('noScopeYou', 'boolean', true),
            field('noThreadButton', 'boolean', true),
            field('noThread', 'boolean', true),
            field('noNotice', 'boolean', true),
            field('railOpen', 'boolean', false),
            field('railShut', 'boolean', false),
            field('panelShut', 'boolean', false),
            field('agentAt', 'object', agentAt(false)),
            field('threadAt', 'object', threadAt(false))
        ]
    },
    definition: () => ({
        title: t('m2.frame.title'),
        data: { frame: { model: M2_FRAME, scope: 'person' } },
        home: {
            component: 'panel',
            padding: 'none',
            theme: FLAT_PANELS,
            layout: { type: 'column', gap: 'none' },
            children: {
                stage: {
                    component: 'panel',
                    padding: 'none',
                    placement: { height: 'calc(100vh - 0px)' },
                    layout: { type: 'adhoc' },
                    children: {
                        area: boardArea(),
                        ...topBar(),
                        rail: rail('rail', { placement: { x: railWide('-240px', '0px'), y: '56px', width: '239px', bottom: '0px' }, ...hidden('railShut') }),
                        railEdge: edge('vertical', { x: railWide('-240px', '239px'), y: '56px', width: '1px', bottom: '0px' }, hidden('railShut')),
                        // Below 760px the rail is off the screen: a menu button opens the same rail in a drawer
                        // On a phone the profile button (40px, the person's initials on lavender) opens the rail in a drawer
                        railToggle: { component: 'button', variant: 'solid', '<-_title': `${F}.person.initials`, theme: PROFILE_BUTTON, placement: { x: narrow('calc(100vw - 56px)', '-200px'), y: '14px', width: '40px', height: '40px', z: 4 }, '@id': 'railToggle', ...hidden('atScreen') },
                        menu: { component: 'drawer', side: 'start', _title: t('m2.frame.menu'), '<-open': `${F}.railOpen`, body: rail('menu', {}), '@id': 'menuDrawer' },
                        notice: { component: 'alert', tone: 'danger', dismissible: true, '<-_text': `${F}.notice`, placement: { center: 'x', y: '64px', width: narrow('calc(100vw - 24px)', '480px'), z: 3 }, '@id': 'notice', ...hidden('noNotice') }
                    }
                }
            }
        }
    })
});
