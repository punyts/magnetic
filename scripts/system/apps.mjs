// Magnetic's boards of apps (`GET /orgs`, `/orgs/me`, `/orgs/<id>`; docs/design/magnetic-zoom.md): a level bar over a
// canvas that pans and zooms, with a card per app of a workspace, or per workspace on the Orgs level, in rows of five.
// The server writes the cards, the levels and where zooming in and out goes into $.data.board (Magnetic's
// `src/apps/AppsBoard.ts`); the page acts alone: a card, or Ctrl+Shift+= (Cmd on a Mac), opens the card's page, and
// Ctrl+Shift+- goes out a level.
import { field } from './pages.mjs';
import { SETTINGS_FIELDS, settingsLogic } from './settingsLogic.mjs';
import { textsOf } from './editor/common.mjs';
import { EDITOR_TEXTS } from './editor/texts.mjs';

const B = '$.data.board';
const HOME = '$.screens.home';
const CANVAS = `${HOME}.children.canvas`;
/** The size of a card and the room between two, in the board's pixels, as Magnetic's `APPS_BOARD` */
const CARD = { width: 320, height: 120, gap: 48 };
/** Room left around the cards when the view fits them */
const MARGIN = 48;

export function appsApp() {
    const t = textsOf('en');
    const set = (target, value) => ({ command: 'set', target, value });
    return {
        name: 'magnetic-apps',
        texts: EDITOR_TEXTS,
        models: {
            'magnetic-board': [
                // A card per tile: id, title, note, href, selected, its column (`c0`…) and row
                field('tiles', 'array', []),
                field('lanes', 'object', {}),
                // The level bar's crumbs (`up` and `here`) and where `up` goes
                field('levels', 'object', {}),
                field('upHref', 'string', ''),
                // Where Ctrl+Shift+= goes (the selected card's page, else the first's) and Ctrl+Shift+- (none on Orgs)
                field('into', 'string', ''),
                field('out', 'string', ''),
                // The selected card's box on the board, brought into view at start; empty fits every card
                field('selectedBox', 'object', {}),
                // The board's height, from its rows
                field('height', 'string', '0px'),
                field('filled', 'boolean', true),
                field('open', 'string', ''),
                field('view', 'object', { x: 0, y: 0, zoom: 1 }),
                ...SETTINGS_FIELDS
            ]
        },
        create: {
            name: 'magnetic-apps',
            title: t['apps.board'],
            data: { board: { model: 'magnetic-board', scope: 'person' } },
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'none' },
                children: {
                    levels: {
                        component: 'panel',
                        padding: 'sm',
                        variant: 'outline',
                        layout: { type: 'row', align: 'center' },
                        children: { crumbs: { component: 'breadcrumb', current: 'here', _label: t['shell.levels'], '<-items': `${B}.levels` } }
                    },
                    none: { component: 'text', muted: true, _text: t['apps.none'], '<-hidden': `${B}.filled` },
                    canvas: {
                        component: 'viewport',
                        grid: true,
                        // The window less the level bar over it
                        placement: { height: 'calc(100vh - 3rem)' },
                        _label: t['apps.canvas'],
                        '<-x': `${B}.view.x`,
                        '<-y': `${B}.view.y`,
                        '<-zoom': `${B}.view.zoom`,
                        content: {
                            component: 'board',
                            key: 'id',
                            columnField: 'column',
                            orderField: 'row',
                            labelField: 'title',
                            bare: true,
                            movable: false,
                            theme: { board: { column: `${CARD.width}px`, card: `${CARD.height + CARD.gap}px`, gap: `${CARD.gap}px`, height: '0px' }, space: { gap: { md: `${CARD.gap}px` } } },
                            '<-columns': `${B}.lanes`,
                            '<-records': `${B}.tiles`,
                            card: {
                                component: 'card',
                                interactive: true,
                                '<-selected': '$row.selected',
                                '<-_title': '$row.title',
                                '<-_subtitle': '$row.note',
                                on: { press: set(`${B}.open`, '$row.href') }
                            }
                        }
                    }
                }
            }
        },
        logic: {
            // The person's settings, shown in the page
            ...settingsLogic(B),
            // A card opens its page; the level bar's first crumb goes up
            'rules.open': { when: { path: `${B}.open`, if: '!empty($trigger)' }, do: [{ command: 'navigate', target: `${B}.open` }] },
            'rules.up': { when: { path: `$.raised.screens.home.children.levels.children.crumbs.select`, if: "$trigger == 'up'" }, do: [{ command: 'navigate', target: `${B}.upHref` }] },
            // Ctrl+Shift+= zooms into the selected card, else the first; Ctrl+Shift+- out a level
            'rules.zoom-in': { when: { path: '$.raised.app.key.mod+plus', if: `!empty(${B}.into)` }, do: [{ command: 'navigate', target: `${B}.into` }] },
            'rules.zoom-out': { when: { path: '$.raised.app.key.mod+underscore', if: `!empty(${B}.out)` }, do: [{ command: 'navigate', target: `${B}.out` }] },
            // The board is as tall as its rows
            'rules.height': { runs: 'browser', when: { path: `${B}.height` }, onLoad: true, do: [set(`${CANVAS}.content.theme.board.height`, '{{ $trigger }}')] },
            // At start the view shows the selected card, or else every card
            'rules.look': { runs: 'browser', when: { path: `${B}.tiles`, if: `!empty(${B}.selectedBox)` }, onLoad: true, do: [{ command: 'node-command', target: CANVAS, name: 'center', value: `${B}.selectedBox` }] },
            'rules.fit': { runs: 'browser', when: { path: `${B}.tiles`, if: `empty(${B}.selectedBox)` }, onLoad: true, do: [{ command: 'node-command', target: CANVAS, name: 'fit', value: MARGIN }] }
        },
        sample: {
            [B]: {
                tiles: [
                    { id: 'a', title: 'Field notes', note: 'Changed 23 Nov 2026', href: '/edit/a', selected: true, column: 'c0', row: 0 },
                    { id: 'b', title: 'Orders', note: 'Changed 20 Nov 2026', href: '/edit/b', selected: false, column: 'c1', row: 0 },
                    { id: 'c', title: 'Habit tracker', note: 'Changed 18 Nov 2026', href: '/edit/c', selected: false, column: 'c2', row: 0 }
                ],
                lanes: { c0: { _title: '' }, c1: { _title: '' }, c2: { _title: '' }, c3: { _title: '' }, c4: { _title: '' } },
                levels: { up: { _label: 'Orgs' }, here: { _label: 'Your own space' } },
                upHref: '/orgs?org=me',
                into: '/edit/a',
                out: '/orgs?org=me',
                selectedBox: { x: 0, y: 0, width: 320, height: 120 },
                height: '168px',
                filled: true,
                open: '',
                view: { x: 0, y: 0, zoom: 1 }
            }
        }
    };
}
