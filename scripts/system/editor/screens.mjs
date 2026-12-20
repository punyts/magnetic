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
    // the live card's Preview and Code, heard as the editor's own switch (src/http/code.ts)
    'headCode.change': { name: 'codeMode' },
    'cornerMore.press': { name: 'menu', from: 'row.id' },
    'close.press': { name: 'deselect', from: 'row.id' },
    'app.press': { name: 'press' },
    'app.menu': { name: 'menu' },
    'app.navigated': { name: 'navigated' },
    'box.press': { name: 'box', from: 'row.path' },
    'pick.press': { name: 'box', from: 'row.path' },
    'pick.hover': { name: 'pickHover', from: 'row' },
    'dropZone.hover': { name: 'dropHover', from: 'row.key' },
    'dropZone.press': { name: 'dropZone', from: 'row', merge: 'at' },
    'dropZone.drop': { name: 'dropZone', from: 'row', merge: 'at' },
    'xcrumb.press': { name: 'xrayFocus', from: 'row.path' },
    'xifocus.press': { name: 'xrayFocus', from: 'row.path' },
    'xcfocus.press': { name: 'xrayFocus', from: 'row.path' },
    'xipart.press': { name: 'box', from: 'row.path' },
    'xcpart.press': { name: 'box', from: 'row.path' },
    'xhprops.press': { name: 'box', from: 'row.path' },
    'xiprops.press': { name: 'box', from: 'row.path' },
    'xcprops.press': { name: 'box', from: 'row.path' },
    'xhremove.press': { name: 'xrayRemove', from: 'row.path' },
    'xiremove.press': { name: 'xrayRemove', from: 'row.path' },
    'xcremove.press': { name: 'xrayRemove', from: 'row.path' },
    'xhadd.press': { name: 'xrayAdd', from: 'row' },
    'xiadd.press': { name: 'xrayAdd', from: 'row' },
    'xhunit.press': { name: 'xrayUnit', from: 'row.unit' },
    'xiunit.press': { name: 'xrayUnit', from: 'row.unit' },
    'xcunit.press': { name: 'xrayUnit', from: 'row.unit' },
    'xlogic.press': { name: 'xrayUnit', from: 'row.path' },
    'xask.press': { name: 'xrayAsk', from: 'row.path' },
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
/**
 * The x-ray of the live card in the Layout, Data or Logic layer: a solid panel over the app, which takes the presses
 * over it, holding the view the app node reads into `xrayView` (embeddedApp's `xray` and `focus`), drawn through a
 * `repeat` so each press carries the record it is in as its row. The focused container shows the crumbs to it (each
 * focuses its container, `xcrumb`) with its tools, its children in its own flow (a container a dashed card with its
 * children set in under its head, a part a filled row), its + in Layout, and the paths (Data, which ask the agent) or
 * units (Logic, which open the unit) the screen uses as chips. A container's name focuses it, a part's opens it in the
 * inspector, as each pencil does; × deletes a node (Layout); a unit's line opens the unit. It is laid out at two thirds
 * of the app's pixels and drawn back up (`overlayZoom`), so it is half as large again and scales with the board's zoom
 * as the screen does
 */
function xray(t) {
    const tool = (icon, title, hidden, id) => ({ component: 'button', icon, iconPosition: 'only', variant: 'ghost', size: 'sm', tone: 'neutral', _title: title, ...(hidden !== undefined && { '<-hidden': hidden }), '@id': id });
    const note = (text, hidden) => ({ component: 'text', muted: true, textRole: 'caption', _text: text, '<-hidden': hidden });
    const add = (id) => ({ component: 'button', icon: 'plus', iconPosition: 'only', variant: 'outline', size: 'sm', corners: 'pill', _title: t['views.xrayAdd'], '<-hidden': '$row.hideAdd', '@id': id });
    // A row draws no border: the cards' border width would otherwise reach it and its own rows, a pixel above and below each
    const row = (children, more = {}) => ({ component: 'panel', padding: 'none', theme: { panel: { border: { width: '0px' } } }, layout: { type: 'row', gap: 'sm', align: 'center' }, children, ...more });
    const grow = { component: 'panel', padding: 'none', passThrough: true, placement: { grow: 1 } };
    // The editor's theme draws panels without a border; a card of the x-ray draws its own
    const edge = { panel: { border: { width: '1px' } } };
    // What is set in under a node's name: a spacer, then the content taking the rest of the row
    const inset = (width, content, hidden) => row({ indent: { component: 'panel', padding: 'none', passThrough: true, placement: { basis: width } }, content: { ...content, placement: { grow: 1 } } }, { '<-hidden': hidden });
    // A node's lines: what it links to or runs, a unit's line opening the unit; set in under the node's name
    const lines = (unit) => inset('16px', {
        component: 'repeat',
        '<-items': '$row.lines',
        gap: 'none',
        row: row({
            text: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.text', '<-hidden': '$row.hideText' },
            unit: { component: 'button', variant: 'link', size: 'sm', '<-_title': '$row.text', '<-hidden': '$row.hideUnit', '@id': unit }
        })
    }, '$row.hideLines');
    // A node on one line: a container focuses (›), a part opens in the inspector; its tools at the end
    const line = (ids, look) => row({
        focus: { component: 'button', variant: look, size: 'sm', truncate: 1, '<-_title': '$row.label', '<-hidden': '$row.hideCard', '@id': ids.focus },
        part: { component: 'button', variant: look, size: 'sm', truncate: 1, '<-_title': '$row.label', '<-hidden': '$row.hidePart', '@id': ids.part },
        gap: grow,
        props: tool('pencil', t['views.xrayProperties'], undefined, ids.props),
        remove: tool('x', t['views.xrayDelete'], '$row.hideRemove', ids.remove)
    });
    const notes = { noHandler: note(t['views.noHandler'], '$row.hideNoHandler'), noLink: note(t['views.noLink'], '$row.hideNoLink') };
    // A part of a card: its line, its lines and what it lacks
    const child = {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: { line: line({ focus: 'xcfocus', part: 'xcpart', props: 'xcprops', remove: 'xcremove' }, 'ghost'), lines: lines('xcunit'), ...notes }
    };
    // A child of the focus: a container is a dashed card with its children set in under its head and a +, a part a filled row
    const item = {
        component: 'panel',
        '<-bordered': '$row.container',
        theme: edge,
        '<-dashed': '$row.container',
        padding: 'sm',
        // Compact: the head, its children and its + sit line to line, each line a small button's height
        layout: { type: 'column', gap: 'none' },
        children: {
            line: line({ focus: 'xifocus', part: 'xipart', props: 'xiprops', remove: 'xiremove' }, 'soft'),
            lines: lines('xiunit'),
            ...notes,
            children: inset('8px', { component: 'repeat', '<-items': '$row.children', gap: 'none', row: child }, '$row.hideChildren'),
            // The + keeps a little space from the part above it
            add: {
                component: 'panel',
                padding: 'none',
                '<-hidden': '$row.hideAdd',
                layout: { type: 'column', gap: 'none' },
                children: { space: { component: 'panel', padding: 'none', passThrough: true, placement: { height: '6px' }, children: {} }, add: add('xiadd') }
            }
        }
    };
    // The focus: the crumbs to it and its tools, its lines, its children in its own flow, its +, and the paths or units as chips
    const focus = {
        component: 'panel',
        // A small control is 20px high in here, not 32px, and the text leading 1, so the line a button sits in (on the
        // text's baseline) is no taller than the button and each line of the x-ray is 20px; its text is a step larger
        theme: {
            ...edge,
            size: { control: { sm: '{scale.size.2}' } },
            text: { body: { size: '{font.size.4}', leading: '1' }, label: { size: '{font.size.3}' }, caption: { size: '{font.size.2}' } }
        },
        padding: 'md',
        layout: { type: 'column', gap: 'sm' },
        children: {
            // A little more room above the crumbs than the padding gives
            lead: { component: 'panel', padding: 'none', passThrough: true, placement: { height: '8px' }, children: {} },
            top: row({
                crumbs: {
                    component: 'repeat',
                    '<-items': '$row.crumbs',
                    direction: 'row',
                    // A crumb is a link with no padding, so the same small gap sits on each side of a ›
                    gap: 'sm',
                    align: 'start',
                    row: row({
                        link: { component: 'button', variant: 'link', size: 'sm', '<-_title': '$row.key', '<-hidden': '$row.hideLink', '@id': 'xcrumb' },
                        next: { component: 'text', muted: true, _text: '›', '<-hidden': '$row.hideLink' },
                        now: { component: 'text', textRole: 'label', '<-_text': '$row.key', '<-hidden': '$row.hideNow' }
                    })
                },
                gap: grow,
                props: tool('pencil', t['views.xrayProperties'], undefined, 'xhprops'),
                remove: tool('x', t['views.xrayDelete'], '$row.hideRemove', 'xhremove')
            }),
            lines: lines('xhunit'),
            items: { component: 'repeat', '<-items': '$row.items', '<-hidden': '$row.hideItems', '<-direction': '$row.flow', '<-equal': '$row.grow', gap: 'sm' },
            empty: { component: 'text', muted: true, _text: t['views.xrayEmpty'], '<-values': '$row.values', '<-hidden': '$row.hideEmpty' },
            add: add('xhadd'),
            chips: {
                component: 'repeat',
                '<-items': '$row.chips',
                '<-hidden': '$row.hideChips',
                direction: 'wrap',
                align: 'start',
                gap: 'sm',
                row: row({
                    path: { component: 'button', variant: 'outline', size: 'sm', '<-_title': '$row.label', '<-hidden': '$row.hidePath', '@id': 'xask' },
                    unit: { component: 'button', variant: 'outline', size: 'sm', '<-_title': '$row.label', '<-hidden': '$row.hideUnit', '@id': 'xlogic' }
                })
            }
        }
    };
    focus.children.items.row = item;
    // It covers the screen edge to edge, however short the focus is, and scrolls it: the focus is the screen, so it keeps
    // no margin and no rounded corners
    return {
        component: 'panel',
        bordered: true,
        corners: 'square',
        theme: edge,
        overflow: 'scroll',
        padding: 'none',
        '<-hidden': '$row.noXray',
        placement: { x: '0px', y: '0px', right: '0px', bottom: '0px' },
        layout: { type: 'column', gap: 'none' },
        children: { view: { component: 'repeat', '<-items': '#app.xrayView', equal: true, placement: { grow: 1 }, row: focus } }
    };
}

function tile(addFirst, t) {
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
                            code: { component: 'segmented', size: 'sm', _label: t['code.mode'], options: { preview: { _label: t['code.preview'] }, code: { _label: t['code.code'] } }, '<-value': '$row.mode', '<-hidden': '$row.noCode', '@id': 'headCode' },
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
                        '<-measure': '$row.measure',
                        '<-marks': '$row.marks',
                        '<-xray': '$row.xray',
                        '<-focus': '$row.focus',
                        '<-overlayZoom': '$row.overlayZoom',
                        '<-drop': '$row.drop',
                        '<-dropAt': '$row.dropAt',
                        // The Boxes layer: the live app's real layout drawn over it in its own pixels, each node's content box
                        // shaded, its box outlined and its component named; a press on a box raises its path
                        overlay: {
                            component: 'panel',
                            padding: 'none',
                            passThrough: true,
                            layout: { type: 'adhoc' },
                            children: {
                                boxes: {
                                    component: 'drawing',
                                    '<-hidden': '$row.noBoxes',
                                    placement: { x: '0px', y: '0px', right: '0px', bottom: '0px' },
                                    '<-viewBox': '$row.viewBox',
                                    fit: 'stretch',
                                    // The drawing's height token, filled: it covers the whole card
                                    theme: { drawing: { height: '100%' } },
                                    colors: 'theme',
                                    children: {
                                        inner: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.boxes',
                                            row: { component: 'rect', '<-x': '$row.innerX', '<-y': '$row.innerY', '<-width': '$row.innerWidth', '<-height': '$row.innerHeight', fill: '{color.accent.base}', opacity: 0.06 }
                                        },
                                        outline: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.boxes',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', stroke: '{color.accent.base}', strokeWidth: 1, interactive: true, '<-_label': '$row.path', '@id': 'box' }
                                        },
                                        tags: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.boxes',
                                            row: { component: 'drawText', '<-x': '$row.x', '<-y': '$row.y', '<-_text': '$row.component', baseline: 'hanging', fontSize: 11, fill: '{color.accent.base}' }
                                        }
                                    }
                                },
                                // The inspector's layer with the Select and Place tools: it covers the app, so the app takes no
                                // presses; each measured node is a box that selects it when pressed and marks it when the pointer
                                // is over it, and the marks (the selection solid, the hovered part dashed with its layout's gaps
                                // and cells) are outlined over them, each tagged on the line above its box. While a part is
                                // placed (drop), the app's drop zones tile its containers over the boxes: the pointer over one
                                // shows its container and the line where the part goes, a press or a drag let go there drops it,
                                // and every section it can go in is outlined dashed with its name and layout
                                inspect: {
                                    component: 'drawing',
                                    '<-hidden': '$row.noInspect',
                                    placement: { x: '0px', y: '0px', right: '0px', bottom: '0px' },
                                    '<-viewBox': '$row.viewBox',
                                    fit: 'stretch',
                                    // Clear, so the app shows through it
                                    theme: { drawing: { height: '100%', background: 'transparent' } },
                                    colors: 'theme',
                                    children: {
                                        pick: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.boxes',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', interactive: true, '<-_label': '$row.path', '@id': 'pick' }
                                        },
                                        layout: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.markedLayout',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: '{color.accent.base}', opacity: 0.14 }
                                        },
                                        outline: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.marked',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', stroke: '{color.accent.base}', '<-strokeWidth': '$row.strokeWidth', '<-dash': '$row.dash' }
                                        },
                                        tags: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.marked',
                                            row: {
                                                component: 'drawGroup',
                                                '<-x': '$row.x',
                                                '<-y': '$row.y',
                                                children: {
                                                    chip: { component: 'rect', x: 0, '<-y': '$row.tagTop', '<-width': '$row.tagWidth', '<-height': '$row.tagHeight', '<-radius': '$row.tagRadius', fill: '{color.accent.base}' },
                                                    label: { component: 'drawText', '<-x': '$row.tagTextX', '<-y': '$row.tagTextY', '<-_text': '$row.tag', baseline: 'alphabetic', '<-fontSize': '$row.tagSize', fill: '{color.accent.on}' }
                                                }
                                            }
                                        },
                                        sections: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.dropSections',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', stroke: '{color.accent.base}', '<-strokeWidth': '$row.strokeWidth', '<-dash': '$row.dash', opacity: 0.6 }
                                        },
                                        sectionTags: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.dropSections',
                                            row: { component: 'drawText', '<-x': '$row.x', '<-y': '$row.y', '<-_text': '$row.label', baseline: 'hanging', '<-fontSize': '$row.tagSize', fill: '{color.accent.base}', opacity: 0.8 }
                                        },
                                        target: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.dropTarget',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', stroke: '{color.accent.base}', '<-strokeWidth': '$row.strokeWidth' }
                                        },
                                        targetTags: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.dropTarget',
                                            row: { component: 'drawText', '<-x': '$row.x', '<-y': '$row.y', '<-_text': '$row.label', baseline: 'alphabetic', '<-fontSize': '$row.tagSize', fill: '{color.accent.base}' }
                                        },
                                        line: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.dropLine',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: '{color.accent.base}' }
                                        },
                                        zones: {
                                            component: 'drawRepeat',
                                            '<-records': '#app.dropZones',
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', interactive: true, '<-_label': '$row.label', '@id': 'dropZone' }
                                        }
                                    }
                                },
                                xray: xray(t)
                            }
                        },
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
                { id: 'home', app: '', title: 'Home', note: '1280 × 800', live: true, active: true, width: 1280, height: 800, measure: [], noBoxes: true, noInspect: true, marks: [], xray: '', focus: '', noXray: true, overlayZoom: 1, drop: {}, dropAt: '', viewBox: { x: 0, y: 0, width: 1280, height: 800 }, column: 'c0', row: 0, add: false, noAdd: true, noHead: false, noCode: false, mode: 'preview', noMore: true, noClose: true, moreLabel: '', closeLabel: '' },
                { id: 'cart', app: '', title: 'Cart', note: '', live: false, active: false, width: 1280, height: 800, measure: [], noBoxes: true, noInspect: true, marks: [], xray: '', focus: '', noXray: true, overlayZoom: 1, drop: {}, dropAt: '', viewBox: { x: 0, y: 0, width: 1280, height: 800 }, column: 'c1', row: 0, add: false, noAdd: true, noHead: false, noCode: false, mode: 'preview', noMore: true, noClose: true, moreLabel: '', closeLabel: '' }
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
                            card: tile(t['screens.addFirst'], t),
                            '@id': 'board'
                        }
                    },
                    menu: menuDialog(t)
                }
            }
        };
    }
});
