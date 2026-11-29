import type { Hearing } from '../../http/raised.js';
import { hearingIds } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations, PageSpec } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, boardPage, dataOf, field, narrow, PANEL_WIDTH, phoneList, wide } from '../board/pages.js';
import { action, actions, kicker, panelColumn, row, section, title, words } from '../board/panel.js';
import { choice, choiceFlags, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import type { M2PageInfo } from '../urls.js';
import { APP_CARD_CODES, APP_CARD_TYPES, appCardTemplate } from './cards.js';
import { PRESS_KINDS } from './server.js';
import { APP_BOARD_SCRIPT, SCREEN_SCRIPT, SETTINGS_SCRIPT, TURN_SCRIPT } from './script.js';

type Json = Record<string, unknown>;
const t = m2En;

/** Swaps the boards' card template for the app's in a compiled board definition: its canvas's tree and its phone list */
function withAppCards(definition: Json, card: Json, D: string): Json {
    const copy = JSON.parse(JSON.stringify(definition)) as Json;
    const stage = ((copy['home'] as Json)['children'] as Json)['stage'] as Json;
    const children = stage['children'] as Json;
    ((children['canvas'] as Json)['content'] as Json)['card'] = card;
    children['cards'] = phoneList(D, card, (children['cards'] as Json)['placement'] as Json);
    return copy;
}

/** A board page of the group, with the app's card template */
function appBoardPage(info: M2PageInfo, pageTitle: string, panel: Json, fields: ModelOperations, hearing: Hearing, changed?: string): { spec: PageSpec; hearing: Hearing } {
    const board = boardPage({ info, title: pageTitle, cards: { types: APP_CARD_TYPES, ...(changed !== undefined && { changed }) }, panel, fields, hearing, label: t('m2.app.board.label'), linksAlways: true });
    const card = appCardTemplate(changed === undefined ? {} : { changed });
    const spec: PageSpec = { ...board.spec, definition: () => withAppCards(board.spec.definition(), card, dataOf(info)) };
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
        who: section(t('m2.app.panel.who'), {
            open: words(t('m2.app.panel.openToOrg'), hiddenBy(`${D}.notOpen`)),
            personal: words(t('m2.app.panel.personal'), hiddenBy(`${D}.notPersonal`)),
            instances: row(t('m2.app.panel.instances'), `${D}.instances`, `${D}.noOrgWho`),
            links: row(t('m2.app.panel.links'), `${D}.linkCount`)
        }),
        address: section(t('m2.app.panel.address'), { code: { component: 'codeBlock', _label: t('m2.app.panel.address'), _copy: t('m2.app.share.copy'), _copied: t('m2.app.share.copied'), wrap: true, '<-code': `${D}.address` } }),
        live: section(t('m2.app.panel.live'), { note: words(t('m2.app.panel.liveNote'), { textRole: 'caption', muted: true }) }),
        actions: actions({ settings: action('settingsOpen', t('m2.app.action.settings'), 'solid'), turn: action('turnOpen', t('m2.app.action.turn'), 'outline', `${D}.noEdit`) })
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
        padding: 'none',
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
        own: section(t('m2.app.turn.inApp'), { list: { component: 'list', key: 'id', '<-items': `${D}.own`, row: changeRow(false), '@id': 'ownChanges' } }, `${D}.noOwn`),
        shared: section(
            t('m2.app.turn.shared'),
            { list: { component: 'list', key: 'id', '<-items': `${D}.shared`, row: changeRow(true), '@id': 'sharedChanges' }, note: words(t('m2.app.panel.sharedNote'), { textRole: 'caption', muted: true }) },
            `${D}.noShared`
        ),
        selection: selectionSection(D),
        earlier: section(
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
        actions: actions({ keep: action('turnKeep', t('m2.app.turn.keep'), 'solid', `${D}.turnClosed`), undo: action('turnUndo', t('m2.app.turn.undo'), 'outline', `${D}.turnClosed`) })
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

/** A segmented control of fixed choices, heard by `id` */
function segmented(id: string, label: string, options: Readonly<Record<string, string>>, value: string, extra: Json = {}): Json {
    return { component: 'segmented', _label: label, options: Object.fromEntries(Object.entries(options).map(([key, words]) => [key, { _label: words }])), '<-value': value, '@id': id, ...extra };
}

/** S4 and Phone2: the screen running in its theme, the strip of screens and where it goes, and the selected node's fields */
export function screenPage(): M2Page {
    const info = M2_PAGES.screen;
    const D = dataOf(info);
    const model = info.name;
    const presses = { none: t('m2.app.press.none'), navigate: t('m2.app.press.navigate'), set: t('m2.app.press.set'), other: t('m2.app.press.other'), rule: t('m2.app.press.rule') };
    const nodePanel: Json = {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'md' },
        ...hiddenBy(`${D}.noNode`),
        children: {
            component: { component: 'text', textRole: 'caption', caps: true, muted: true, '<-_text': `${D}.node.component` },
            key: { component: 'text', textRole: 'heading', element: 'h2', '<-_text': `${D}.node.key` },
            label: { component: 'textField', _label: t('m2.app.field.label'), '<-value': `${D}.label`, '@id': 'nodeLabel', ...hiddenBy(`${D}.noLabel`) },
            value: row(t('m2.app.field.value'), `${D}.node.value`, `${D}.noValue`),
            press: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                children: {
                    label: { component: 'text', muted: true, _text: t('m2.app.field.press') },
                    what: choice(`${D}.node`, 'press', presses),
                    target: { component: 'text', textRole: 'label', '<-_text': `${D}.node.pressTarget` }
                }
            },
            look: row(t('m2.app.field.look'), `${D}.node.look`, `${D}.noLook`),
            texts: section(
                t('m2.app.field.texts'),
                {
                    list: {
                        component: 'list',
                        key: 'id',
                        '<-items': `${D}.texts`,
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                            children: {
                                language: { component: 'text', muted: true, '<-_text': '$row.language' },
                                text: { component: 'text', '<-_text': '$row.text' },
                                missing: { component: 'badge', tone: 'warning', _text: t('m2.app.field.missing'), '<-hidden': '$row.present' }
                            }
                        }
                    },
                    locale: action('localeOpen', t('m2.app.action.locale'), 'ghost')
                },
                `${D}.noTexts`
            ),
            edits: actions({
                save: action('nodeSave', t('m2.app.action.save'), 'solid', `${D}.noEdit`),
                undo: action('nodeUndo', t('m2.app.action.undo'), 'ghost', `${D}.noEdit`),
                redo: action('nodeRedo', t('m2.app.action.redo'), 'ghost', `${D}.noEdit`)
            }),
            ends: actions({ done: action('nodeDone', t('m2.app.action.done'), 'outline'), remove: action('nodeRemove', t('m2.app.action.remove'), 'ghost', `${D}.noRemove`) })
        }
    };
    const side = panelColumn({
        kicker: kicker(t('m2.app.screen.title')),
        title: title(`${D}.title`),
        start: { component: 'badge', tone: 'accent', _text: t('m2.app.card.start'), ...hiddenBy(`${D}.notStart`) },
        pick: words(t('m2.app.screen.pick'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.hasNode`) }),
        node: nodePanel,
        outline: section(t('m2.app.screen.nodes'), {
            list: {
                component: 'list',
                key: 'id',
                '<-items': `${D}.nodes`,
                '<-selected': `${D}.selected`,
                row: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'column', gap: 'none' },
                    children: {
                        label: { component: 'text', textRole: 'label', '<-_text': '$row.label' },
                        component: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.component' },
                        trail: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.trail' }
                    }
                },
                '@id': 'outline'
            }
        })
    });
    const definition = (): Json => ({
        title: t('m2.app.screen.title'),
        data: { [info.level]: { model, scope: 'person' } },
        home: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'none' },
            children: {
                stage: {
                    component: 'panel',
                    padding: 'none',
                    placement: { height: AREA_HEIGHT },
                    layout: { type: 'adhoc' },
                    children: {
                        main: {
                            component: 'panel',
                            padding: 'sm',
                            layout: { type: 'column', gap: 'sm' },
                            placement: { x: '0px', y: '0px', width: wide('100%', `calc(100% - ${PANEL_WIDTH})`), height: narrow('55%', '100%') },
                            children: {
                                strip: { component: 'segmented', _label: t('m2.app.screen.strip'), '<-options': `${D}.strip`, '<-value': `${D}.stripValue`, '@id': 'strip' },
                                tools: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                                    children: {
                                        device: segmented('device', t('m2.app.screen.device'), { desktop: t('m2.app.screen.desktop'), phone: t('m2.app.screen.phone') }, `${D}.device`),
                                        mode: segmented('mode', t('m2.app.screen.mode'), { light: t('m2.app.screen.light'), dark: t('m2.app.screen.dark') }, `${D}.mode`),
                                        lang: { component: 'selectField', _label: t('m2.app.screen.language'), optionValue: 'code', optionLabel: 'name', '<-options': `${D}.languages`, '<-value': `${D}.lang`, '@id': 'lang' }
                                    }
                                },
                                preview: {
                                    component: 'embeddedApp',
                                    _label: t('m2.app.screen.preview'),
                                    fill: true,
                                    '<-app': `${D}.previewApp`,
                                    '<-appScreen': `${D}.previewScreen`,
                                    '<-width': `${D}.width`,
                                    '<-height': `${D}.height`,
                                    placement: { grow: 1 }
                                },
                                goes: {
                                    component: 'panel',
                                    padding: 'none',
                                    layout: { type: 'row', gap: 'sm', align: 'center' },
                                    ...hiddenBy(`${D}.noGoes`),
                                    children: {
                                        label: { component: 'text', muted: true, _text: t('m2.app.screen.goes') },
                                        list: { component: 'list', key: 'id', '<-items': `${D}.goes`, row: { component: 'text', textRole: 'label', '<-_text': '$row.title' }, '@id': 'goes' }
                                    }
                                }
                            }
                        },
                        side: {
                            component: 'panel',
                            padding: 'none',
                            bordered: true,
                            elevation: 'flat',
                            placement: { right: '0px', y: narrow('55%', '0px'), width: narrow('100%', PANEL_WIDTH), bottom: '0px' },
                            layout: { type: 'column', gap: 'none' },
                            children: { body: side }
                        }
                    }
                }
            }
        }
    });
    const hearing: Hearing = {
        'strip.change': { name: 'strip' },
        'device.change': { name: 'device' },
        'mode.change': { name: 'mode' },
        'lang.change': { name: 'lang' },
        'goes.select': { name: 'goes' },
        'outline.select': { name: 'node' },
        'nodeLabel.change': { keep: `${D}.label` },
        'nodeSave.press': { name: 'nodeSave' },
        'nodeUndo.press': { name: 'nodeUndo' },
        'nodeRedo.press': { name: 'nodeRedo' },
        'nodeDone.press': { name: 'nodeDone' },
        'nodeRemove.press': { name: 'nodeRemove' },
        'localeOpen.press': { name: 'localeOpen' }
    };
    const fields: ModelOperations = [
        field('title', 'string', ''),
        field('startNote', 'boolean', false),
        field('notStart', 'boolean', true),
        field('strip', 'object', {}),
        field('stripValue', 'string', ''),
        field('goes', 'array', []),
        field('noGoes', 'boolean', true),
        field('nodes', 'array', []),
        field('selected', 'string', ''),
        field('device', 'string', 'desktop'),
        field('mode', 'string', 'light'),
        field('languages', 'object', {}),
        field('lang', 'string', ''),
        field('previewApp', 'string', ''),
        field('previewScreen', 'string', ''),
        field('width', 'number', 1280),
        field('height', 'number', 800),
        field('noNode', 'boolean', true),
        field('hasNode', 'boolean', false),
        field('noEdit', 'boolean', true),
        field('noRemove', 'boolean', true),
        field('node', 'object', { key: '', component: '', value: '', pressTarget: '', look: '', ...choiceFlags('press', 'none', PRESS_KINDS) }),
        field('label', 'string', ''),
        field('noLabel', 'boolean', true),
        field('noValue', 'boolean', true),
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
        keys: ['main', 'side', 'preview'],
        models: { [model]: fields },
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
    const main = panelColumn({
        kicker: kicker(t('m2.app.settings.title')),
        title: title(`${D}.title`),
        nameAddress: section(t('m2.app.settings.nameAddress'), {
            name: { component: 'textField', _label: t('m2.app.field.name'), '<-value': `${D}.name`, '@id': 'appName' },
            rename: action('appRename', t('m2.app.action.rename'), 'solid', `${D}.noEdit`),
            address: { component: 'codeBlock', _label: t('m2.app.panel.address'), _copy: t('m2.app.share.copy'), _copied: t('m2.app.share.copied'), wrap: true, '<-code': `${D}.address` }
        }),
        who: section(t('m2.app.settings.who'), {
            org: { component: 'switchField', _label: t('m2.app.settings.orgOpen'), '<-checked': `${D}.openToOrg`, '@id': 'openToOrg', ...hiddenBy(`${D}.noOrgAccess`) },
            personal: words(t('m2.app.panel.personal'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.notPersonal`) }),
            people: section(
                t('m2.app.settings.people'),
                {
                    list: {
                        component: 'list',
                        key: 'id',
                        '<-items': `${D}.people`,
                        row: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center' },
                            children: {
                                name: { component: 'text', textRole: 'label', placement: { grow: 1 }, '<-_text': '$row.name' },
                                permission: choice('$row', 'perm', { manage: t('m2.app.perm.manage'), edit: t('m2.app.perm.edit'), use: t('m2.app.perm.use'), view: t('m2.app.perm.view') }, { muted: true }),
                                remove: { component: 'button', size: 'sm', variant: 'ghost', _title: t('m2.app.action.remove'), '@id': 'personRemove' }
                            }
                        }
                    }
                },
                `${D}.noPeople`
            ),
            outside: row(t('m2.app.settings.outside'), `${D}.outside`)
        }),
        connections: section(t('m2.app.settings.connections'), {
            list: {
                component: 'list',
                key: 'id',
                '<-items': `${D}.connections`,
                ...hiddenBy(`${D}.noConnections`),
                row: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'column', gap: 'none' },
                    children: {
                        name: { component: 'text', textRole: 'label', '<-_text': '$row.name' },
                        host: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.host' },
                        endpoints: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.endpoints' }
                    }
                }
            },
            none: words(t('m2.app.settings.noConnections'), { textRole: 'caption', muted: true, ...hiddenBy(`${D}.hasConnections`) }),
            add: action('connectionAdd', t('m2.app.settings.addConnection'), 'ghost', `${D}.noEdit`)
        }),
        languages: section(t('m2.app.settings.languages'), {
            list: { component: 'list', key: 'id', '<-items': `${D}.languages`, row: { component: 'text', '<-_text': '$row.name' } },
            change: action('localeOpen', t('m2.app.settings.changeLocale'), 'ghost')
        }),
        delete: section(
            t('m2.app.settings.delete'),
            {
                note: words(t('m2.app.settings.deleteNote'), { textRole: 'caption', muted: true }),
                confirmNote: words(t('m2.app.settings.confirmNote'), { textRole: 'caption', tone: 'danger', ...hiddenBy(`${D}.noConfirm`) }),
                confirm: { component: 'textField', _label: t('m2.app.field.confirmName'), '<-value': `${D}.confirm`, '@id': 'confirmName', ...hiddenBy(`${D}.noConfirm`) },
                buttons: actions({ delete: action('appDelete', t('m2.app.action.delete'), 'solid'), cancel: action('deleteCancel', t('m2.app.action.cancel'), 'ghost', `${D}.noConfirm`) })
            },
            `${D}.noManage`
        )
    });
    const share = panelColumn({
        kicker: kicker(t('m2.app.share.title')),
        people: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'sm' },
            ...hiddenBy(`${D}.noOrgAccess`),
            children: {
                email: { component: 'textField', _label: t('m2.app.share.email'), '<-value': `${D}.email`, '@id': 'shareEmail' },
                as: segmented('shareAs', t('m2.app.share.as'), { use: t('m2.app.share.asUse'), edit: t('m2.app.share.asEdit'), manage: t('m2.app.share.asManage') }, `${D}.as`),
                add: action('shareAdd', t('m2.app.share.add'), 'solid')
            }
        },
        link: section(
            t('m2.app.share.link'),
            {
                right: segmented('linkRight', t('m2.app.share.right'), rights, `${D}.right`),
                make: action('linkMake', t('m2.app.share.makeLink'), 'outline'),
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
        note: words(t('m2.app.share.note'), { textRole: 'caption', muted: true })
    });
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
                    placement: { height: AREA_HEIGHT },
                    layout: { type: 'adhoc' },
                    children: {
                        main: { component: 'panel', padding: 'none', placement: { x: '0px', y: '0px', width: wide('100%', `calc(100% - ${PANEL_WIDTH})`), height: narrow('60%', '100%') }, layout: { type: 'column', gap: 'none' }, children: { body: main } },
                        side: {
                            component: 'panel',
                            padding: 'none',
                            bordered: true,
                            elevation: 'flat',
                            placement: { right: '0px', y: narrow('60%', '0px'), width: narrow('100%', PANEL_WIDTH), bottom: '0px' },
                            layout: { type: 'column', gap: 'none' },
                            children: { body: share }
                        }
                    }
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
        models: { [model]: fields },
        definition
    });
    return { spec, hearing, script: m2PageScript(info.name, SETTINGS_SCRIPT) };
}
