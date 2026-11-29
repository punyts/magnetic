import type { Hearing } from '../../http/raised.js';
import { hearingIds } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations, PageSpec } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, boardCanvas, boardPage, dataOf, field, FLAT_PANELS, narrow, PANEL_BORDERS, phoneList, sideFields, sidePanel, wide } from '../board/pages.js';
import { action, actions, kicker, panelColumn, row, section, title, words } from '../board/panel.js';
import { choice, choiceFlags, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import type { M2PageInfo } from '../urls.js';
import { flow, INK, say, show } from '../org/look.js';
import { canvasTemplate } from './canvas.js';
import { APP_CARD_CODES, APP_CARD_TYPES, appCardTemplate } from './cards.js';
import { boxRow, boxTheme, block, card, cardRow, CODE_FIELD, fieldRow, fieldTheme, foot, lavenderNote, linked, rowValue, SPACER, top } from './look.js';
import { PRESS_KINDS, SIZES, TONES } from './server.js';
import { APP_BOARD_SCRIPT, SCREEN_SCRIPT, SETTINGS_SCRIPT, TURN_SCRIPT } from './script.js';

type Json = Record<string, unknown>;
const t = m2En;

/** The canvas's lines (S3): 2px and round, the flow solid in the strong border, the parts' lines teal in 6px dashes; no ring */
const CANVAS_TREE: Json = {
    treediagram: {
        edge: '{color.border.strong}',
        link: '{color.info.base}',
        radius: '10px',
        line: { width: '2px', dash: '6px 6px', lit: '2px' },
        outline: { width: '0px', offset: '0px' },
        root: { width: '0px', height: '0px' },
        branch: { width: '0px', height: '0px' },
        leaf: { width: '0px', height: '0px' }
    }
};

/**
 * The canvas's content (S3): the tree with every card at its own place and size and straight lines, and under it the
 * note that the parts are the org's ("From Northwind. Editing one of these here changes every app that uses it.")
 */
function canvasContent(tree: Json, D: string, changed?: string): Json {
    const note = { size: 12, color: INK.tealChip, leading: '16px' };
    return {
        component: 'panel',
        padding: 'none',
        theme: { color: { surface: { base: 'transparent' } }, panel: { border: { width: '0px' } } },
        layout: { type: 'column', gap: 'none' },
        children: {
            tree: { ...tree, edgeStyle: 'straight', xField: 'x', yField: 'y', widthField: 'w', heightField: 'h', linksShown: 'always', theme: CANVAS_TREE, card: canvasTemplate(changed) },
            note: {
                ...flow('row', 4, { from: say(t('m2.app.canvas.from'), note), org: flow('row', 0, { name: show(`${D}.orgName`, note), stop: say('.', note) }), words: say(t('m2.app.canvas.fromNote'), note) }, { padding: 'md', theme: { panel: { padding: '16px 0px 0px 32px', border: { width: '0px' } } } }),
                '<-hidden': `${D}.noOrgName`
            }
        }
    };
}

/** Swaps the boards' card template for the app's in a compiled board definition: its canvas (S3) and its phone list */
function withAppCards(definition: Json, card: Json, D: string, changed?: string): Json {
    const copy = JSON.parse(JSON.stringify(definition)) as Json;
    const stage = ((copy['home'] as Json)['children'] as Json)['stage'] as Json;
    const children = stage['children'] as Json;
    const canvas = boardCanvas(children);
    canvas['content'] = canvasContent(canvas['content'] as Json, D, changed);
    const list = children['cards'] as Json;
    children['cards'] = { ...phoneList(D, card, list['placement'] as Json), theme: list['theme'] };
    return copy;
}

/** A board page of the group, with the app's card template */
function appBoardPage(info: M2PageInfo, pageTitle: string, panel: Json, fields: ModelOperations, hearing: Hearing, changed?: string): { spec: PageSpec; hearing: Hearing } {
    const board = boardPage({ info, title: pageTitle, cards: { types: APP_CARD_TYPES, ...(changed !== undefined && { changed }) }, panel, fields: [...fields, field('orgName', 'string', ''), field('noOrgName', 'boolean', true)], hearing, label: t('m2.app.board.label'), linksAlways: true });
    const card = appCardTemplate(changed === undefined ? {} : { changed });
    const spec: PageSpec = { ...board.spec, definition: () => withAppCards(board.spec.definition(), card, dataOf(info), changed) };
    return { spec, hearing: board.hearing };
}

/** The selected card's part of a board's panel: its type, name, the apps that share it, and where it opens */
function selectionSection(D: string): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        ...hiddenBy(`${D}.noSelection`),
        children: {
            type: choice(`${D}.selection`, 'type', APP_CARD_TYPES, { textRole: 'caption', caps: true, muted: true }),
            name: title(`${D}.selection.title`),
            usedBy: row(t('m2.app.panel.usedBy'), `${D}.selection.usedBy`, `${D}.selNotShared`),
            sharedNote: words(t('m2.app.panel.sharedNote'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.selNotShared`) }),
            open: action('openCard', t('m2.app.action.open'), 'outline', `${D}.selNoHref`)
        }
    };
}

/** The fields of a selection, beside the board's */
const selectionFields = (): ModelOperations => [
    field('selection', 'object', { title: '', usedBy: '', ...choiceFlags('type', '', APP_CARD_CODES) }),
    field('noSelection', 'boolean', true),
    field('selNotShared', 'boolean', true),
    field('selNoHref', 'boolean', true),
    field('noAdd', 'boolean', true),
    field('screenName', 'string', '')
];

/** What a board of the group hears beside the board itself */
const BOARD_EXTRA: Hearing = {
    'openCard.press': { name: 'openCard' },
    'addScreen.press': { name: 'addScreen' },
    'screenName.change': { keep: '$.data.app.screenName' }
};

/** + Add a screen, shown when the ghost card is selected */
function addSection(D: string): Json {
    return section(
        t('m2.app.type.add'),
        {
            name: { component: 'textField', _label: t('m2.app.field.screenName'), '<-value': `${D}.screenName`, '@id': 'screenName' },
            add: action('addScreen', t('m2.app.action.add'), 'solid')
        },
        `${D}.noAdd`
    );
}

/** S3: the app's screens as a flow and the shared parts it uses, with who uses it, its address and that it is live */
export function appPage(): M2Page {
    const info = M2_PAGES.app;
    const D = dataOf(info);
    const panel: Json = {
        kicker: kicker(t('m2.app.app.title')),
        title: title(`${D}.title`),
        counts: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center' },
            children: {
                count: { component: 'text', muted: true, '<-_text': `${D}.screenCount` },
                words: countWord(D, 'screens', t('m2.app.panel.screen'), t('m2.app.panel.screens'), { muted: true })
            }
        },
        changed: row(t('m2.app.panel.changed'), `${D}.changed`),
        selection: selectionSection(D),
        add: addSection(D),
        who: block(t('m2.app.panel.who'), {
            open: boxRow(words(t('m2.app.panel.openToOrg')), { component: 'panel', padding: 'none' }, { hidden: `${D}.notOpen` }),
            personal: boxRow(words(t('m2.app.panel.personal')), { component: 'panel', padding: 'none' }, { hidden: `${D}.notPersonal` }),
            instances: boxRow(words(t('m2.app.panel.instances')), rowValue(`${D}.instances`), { hidden: `${D}.noOrgWho` }),
            links: boxRow(words(t('m2.app.panel.links')), rowValue(`${D}.linkCount`))
        }),
        address: block(t('m2.app.panel.address'), { code: linked(`${D}.address`, { theme: { text: { body: { family: 'ui-monospace, Consolas, monospace', size: '12.5px' } } } }) }),
        live: block(t('m2.app.panel.live'), { note: words(t('m2.app.panel.liveNote'), { textRole: 'caption', muted: true }) }),
        spacer: SPACER,
        actions: foot(action('settingsOpen', t('m2.app.action.settings'), 'solid'), action('turnOpen', t('m2.app.action.turn'), 'outline', `${D}.noEdit`))
    };
    const fields: ModelOperations = [
        ...selectionFields(),
        field('screenCount', 'string', '0'),
        field('screensOne', 'boolean', false),
        field('screensMany', 'boolean', true),
        field('changed', 'string', ''),
        field('notOpen', 'boolean', true),
        field('notPersonal', 'boolean', true),
        field('noOrgWho', 'boolean', true),
        field('instances', 'string', '0'),
        field('address', 'string', ''),
        field('noEdit', 'boolean', true),
        // The board's lines are `links`; the panel's count of share links is its own field
        field('linkCount', 'string', '0')
    ];
    const hearing: Hearing = { ...BOARD_EXTRA, 'screenName.change': { keep: `${D}.screenName` }, 'settingsOpen.press': { name: 'settings' }, 'turnOpen.press': { name: 'turn' } };
    const page = appBoardPage(info, `Magnetic 2: ${t('m2.app.app.title')}`, panel, fields, hearing);
    return { ...page, script: m2PageScript(info.name, APP_BOARD_SCRIPT) };
}

/** S15: the board with the turn's cards marked, and the turn's changes split into the app's and the shared parts' */
export function turnPage(): M2Page {
    const info = M2_PAGES.turn;
    const D = dataOf(info);
    const changeRow = (shared: boolean): Json => ({
        component: 'panel',
        elevation: 'raised',
        theme: boxTheme(shared ? '{color.info.soft}' : '{color.surface.overlay}'),
        layout: { type: 'column', gap: 'none' },
        children: {
            line: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                children: {
                    type: choice('$row', 'type', { screen: t('m2.app.type.screen'), locale: t('m2.app.type.locale'), app: t('m2.app.type.app'), theme: t('m2.app.type.theme'), logic: t('m2.app.type.logic'), model: t('m2.app.type.model'), data: t('m2.app.type.data'), component: t('m2.app.type.component'), pattern: t('m2.app.type.pattern') }, { textRole: 'caption', caps: true, muted: true }),
                    name: { component: 'text', textRole: 'label', '<-_text': '$row.name' },
                    change: choice('$row', 'change', { added: t('m2.app.change.added'), changed: t('m2.app.change.changed'), removed: t('m2.app.change.removed') }, { muted: true })
                }
            },
            ...(shared && {
                usedBy: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    '<-hidden': '$row.noUsedBy',
                    children: { label: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.app.turn.sharedWith') }, apps: { component: 'text', textRole: 'caption', tone: 'info', '<-_text': '$row.usedBy' } }
                }
            })
        }
    });
    const states = { open: t('m2.app.turn.open'), kept: t('m2.app.turn.kept'), undone: t('m2.app.turn.undone') };
    const panel: Json = {
        kicker: kicker(t('m2.app.turn.title')),
        none: words(t('m2.app.turn.none'), { muted: true, ...hiddenBy(`${D}.hasTurn`) }),
        running: words(t('m2.app.turn.running'), { tone: 'accent', ...hiddenBy(`${D}.notRunning`) }),
        summary: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
            ...hiddenBy(`${D}.noTurn`),
            children: {
                label: { component: 'text', textRole: 'heading', element: 'h2', _text: t('m2.app.turn.thisTurn') },
                count: { component: 'text', muted: true, '<-_text': `${D}.changeCount` },
                words: countWord(D, 'changes', t('m2.app.turn.change'), t('m2.app.turn.changes'), { muted: true }),
                state: choice(D, 'state', states, { textRole: 'caption', caps: true, tone: 'accent' })
            }
        },
        cost: { component: 'stat', format: 'currency', currency: 'USD', fractionDigits: 2, _label: t('m2.app.turn.cost'), '<-value': `${D}.cost`, ...hiddenBy(`${D}.noCost`) },
        own: block(t('m2.app.turn.inApp'), { list: { component: 'list', key: 'id', '<-items': `${D}.own`, row: changeRow(false), '@id': 'ownChanges' } }, `${D}.noOwn`),
        shared: block(
            t('m2.app.turn.shared'),
            { list: { component: 'list', key: 'id', '<-items': `${D}.shared`, row: changeRow(true), '@id': 'sharedChanges' }, note: lavenderNote(words(t('m2.app.panel.sharedNote'))) },
            `${D}.noShared`
        ),
        selection: selectionSection(D),
        earlier: block(
            t('m2.app.turn.earlier'),
            {
                list: {
                    component: 'list',
                    key: 'id',
                    '<-items': `${D}.earlier`,
                    row: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            at: { component: 'text', textRole: 'caption', '<-_text': '$row.at' },
                            count: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.count' },
                            state: choice('$row', 'state', states, { textRole: 'caption', muted: true })
                        }
                    }
                }
            },
            `${D}.noEarlier`
        ),
        spacer: SPACER,
        actions: foot(action('turnKeep', t('m2.app.turn.keep'), 'solid'), action('turnUndo', t('m2.app.turn.undo'), 'outline'), `${D}.turnClosed`)
    };
    const fields: ModelOperations = [
        ...selectionFields(),
        field('turnId', 'string', ''),
        field('hasTurn', 'boolean', false),
        field('noTurn', 'boolean', true),
        field('running', 'boolean', false),
        field('notRunning', 'boolean', true),
        field('changeCount', 'string', '0'),
        field('changesOne', 'boolean', false),
        field('changesMany', 'boolean', true),
        field('cost', 'number', 0),
        field('noCost', 'boolean', true),
        field('own', 'array', []),
        field('noOwn', 'boolean', true),
        field('shared', 'array', []),
        field('noShared', 'boolean', true),
        field('turnClosed', 'boolean', true),
        field('stateNot_open', 'boolean', true),
        field('stateNot_kept', 'boolean', true),
        field('stateNot_undone', 'boolean', true),
        field('earlier', 'array', []),
        field('noEarlier', 'boolean', true)
    ];
    const hearing: Hearing = { 'openCard.press': { name: 'openCard' }, 'turnKeep.press': { name: 'turnKeep' }, 'turnUndo.press': { name: 'turnUndo' } };
    const page = appBoardPage(info, `Magnetic 2: ${t('m2.app.turn.title')}`, panel, fields, hearing, t('m2.app.change.changed'));
    return { ...page, script: m2PageScript(info.name, TURN_SCRIPT) };
}

/** A segmented control of fixed choices, heard by `id`, drawn as the artboards' chips: 12px on the raised fill, the picked one lavender */
function segmented(id: string, label: string, options: Readonly<Record<string, string>>, value: string, extra: Json = {}): Json {
    return {
        component: 'segmented',
        _label: label,
        options: Object.fromEntries(Object.entries(options).map(([key, words]) => [key, { _label: words }])),
        '<-value': value,
        '@id': id,
        theme: { color: { surface: { sunken: '{color.surface.raised}', base: '#2e2a4f' } }, text: { label: { size: '12px', leading: '1.2083' } }, segmented: { padding: { inline: '10px' } }, size: { control: { md: '26.5px' } }, elevation: { raised: { shadow: 'none' } } },
        ...extra
    };
}

/** The look of a strip card: 80x64, 6px in, its words 11px 600 at the foot; the selected one lavender with a 1.5px border */
function stripCard(selected: boolean): Json {
    return {
        component: 'panel',
        elevation: 'raised',
        '<-hidden': selected ? '$row.notSelected' : '$row.selected',
        placement: { height: '64px' },
        theme: {
            ...(selected && { color: { surface: { raised: '#2e2a4f' }, border: { base: '#b3a8ff' } } }),
            elevation: { raised: { shadow: 'none' } },
            panel: { padding: '6px', radius: '8px', border: { width: selected ? '1.5px' : '1px' } },
            text: { label: { size: '11px', leading: '1.3' } }
        },
        bordered: true,
        layout: { type: 'column', gap: 'none' },
        children: { space: SPACER, title: { component: 'text', textRole: 'label', '<-_text': '$row.title' } }
    };
}

/** The arrow from the preview to a screen it goes to: 2px of border.strong with a filled head, 39 by 8 (artboard S4) */
const GOES_ARROW: Json = {
    component: 'drawing',
    _title: '',
    viewBox: { x: 0, y: 0, width: 39, height: 8 },
    fit: 'stretch',
    theme: { drawing: { background: 'transparent', height: '8px' } },
    children: {
        line: { component: 'line', points: [[4, 4], [35, 4]], stroke: '{color.border.strong}', strokeWidth: 2, cap: 'round' },
        head: { component: 'polygon', points: [[31, 0], [39, 4], [31, 8]], fill: '{color.border.strong}' }
    }
};

/** S4 and Phone2: the screen running in its theme, the strip of screens and where it goes, and the selected node's fields */
export function screenPage(): M2Page {
    const info = M2_PAGES.screen;
    const D = dataOf(info);
    const model = info.name;
    const presses = { none: t('m2.app.press.none'), navigate: t('m2.app.press.navigate'), set: t('m2.app.press.set'), other: t('m2.app.press.other'), rule: t('m2.app.press.rule') };
    const tones = Object.fromEntries(['none', ...TONES].map((code) => [code, { _label: code === 'none' ? t('m2.app.look.none') : t(`m2.app.tone.${code}` as never) }]));
    const sizes = Object.fromEntries(['none', ...SIZES].map((code) => [code, { _label: code === 'none' ? t('m2.app.look.none') : t(`m2.app.size.${code}` as never) }]));
    const select = (id: string, label: string, options: Json, value: string, extra: Json = {}): Json => ({ component: 'selectField', _label: label, options, '<-value': value, '@id': id, ...extra });
    const nodePanel: Json = {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'md' },
        placement: { grow: 1 },
        ...hiddenBy(`${D}.noNode`),
        children: {
            top: top(
                {
                    component: 'panel',
                    padding: 'none',
                    theme: { space: { gap: { sm: '4px' } }, text: { caption: { size: '12px' } } },
                    layout: { type: 'row', gap: 'sm', align: 'center' },
                    children: {
                        component: { component: 'text', textRole: 'caption', caps: true, muted: true, '<-_text': `${D}.node.component` },
                        on: { component: 'text', textRole: 'caption', caps: true, muted: true, _text: t('m2.app.screen.on') },
                        screen: { component: 'text', textRole: 'caption', caps: true, muted: true, '<-_text': `${D}.title` }
                    }
                },
                { component: 'text', textRole: 'heading', element: 'h2', '<-_text': `${D}.node.title` }
            ),
            label: { component: 'textField', _label: t('m2.app.field.label'), '<-value': `${D}.label`, '@id': 'nodeLabel', theme: fieldTheme(), ...hiddenBy(`${D}.noLabel`) },
            value: { component: 'textField', _label: t('m2.app.field.value'), '<-value': `${D}.value`, '@id': 'nodeValue', theme: fieldTheme(CODE_FIELD), ...hiddenBy(`${D}.noValue`) },
            press: {
                component: 'panel',
                padding: 'none',
                theme: { space: { gap: { sm: '6px' } } },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    label: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.app.field.press') },
                    box: {
                        component: 'panel',
                        elevation: 'raised',
                        bordered: true,
                        theme: { ...boxTheme(), panel: { padding: '0px 12px', border: { width: '1px' } }, space: { gap: { sm: '4px' } } },
                        placement: { height: '41.6px' },
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            what: choice(`${D}.node`, 'press', presses),
                            target: {
                                ...select('nodePress', t('m2.app.field.press'), {}, `${D}.press`, { '<-options': `${D}.pressOptions`, titlePosition: 'hidden', variant: 'ghost', placement: { grow: 1 } }),
                                theme: { color: { surface: { base: '{color.surface.overlay}' } }, control: { padding: { inline: '0px' } }, size: { control: { md: '39.6px' } } },
                                ...hiddenBy(`${D}.noPressEdit`)
                            },
                            fixed: { component: 'text', '<-_text': `${D}.node.pressTarget`, ...hiddenBy(`${D}.pressEditable`) }
                        }
                    }
                }
            },
            look: block(t('m2.app.field.look'), {
                tone: fieldRow(select('nodeTone', t('m2.app.look.tone'), tones, `${D}.tone`)),
                size: fieldRow(select('nodeSize', t('m2.app.look.size'), sizes, `${D}.size`))
            }),
            texts: block(
                t('m2.app.field.texts'),
                {
                    list: {
                        component: 'list',
                        key: 'id',
                        fit: true,
                        '<-items': `${D}.texts`,
                        theme: { recordlist: { row: '45.6px' }, space: { inset: { md: '0px' } }, color: { surface: { base: 'transparent' } } },
                        row: fieldRow({ component: 'textField', '<-_label': '$row.language', _placeholder: t('m2.app.field.missing'), '<-value': '$row.text', '@id': 'nodeText' }, { amber: true })
                    }
                },
                `${D}.noTexts`
            ),
            edits: actions({
                save: action('nodeSave', t('m2.app.action.save'), 'solid', `${D}.noSave`),
                undo: action('nodeUndo', t('m2.app.action.undo'), 'ghost', `${D}.noUndo`),
                redo: action('nodeRedo', t('m2.app.action.redo'), 'ghost', `${D}.noRedo`)
            }),
            space: SPACER,
            ends: foot(action('nodeDone', t('m2.app.action.done')), action('nodeRemove', t('m2.app.action.remove'), 'outline', `${D}.noRemove`))
        }
    };
    const side = panelColumn(
        {
            none: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'md' },
                ...hiddenBy(`${D}.hasNode`),
                children: {
                    top: top(kicker(t('m2.app.screen.title')), title(`${D}.title`), { start: { component: 'badge', tone: 'accent', _text: t('m2.app.card.start'), ...hiddenBy(`${D}.notStart`) } }),
                    pick: words(t('m2.app.screen.pick'), { textRole: 'caption', muted: true }),
                    outline: block(t('m2.app.screen.nodes'), {
                        list: {
                            component: 'list',
                            key: 'id',
                            selectable: 'single',
                            rowHeight: 'xl',
                            '<-items': `${D}.nodes`,
                            '<-selected': `${D}.selected`,
                            row: {
                                component: 'panel',
                                padding: 'none',
                                layout: { type: 'column', gap: 'none' },
                                children: {
                                    label: { component: 'text', textRole: 'label', '<-_text': '$row.label' },
                                    component: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.component' }
                                }
                            },
                            '@id': 'outline'
                        }
                    })
                }
            },
            node: nodePanel
        },
        { placement: { grow: 1 } }
    );
    const off = (desktop: string): string => wide('-1000px', desktop);
    const definition = (): Json => ({
        title: t('m2.app.screen.title'),
        data: { [info.level]: { model, scope: 'person' } },
        home: {
            component: 'panel',
            padding: 'none',
            theme: FLAT_PANELS,
            layout: { type: 'column', gap: 'none' },
            children: {
                stage: {
                    component: 'panel',
                    padding: 'none',
                    placement: { height: AREA_HEIGHT },
                    layout: { type: 'adhoc' },
                    // The parts beside the panel lie in the room it leaves, which widens while it is shut
                    children: sidePanel('432px', side, {
                        data: D,
                        mainOnPhone: true,
                        main: {
                            strip: {
                                component: 'list',
                                key: 'id',
                                fit: true,
                                selectable: 'single',
                                '<-items': `${D}.strip`,
                                theme: { recordlist: { row: '72px' }, space: { inset: { md: '0px' } }, ...PANEL_BORDERS },
                                placement: { x: off('16px'), y: '56px', width: '80px', bottom: '0px' },
                                row: { component: 'panel', padding: 'none', layout: { type: 'column', gap: 'none' }, children: { picked: stripCard(true), other: stripCard(false) } },
                                '@id': 'strip'
                            },
                            tools: {
                                component: 'panel',
                                padding: 'none',
                                placement: { x: wide('24px', '120px'), y: wide('0px', '12px'), width: 'min(calc(100% - 48px), 560px)', height: wide('28px', '32px') },
                                theme: { space: { gap: { sm: '8px' } } },
                                layout: { type: 'row', gap: 'sm', align: 'center' },
                                children: {
                                    device: segmented('device', t('m2.app.screen.device'), { desktop: t('m2.app.screen.desktop'), phone: t('m2.app.screen.phone') }, `${D}.device`),
                                    mode: segmented('mode', t('m2.app.screen.mode'), { light: t('m2.app.screen.light'), dark: t('m2.app.screen.dark') }, `${D}.mode`),
                                    space: { component: 'panel', padding: 'none', placement: { grow: 1 } },
                                    lang: {
                                        component: 'selectField',
                                        _label: t('m2.app.screen.language'),
                                        titlePosition: 'hidden',
                                        variant: 'ghost',
                                        optionValue: 'code',
                                        optionLabel: 'name',
                                        '<-options': `${D}.languages`,
                                        '<-value': `${D}.lang`,
                                        '@id': 'lang',
                                        textAlign: 'end',
                                        theme: { field: { font: { size: '12px', color: '{color.text.muted}' } }, color: { surface: { base: 'transparent' } }, size: { control: { md: '32px' } }, control: { padding: { inline: '0px' } } }
                                    }
                                }
                            },
                            preview: {
                                component: 'embeddedApp',
                                _label: t('m2.app.screen.preview'),
                                fill: true,
                                '<-app': `${D}.previewApp`,
                                '<-appScreen': `${D}.previewScreen`,
                                '<-active': `${D}.showDesktop`,
                                ...hiddenBy(`${D}.phone`),
                                theme: { embed: { border: 'transparent', radius: '12px', fill: '#f4f1ea' }, ...PANEL_BORDERS },
                                placement: { x: wide('24px', '120px'), y: wide('28px', '56px'), width: 'min(calc(100% - 48px), 560px)', height: wide('380px', '640px') }
                            },
                            phonePreview: {
                                component: 'embeddedApp',
                                _label: t('m2.app.screen.preview'),
                                fill: true,
                                '<-app': `${D}.previewApp`,
                                '<-appScreen': `${D}.previewScreen`,
                                '<-active': `${D}.showPhone`,
                                ...hiddenBy(`${D}.desktop`),
                                theme: { embed: { border: 'transparent', radius: '12px', fill: '#f4f1ea' }, ...PANEL_BORDERS },
                                placement: { x: wide('24px', '212px'), y: wide('28px', '56px'), width: 'min(calc(100% - 48px), 375px)', height: wide('380px', '640px') }
                            },
                            goes: {
                                component: 'list',
                                key: 'id',
                                fit: true,
                                selectable: 'single',
                                '<-items': `${D}.goes`,
                                theme: { recordlist: { row: '120px' }, space: { inset: { md: '0px' } }, ...PANEL_BORDERS },
                                placement: { x: off('676px'), y: '148px', width: '124px', bottom: '0px' },
                                row: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'adhoc' },
                                    children: {
                                        arrow: { ...GOES_ARROW, placement: { x: '0px', y: '24px', width: '39px', height: '8px' } },
                                        card: {
                                            component: 'panel',
                                            elevation: 'raised',
                                            bordered: true,
                                            placement: { x: '36px', y: '0px', width: '88px', height: '56px' },
                                            theme: { elevation: { raised: { shadow: 'none' } }, panel: { padding: '6px 14px', radius: '12px', border: { width: '1px' } }, text: { label: { size: '13px', weight: '700', leading: '1.3077' }, caption: { leading: '1.4167' } } },
                                            layout: { type: 'column', gap: 'none' },
                                            children: { space: SPACER, title: { component: 'text', textRole: 'label', '<-_text': '$row.title' }, note: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.note' }, end: SPACER }
                                        }
                                    }
                                },
                                '@id': 'goes'
                            },
                        }
                    })
                }
            }
        }
    });
    const hearing: Hearing = {
        'strip.select': { name: 'strip', from: 'value.0' },
        'device.change': { name: 'device' },
        'mode.change': { name: 'mode' },
        'lang.change': { name: 'lang' },
        'goes.select': { name: 'goes', from: 'value.0' },
        'outline.select': { name: 'node', from: 'value.0' },
        'nodeLabel.change': { name: 'labelEdit', keep: `${D}.label` },
        'nodeValue.change': { name: 'valueEdit', keep: `${D}.value` },
        'nodePress.change': { name: 'pressEdit', keep: `${D}.press` },
        'nodeTone.change': { name: 'toneEdit', keep: `${D}.tone` },
        'nodeSize.change': { name: 'sizeEdit', keep: `${D}.size` },
        'nodeText.change': { name: 'textEdit', from: 'row', merge: 'text' },
        'nodeSave.press': { name: 'nodeSave' },
        'nodeUndo.press': { name: 'nodeUndo' },
        'nodeRedo.press': { name: 'nodeRedo' },
        'nodeDone.press': { name: 'nodeDone' },
        'nodeRemove.press': { name: 'nodeRemove' }
    };
    const fields: ModelOperations = [
        field('title', 'string', ''),
        field('startNote', 'boolean', false),
        field('notStart', 'boolean', true),
        field('strip', 'array', []),
        field('goes', 'array', []),
        field('noGoes', 'boolean', true),
        field('nodes', 'array', []),
        field('selected', 'string', ''),
        field('device', 'string', 'desktop'),
        field('desktop', 'boolean', true),
        field('phone', 'boolean', false),
        field('showDesktop', 'boolean', true),
        field('showPhone', 'boolean', false),
        field('mode', 'string', 'light'),
        field('languages', 'object', {}),
        field('lang', 'string', ''),
        field('langName', 'string', ''),
        field('previewApp', 'string', ''),
        field('previewScreen', 'string', ''),
        field('noNode', 'boolean', true),
        field('hasNode', 'boolean', false),
        field('noEdit', 'boolean', true),
        field('noRemove', 'boolean', true),
        field('noSave', 'boolean', true),
        field('noUndo', 'boolean', true),
        field('noRedo', 'boolean', true),
        field('noHistory', 'boolean', true),
        field('node', 'object', { key: '', title: '', component: '', value: '', pressTarget: '', look: '', ...choiceFlags('press', 'none', PRESS_KINDS) }),
        field('label', 'string', ''),
        field('value', 'string', ''),
        field('press', 'string', 'none'),
        field('pressOptions', 'object', {}),
        field('tone', 'string', 'none'),
        field('size', 'string', 'none'),
        field('noLabel', 'boolean', true),
        field('noValue', 'boolean', true),
        field('noPressEdit', 'boolean', true),
        field('pressEditable', 'boolean', false),
        field('noLook', 'boolean', true),
        field('texts', 'array', []),
        field('noTexts', 'boolean', true)
    ];
    const spec = pageSpec({
        records: [{ path: D, model }],
        name: info.name,
        title: `Magnetic 2: ${t('m2.app.screen.title')}`,
        themed: false,
        theme: M2_PAGE_THEME,
        required: hearingIds(hearing),
        keys: ['side', 'preview'],
        models: { [model]: [...fields, field('onPhone', 'boolean', false), ...sideFields()] },
        definition
    });
    return { spec, hearing, script: m2PageScript(info.name, SCREEN_SCRIPT) };
}

/** S16: name and address, who can open it, connections, languages, Delete; the panel shares with people or a link */
export function settingsPage(): M2Page {
    const info = M2_PAGES.appSettings;
    const D = dataOf(info);
    const model = info.name;
    const rights = { use: t('m2.app.right.use'), view: t('m2.app.right.view'), remix: t('m2.app.right.remix') };
    const quiet = { textRole: 'body', theme: { text: { body: { size: '14px' } } } };
    const main = {
        component: 'panel',
        padding: 'md',
        theme: { panel: { padding: '24px 32px' }, space: { gap: { md: '16px' } } },
        layout: { type: 'column', gap: 'md' },
        children: {
            head: {
                component: 'panel',
                padding: 'none',
                theme: { space: { gap: { sm: '4px' } } },
                layout: { type: 'column', gap: 'sm' },
                children: {
                    kicker: kicker(t('m2.app.settings.title')),
                    title: { component: 'text', textRole: 'heading', element: 'h1', theme: { text: { heading: { size: '22px' } } }, '<-_text': `${D}.title` }
                }
            },
            nameAddress: card(t('m2.app.settings.nameAddress'), {
                name: { component: 'textField', _label: t('m2.app.field.name'), titlePosition: 'left', '<-value': `${D}.name`, '@id': 'appName', theme: fieldTheme({ field: { label: { gap: '10px', width: '120px', color: '{color.text.muted}' } } }) },
                address: cardRow(words(t('m2.app.panel.address'), { muted: true }), { component: 'text', truncate: 1, '<-_text': `${D}.address`, theme: { text: { body: { family: 'ui-monospace, Consolas, monospace', size: '12.5px' } } } }),
                rename: action('appRename', t('m2.app.action.rename'), 'outline', `${D}.noEdit`)
            }),
            who: card(
                t('m2.app.settings.who'),
                {
                    org: { component: 'switchField', _label: t('m2.app.settings.orgOpen'), '<-checked': `${D}.openToOrg`, '@id': 'openToOrg', ...hiddenBy(`${D}.noOrgAccess`) },
                    personal: words(t('m2.app.panel.personal'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.notPersonal`) }),
                    people: {
                        component: 'list',
                        key: 'id',
                        '<-items': `${D}.people`,
                        theme: { recordlist: { row: '28px' }, space: { inset: { md: '0px' } }, color: { surface: { base: 'transparent' } } }, fit: true, 
                        ...hiddenBy(`${D}.noPeople`),
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center' },
                            children: {
                                name: { component: 'text', ...quiet, placement: { grow: 1 }, '<-_text': '$row.name' },
                                permission: choice('$row', 'perm', { manage: t('m2.app.perm.manage'), edit: t('m2.app.perm.edit'), use: t('m2.app.perm.use'), view: t('m2.app.perm.view') }, { muted: true }),
                                remove: { component: 'button', size: 'sm', variant: 'ghost', _title: t('m2.app.action.remove'), '@id': 'personRemove' }
                            }
                        }
                    },
                    outside: cardRow(words(t('m2.app.settings.outside'), quiet), { component: 'text', muted: true, '<-_text': `${D}.outside` })
                },
                { accent: true }
            ),
            connections: card(t('m2.app.settings.connections'), {
                list: {
                    component: 'list',
                    key: 'id',
                    '<-items': `${D}.connections`,
                    theme: { recordlist: { row: '47.6px' }, space: { inset: { md: '0px' } }, color: { surface: { base: 'transparent' } } }, fit: true,
                    ...hiddenBy(`${D}.noConnections`),
                    row: boxRow({ component: 'text', ...quiet, '<-_text': '$row.name' }, { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.endpoints' }, { fill: '{color.info.soft}' })
                },
                none: words(t('m2.app.settings.noConnections'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.hasConnections`) }),
                add: action('connectionAdd', t('m2.app.settings.addConnection'), 'ghost', `${D}.noEdit`)
            }),
            languages: card(t('m2.app.settings.languages'), {
                line: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'row', gap: 'md', align: 'center' },
                    children: {
                        list: { component: 'list', key: 'id', '<-items': `${D}.languages`, theme: { recordlist: { row: '28px' }, space: { inset: { md: '0px' } }, color: { surface: { base: 'transparent' } } }, fit: true, placement: { grow: 1 }, row: { component: 'text', muted: true, '<-_text': '$row.name' } },
                        change: { ...action('localeOpen', t('m2.app.settings.changeLocale'), 'outline'), size: 'sm' }
                    }
                }
            }),
            delete: card(
                t('m2.app.settings.delete'),
                {
                    line: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'md', align: 'center' },
                        children: {
                            note: words(t('m2.app.settings.deleteNote'), { textRole: 'caption', placement: { grow: 1 }, theme: { color: { text: { base: '#e8a0a0' } } } }),
                            delete: { ...action('appDelete', t('m2.app.action.delete'), 'outline'), size: 'sm', tone: 'danger' }
                        }
                    },
                    confirmNote: words(t('m2.app.settings.confirmNote'), { textRole: 'caption', tone: 'danger', ...hiddenBy(`${D}.noConfirm`) }),
                    confirm: { component: 'textField', _label: t('m2.app.field.confirmName'), '<-value': `${D}.confirm`, '@id': 'confirmName', ...hiddenBy(`${D}.noConfirm`) },
                    cancel: action('deleteCancel', t('m2.app.action.cancel'), 'ghost', `${D}.noConfirm`)
                },
                { danger: true, hidden: `${D}.noManage` }
            )
        }
    };
    const share = {
        component: 'panel',
        padding: 'md',
        theme: { space: { gap: { md: '18px' } } },
        layout: { type: 'column', gap: 'md' },
        children: {
            top: top(kicker(t('m2.app.share.title')), title(`${D}.title`)),
            people: {
                component: 'panel',
                padding: 'none',
                theme: { space: { gap: { sm: '10px' } } },
                layout: { type: 'column', gap: 'sm' },
                ...hiddenBy(`${D}.noOrgAccess`),
                children: {
                    email: { component: 'textField', _label: t('m2.app.share.email'), _placeholder: t('m2.app.share.placeholder'), '<-value': `${D}.email`, '@id': 'shareEmail', theme: fieldTheme() },
                    as: segmented('shareAs', t('m2.app.share.as'), { use: t('m2.app.share.asUse'), edit: t('m2.app.share.asEdit'), manage: t('m2.app.share.asManage') }, `${D}.as`)
                }
            },
            link: block(
                t('m2.app.share.link'),
                {
                    right: segmented('linkRight', t('m2.app.share.right'), rights, `${D}.right`),
                    list: {
                        component: 'list',
                        key: 'id',
                        '<-items': `${D}.links`,
                        ...hiddenBy(`${D}.noLinks`),
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'column', gap: 'sm' },
                            children: {
                                right: choice('$row', 'right', rights, { textRole: 'caption', muted: true }),
                                url: { component: 'codeBlock', _label: t('m2.app.share.link'), _copy: t('m2.app.share.copy'), _copied: t('m2.app.share.copied'), wrap: true, '<-code': '$row.url' },
                                revoke: { component: 'button', size: 'sm', variant: 'ghost', _title: t('m2.app.share.revoke'), '@id': 'linkRevoke' }
                            }
                        }
                    }
                },
                `${D}.noManage`
            ),
            note: lavenderNote(words(t('m2.app.share.note'))),
            spacer: SPACER,
            foot: foot(action('shareAdd', t('m2.app.share.add'), 'solid', `${D}.noOrgAccess`), action('linkMake', t('m2.app.share.makeLink'), 'outline', `${D}.noManage`))
        }
    };
    const definition = (): Json => ({
        title: t('m2.app.settings.title'),
        data: { [info.level]: { model, scope: 'person' } },
        home: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'none' },
            children: {
                stage: {
                    component: 'panel',
                    padding: 'none',
                    placement: { height: narrow('1560px', AREA_HEIGHT) },
                    layout: { type: 'adhoc' },
                    children: sidePanel('1000px', share, {
                        data: D,
                        mainOnPhone: true,
                        main: { main: { component: 'panel', padding: 'none', placement: { x: '0px', y: '0px', width: '100%', height: narrow('1000px', '100%') }, layout: { type: 'column', gap: 'none' }, children: { body: main } } }
                    })
                }
            }
        }
    });
    const hearing: Hearing = {
        'appName.change': { keep: `${D}.name` },
        'appRename.press': { name: 'appRename' },
        'openToOrg.change': { name: 'openToOrg' },
        'personRemove.press': { name: 'personRemove', from: 'row.id' },
        'connectionAdd.press': { name: 'connectionAdd' },
        'localeOpen.press': { name: 'localeOpen' },
        'confirmName.change': { keep: `${D}.confirm` },
        'appDelete.press': { name: 'appDelete' },
        'deleteCancel.press': { name: 'deleteCancel' },
        'shareEmail.change': { keep: `${D}.email` },
        'shareAs.change': { keep: `${D}.as` },
        'shareAdd.press': { name: 'shareAdd' },
        'linkRight.change': { keep: `${D}.right` },
        'linkMake.press': { name: 'linkMake' },
        'linkRevoke.press': { name: 'linkRevoke', from: 'row.id' }
    };
    const fields: ModelOperations = [
        field('title', 'string', ''),
        field('name', 'string', ''),
        field('address', 'string', ''),
        field('noEdit', 'boolean', true),
        field('noManage', 'boolean', true),
        field('personal', 'boolean', false),
        field('notPersonal', 'boolean', true),
        field('noOrgAccess', 'boolean', true),
        field('openToOrg', 'boolean', false),
        field('people', 'array', []),
        field('noPeople', 'boolean', true),
        field('outside', 'string', '0'),
        field('languages', 'array', []),
        field('connections', 'array', []),
        field('noConnections', 'boolean', true),
        field('hasConnections', 'boolean', false),
        field('links', 'array', []),
        field('noLinks', 'boolean', true),
        field('noConfirm', 'boolean', true),
        field('confirm', 'string', ''),
        field('email', 'string', ''),
        field('as', 'string', 'use'),
        field('right', 'string', 'use')
    ];
    const spec = pageSpec({
        records: [{ path: D, model }],
        name: info.name,
        title: `Magnetic 2: ${t('m2.app.settings.title')}`,
        themed: false,
        theme: M2_PAGE_THEME,
        required: hearingIds(hearing),
        keys: ['main', 'side'],
        models: { [model]: [...fields, field('onPhone', 'boolean', false), ...sideFields()] },
        definition
    });
    return { spec, hearing, script: m2PageScript(info.name, SETTINGS_SCRIPT) };
}
