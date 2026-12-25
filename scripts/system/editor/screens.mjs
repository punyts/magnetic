import { hearingIds, textsOf, zoomRules } from './common.mjs';
/** The app name of the screens board's page, in every workspace that has it */
export const SCREENS_APP = 'magnetic-screens';
/**
 * The node the page finds by its key wherever it is: the viewport, whose commands the editor's zoom runs. Its `content`
 * is the board, whose `theme` the page writes with the tile size
 */
export const SCREENS_KEYS = { canvas: 'canvas' };
const S = '$.data.screens';
/** What the page script hears of the screens board: nothing; the page folds what its nodes raise in its own logic */
export const SCREENS_HEARING = {};
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;
const set = (target, value) => ({ command: 'set', target, value });
const now = '{{ nowMs() }}';
/** What a node raised, kept at `on.<kind>` until the board's logic takes it (stateui-components' `BOARD_RAISED`) */
const raise = (kind, value = '$event') => set(`${S}.on.${kind}`, value);
/** A press for the inspector, which the editor's page script still does (6i): `relay` */
const relay = (kind, value) => set(`${S}.on.${kind}`, value);
const RAISED = ['press', 'menu', 'navigated', 'deselect', 'canvas', 'add', 'move', 'hover', 'dropHover', 'xray', 'codeMode', 'menuClosed', 'menuWorkOn', 'menuTitleText', 'menuTitle', 'menuNameText', 'menuName', 'menuEarlier', 'menuLater', 'menuHome', 'menuCopy', 'menuDelete', 'menuConfirm', 'menuCancel'];
const RELAYED = ['box', 'xrayRemove', 'xrayAdd', 'xrayUnit', 'xrayAsk', 'dropZone', 'blockZone'];
/** The words the board's computes read, each a hidden text of the page (`bdW_<word>`), so the page's locale translates them */
const WORDS = {
    screens_addFirst: 'screens.addFirst',
    screens_more: 'screens.more',
    screens_namesOnly: 'screens.namesOnly',
    screens_menu: 'screens.menu',
    screens_workOn: 'screens.workOn',
    screens_deleteConfirm: 'screens.deleteConfirm',
    screens_titleRule: 'screens.titleRule',
    screens_nameRule: 'screens.nameRule',
    screens_isHome: 'screens.isHome',
    views_changedElsewhere: 'views.changedElsewhere',
    inspect_changeRefused: 'inspect.changeRefused',
    inspect_requestFailed: 'inspect.requestFailed',
    zone_app: 'inspect.zoneApp',
    zone_first: 'inspect.zoneFirst',
    zone_after: 'inspect.zoneAfter'
};
/** What the board shows, from what it holds (`boardShown`), at the page's fields; its sizes are the board's own theme */
const SHOWN = ['tiles', 'lanes', 'names', 'view', 'hand', 'menu', 'rows', 'current', 'isHome', 'notHome', 'status', 'noStatus', 'noScreens', 'clearNew', 'go', 'zoom', 'pick', 'places', 'write', 'keep', 'unplaced'];
/**
 * The board's logic (docs/design/editor-all-stateui.md, 6h). `boardStep` folds into what the board holds (`held`)
 * every source that changed: what the editor hands the page (the screens listed, the frame, the free and stage areas,
 * the address, the settings, the Screens panel's asks, a pan, what is placed, the tool, Escape and the screens write's
 * answer), the view kept on the server, the canvas's view and what the page's nodes raised (`got`). `boardShown`
 * draws it: the cards, the board's sizes, the view, the menu, and what goes back to the editor (the panel's rows and
 * status, where the address goes, the zoom, the screen to zoom into, the cards' places, the write to send). The view
 * is read from the server once the app is known, and kept there once a run of pans and zooms rests
 */
const BOARD_LOGIC = {
    ...zoomRules(S, 'screens', [set(`${S}.ask`, { ask: 'fit', at: now })]),
    'computes.boardWords': { inputs: Object.fromEntries(Object.keys(WORDS).map((word) => [word, `#bdW_${word}._text`])), run: fn('sideWords'), outputs: { words: `${S}.words` }, runs: 'browser' },
    ...Object.fromEntries(RAISED.map((kind) => [`rules.raised_${kind}`, {
        when: { path: `${S}.on.${kind}`, if: `${S}.on.${kind} != null` },
        do: [set(`${S}.got.${kind}`, { value: `{{ ${S}.on.${kind} }}`, at: now }), set(`${S}.on.${kind}`, null)],
        runs: 'browser'
    }])),
    ...Object.fromEntries(RELAYED.map((kind) => [`rules.relayed_${kind}`, {
        when: { path: `${S}.on.${kind}`, if: `${S}.on.${kind} != null` },
        do: [set(`${S}.relay`, { kind, value: `{{ ${S}.on.${kind} }}`, point: `{{ ${S}.on.point }}`, at: now }), set(`${S}.on.${kind}`, null)],
        runs: 'browser'
    }])),
    // Preview and Code of the live card: the editor's Code mode
    'rules.codeMode': {
        when: { path: `${S}.got.codeMode` },
        do: [set(`${S}.codeAsk`, { mode: `{{ ${S}.got.codeMode.value.value ?? ${S}.got.codeMode.value }}`, at: now })],
        runs: 'browser'
    },
    'rules.written': {
        when: { path: `${S}.writeStatus.state`, is: 'ready' },
        do: [set(`${S}.written`, { state: 'ready', value: `{{ ${S}.writeValue }}`, at: now })],
        runs: 'browser'
    },
    'rules.refused': {
        when: { path: `${S}.writeStatus.state`, is: 'error' },
        do: [set(`${S}.written`, { state: 'error', error: `{{ ${S}.writeError }}`, at: now })],
        runs: 'browser'
    },
    'computes.boardStep': {
        inputs: {
            held: `${S}.held`,
            ...Object.fromEntries(['frame', 'settings', 'area', 'address', 'kept', 'list', 'written', 'dropping', 'tool', 'view', 'pan', 'escape', 'ask', 'got', 'words'].map((name) => [name, `${S}.${name}`]))
        },
        run: fn('boardStep'),
        outputs: { next: `${S}.next` },
        runs: 'browser'
    },
    // What the step folded is what the board holds; the step reads it with the next event
    'rules.boardNext': { when: { path: `${S}.next` }, do: [set(`${S}.held`, `{{ ${S}.next }}`)], runs: 'browser' },
    'computes.boardShown': {
        inputs: Object.fromEntries(['held', 'app', 'editing', 'tool', 'layers', 'mark', 'codeMode', 'space', 'blockZones', 'words'].map((name) => [name, `${S}.${name}`])),
        run: fn('boardShown'),
        outputs: {
            ...Object.fromEntries(SHOWN.map((name) => [name, `${S}.${name === 'view' ? 'shownView' : name}`])),
            // A library block's zones over the board (6k): the free area, or the gaps between the cards
            zoneRects: `${S}.zoneRects`,
            noZones: `${S}.noZones`,
            zonesBox: `${S}.zonesBox`,
            theme: '#board.theme'
        },
        runs: 'browser'
    },
    // The view the board sets goes to the canvas, which the step then hears as its own view and lets be
    // The menu's dialog is open by its own state: the board opens and closes it
    'rules.boardMenu': { when: { path: `${S}.menu` }, do: [set('#screenMenu.open', `{{ ${S}.menu.open }}`)], runs: 'browser' },
    'rules.boardView': { when: { path: `${S}.shownView` }, do: [set(`${S}.view`, `{{ ${S}.shownView }}`)], runs: 'browser' },
    // Where the person left the view is theirs on the server, so it follows them to any browser: read once the app is known
    'rules.place': { when: { path: `${S}.app`, if: `${S}.app != ''` }, do: [set(`${S}.keptRead.request`, { app: `{{ ${S}.app }}`, view: 'screens' })], runs: 'browser' },
    'effects.boardKept': { request: `${S}.keptRead.request`, method: 'GET', route: '/edit/{app}/views/kept', status: `${S}.keptRead.status`, value: `${S}.keptRead.value`, error: `${S}.keptRead.error` },
    'rules.placed': { when: { path: `${S}.keptRead.status.state`, is: 'ready' }, do: [set(`${S}.kept`, { value: `{{ ${S}.keptRead.value.place ?? null }}`, at: now })], runs: 'browser' },
    // A refused read opens on the fit
    'rules.notPlaced': { when: { path: `${S}.keptRead.status.state`, is: 'error' }, do: [set(`${S}.kept`, { value: null, at: now })], runs: 'browser' },
    // Kept once a run of pans and zooms rests; a refusal only loses the place
    'rules.keep': { when: { path: `${S}.keep`, debounce: 600, if: `${S}.keep != null` }, do: [set(`${S}.keepWrite.request`, `{{ ${S}.keep }}`)], runs: 'browser' },
    'effects.boardKeep': { request: `${S}.keepWrite.request`, method: 'POST', route: '/edit/{app}/views/kept', status: `${S}.keepWrite.status`, error: `${S}.keepWrite.error` }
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
/** What each press of the x-ray does: a container to show, a part to open, delete or add into, a unit to open, a path to ask about */
const XRAY_PRESSES = {"xcrumb":["xray","$row.path"],"xifocus":["xray","$row.path"],"xcfocus":["xray","$row.path"],"xipart":["box","$row.path"],"xcpart":["box","$row.path"],"xhprops":["box","$row.path"],"xiprops":["box","$row.path"],"xcprops":["box","$row.path"],"xhremove":["xrayRemove","$row.path"],"xiremove":["xrayRemove","$row.path"],"xcremove":["xrayRemove","$row.path"],"xhadd":["xrayAdd","$row"],"xiadd":["xrayAdd","$row"],"xhunit":["xrayUnit","$row.unit"],"xiunit":["xrayUnit","$row.unit"],"xcunit":["xrayUnit","$row.unit"],"xlogic":["xrayUnit","$row.path"],"xask":["xrayAsk","$row.path"]};
const xrayPress = (id) => ({ on: { press: [(XRAY_PRESSES[id][0] === 'xray' ? raise : relay)(XRAY_PRESSES[id][0], XRAY_PRESSES[id][1])] } });
function xray(t) {
    const tool = (icon, title, hidden, id) => ({ component: 'button', icon, iconPosition: 'only', variant: 'ghost', size: 'sm', tone: 'neutral', _title: title, ...(hidden !== undefined && { '<-hidden': hidden }), '@id': id, ...xrayPress(id) });
    const note = (text, hidden) => ({ component: 'text', muted: true, textRole: 'caption', _text: text, '<-hidden': hidden });
    const add = (id) => ({ component: 'button', icon: 'plus', iconPosition: 'only', variant: 'outline', size: 'sm', corners: 'pill', _title: t['views.xrayAdd'], '<-hidden': '$row.hideAdd', '@id': id, ...xrayPress(id) });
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
            unit: { component: 'button', variant: 'link', size: 'sm', '<-_title': '$row.text', '<-hidden': '$row.hideUnit', '@id': unit, ...xrayPress(unit) }
        })
    }, '$row.hideLines');
    // A node on one line: a container focuses (›), a part opens in the inspector; its tools at the end
    const line = (ids, look) => row({
        focus: { component: 'button', variant: look, size: 'sm', truncate: 1, '<-_title': '$row.label', '<-hidden': '$row.hideCard', '@id': ids.focus, ...xrayPress(ids.focus) },
        part: { component: 'button', variant: look, size: 'sm', truncate: 1, '<-_title': '$row.label', '<-hidden': '$row.hidePart', '@id': ids.part, ...xrayPress(ids.part) },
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
        '<-variant': '$row.container',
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
                        link: { component: 'button', variant: 'link', size: 'sm', '<-_title': '$row.key', '<-hidden': '$row.hideLink', '@id': 'xcrumb', ...xrayPress('xcrumb') },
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
                    path: { component: 'button', variant: 'outline', size: 'sm', '<-_title': '$row.label', '<-hidden': '$row.hidePath', '@id': 'xask', ...xrayPress('xask') },
                    unit: { component: 'button', variant: 'outline', size: 'sm', '<-_title': '$row.label', '<-hidden': '$row.hideUnit', '@id': 'xlogic', ...xrayPress('xlogic') }
                })
            }
        }
    };
    focus.children.items.row = item;
    // It covers the screen edge to edge, however short the focus is, and scrolls it: the focus is the screen, so it keeps
    // no margin and no rounded corners
    return {
        component: 'panel',
        variant: 'outline',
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
    const tool = (icon, label, size, hidden, id, press) => ({
        component: 'button',
        icon,
        iconPosition: 'only',
        size,
        variant: size === 'lg' ? 'soft' : 'ghost',
        tone: 'neutral',
        '<-_title': label,
        ...(hidden !== undefined && { '<-hidden': hidden }),
        '@id': id,
        on: { press }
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
                            code: { component: 'segmented', size: 'sm', _label: t['code.mode'], options: { preview: { _label: t['code.preview'] }, code: { _label: t['code.code'] } }, '<-value': '$row.mode', '<-hidden': '$row.noCode', '@id': 'headCode', on: { change: [raise('codeMode')] } },
                            more: tool('dots', '$row.moreLabel', 'md', undefined, 'headMore', [raise('menu', '$row.id')])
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
                        on: { press: [raise('press')], menu: [raise('menu')], navigated: [raise('navigated')] },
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
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', stroke: '{color.accent.base}', strokeWidth: 1, interactive: true, '<-_label': '$row.path', '@id': 'box', on: { press: [relay('box', '$row.path')] } }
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
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', interactive: true, '<-_label': '$row.path', '@id': 'pick', on: { press: [relay('box', '$row.path')], hover: [raise('hover', '$row')] } }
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
                                            row: { component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: 'transparent', interactive: true, '<-_label': '$row.label', '@id': 'dropZone', on: { hover: [raise('dropHover', '$row.key')], press: [set(`${S}.on.point`, '$event'), relay('dropZone', '$row')], drop: [set(`${S}.on.point`, '$event'), relay('dropZone', '$row')] } }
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
                        '@id': 'add',
                        on: { press: [raise('add', true)] }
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
                    more: tool('dots', '$row.moreLabel', 'lg', '$row.noMore', 'cornerMore', [raise('menu', '$row.id')]),
                    close: tool('x', '$row.closeLabel', 'lg', '$row.noClose', 'close', [raise('deselect', '$row.id')])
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
    const m = (field) => `${S}.menu.${field}`;
    const button = (id, title, more = {}) => ({ component: 'button', variant: 'soft', ...(typeof title === 'string' ? { _title: title } : title), ...more, '@id': id, on: { press: [raise(id, true)] } });
    const row = (children) => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'end', wrap: true }, children });
    const field = (id, label, value, save) => row({
        field: { component: 'textField', _label: label, '<-value': m(value), placement: { grow: 1 }, '@id': id, on: { change: [raise(`${id}Text`, '$event.value')] } },
        save: { ...button(save, t['screens.save']), on: { press: [raise(id, true)] } }
    });
    return {
        component: 'modal',
        width: 'sm',
        '<-_title': m('label'),
        _closeLabel: t['screens.cancel'],
        '@id': 'screenMenu',
        on: { close: [raise('menuClosed', true)] },
        body: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'md' },
            children: {
                actions: {
                    component: 'panel',
                    padding: 'none',
                    '<-hidden': m('confirming'),
                    layout: { type: 'column', gap: 'md' },
                    children: {
                        workOn: button('menuWorkOn', { '<-_title': m('workOn') }, { tone: 'accent' }),
                        title: field('menuTitle', t['screens.titleLabel'], 'title', 'menuTitleSave'),
                        name: field('menuName', t['screens.nameLabel'], 'name', 'menuNameSave'),
                        order: row({
                            earlier: button('menuEarlier', t['screens.earlier'], { '<-hidden': m('noEarlier') }),
                            later: button('menuLater', t['screens.later'], { '<-hidden': m('noLater') })
                        }),
                        more: row({
                            home: button('menuHome', t['screens.makeHome'], { '<-hidden': m('noHome') }),
                            copy: button('menuCopy', t['screens.copy']),
                            remove: button('menuDelete', t['screens.delete'], { tone: 'danger' })
                        })
                    }
                },
                confirm: {
                    component: 'panel',
                    padding: 'none',
                    '<-hidden': m('notConfirming'),
                    layout: { type: 'column', gap: 'md' },
                    children: {
                        question: { component: 'text', '<-_text': m('question') },
                        answer: row({
                            remove: button('menuConfirm', t['screens.delete'], { variant: 'solid', tone: 'danger' }),
                            cancel: button('menuCancel', t['screens.cancel'], { variant: 'ghost' })
                        })
                    }
                },
                status: { component: 'text', textRole: 'caption', tone: 'danger', '<-_text': m('status'), '<-hidden': m('noStatus') }
            }
        }
    };
}
/**
 * The screens board as a page of Magnetic's (docs/design/magnetic-screens-board.md): every screen of the app on a canvas
 * that pans and zooms, in rows, the screen worked on live and the others previews of it, drawn and changed through its
 * own logic (`BOARD_LOGIC`). The editor hands it, through its embeddedApp's inputs (`BOARD_BOUND` in editor.mjs), the
 * app, whether the editor shows, its tool, layers, selection and Code mode, the screens listed, the frame, the areas its
 * panels leave, the address, the board's settings, the Screens panel's asks, a pan, what is placed, Escape and how the
 * screens write stands; and takes back the panel's rows and status, the screen worked on, where the address goes, the
 * zoom, the screen to zoom into, the cards' places, the write to send, the Code mode asked and the inspector's presses
 * (`relay`: a box, the x-ray's parts and units, a drop zone).
 *
 * - Each card is a record of `tiles` (`id` the screen's name, `app`, `title`, `note`, `live`, `active`, `width`,
 *   `height`, its place in the rows as `column` and `row`, and the look of its head); `lanes` are the board's columns;
 *   `view` is the viewport's; `names` makes every card show only its name and lets it be dragged.
 * - What a node raises (a card pressed, its ⋯, the live app moving, a card dragged, Add a screen, the menu's buttons and
 *   fields) is kept at `on.<kind>` and taken as `got.<kind>`, stamped, so the same press again is a change.
 * - A screen's menu is the dialog `screenMenu`, whose nodes link the fields of `menu`.
 * - The editor's zoom runs the commands of the node keyed `canvas` (`SCREENS_KEYS`), wherever it is.
 *
 * Its source: the editor splits it with what it binds into it (pages.mjs).
 */
export const SCREENS_SOURCE = {
    records: [{ path: S, model: SCREENS_APP }],
    name: SCREENS_APP,
    title: 'Screens',
    themed: true,
    required: hearingIds(SCREENS_HEARING),
    logic: BOARD_LOGIC,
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
            // What the editor hands the page
            field('app', 'string', ''),
            field('editing', 'boolean', true),
            field('tool', 'string', 'use'),
            field('layers', 'object', {}),
            field('mark', 'any', null),
            field('codeMode', 'string', ''),
            field('list', 'object', {}),
            field('frame', 'object', {}),
            field('area', 'object', {}),
            field('inset', 'object', { top: 0, right: 0, bottom: 0, left: 0 }),
            field('address', 'object', {}),
            field('settings', 'object', {}),
            field('ask', 'object', {}),
            field('zoomGo', 'object', {}),
            field('pan', 'object', {}),
            field('dropping', 'any', null),
            field('escape', 'number', 0),
            field('writeStatus', 'object', {}),
            field('writeValue', 'any', null),
            field('writeError', 'any', null),
            // What the board holds and folds
            field('held', 'any', null),
            field('next', 'any', null),
            field('shownView', 'object', { x: 0, y: 0, zoom: 1 }),
            field('words', 'object', {}),
            field('on', 'object', {}),
            field('got', 'object', {}),
            field('written', 'object', {}),
            field('kept', 'object', {}),
            field('keptRead', 'object', {}),
            field('keepWrite', 'object', {}),
            field('space', 'boolean', false),
            // What it shows, and hands back to the editor
            field('tiles', 'array', []),
            field('lanes', 'object', {}),
            field('view', 'object', { x: 0, y: 0, zoom: 1 }),
            field('names', 'boolean', false),
            field('hand', 'boolean', false),
            field('unplaced', 'boolean', true),
            field('menu', 'object', MENU),
            field('rows', 'object', {}),
            field('current', 'string', ''),
            field('isHome', 'boolean', false),
            field('notHome', 'boolean', true),
            field('status', 'string', ''),
            field('noStatus', 'boolean', true),
            field('noScreens', 'boolean', false),
            field('clearNew', 'number', 0),
            field('go', 'any', null),
            field('zoom', 'number', 1),
            field('pick', 'string', ''),
            field('places', 'object', {}),
            field('write', 'any', null),
            field('keep', 'any', null),
            field('relay', 'any', null),
            field('blockZones', 'string', ''),
            field('zoneRects', 'array', []),
            field('noZones', 'boolean', true),
            field('zonesBox', 'object', { x: 0, y: 0, width: 0, height: 0 }),
            field('codeAsk', 'any', null)
        ]
    },
    definition: () => {
        const t = textsOf('en');
        return {
            title: t['screens.board'],
            data: { screens: { model: SCREENS_APP, scope: 'person' } },
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'adhoc' },
                children: {
                    [SCREENS_KEYS.canvas]: {
                        component: 'viewport',
                        grid: true,
                        // The window less the borders around it: the editor's stage, the page's frame and its own panel
                        placement: { x: '0px', y: '0px', width: '100%', height: 'calc(100vh - 7px)' },
                        _label: t['screens.canvas'],
                        '<-x': `${S}.view.x`,
                        '<-y': `${S}.view.y`,
                        '<-zoom': `${S}.view.zoom`,
                        '<-inset': `${S}.inset`,
                        // Space held pans: every press on the canvas drags it, the live app and the cards included; so does the Move tool
                        '<-hand': `${S}.hand`,
                        // Out of sight until it has its view, rather than show at the wrong place
                        '<-hidden': `${S}.unplaced`,
                        on: { 'key.space': [set(`${S}.space`, true)], 'keyup.space': [set(`${S}.space`, false)], press: [raise('canvas', true)] },
                        '@id': 'canvas',
                        content: {
                            component: 'board',
                            key: 'id',
                            columnField: 'column',
                            orderField: 'row',
                            labelField: 'title',
                            bare: true,
                            '<-columns': `${S}.lanes`,
                            '<-records': `${S}.tiles`,
                            '<-movable': `${S}.names`,
                            on: { move: [raise('move')] },
                            card: tile(t['screens.addFirst'], t),
                            '@id': 'board'
                        }
                    },
                    // While a library block is placed on the board: where it can go, each zone pressed (or a drag let go on it)
                    // relayed to the editor's Blocks (6k)
                    zones: {
                        component: 'drawing',
                        '<-hidden': `${S}.noZones`,
                        placement: { x: '0px', y: '0px', right: '0px', bottom: '0px' },
                        '<-viewBox': `${S}.zonesBox`,
                        fit: 'stretch',
                        theme: { drawing: { height: '100%' } },
                        colors: 'theme',
                        children: {
                            areas: {
                                component: 'drawRepeat',
                                '<-records': `${S}.zoneRects`,
                                row: {
                                    component: 'rect', '<-x': '$row.x', '<-y': '$row.y', '<-width': '$row.width', '<-height': '$row.height', fill: '{color.accent.soft}', opacity: 0.7, stroke: '{color.accent.base}', strokeWidth: 1.5, dash: [6, 4],
                                    interactive: true, '<-_label': '$row.label', '@id': 'blockZone', on: { press: [relay('blockZone', '$row.at')], drop: [relay('blockZone', '$row.at')] }
                                }
                            },
                            labels: {
                                component: 'drawRepeat',
                                '<-records': `${S}.zoneRects`,
                                row: { component: 'drawText', '<-x': '$row.labelX', '<-y': '$row.labelY', '<-_text': '$row.label', baseline: 'hanging', '<-fontSize': '$row.tagSize', fill: '{color.accent.base}' }
                            }
                        }
                    },
                    menu: menuDialog(t),
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `bdW_${word}` }])) }
                }
            }
        };
    }
};
