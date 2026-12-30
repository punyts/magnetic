// Magnetic's Your apps (`GET /`): Magnetic over four tabs. Apps: make an app, and the person's apps and the apps shared
// with them (a waiting share with Accept and Reject). Orgs: the invites waiting, their orgs, Make an org. Usage: the ring
// of agent use. Profile: who they are, their appearance, motion and language (the person's settings), their personas (the
// one this device uses, and a form to make, rename, set or delete one), the settings pages, Admin, Sign out, and their own
// pages, Your apps and the editor (edit one, reset one). The server writes the lists and the person into $.data (Magnetic's src/server/startMagnetic.ts,
// `homeRoute`, through src/home/HomeApp.ts `homeData`); the page acts alone: a card or a settings button leaves for its
// page, and making an app, answering a share or an invite, the editor and signing out are requests to the
// server, whose answers say where to go. A choice of appearance, motion, language or persona the page writes to the person's
// settings; the persona form posts its edit to them and loads the page again.
import { factRules } from './facts.mjs';
import { answered, brand, field, posted, shownWhile } from './pages.mjs';
import { SETTINGS_FIELDS, settingsLogic } from './settingsLogic.mjs';
import { t } from './texts.mjs';

const H = '$.data.home';

/** The state path of a node below the page's column, from its keys (`tabs`, `apps`, `new`) */
const node = (...keys) => `$.screens.home.children.page${keys.map((key) => `.children.${key}`).join('')}`;
/** Where a node's press is written: events are state */
const pressed = (...keys) => `${node(...keys).replace(/^\$\./, '$.raised.')}.press`;
/** Where a press of a confirmation's button is written: the buttons are in the modal's `footer` slot */
const confirmed = (modal, button) => `${node(modal).replace(/^\$\./, '$.raised.')}.footer.children.${button}.press`;

const MODEL = {
    'magnetic-home': [
        field('tab', 'string', 'apps'),
        // The tab the page opens on, the one the person last showed: a change from it is kept in their instance
        field('opensOn', 'string', 'apps'),
        field('make', 'string', ''),
        field('nameMissing', 'boolean', false),
        field('error', 'string', ''),
        field('requestsLine', 'string', ''),
        field('admin', 'boolean', false),
        field('name', 'string', ''),
        field('email', 'string', ''),
        // The persona this device uses ('-' for the base settings), the person's personas as the menu's options, and
        // whether they have none (the menu hides)
        field('persona', 'string', '-'),
        field('personas', 'object', {}),
        field('noPersonas', 'boolean', true),
        // The personas as cards (name, what each sets in words, and each setting or '-'), and the persona form: the
        // persona pressed, the form's fields, a refusal, and its request to the settings
        field('personaSets', 'object', {}),
        field('editing', 'string', ''),
        field('personaWas', 'string', ''),
        field('personaName', 'string', ''),
        field('personaMode', 'string', '-'),
        field('personaMotion', 'string', '-'),
        field('personaLanguage', 'string', '-'),
        field('personaError', 'string', ''),
        field('personaSave', 'object', {}),
        field('usageLine', 'string', ''),
        field('usageToday', 'string', ''),
        field('usedCents', 'number', 0),
        field('totalCents', 'number', 1),
        field('usageTone', 'string', 'accent'),
        field('open', 'string', ''),
        field('accepting', 'string', ''),
        field('rejecting', 'string', ''),
        field('joining', 'string', ''),
        field('declining', 'string', ''),
        field('openOrg', 'string', ''),
        // The request effects' holders: request, status, value and error
        field('create', 'object', {}),
        field('share', 'object', {}),
        field('invite', 'object', {}),
        field('editor', 'object', {}),
        field('editorReset', 'object', {}),
        field('homeEdit', 'object', {}),
        field('homeReset', 'object', {}),
        field('tabKept', 'object', {}),
        field('signout', 'object', {}),
        // Notices (docs/design/stateui-hard-ip-gaps.md, G5): how many are unread, how they reach the person, the push key
        // and service worker when the server sends push, the notice pressed, and the requests that open, mark read, save
        // the preferences, ask the browser for a push subscription and send it to the server
        field('unread', 'number', 0),
        field('emailNotices', 'boolean', true),
        field('pushNotices', 'boolean', false),
        field('dailyDigest', 'boolean', false),
        field('pushKey', 'string', ''),
        field('pushWorker', 'string', ''),
        field('noticesSaved', 'boolean', false),
        field('opening', 'string', ''),
        field('noticeOpen', 'object', {}),
        field('noticesRead', 'object', {}),
        field('noticePrefs', 'object', {}),
        field('pushAsk', 'object', {}),
        field('pushSave', 'object', {}),
        ...SETTINGS_FIELDS
    ],
    // A card: an app, an org or an invite. No defaults: a binding starts as its model's defaults, which on a map of
    // cards would be keys beside the cards
    'magnetic-card': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'name', type: 'string', required: true },
        { op: 'set', field: 'note', type: 'string' },
        { op: 'set', field: 'own', type: 'boolean' },
        { op: 'set', field: 'answered', type: 'boolean' },
        // The app's own count for the person, which its logic sets with badge
        { op: 'set', field: 'badge', type: 'number' }
    ],
    // A notice: its app, title and body, when it came in words, whether it was read, and the address that opens it
    'magnetic-notice': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'app', type: 'string' },
        { op: 'set', field: 'title', type: 'string', required: true },
        { op: 'set', field: 'body', type: 'string' },
        { op: 'set', field: 'href', type: 'string' },
        { op: 'set', field: 'read', type: 'boolean' },
        { op: 'set', field: 'when', type: 'string' }
    ]
};

/** A row's press writes the row's id at `target` */
const pressWrites = (target) => ({ press: { command: 'set', target, value: '$row.id' } });

/** A grid of cards of `records`; a press on one writes its id at `target` */
function grid(records, target) {
    return {
        component: 'recordGrid',
        theme: { recordgrid: { itemheight: 'calc({size.control.md} * 2)' } },
        '<-records': records,
        row: { component: 'card', elevation: 'flat', interactive: true, '<-_title': '$row.name', '<-_subtitle': '$row.note', on: pressWrites(target) }
    };
}

/** The person's apps and the apps shared with them: a card opens its app, a share that waits has Accept and Reject */
function appGrid() {
    return {
        component: 'recordGrid',
        theme: { recordgrid: { itemheight: 'calc({size.control.md} * 3.25)' } },
        '<-records': '$.data.apps',
        row: {
            component: 'card',
            elevation: 'flat',
            '<-interactive': '$row.answered',
            on: pressWrites(`${H}.open`),
            // The app's initials, its name and note, and the Shared mark at the row's end
            children: {
                head: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm', align: 'start' },
                    children: {
                        mark: { component: 'avatar', corners: 'rounded', size: 'md', '<-_name': '$row.name' },
                        words: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'column', gap: 'none' },
                            placement: { grow: 1 },
                            children: {
                                name: { component: 'text', textRole: 'body', truncate: 2, '<-_text': '$row.name' },
                                note: { component: 'text', textRole: 'caption', muted: true, truncate: 1, '<-_text': '$row.note' }
                            }
                        },
                        count: { component: 'badge', size: 'sm', tone: 'danger', variant: 'solid', hideZero: true, '<-count': '$row.badge' },
                        shared: { component: 'badge', size: 'sm', tone: 'accent', icon: 'users', _text: t('home.shared'), '<-hidden': '$row.own' }
                    }
                }
            },
            footer: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                '<-hidden': '$row.answered',
                children: {
                    accept: { component: 'button', size: 'sm', variant: 'soft', tone: 'success', icon: 'check', iconPosition: 'only', _title: t('home.accept'), on: pressWrites(`${H}.accepting`) },
                    reject: { component: 'button', size: 'sm', variant: 'soft', tone: 'danger', icon: 'x', iconPosition: 'only', _title: t('home.reject'), on: pressWrites(`${H}.rejecting`) }
                }
            }
        }
    };
}

/** The person's notices, newest first: a press opens one where it points */
function noticeList() {
    return {
        component: 'recordGrid',
        theme: { recordgrid: { itemheight: 'calc({size.control.md} * 3)' } },
        '<-records': '$.data.notices',
        row: {
            component: 'card',
            elevation: 'flat',
            interactive: true,
            '<-_title': '$row.title',
            '<-_subtitle': '$row.body',
            on: pressWrites(`${H}.opening`),
            children: {
                meta: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    children: {
                        app: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.app' },
                        when: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, '<-_text': '$row.when' },
                        unread: { component: 'badge', size: 'sm', tone: 'accent', _text: t('notices.new'), '<-hidden': '$row.read' }
                    }
                }
            }
        }
    };
}

/** The invites waiting, each with Join and Decline */
function inviteGrid() {
    return {
        component: 'recordGrid',
        theme: { recordgrid: { itemheight: 'calc({size.control.md} * 3.5)' } },
        '<-records': '$.data.invites',
        row: {
            component: 'card',
            elevation: 'flat',
            '<-_title': '$row.name',
            '<-_subtitle': '$row.note',
            children: {
                buttons: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm' },
                    children: {
                        join: { component: 'button', size: 'sm', _title: t('home.join'), on: pressWrites(`${H}.joining`) },
                        decline: { component: 'button', size: 'sm', variant: 'ghost', _title: t('home.decline'), on: pressWrites(`${H}.declining`) }
                    }
                }
            }
        }
    };
}

const button = (title, more = {}) => ({ component: 'button', variant: 'soft', size: 'sm', _title: title, ...more });
const tab = (title, icon, children) => ({ component: 'panel', padding: 'none', placement: { _tab: title, icon }, layout: { type: 'column', gap: 'lg' }, children });
const menu = (label, value, options) => ({ component: 'selectField', size: 'sm', _label: label, '<-value': value, options });
/** A settings menu linked to the look or language in use: the page's logic shows the settings in use and writes a pick */
const shows = (label, target, options) => ({ component: 'selectField', size: 'sm', _label: label, '<-value': target, options });
/** A confirmation over the page: its question, the button that goes on and the one that keeps things as they are */
const confirm = (question, go, keep) => ({
    component: 'modal',
    width: 'sm',
    body: { component: 'text', _text: question },
    footer: { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm' }, children: { keep: { component: 'button', variant: 'ghost', _title: keep }, go: { component: 'button', tone: 'danger', _title: go } } }
});

/** The settings' closed lists (statenet's src/edge/person/settings.ts) as menus' options */
const MODES = Object.fromEntries(['system', 'light', 'dark'].map((mode) => [mode, { _label: t(`prefs.${mode}`) }]));
const MOTIONS = Object.fromEntries(['system', 'reduced', 'full'].map((motion) => [motion, { _label: t(`prefs.${motion}`) }]));
const LANGUAGES_MENU = Object.fromEntries(['en', 'de', 'fr', 'es'].map((code) => [code, { _label: t(`language.${code}`) }]));
/** A persona's menu of one setting: '-' leaves it to the base settings */
const personaMenu = (label, value, options) => menu(label, value, { '-': { _label: t('personas.asBase') }, ...options });

/**
 * The persona form, over the page: a new persona or the one pressed, its name (checked by the route: a letter, then
 * letters, digits, - or _) and its own mode, motion and language, each of which may be left to the base settings
 */
function personaForm() {
    return {
        component: 'modal',
        width: 'sm',
        _title: t('prefs.persona'),
        body: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'md' },
            children: {
                name: { component: 'textField', required: true, maxLength: 40, _label: t('home.name'), _help: t('personas.nameHelp'), '<-value': `${H}.personaName` },
                mode: personaMenu(t('prefs.mode'), `${H}.personaMode`, MODES),
                motion: personaMenu(t('prefs.motion'), `${H}.personaMotion`, MOTIONS),
                language: personaMenu(t('prefs.language'), `${H}.personaLanguage`, LANGUAGES_MENU),
                error: { component: 'alert', tone: 'danger', '<-_text': `${H}.personaError`, hidden: true }
            }
        },
        footer: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center' },
            children: {
                delete: { component: 'button', variant: 'ghost', tone: 'danger', _title: t('personas.delete'), hidden: true },
                space: { component: 'panel', padding: 'none', placement: { grow: 1 } },
                cancel: { component: 'button', variant: 'ghost', _title: t('personas.cancel') },
                save: { component: 'button', _title: t('personas.save') }
            }
        }
    };
}

/** The settings pages a Profile button leaves for, by the button's key */
const SETTINGS = { connections: '/settings/connections', data: '/settings/data', requests: '/requests', device: '/settings/device', admin: '/admin' };

function homeScreen() {
    return {
        component: 'panel',
        padding: 'lg',
        layout: { type: 'grid', cols: 12, collapseBelow: 'md' },
        children: {
            page: {
                component: 'panel',
                padding: 'none',
                placement: { col: 3, span: 8 },
                layout: { type: 'column', gap: 'md' },
                children: {
                    brand: brand(),
                    error: { component: 'alert', tone: 'danger', '<-_text': `${H}.error`, hidden: true },
                    tabs: {
                        component: 'tabs',
                        '<-active': `${H}.tab`,
                        // on a phone the tabs that do not fit move into a more menu
                        overflow: 'collapse',
                        children: {
                            apps: tab(t('home.tabApps'), 'apps', {
                                invitesWaiting: { component: 'alert', tone: 'info', icon: 'mail', _text: t('home.invitesWaiting'), hidden: true },
                                requestsWaiting: {
                                    component: 'panel',
                                    padding: 'none',
                                    hidden: true,
                                    layout: { type: 'row', gap: 'sm', align: 'center' },
                                    children: {
                                        alert: { component: 'alert', tone: 'warning', icon: 'inbox', placement: { grow: 1 }, '<-_text': `${H}.requestsLine` },
                                        review: button(t('home.requestsReview'))
                                    }
                                },
                                noticesLine: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'row', gap: 'sm', align: 'center' },
                                    children: {
                                        open: button(t('notices.open'), { icon: 'bell', variant: 'ghost' }),
                                        count: { component: 'badge', size: 'sm', tone: 'danger', variant: 'solid', hideZero: true, '<-count': `${H}.unread` }
                                    }
                                },
                                new: {
                                    component: 'panel',
                                    variant: 'outline',
                                    layout: { type: 'column', gap: 'sm' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: t('home.makeTitle') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('home.makeText') },
                                        row: {
                                            component: 'panel',
                                            padding: 'none',
                                            layout: { type: 'row', align: 'end', gap: 'sm' },
                                            children: {
                                                make: { component: 'textField', placement: { grow: 1 }, _label: t('home.name'), _placeholder: t('home.namePlaceholder'), '<-value': `${H}.make` },
                                                create: { component: 'button', _title: t('home.make') }
                                            }
                                        },
                                        nameFirst: { component: 'text', textRole: 'caption', tone: 'danger', _text: t('home.nameFirst'), hidden: true }
                                    }
                                },
                                appsTitle: { component: 'text', textRole: 'heading', element: 'h2', _text: t('home.appsTitle') },
                                apps: appGrid()
                            }),
                            notices: tab(t('home.tabNotices'), 'bell', {
                                noticesHead: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'row', gap: 'sm', align: 'center' },
                                    children: {
                                        title: { component: 'text', textRole: 'heading', element: 'h2', placement: { grow: 1 }, _text: t('notices.title') },
                                        markRead: button(t('notices.markRead'), { icon: 'check' })
                                    }
                                },
                                noticesHint: { component: 'text', textRole: 'caption', _text: t('notices.text') },
                                noNotices: { component: 'text', textRole: 'caption', muted: true, _text: t('notices.none'), hidden: true },
                                list: noticeList(),
                                how: {
                                    component: 'panel',
                                    variant: 'outline',
                                    layout: { type: 'column', gap: 'md' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: t('notices.howTitle') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('notices.howText') },
                                        email: { component: 'switchField', _label: t('notices.email'), '<-checked': `${H}.emailNotices` },
                                        digest: { component: 'switchField', _label: t('notices.digest'), '<-checked': `${H}.dailyDigest` },
                                        push: { component: 'switchField', _label: t('notices.push'), '<-checked': `${H}.pushNotices`, hidden: true },
                                        row: {
                                            component: 'panel',
                                            padding: 'none',
                                            layout: { type: 'row', gap: 'sm', align: 'center' },
                                            children: {
                                                save: { component: 'button', _title: t('notices.save') },
                                                saved: { component: 'text', textRole: 'caption', tone: 'success', _text: t('notices.saved'), hidden: true }
                                            }
                                        }
                                    }
                                }
                            }),
                            orgs: tab(t('home.tabOrgs'), 'building', {
                                invitesBox: {
                                    component: 'panel',
                                    variant: 'outline',
                                    hidden: true,
                                    layout: { type: 'column', gap: 'sm' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: t('home.invitesTitle') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('home.invitesText') }, invites: inviteGrid() }
                                },
                                orgsHead: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'row', gap: 'sm', align: 'center' },
                                    children: {
                                        title: { component: 'text', textRole: 'heading', element: 'h2', placement: { grow: 1 }, _text: t('home.orgsTitle') },
                                        make: button(t('home.makeOrg'))
                                    }
                                },
                                orgsHint: { component: 'text', textRole: 'caption', _text: t('home.orgsText') },
                                orgs: grid('$.data.orgs', `${H}.openOrg`)
                            }),
                            usage: tab(t('home.tabUsage'), 'chart-donut', {
                                spent: {
                                    component: 'panel',
                                    variant: 'outline',
                                    layout: { type: 'column', gap: 'md' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: t('home.billing') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('home.usageText') }, body: { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'lg', align: 'center', wrap: true }, children: {
                                        ring: { component: 'progress', shape: 'ring', size: 'lg', _label: t('home.billing'), '<-value': `${H}.usedCents`, '<-max': `${H}.totalCents` },
                                        words: {
                                            component: 'panel',
                                            padding: 'none',
                                            placement: { grow: 1 },
                                            layout: { type: 'column', gap: 'sm' },
                                            children: {
                                                line: { component: 'text', textRole: 'heading', '<-_text': `${H}.usageLine` },
                                                today: { component: 'text', textRole: 'caption', '<-_text': `${H}.usageToday` }
                                            }
                                        },
                                        billing: button(t('home.billing'))
                                    } } }
                                }
                            }),
                            profile: tab(t('home.tabProfile'), 'user', {
                                who: {
                                    component: 'panel',
                                    variant: 'outline',
                                    layout: { type: 'column', gap: 'md' },
                                    children: { heading: { component: 'text', textRole: 'heading', '<-_text': `${H}.name` }, description: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${H}.email` },
                                        about: { component: 'text', textRole: 'caption', _text: t('home.profileText') },
                                        choices: {
                                            component: 'panel',
                                            padding: 'none',
                                            layout: { type: 'row', align: 'end', gap: 'sm', wrap: true },
                                            children: {
                                                // The person's settings (docs/design/person-settings.md): the page writes a
                                                // choice (its `@id`) to them, and the app shows them as any app does
                                                mode: { ...shows(t('prefs.mode'), '$.theme.active.mode', MODES), '@id': 'settingsMode' },
                                                motion: { ...shows(t('prefs.motion'), '$.theme.active.motion', MOTIONS), '@id': 'settingsMotion' },
                                                language: { ...shows(t('prefs.language'), '$.locale', LANGUAGES_MENU), '@id': 'settingsLanguage' }
                                            }
                                        },
                                        inUse: { component: 'text', textRole: 'caption', _text: t('prefs.inUse'), hidden: true },
                                        settings: {
                                            component: 'panel',
                                            padding: 'none',
                                            layout: { type: 'row', gap: 'sm', wrap: true },
                                            children: {
                                                connections: button(t('home.connections')),
                                                data: button(t('home.data')),
                                                requests: button(t('home.requests')),
                                                device: button(t('home.device')),
                                                admin: button(t('home.admin'), { hidden: true }),
                                                signout: button(t('home.signOut'), { variant: 'ghost' })
                                            }
                                        }
                                    }
                                },
                                personas: {
                                    component: 'panel',
                                    variant: 'outline',
                                    layout: { type: 'column', gap: 'md' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: t('personas.title') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('personas.text') },
                                        head: {
                                            component: 'panel',
                                            padding: 'none',
                                            layout: { type: 'row', align: 'end', gap: 'sm', wrap: true },
                                            children: {
                                                // The persona this device uses, or the base settings ('-'): the page writes it to the device
                                                device: { ...menu(t('personas.device'), `${H}.persona`, {}), '<-options': `${H}.personas`, '<-hidden': `${H}.noPersonas`, '@id': 'settingsPersona' },
                                                new: button(t('personas.new'), { icon: 'plus' })
                                            }
                                        },
                                        none: { component: 'text', textRole: 'caption', _text: t('personas.none'), hidden: true },
                                        list: grid(`${H}.personaSets`, `${H}.editing`)
                                    }
                                },
                                editor: {
                                    component: 'panel',
                                    variant: 'outline',
                                    layout: { type: 'column', gap: 'sm' },
                                    children: { heading: { component: 'text', textRole: 'heading', _text: t('home.pagesTitle') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('home.pagesText') },
                                        buttons: {
                                            component: 'panel',
                                            padding: 'none',
                                            layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                                            children: {
                                                editHome: { component: 'button', variant: 'soft', icon: 'pencil', _title: t('home.editHome') },
                                                resetHome: { component: 'button', variant: 'ghost', tone: 'danger', _title: t('home.resetHome') },
                                                edit: { component: 'button', variant: 'soft', icon: 'pencil', _title: t('home.editEditor') },
                                                reset: { component: 'button', variant: 'ghost', tone: 'danger', _title: t('home.resetEditor') }
                                            }
                                        },
                                        reset: { component: 'alert', tone: 'success', _text: t('home.resetDone'), hidden: true }
                                    }
                                }
                            })
                        }
                    },
                    rejectShare: confirm(t('home.rejectConfirm'), t('home.reject'), t('home.keepShare')),
                    resetEditor: confirm(t('home.resetConfirm'), t('home.resetEditor'), t('home.keepEditor')),
                    resetHome: confirm(t('home.resetHomeConfirm'), t('home.resetHome'), t('home.keepEditor')),
                    personaEdit: personaForm()
                }
            }
        }
    };
}

/** A rule `name` that runs `command` on a press of the node at `keys` */
const onPress = (name, keys, ...commands) => ({ [`rules.${name}`]: { when: { path: pressed(...keys) }, do: commands } });
/** A rule `name` that runs `command` on a press of a confirmation's button */
const onConfirm = (name, modal, button, ...commands) => ({ [`rules.${name}`]: { when: { path: confirmed(modal, button) }, do: commands } });
const go = (target, value) => ({ command: 'navigate', target, ...(value !== undefined && { value }) });
/**
 * A write. A request replaces its effect's holder (request, status, value, error): the server's data carries no holder,
 * and a write below a missing parent is refused
 */
const set = (target, value) => target.endsWith('.request') ? { command: 'set', target: target.slice(0, -'.request'.length), value: { request: value } } : { command: 'set', target, value };
/** A rule that runs when a value of the data is there (not empty) */
const whenThere = (name, path, ...commands) => ({ [`rules.${name}`]: { when: { path, if: '!empty($trigger)' }, do: commands } });
const AT = '{{ now() }}';

export function homeApp() {
    const PROFILE = ['tabs', 'profile', 'who', 'settings'];
    const PERSONAS = ['tabs', 'profile', 'personas'];
    const FORM = node('personaEdit');
    // The form's fields of the settings, by their names in the model (`personaMode`)
    const SETTING_KEYS = ['Mode', 'Motion', 'Language'];
    return {
        name: 'magnetic-home',
        models: MODEL,
        create: {
            name: 'magnetic-home',
            title: t('home.appsTitle'),
            data: {
                home: { model: 'magnetic-home', scope: 'person' },
                apps: { model: 'magnetic-card', scope: 'person' },
                orgs: { model: 'magnetic-card', scope: 'person' },
                invites: { model: 'magnetic-card', scope: 'person' },
                notices: { model: 'magnetic-notice', scope: 'person' }
            },
            home: homeScreen()
        },
        logic: {
            // The persona menu shows while the person has a persona besides the base settings
            ...factRules({ [`${H}.noPersonas`]: [`${H}.personas`, `size(${H}.personas ?? {}) <= 1`] }),
            // The person's settings: the Appearance, Motion and Language menus show the look and language in use and
            // write the person's choice, the persona menu the persona this device uses
            ...settingsLogic(H, {
                shows: (now) => [set('$.locale', `{{ ${now}.language }}`), set(`${H}.persona`, `{{ ${now}.persona == '' ? '-' : ${now}.persona }}`)],
                chosen: { mode: '$.theme.active.mode', motion: '$.theme.active.motion', language: '$.locale', persona: `${H}.persona` }
            }),
            // What shows: each part only while the server's data has it
            ...shownWhile('error', `${H}.error`, node('error')),
            ...shownWhile('invites-waiting', '$.data.invites', node('tabs', 'apps', 'invitesWaiting')),
            ...shownWhile('invites-box', '$.data.invites', node('tabs', 'orgs', 'invitesBox')),
            ...shownWhile('requests', `${H}.requestsLine`, node('tabs', 'apps', 'requestsWaiting')),
            ...shownWhile('admin', `${H}.admin`, node(...PROFILE, 'admin')),
            ...shownWhile('name-first', `${H}.nameMissing`, node('tabs', 'apps', 'new', 'nameFirst')),
            ...shownWhile('editor-reset', `${H}.editorReset.value`, node('tabs', 'profile', 'editor', 'reset')),
            'rules.ring-tone': { when: { path: `${H}.usageTone` }, onLoad: true, do: [set(`${node('tabs', 'usage', 'spent', 'body', 'ring')}.tone`, '{{ $trigger }}')] },
            // A card opens its app or its org; the buttons of the page leave for theirs
            ...whenThere('open', `${H}.open`, go('/apps/{id}', { id: '{{ $trigger }}' })),
            ...whenThere('open-org', `${H}.openOrg`, go('/settings/orgs/{id}', { id: '{{ $trigger }}' })),
            ...onPress('review', ['tabs', 'apps', 'requestsWaiting', 'review'], go('/requests')),
            ...onPress('make-org', ['tabs', 'orgs', 'orgsHead', 'make'], go('/settings/orgs')),
            ...onPress('billing', ['tabs', 'usage', 'spent', 'body', 'billing'], go('/settings/billing')),
            ...Object.assign({}, ...Object.entries(SETTINGS).map(([key, page]) => onPress(key, [...PROFILE, key], go(page)))),
            // Make: a name first, then the server makes the app and the editor opens on it
            'rules.create-unnamed': { when: { path: pressed('tabs', 'apps', 'new', 'row', 'create'), if: `empty(${H}.make)` }, do: [set(`${H}.nameMissing`, true)] },
            'rules.create': {
                when: { path: pressed('tabs', 'apps', 'new', 'row', 'create'), if: `!empty(${H}.make)` },
                do: [set(`${H}.nameMissing`, false), set(`${H}.create.request`, { name: `{{ ${H}.make }}`, at: AT })]
            },
            ...posted('create', H, '/new'),
            ...whenThere('created', `${H}.create.value.id`, go('/edit/{id}', { id: '{{ $trigger }}' })),
            // A share: accepted at once; rejected once the person confirms
            ...whenThere('accept', `${H}.accepting`, set(`${H}.share.request`, { id: '{{ $trigger }}', answer: 'accept', at: AT })),
            ...whenThere('reject-ask', `${H}.rejecting`, set(`${node('rejectShare')}.open`, true)),
            ...onConfirm('reject', 'rejectShare', 'go', set(`${H}.share.request`, { id: `{{ ${H}.rejecting }}`, answer: 'reject', at: AT }), set(`${node('rejectShare')}.open`, false)),
            ...onConfirm('reject-keep', 'rejectShare', 'keep', set(`${H}.rejecting`, ''), set(`${node('rejectShare')}.open`, false)),
            ...posted('share', H, '/shares/{id}/{answer}'),
            ...whenThere('shared', `${H}.share.value`, go('/')),
            // An invite: joined, its org opens; declined, it goes
            ...whenThere('join', `${H}.joining`, set(`${H}.invite.request`, { id: '{{ $trigger }}', answer: 'accept', at: AT })),
            ...whenThere('decline', `${H}.declining`, set(`${H}.invite.request`, { id: '{{ $trigger }}', answer: 'decline', at: AT })),
            ...posted('invite', H, '/orgs/invites/{id}/{answer}'),
            ...whenThere('joined', `${H}.invite.value.id`, go('/settings/orgs/{id}', { id: '{{ $trigger }}' })),
            ...whenThere('declined', `${H}.invite.value.ok`, go('/')),
            // The page opens on the tab the person last showed; a tab shown is kept in the person's instance of the page,
            // so Your apps opens on it next time
            ...factRules({ [`${H}.tab`]: [`${H}.opensOn`, `${H}.opensOn`] }),
            'rules.tab': { when: { path: `${H}.tab`, if: `$trigger != ${H}.opensOn` }, do: [set(`${H}.opensOn`, '{{ $trigger }}'), set(`${H}.tabKept.request`, { tab: '{{ $trigger }}', at: AT })] },
            ...posted('tabKept', H, '/home/tab'),
            // The person's editor: opened in the editor, or put back to Magnetic's once they confirm
            ...onPress('edit-editor', ['tabs', 'profile', 'editor', 'buttons', 'edit'], set(`${H}.editor.request`, { at: AT })),
            ...posted('editor', H, '/editor'),
            ...whenThere('editor-open', `${H}.editor.value.id`, go('/edit/{id}', { id: '{{ $trigger }}' })),
            ...onPress('reset-ask', ['tabs', 'profile', 'editor', 'buttons', 'reset'], set(`${node('resetEditor')}.open`, true)),
            ...onConfirm('reset', 'resetEditor', 'go', set(`${H}.editorReset.request`, { at: AT }), set(`${node('resetEditor')}.open`, false)),
            ...onConfirm('reset-keep', 'resetEditor', 'keep', set(`${node('resetEditor')}.open`, false)),
            ...posted('editorReset', H, '/editor/reset'),
            // The person's Your apps: their own copy opened in the editor, or put back to Magnetic's once they confirm
            ...onPress('edit-home', ['tabs', 'profile', 'editor', 'buttons', 'editHome'], set(`${H}.homeEdit.request`, { at: AT })),
            ...posted('homeEdit', H, '/home'),
            ...whenThere('home-open', `${H}.homeEdit.value.id`, go('/edit/{id}', { id: '{{ $trigger }}' })),
            ...onPress('reset-home-ask', ['tabs', 'profile', 'editor', 'buttons', 'resetHome'], set(`${node('resetHome')}.open`, true)),
            ...onConfirm('reset-home', 'resetHome', 'go', set(`${H}.homeReset.request`, { at: AT }), set(`${node('resetHome')}.open`, false)),
            ...onConfirm('reset-home-keep', 'resetHome', 'keep', set(`${node('resetHome')}.open`, false)),
            ...posted('homeReset', H, '/home/reset'),
            ...whenThere('home-reset', `${H}.homeReset.value.id`, go('/')),
            // The person's personas (docs/design/person-settings.md): a note while this device uses one, a line while
            // there are none, and the form, for a new persona or the one pressed. Saved or deleted, the page loads again
            // with the personas the settings hold now; a refusal says why in the form
            'rules.show-in-use': { when: { path: `${H}.persona` }, onLoad: true, do: [set(`${node('tabs', 'profile', 'who', 'inUse')}.hidden`, "{{ $trigger == '-' }}")] },
            ...factRules({ [`${node(...PERSONAS, 'none')}.hidden`]: [`${H}.personas`, `size(${H}.personas ?? {}) > 1`] }),
            ...shownWhile('persona-delete', `${H}.personaWas`, `${FORM}.footer.children.delete`),
            ...shownWhile('persona-error', `${H}.personaError`, `${FORM}.body.children.error`),
            ...onPress(
                'persona-new',
                [...PERSONAS, 'head', 'new'],
                set(`${H}.personaWas`, ''),
                set(`${H}.personaName`, ''),
                ...SETTING_KEYS.map((key) => set(`${H}.persona${key}`, '-')),
                set(`${H}.personaError`, ''),
                set(`${FORM}.open`, true)
            ),
            ...whenThere(
                'persona-edit',
                `${H}.editing`,
                set(`${H}.personaWas`, '{{ $trigger }}'),
                set(`${H}.personaName`, '{{ $trigger }}'),
                ...SETTING_KEYS.map((key) => set(`${H}.persona${key}`, { record: `${H}.personaSets.{{ $trigger }}.${key.toLowerCase()}` })),
                set(`${H}.personaError`, ''),
                set(`${H}.editing`, ''),
                set(`${FORM}.open`, true)
            ),
            ...onConfirm(
                'persona-save',
                'personaEdit',
                'save',
                set(`${H}.personaError`, ''),
                set(`${H}.personaSave.request`, {
                    edit: {
                        was: `{{ ${H}.personaWas }}`,
                        name: `{{ trim(${H}.personaName) }}`,
                        ...Object.fromEntries(SETTING_KEYS.map((key) => [key.toLowerCase(), `{{ ${H}.persona${key} == '-' ? '' : ${H}.persona${key} }}`]))
                    },
                    at: AT
                })
            ),
            ...onConfirm('persona-delete', 'personaEdit', 'delete', set(`${H}.personaError`, ''), set(`${H}.personaSave.request`, { edit: { was: `{{ ${H}.personaWas }}`, name: '' }, at: AT })),
            ...onConfirm('persona-cancel', 'personaEdit', 'cancel', set(`${FORM}.open`, false)),
            ...posted('personaSave', H, '/settings/person'),
            ...whenThere('persona-saved', `${H}.personaSave.value`, go('/')),
            ...whenThere('persona-refused', `${H}.personaSave.error`, set(`${H}.personaError`, '{{ $trigger.reason }}')),
            // Notices: the Notices button and its count lead to the tab; a notice pressed opens where it points (the server
            // marks it read and answers its page); Mark all read; the preferences saved, and with push on, the browser's
            // subscription asked for and sent to the server
            ...onPress('notices-open', ['tabs', 'apps', 'noticesLine', 'open'], set(`${H}.tab`, 'notices')),
            ...factRules({ [`${node('tabs', 'notices', 'noNotices')}.hidden`]: ['$.data.notices', 'size($.data.notices ?? {}) > 0'] }),
            ...shownWhile('push-choice', `${H}.pushKey`, node('tabs', 'notices', 'how', 'push')),
            ...factRules({ [`${node('tabs', 'notices', 'how', 'row', 'saved')}.hidden`]: [`${H}.noticesSaved`, `!${H}.noticesSaved`] }),
            ...whenThere('notice-open', `${H}.opening`, set(`${H}.noticeOpen.request`, { id: '{{ $trigger }}', at: AT }), set(`${H}.opening`, '')),
            ...posted('noticeOpen', H, '/notices/{id}'),
            ...answered('noticeOpen', H),
            ...onPress('notices-read', ['tabs', 'notices', 'noticesHead', 'markRead'], set(`${H}.noticesRead.request`, { at: AT })),
            ...posted('noticesRead', H, '/notices/read'),
            ...whenThere('notices-marked', `${H}.noticesRead.value`, go('/')),
            ...onPress('notices-save', ['tabs', 'notices', 'how', 'row', 'save'], set(`${H}.noticesSaved`, false), set(`${H}.noticePrefs.request`, { emailNotices: `${H}.emailNotices`, pushNotices: `${H}.pushNotices`, dailyDigest: `${H}.dailyDigest`, at: AT })),
            ...posted('noticePrefs', H, '/notices/preferences'),
            ...whenThere('notices-saved', `${H}.noticePrefs.value`, set(`${H}.noticesSaved`, true)),
            'rules.push-ask': {
                when: { path: pressed('tabs', 'notices', 'how', 'row', 'save'), if: `${H}.pushNotices == true && !empty(${H}.pushKey)` },
                do: [set(`${H}.pushAsk.request`, { worker: `${H}.pushWorker`, key: `${H}.pushKey`, at: AT })]
            },
            'effects.pushAsk': { request: `${H}.pushAsk.request`, browser: 'push', runs: 'client', status: `${H}.pushAsk.status`, value: `${H}.pushAsk.value`, error: `${H}.pushAsk.error` },
            ...whenThere('push-send', `${H}.pushAsk.value.endpoint`, set(`${H}.pushSave.request`, `${H}.pushAsk.value`)),
            ...posted('pushSave', H, '/notices/push'),
            // Sign out: the server ends the session and answers the sign-in page
            ...onPress('signout', [...PROFILE, 'signout'], set(`${H}.signout.request`, { at: AT })),
            ...posted('signout', H, '/signout'),
            ...answered('signout', H),
            // A refused request says why; a press on the same card or button works again
            ...Object.assign(
                {},
                ...['create', 'share', 'invite', 'editor', 'editorReset', 'homeEdit', 'homeReset', 'noticesRead', 'noticePrefs', 'pushAsk', 'pushSave'].map((name) =>
                    whenThere(`${name}-error`, `${H}.${name}.error`, set(`${H}.error`, '{{ $trigger.reason }}'), set(`${H}.accepting`, ''), set(`${H}.rejecting`, ''), set(`${H}.joining`, ''), set(`${H}.declining`, ''))
                )
            )
        },
        /** The other tabs, each shown in screenshots of its own */
        views: {
            orgs: { [`${H}.tab`]: 'orgs' },
            usage: { [`${H}.tab`]: 'usage' },
            notices: { [`${H}.tab`]: 'notices' },
            profile: { [`${H}.tab`]: 'profile' },
            persona: { [`${H}.editing`]: 'work' }
        },
        /** What the screenshots show: a person with a share waiting, an invite, requests and the admin's button */
        sample: {
            '$.data.apps': {
                'app-two': { id: 'app-two', name: 'An app shared with them', note: 'Someone · use', own: false, answered: false },
                'app-one': { id: 'app-one', name: 'An app of theirs', note: 'Changed 18 Nov 2026', own: true, answered: true, badge: 3 },
                'app-three': { id: 'app-three', name: 'A share they accepted', note: 'Someone · view only', own: false, answered: true }
            },
            '$.data.notices': {
                'notice-two': { id: 'notice-two', app: 'An app of theirs', title: 'A new message', body: 'Someone wrote to you.', href: '/notices/notice-two', read: false, when: '29 Dec, 09:12' },
                'notice-one': { id: 'notice-one', app: 'An app of theirs', title: 'A task is due', body: '', href: '/notices/notice-one', read: true, when: '28 Dec, 17:40' }
            },
            '$.data.orgs': { 'org-one': { id: 'org-one', name: 'An org of theirs', note: 'You are builder here.' } },
            '$.data.invites': { 'invite-one': { id: 'invite-one', name: 'Join an org', note: 'As builder · from someone' } },
            [H]: {
                requestsLine: '2 changes people asked for wait for your approval.',
                unread: 1,
                pushKey: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
                pushWorker: '/notices-worker.js',
                admin: true,
                name: 'Someone',
                email: 'someone@example.com',
                usageLine: 'You have used $1.20 of $5.00.',
                usageToday: 'Today: $0.20',
                usedCents: 120,
                totalCents: 500,
                usageTone: 'accent',
                persona: 'work',
                personas: { '-': { _label: 'The base settings' }, work: { _label: 'work' }, home: { _label: 'home' } },
                noPersonas: false,
                personaSets: {
                    work: { id: 'work', name: 'work', note: 'Appearance: Light · Motion: Reduced · English', mode: 'light', motion: 'reduced', language: 'en' },
                    home: { id: 'home', name: 'home', note: 'Appearance: Dark', mode: 'dark', motion: '-', language: '-' }
                }
            }
        }
    };
}
