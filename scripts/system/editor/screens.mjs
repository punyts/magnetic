import { hearingIds, hiddenBy, pageSpec, textsOf } from './common.mjs';
/** The app name of the screens board's page, in every workspace that has it */
export const SCREENS_APP = 'magnetic-screens';
/**
 * The node the page finds by its key wherever it is: the viewport, whose commands the editor's zoom runs. Its `content`
 * is the board, whose `theme` the page writes with the tile size
 */
export const SCREENS_KEYS = { canvas: 'canvas' };
const S = '$.data.screens';
/** The canvas's state path: its Space binding sets its own `hand` */
const CANVAS = `$.screens.home.children.${SCREENS_KEYS.canvas}`;
/** What the page script hears of the screens board (src/http/raised.ts) */
export const SCREENS_HEARING = {
    'headMore.press': { name: 'menu', from: 'row.id' },
    'cornerMore.press': { name: 'menu', from: 'row.id' },
    'close.press': { name: 'deselect', from: 'row.id' },
    'app.press': { name: 'press' },
    'app.menu': { name: 'menu' },
    'app.navigated': { name: 'navigated' },
    'add.press': { name: 'add' },
    'canvas.change': { name: 'view' },
    'canvas.press': { name: 'canvas' },
    'board.move': { name: 'move' },
    'canvas.key.space': { name: 'hand', send: 'on' },
    'canvas.keyup.space': { name: 'hand', send: 'off' },
    'screenMenu.close': { name: 'menuClosed' },
    'menuWorkOn.press': { name: 'menuWorkOn' },
    'menuTitle.change': { name: 'menuTitleText' },
    'menuTitleSave.press': { name: 'menuTitle' },
    'menuName.change': { name: 'menuNameText' },
    'menuNameSave.press': { name: 'menuName' },
    'menuEarlier.press': { name: 'menuEarlier' },
    'menuLater.press': { name: 'menuLater' },
    'menuHome.press': { name: 'menuHome' },
    'menuCopy.press': { name: 'menuCopy' },
    'menuDelete.press': { name: 'menuDelete' },
    'menuConfirm.press': { name: 'menuConfirm' },
    'menuCancel.press': { name: 'menuCancel' }
};
const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
/**
 * One card of the board, drawn for each record of `tiles`: the screen's title, its size and its ⋯ above the app on
 * that screen, the live one or a preview. In names the head goes (`noHead`) and the app shows only its name (it is not
 * active), and a corner over the screen's top right holds its ⋯ (`noMore`) and, for the screen chosen in names, a ×
 * that lets it go (`noClose`). The one tile of an app with no screens is Add a screen (`add`). The card fills its
 * row, gap included; it passes a press through and paints nothing, and holds the tile, which is as tall as its head
 * and screen, so the gap shows the canvas
 */
function tile(addFirst) {
    const tool = (icon, label, size, hidden, id) => ({
        component: 'button',
        icon,
        iconPosition: 'only',
        size,
        variant: size === 'lg' ? 'soft' : 'ghost',
        tone: 'neutral',
        '<-_title': label,
        ...(hidden !== undefined && hiddenBy(hidden)),
        '@id': id
    });
    return {
        component: 'panel',
        padding: 'none',
        passThrough: true,
        layout: { type: 'adhoc' },
        children: {
            tile: {
                component: 'panel',
                padding: 'none',
                placement: { x: '0px', y: '0px', width: '100%' },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    // Its title and ⋯ stand in from the screen's edges by the board's panel padding (EDGE in screens.ts), which has no height
                    head: {
                        component: 'panel',
                        padding: 'md',
                        '<-hidden': '$row.noHead',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            title: { component: 'text', textRole: 'title', '<-_text': '$row.title' },
                            note: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, '<-_text': '$row.note' },
                            more: tool('dots', '$row.moreLabel', 'md', undefined, 'headMore')
                        }
                    },
                    app: {
                        component: 'embeddedApp',
                        '<-app': '$row.app',
                        '<-appScreen': '$row.id',
                        '<-live': '$row.live',
                        '<-active': '$row.active',
                        '<-width': '$row.width',
                        '<-height': '$row.height',
                        '<-_label': '$row.title',
                        '<-hidden': '$row.add',
                        '@id': 'app'
                    },
                    add: {
                        component: 'button',
                        icon: 'plus',
                        variant: 'outline',
                        _title: addFirst,
                        '<-hidden': '$row.noAdd',
                        '@id': 'add'
                    }
                }
            },
            // Over the screen's top right, in names, where the head is gone: its buttons are a size of the board's and it
            // stands in from the screen's edges by EDGE, so they shrink with the card as the board zooms out
            corner: {
                component: 'panel',
                padding: 'none',
                passThrough: true,
                '<-hidden': '$row.noMore',
                placement: { right: '24px', y: '24px' },
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    more: tool('dots', '$row.moreLabel', 'lg', '$row.noMore', 'cornerMore'),
                    close: tool('x', '$row.closeLabel', 'lg', '$row.noClose', 'close')
                }
            }
        }
    };
}
/** The fields of a screen's menu, every one the state of a node of the dialog */
const MENU = { open: false, label: '', workOn: '', title: '', name: '', question: '', status: '', noStatus: true, confirming: false, notConfirming: true, noEarlier: true, noLater: true, noHome: true };
/**
 * A screen's menu, the board's dialog: work on the screen, its title and name, move it earlier or later, open the app
 * on it, copy or delete it; Delete asks in the dialog first. The page script fills it (`menu`, each field a node's own
 * state) and does what is pressed
 */
function menuDialog(t) {
    const m = (field) => `menu.${field}`;
    const button = (id, title, more = {}) => ({ component: 'button', variant: 'soft', ...(typeof title === 'string' ? { _title: title } : title), ...more, '@id': id });
    const row = (children) => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'end', wrap: true }, children });
    const field = (id, label, value, save) => row({
        field: { component: 'textField', _label: label, 'own:value': m(value), placement: { grow: 1 }, '@id': id },
        save: button(save, t['screens.save'])
    });
    return {
        component: 'modal',
        width: 'sm',
        'own:open': m('open'),
        'own:_title': m('label'),
        _closeLabel: t['screens.cancel'],
        '@id': 'screenMenu',
        body: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'md' },
            children: {
                actions: {
                    component: 'panel',
                    padding: 'none',
                    'own:hidden': m('confirming'),
                    layout: { type: 'column', gap: 'md' },
                    children: {
                        workOn: button('menuWorkOn', { 'own:_title': m('workOn') }, { tone: 'accent' }),
                        title: field('menuTitle', t['screens.titleLabel'], 'title', 'menuTitleSave'),
                        name: field('menuName', t['screens.nameLabel'], 'name', 'menuNameSave'),
                        order: row({
                            earlier: button('menuEarlier', t['screens.earlier'], { 'own:hidden': m('noEarlier') }),
                            later: button('menuLater', t['screens.later'], { 'own:hidden': m('noLater') })
                        }),
                        more: row({
                            home: button('menuHome', t['screens.makeHome'], { 'own:hidden': m('noHome') }),
                            copy: button('menuCopy', t['screens.copy']),
                            remove: button('menuDelete', t['screens.delete'], { tone: 'danger' })
                        })
                    }
                },
                confirm: {
                    component: 'panel',
                    padding: 'none',
                    'own:hidden': m('notConfirming'),
                    layout: { type: 'column', gap: 'md' },
                    children: {
                        question: { component: 'text', 'own:_text': m('question') },
                        answer: row({
                            remove: button('menuConfirm', t['screens.delete'], { variant: 'solid', tone: 'danger' }),
                            cancel: button('menuCancel', t['screens.cancel'], { variant: 'ghost' })
                        })
                    }
                },
                status: { component: 'text', textRole: 'caption', tone: 'danger', 'own:_text': m('status'), 'own:hidden': m('noStatus') }
            }
        }
    };
}
/**
 * The screens board as a page of Magnetic's (docs/design/magnetic-screens-board.md): every screen of the app on a canvas
 * that pans and zooms, in rows, the screen worked on live and the others previews of it. The page script
 * (`screens.ts`) writes its nodes' own state, named by the fields of `$.data.screens`, and hears it through the ids of its nodes only (`SCREENS_HEARING`):
 *
 * - It writes `tiles` (one record per screen: `id` the screen's name, `app`, `title`, `note`, `live`, `active`, `width`,
 *   `height`, its place in the rows as `column` and `row`, and the look of its head), `lanes` (the board's columns, one
 *   per place in a row), `view` ({ x, y, zoom }, the viewport's own), `names` (the cards show only their names and
 *   can be dragged) and `inset` (what the editor's panels cover). It writes the theme of the viewport's `content`, the board, with the tile size.
 * - It hears `press` and `menu` for a tile ({ app, screen }, or the screen's name from its ⋯), `navigated` when the
 *   live app moves itself ({ screen }), `move` when a card is dragged to another place ({ key, from, to, index }),
 *   `deselect` from the × of the screen chosen in names, `add` from Add a screen, `view` with the view once a pan or
 *   zoom ends, `canvas` for a press on the empty canvas, and `hand` (`on`, `off`) when Space is pressed and released
 *   on the canvas, whose own bindings set `hand`: while it is held every press pans the canvas.
 * - A screen's menu is the dialog `screenMenu` (`menuDialog`): the script writes `menu`, whose fields are its nodes'
 *   own state, and hears its buttons and fields (`menu<Action>`) and `menuClosed` when Escape or its × closes it.
 * - The editor's zoom runs the commands of the node keyed `canvas` (`SCREENS_KEYS`), wherever it is.
 */
export const SCREENS = pageSpec({
    records: [{ path: S, model: SCREENS_APP }],
    name: SCREENS_APP,
    title: 'Screens',
    themed: true,
    required: hearingIds(SCREENS_HEARING),
    keys: [SCREENS_KEYS.canvas],
    sample: {
        [S]: {
            tiles: [
                { id: 'home', app: '', title: 'Home', note: '1280 × 800', live: true, active: true, width: 1280, height: 800, column: 'c0', row: 0, add: false, noAdd: true, noHead: false, noMore: true, noClose: true, moreLabel: '', closeLabel: '' },
                { id: 'cart', app: '', title: 'Cart', note: '', live: false, active: false, width: 1280, height: 800, column: 'c1', row: 0, add: false, noAdd: true, noHead: false, noMore: true, noClose: true, moreLabel: '', closeLabel: '' }
            ],
            lanes: { c0: { _title: '' }, c1: { _title: '' } }
        }
    },
    models: {
        [SCREENS_APP]: [
            field('tiles', 'array', []),
            field('lanes', 'object', {}),
            field('view', 'object', { x: 0, y: 0, zoom: 1 }),
            field('names', 'boolean', false),
            field('inset', 'object', { top: 0, right: 0, bottom: 0, left: 0 }),
            field('hand', 'boolean', false),
            field('menu', 'object', MENU)
        ]
    },
    definition: () => {
        const t = textsOf('en');
        return {
            title: t['screens.board'],
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'none' },
                children: {
                    [SCREENS_KEYS.canvas]: {
                        component: 'viewport',
                        grid: true,
                        // The window less the borders around it: the editor's stage, the page's frame and its own panel
                        placement: { height: 'calc(100vh - 7px)' },
                        _label: t['screens.canvas'],
                        'own:x': 'view.x',
                        'own:y': 'view.y',
                        'own:zoom': 'view.zoom',
                        'own:inset': 'inset',
                        // Space held pans: every press on the canvas drags it, the live app and the cards included
                        'own:hand': 'hand',
                        on: {
                            'key.space': { command: 'set', target: `${CANVAS}.hand`, value: true },
                            'keyup.space': { command: 'set', target: `${CANVAS}.hand`, value: false }
                        },
                        '@id': 'canvas',
                        content: {
                            component: 'board',
                            key: 'id',
                            columnField: 'column',
                            orderField: 'row',
                            labelField: 'title',
                            bare: true,
                            'own:columns': 'lanes',
                            'own:records': 'tiles',
                            'own:movable': 'names',
                            card: tile(t['screens.addFirst']),
                            '@id': 'board'
                        }
                    },
                    menu: menuDialog(t)
                }
            }
        };
    }
});
