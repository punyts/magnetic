import { LOGO_SVG } from '../../http/logo.js';
import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { PageSpec } from '../../pages/PageSpec.js';
import { ORG_ROLES } from '../../orgs/Orgs.js';
import { field, narrow, wide, PANEL_WIDTH } from '../board/pages.js';
import { choice } from '../board/words.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import { M2_FRAME } from '../urls.js';

type Json = Record<string, unknown>;

/** The frame's record */
export const F = '$.data.frame';

/** What the frame's script hears (src/magnetic2/client.ts, `FRAME`) */
export const FRAME_HEARING: Hearing = {
    ...railHearing('rail'),
    ...railHearing('menu'),
    'railToggle.press': { name: 'railOpen' },
    'menuDrawer.close': { name: 'railClose' },
    'crumbs.select': { name: 'crumb' },
    'find.search': { name: 'find' },
    'newApp.press': { name: 'newApp' },
    'preview.press': { name: 'preview' },
    'ask.send': { name: 'send' },
    'ask.stop': { name: 'stop' },
    'threadOpen.press': { name: 'threadOpen' },
    'threadClose.press': { name: 'threadClose' },
    'notice.close': { name: 'dismiss' }
};

/** What a rail's buttons raise, by the prefix of their ids: the rail beside the board, or its copy in the phone's menu */
function railHearing(prefix: string): Hearing {
    return {
        [`${prefix}Me.press`]: { name: 'me' },
        [`${prefix}Org.press`]: { name: 'org', from: 'row.id' },
        [`${prefix}Board.press`]: { name: 'board' },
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

const t = m2En;
const hidden = (name: string): Json => ({ 'own:hidden': `${F}.${name}` });
const railButton = (id: string, words: string, extra: Json = {}): Json => ({ component: 'button', variant: 'ghost', fill: true, _title: words, '@id': id, ...extra });

/** The top bar: the logo, the breadcrumb as the address, Find and the level's actions */
function topBar(): Json {
    return {
        component: 'panel',
        padding: 'sm',
        elevation: 'flat',
        bordered: true,
        placement: { x: narrow('44px', '0px'), y: '0px', right: '0px', height: '56px' },
        layout: { type: 'row', gap: 'md', align: 'center' },
        children: {
            logo: { component: 'image', src: LOGO, decorative: true, ratio: '1:1', fit: 'contain', placement: { height: '28px' } },
            crumbs: { component: 'breadcrumb', _label: t('m2.frame.where'), '<-items': `${F}.crumbs`, '<-current': `${F}.crumb`, placement: { grow: 1 }, '@id': 'crumbs' },
            find: { component: 'searchBox', _label: t('m2.frame.find'), _placeholder: t('m2.frame.findPlaceholder'), '@id': 'find' },
            newApp: { component: 'button', variant: 'solid', _title: t('m2.frame.newApp'), '@id': 'newApp', ...hidden('noNewApp') },
            preview: { component: 'button', variant: 'outline', _title: t('m2.frame.preview'), '@id': 'preview', ...hidden('noPreview') }
        }
    };
}

/** The rail: the person, their orgs with their role, the current org's pages, and agent use */
function rail(prefix: string, outer: Json): Json {
    return {
        component: 'panel',
        padding: 'sm',
        layout: { type: 'column', gap: 'md' },
        ...outer,
        children: {
            me: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    avatar: { component: 'avatar', '<-_name': `${F}.person.name`, '<-src': `${F}.person.picture` },
                    name: railButton(`${prefix}Me`, t('m2.frame.yourProfile'))
                }
            },
            org: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                ...hidden('noOrg'),
                children: {
                    current: {
                        component: 'list',
                        key: 'id',
                        '<-items': `${F}.current`,
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'column', gap: 'none' },
                            children: {
                                name: { component: 'text', textRole: 'label', '<-_text': '$row.name' },
                                role: choice('$row', 'role', ROLE_WORDS, { textRole: 'caption', muted: true })
                            }
                        }
                    },
                    board: railButton(`${prefix}Board`, t('m2.frame.board')),
                    admin: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'column', gap: 'sm' },
                        ...hidden('noOrgAdmin'),
                        children: {
                            people: railButton(`${prefix}People`, t('m2.frame.people')),
                            plan: railButton(`${prefix}Plan`, t('m2.frame.plan')),
                            signIn: railButton(`${prefix}SignIn`, t('m2.frame.signIn'))
                        }
                    }
                }
            },
            orgs: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                children: {
                    heading: { component: 'text', textRole: 'caption', caps: true, muted: true, _text: t('m2.frame.otherOrgs') },
                    list: {
                        component: 'list',
                        key: 'id',
                        '<-items': `${F}.orgs`,
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center' },
                            children: {
                                name: { component: 'button', variant: 'ghost', '<-_title': '$row.name', '<-pressed': '$row.current', '@id': `${prefix}Org` },
                                role: choice('$row', 'role', ROLE_WORDS, { textRole: 'caption', muted: true })
                            }
                        }
                    },
                    newOrg: railButton(`${prefix}NewOrg`, t('m2.frame.newOrg'))
                }
            },
            use: {
                component: 'panel',
                padding: 'none',
                placement: { grow: 1 },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    meter: { component: 'meter', _label: t('m2.frame.agentUse'), format: 'currency', currency: 'USD', showValue: true, '<-value': `${F}.meter.value`, '<-max': `${F}.meter.max`, ...hidden('noMeter') },
                    noLimit: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.frame.noLimit'), ...hidden('noLimit') }
                }
            }
        }
    };
}

/** Where the boards are: the current page, an embedded site page the frame's script serves by name */
function boardArea(): Json {
    return {
        component: 'panel',
        padding: 'none',
        // Short of the agent box below it, so nothing on a board or a plain page sits under the box
        placement: { x: wide('0px', '240px'), y: '56px', right: '0px', bottom: '152px' },
        layout: { type: 'column', gap: 'none' },
        children: {
            [FRAME_KEYS.board]: { component: 'embeddedApp', live: true, fill: true, _label: t('m2.frame.board.label'), '<-app': `${F}.page`, placement: { grow: 1 } }
        }
    };
}

/** The agent box: the chip of what it asks about and the composer; at the bottom of the board, short of the panel */
function agentBox(): Json {
    return {
        component: 'card',
        padding: 'sm',
        elevation: 'overlay',
        placement: { x: wide('12px', '256px'), right: wide('12px', `calc(${PANEL_WIDTH} + 16px)`), bottom: '16px', z: 2 },
        layout: { type: 'column', gap: 'sm' },
        children: {
            head: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    scope: { component: 'chip', '<-_text': `${F}.scope`, ...hidden('noApp') },
                    noApp: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.frame.noApp'), ...hidden('hasApp') },
                    thread: { component: 'button', variant: 'ghost', size: 'sm', _title: t('m2.frame.thread'), '@id': 'threadOpen', ...hidden('noApp') }
                }
            },
            ask: {
                component: 'composer',
                _label: t('m2.frame.askAgent'),
                _placeholder: t('m2.frame.askPlaceholder'),
                '<-value': `${F}.ask`,
                '<-streaming': `${F}.streaming`,
                '<-disabled': `${F}.askOff`,
                '@id': 'ask'
            }
        }
    };
}

/** The agent's thread (S15), over the board above the agent box, while the address has `agent=thread` */
function thread(): Json {
    return {
        component: 'card',
        padding: 'sm',
        elevation: 'overlay',
        placement: { x: wide('12px', '256px'), right: wide('12px', `calc(${PANEL_WIDTH} + 16px)`), bottom: '128px', height: narrow('50vh', '360px'), z: 2 },
        layout: { type: 'column', gap: 'sm' },
        ...hidden('noThread'),
        children: {
            head: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    title: { component: 'text', textRole: 'label', _text: t('m2.frame.thread') },
                    close: { component: 'button', variant: 'ghost', size: 'sm', _title: t('m2.frame.closeThread'), '@id': 'threadClose' }
                }
            },
            messages: {
                component: 'messageList',
                key: 'id',
                '<-records': `${F}.messages`,
                placement: { grow: 1 },
                row: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'column', gap: 'none' },
                    children: {
                        author: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.author' },
                        text: { component: 'text', '<-_text': '$row.text' }
                    }
                }
            }
        }
    };
}

/**
 * The frame around every page of magnetic2 (docs/design/magnetic-boards.md): the top bar, the rail, the board area
 * where the current page is mounted, the agent box and its thread, and a notice. Below 760px the rail moves off the
 * screen, the breadcrumb stays on top and the agent box spans the bottom. Its script is magnetic2's core
 * (src/magnetic2/client.ts), which writes `$.data.frame` from the server's frame data (src/magnetic2/frame/frameData.ts)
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
            person: { name: 'Avery', picture: '' },
            current: [{ id: 'o0', name: 'Acme', roleNot_owner: false, roleNot_admin: true, roleNot_builder: true, roleNot_member: true }],
            orgs: [{ id: 'o1', name: 'Bobco', current: false, roleNot_owner: true, roleNot_admin: true, roleNot_builder: true, roleNot_member: false }],
            crumbs: { you: { _label: 'Avery' }, org: { _label: 'Acme' } },
            crumb: 'org',
            meter: { value: 2.4, max: 5 },
            scope: 'Field notes',
            noOrg: false,
            noOrgAdmin: false,
            noMeter: false,
            noLimit: true,
            noNewApp: false,
            noPreview: true,
            noApp: false,
            hasApp: true,
            noThread: true,
            noNotice: true
        }
    },
    models: {
        [M2_FRAME]: [
            field('page', 'string', ''),
            field('title', 'string', ''),
            field('appId', 'string', ''),
            field('crumbs', 'object', {}),
            field('crumb', 'string', ''),
            field('crumbLinks', 'object', {}),
            field('words', 'object', {}),
            field('person', 'object', { name: '', picture: '' }),
            field('current', 'array', []),
            field('orgs', 'array', []),
            field('meter', 'object', { value: 0, max: 0 }),
            field('scope', 'string', ''),
            field('ask', 'string', ''),
            field('askOff', 'boolean', true),
            field('streaming', 'boolean', false),
            field('messages', 'array', []),
            field('notice', 'string', ''),
            field('noOrg', 'boolean', true),
            field('noOrgAdmin', 'boolean', true),
            field('noMeter', 'boolean', true),
            field('noLimit', 'boolean', false),
            field('noNewApp', 'boolean', true),
            field('noPreview', 'boolean', true),
            field('noApp', 'boolean', true),
            field('hasApp', 'boolean', false),
            field('noThread', 'boolean', true),
            field('noNotice', 'boolean', true),
            field('railOpen', 'boolean', false)
        ]
    },
    definition: () => ({
        title: t('m2.frame.title'),
        data: { frame: { model: M2_FRAME, scope: 'person' } },
        home: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'none' },
            children: {
                stage: {
                    component: 'panel',
                    padding: 'none',
                    placement: { height: 'calc(100vh - 0px)' },
                    layout: { type: 'adhoc' },
                    children: {
                        area: boardArea(),
                        top: topBar(),
                        rail: rail('rail', { bordered: true, elevation: 'flat', placement: { x: wide('-240px', '0px'), y: '56px', width: '240px', bottom: '0px' } }),
                        // Below 760px the rail is off the screen: a menu button opens the same rail in a drawer
                        railToggle: { component: 'button', variant: 'ghost', size: 'sm', icon: 'menu-2', iconPosition: 'only', _title: t('m2.frame.menu'), placement: { x: narrow('8px', '-200px'), y: '12px', z: 4 }, '@id': 'railToggle' },
                        menu: { component: 'drawer', side: 'start', _title: t('m2.frame.menu'), '<-open': `${F}.railOpen`, body: rail('menu', {}), '@id': 'menuDrawer' },
                        thread: thread(),
                        agent: agentBox(),
                        notice: { component: 'alert', tone: 'danger', dismissible: true, '<-_text': `${F}.notice`, placement: { center: 'x', y: '64px', width: narrow('calc(100vw - 24px)', '480px'), z: 3 }, '@id': 'notice', ...hidden('noNotice') }
                    }
                }
            }
        }
    })
});
