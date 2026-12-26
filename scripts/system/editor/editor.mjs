import { COMPONENT_CATEGORIES, LANGUAGES, LANGUAGE_NAMES, LOGO_SVG, MODES, hiddenBy, pageSpec, textsOf } from './common.mjs';
import { LOCALE_APP, LOCALE_TOUCH_SIZES } from './locale.mjs';
import { LOGIC_APP } from './logic.mjs';
import { SCREENS_APP } from './screens.mjs';
import { SIDE_APP } from './side.mjs';
import { STATENET_APP } from './statenet.mjs';
import { THEME_APP } from './theme.mjs';
import { COMPONENTS_APP } from './components.mjs';
import { EDITOR_TEXTS } from './texts.mjs';
import { SETTINGS_FIELDS, settingsLogic } from '../settingsLogic.mjs';
/** The name of each person's editor, an app of their own in their workspace */
export const EDITOR_APP = 'magnetic-editor';
/**
 * The editor as a StateUI app: panels floating over the canvas, as Magnetic's editor has always looked. The page lays
 * the editor over the whole window, above the canvas, in the page itself; its screen and stage let presses through
 * (`passThrough`), it and its app draw no surface (`seeThrough`), and its panels take the presses, so the canvas shows
 * and a click anywhere else reaches it and the app on it.
 *
 * The page drives the editor through its data and the ids of its nodes only, never through the paths of its nodes, so a person (or
 * the agent) can move, restyle, add or drop any panel and the rest keeps working:
 *
 * - The page writes the editor's data, a record per namespace (`$.data.app`, `chat`, `inspector`, `sharing`,
 *   `appearance`, `mounting`, `feedback`, `canvas`, `rail`, `screensPanel`, `connectionsPanel`, `sharedPanel`: `RECORDS`),
 *   and the lists `messages`, `calls`, `links`, `components`, `screens`, `connections`, `shared`, `mounts`,
 *   `mountable` and `partData`.
 * - The page hears what the person does through the ids of the editor's nodes (`EDITOR_HEARING`) and acts on it.
 * - Two parts are found by their key wherever they are: `stage`, the full-window area whose children float (each is
 *   let through), and `propertyFields`, the panel the page fills with a field per property of the selected node. The
 *   inspector's tabs follow `$.data.inspector.tab`.
 */
export const EDITOR_KEYS = { stage: 'stage', propertyFields: 'propertyFields' };
/** What the editor keeps in this browser (WINDOW_LOGIC): the frame per app, the layers, the agent's model, the screens' mode per app, the board's settings, the view per app */
const KEPT = ['frame', 'layers', 'model', 'mode', 'board', 'view'];
/** What the editor asks of the live app, each a `live` browser effect (LIVE_LOGIC) */
const LIVE_ASKS = ['liveNavigate', 'liveLocale', 'liveTheme', 'liveMode', 'liveDraw', 'liveUndraw', 'liveFollow', 'liveSet'];
/** The fields of the editor's data that are true until the page says otherwise: what starts hidden */
const HIDDEN_AT_FIRST = [
    'noSelection', 'noCrumbs', 'noFocus', 'noDataLine', 'noNotice', 'notWorking', 'noStatus', 'noModels', 'noMessages', 'noContinue',
    'isHome', 'notHome', 'noScreensStatus', 'notInOrg', 'noConnectionsStatus', 'cannotManage', 'noSharedStatus', 'cannotManageData', 'noBudget', 'noShownIn',
    'noPersonas', 'noPersonaNote', 'noBranchPeople', 'hasBranchPeople', 'noCodeStatus', 'notPlacing', 'notShort'
];
/**
 * The nodes the canvas's flags show and hide (CANVAS_LOGIC, 6o): each node holds its own `hidden`
 * (docs/design/state-definitions-and-instances.md), which a rule writes by its `@id` when the flag changes
 */
const SHOWN_BY = {
    isNarrow: ['workspacePart', 'views'],
    isShort: ['railLayersLabelPart', 'railLayersPart'],
    notShort: ['layersMenuPart'],
    notScreensView: ['toolsPart', 'linePart', 'railTopLayersLabelPart', 'railTopLayersPart', 'sizeTop', 'frameTop'],
    noBoard: ['zoomPart'],
    noModels: ['model']
};
const texts = (...fields) => fields.map((field) => ({ op: 'set', field, type: 'string', default: '' }));
/** A section of the inspector's view, the intent a person's action writes, and the write its compute makes of it */
const sectionFields = (section) => ['Intent', 'Write'].map((kind) => ({ op: 'set', field: section + kind, type: 'any' }));
const flags = (...fields) => fields.map((field) => ({ op: 'set', field, type: 'boolean', default: HIDDEN_AT_FIRST.includes(field) }));
/** A node one of the canvas's flags shows (`SHOWN_BY`): hidden as the flag starts, by its id */
const shownBy = (flag, id) => ({ hidden: HIDDEN_AT_FIRST.includes(flag), ...(id !== undefined && { '@id': id }) });
/**
 * The editor's data by namespace: each is one record at `$.data.<namespace>` with a model of its own
 * (`magnetic-editor-<namespace>`, `magnetic-editor-screens-panel`), named for the part of the editor its fields are about. A field's name is unique
 * across the namespaces, so the page script names a field alone and `EDITOR_FIELDS` says where it is
 */
const RECORDS = {
    // The app worked on and the window it is edited in: its name and workspace, a notice over everything, and whether
    // the window is narrow (below 760px) or short (the rail folds its layers into a menu) and the app blank
    app: [...texts('appId', 'appName', 'workspaceName', 'notice', 'boardUrl', 'pageLanguage', 'editorId'), ...flags('noNotice', 'isNarrow', 'isShort', 'notShort', 'blank')],
    // The chat bar and the chat: the status and data lines, what the next request is about, the model, the agent's
    // activity and the person's agent use
    chat: [
        ...texts('status', 'dataLine', 'note', 'budgetLine'),
        // What the next request is about: a chip per thing, keyed by its place (chatFocusShown)
        { op: 'set', field: 'focusItems', type: 'object', default: {} },
        // What the view shown sends the agent: a fixed chip per part (the view, and in Screens each layer that is on)
        { op: 'set', field: 'contextItems', type: 'object', default: {} },
        { op: 'set', field: 'model', type: 'string', default: '' },
        { op: 'set', field: 'models', type: 'object', default: {} },
        // The person's agent use, in cents of their whole budget, and the ring's tone (accent, then warning, then danger)
        { op: 'set', field: 'budgetUsed', type: 'number', default: 0 },
        { op: 'set', field: 'budgetTotal', type: 'number', default: 1 },
        { op: 'set', field: 'budgetTone', type: 'string', default: 'accent' },
        ...flags('working', 'hasMessages', 'keepOpen', 'chatOff', 'notWorking', 'noStatus', 'noDataLine', 'noFocus', 'noModels', 'noMessages', 'noBudget', 'noContinue')
    ],
    // The inspector: what it is doing, the selection's breadcrumb and heading, the open tab, and the state path chosen
    inspector: [
        ...texts('inspectorStatus', 'heading'),
        { op: 'set', field: 'crumbs', type: 'object', default: {} },
        // A crumb pressed (its key, as the breadcrumb raises it) and the part it selects
        { op: 'set', field: 'crumbPressed', type: 'any' },
        { op: 'set', field: 'crumbAsk', type: 'any' },
        { op: 'set', field: 'tab', type: 'string', default: 'properties' },
        ...flags('noSelection', 'noCrumbs', 'hasSelection')
    ],
    // The Share sheet: what a new link allows, whether the org may open the app, and what the last change said
    sharing: [
        ...texts('shareStatus', 'branchPerson'),
        { op: 'set', field: 'shareRight', type: 'string', default: 'use' },
        // The switch of the team defaults (`teamDefaultsPick`), apart from the mode the page runs (`teamDefaults`)
        ...flags('orgOpen', 'teamDefaults', 'teamDefaultsPick', 'notInOrg'),
        // A branch of the person's own state shared with a person of the app's org: who, the path and the right, and
        // the people to choose from (docs/design/instance-layers-and-history.md, "Mounts")
        { op: 'set', field: 'branchPeople', type: 'object', default: {} },
        { op: 'set', field: 'branchPath', type: 'string', default: '$.screens.home' },
        { op: 'set', field: 'branchRight', type: 'string', default: 'read' },
        ...flags('noBranchPeople', 'hasBranchPeople')
    ],
    // The Appearance and language sheet: what the last choice said, the look in use that its menus show (the person's
    // settings, docs/design/person-settings.md, as the settings logic hears them), and the persona this device uses
    // ('-' for the base settings) among the person's personas, with the note shown while one is; and the settings
    // logic's own fields (settingsLogic.mjs)
    appearance: [
        ...texts('prefsStatus'),
        { op: 'set', field: 'lookMode', type: 'string', default: 'system' },
        { op: 'set', field: 'lookMotion', type: 'string', default: 'system' },
        { op: 'set', field: 'lookLanguage', type: 'string', default: 'en' },
        { op: 'set', field: 'persona', type: 'string', default: '-' },
        { op: 'set', field: 'personas', type: 'object', default: {} },
        ...flags('noPersonas', 'noPersonaNote'),
        ...SETTINGS_FIELDS
    ],
    // The Mounts sheet: what the last change said (docs/design/instance-layers-and-history.md, "Mounts")
    mounting: [...texts('mountsStatus')],
    // The feedback sheet: what is being written, and what sending it said
    feedback: [...texts('feedbackText', 'feedbackStatus'), { op: 'set', field: 'feedbackKind', type: 'string', default: 'bug' }],
    // The sheets' logic (SHEETS_LOGIC): whether each sheet shows, its words, what a press asked and the question a revoke
    // asks first, each route's read and write (request, status, value, error), the lists shown and where the editor goes
    sheets: [
        ...['shareHidden', 'prefsHidden', 'mountsHidden', 'feedbackHidden'].map((field) => ({ op: 'set', field, type: 'boolean', default: true })),
        ...texts('sheetsPress', 'sheetsRow', 'sheetsQuestion', 'branchFirst', 'connectionsManageUrl', 'sharedManageUrl'),
        { op: 'set', field: 'sheetsWords', type: 'object', default: {} },
        { op: 'set', field: 'sheetsAct', type: 'any' },
        { op: 'set', field: 'sheetsConfirmed', type: 'number', default: 0 },
        { op: 'set', field: 'sheetsAsked', type: 'object', default: {} },
        { op: 'set', field: 'sheetsAnswered', type: 'any' },
        { op: 'set', field: 'mountOrder', type: 'array', default: [] },
        ...['branchesShown', 'mountsShown'].map((field) => ({ op: 'set', field, type: 'any' })),
        ...['shareRead', 'branchesRead', 'mountsRead', 'connectionsRead', 'sharedRead', 'shareMakeWrite', 'orgOpenWrite', 'linkRevokeWrite', 'branchShareWrite', 'branchRevokeWrite',
            'mountAddWrite', 'mountRemoveWrite', 'mountOrderWrite', 'feedbackWrite'].map((field) => ({ op: 'set', field, type: 'object', default: {} })),
        // What only the page can do, which the shell carries out: copy a link, open a page in a new tab, leave for another, ask the agent
        { op: 'set', field: 'shellGo', type: 'object', default: { go: '', value: '', at: 0 } }
    ],
    // The chat's logic (CHAT_LOGIC): the agent's events the page heard, the conversation they fold into, a request sent
    // and what the editor held then, a press, the last line said of a request, what the next request is about and the
    // chip removed from it, the chat's words, and the agent's routes (a turn, stop, the agent use)
    talk: [
        ...['chatHeld', 'chatNext', 'chatAsk'].map((field) => ({ op: 'set', field, type: 'any' })),
        ...texts('chatSent', 'chatPress', 'chatSaid', 'chatFocusOut'),
        ...['chatFocus', 'chatFocusNext'].map((field) => ({ op: 'set', field, type: 'array', default: [] })),
        { op: 'set', field: 'chatFocusAdd', type: 'any' },
        { op: 'set', field: 'chatWords', type: 'object', default: {} },
        ...['agentEvents', 'turnsWrite', 'stopWrite', 'budgetRead'].map((field) => ({ op: 'set', field, type: 'object', default: {} }))
    ],
    // The frame's logic (FRAME_LOGIC): the frame turned and the size it takes, a press of the zoom and the zoom it asks of
    // the board, the tool in use (placing too), a layer's press, the chat, the agent's activity and the blank app's hint
    // shown or closed, what the page tells (whether the app has screens, a view other than Screens), the look in use, the
    // write of the person's settings and its answer the page applies, and the frame's words
    choices: [
        { op: 'set', field: 'turned', type: 'boolean', default: false },
        ...texts('frameNext', 'framePress', 'layerPress'),
        { op: 'set', field: 'toolNow', type: 'string', default: 'use' },
        { op: 'set', field: 'zoomGo', type: 'object', default: { kind: '', view: '', at: 0 } },
        ...['hintClosed', 'noScreens', 'appView'].map((field) => ({ op: 'set', field, type: 'boolean', default: false })),
        ...['chatHidden', 'drawerHidden', 'hintHidden'].map((field) => ({ op: 'set', field, type: 'boolean', default: true })),
        { op: 'set', field: 'frameWords', type: 'object', default: {} }
    ],
    // The address's and the keys' logic (PLACE_LOGIC): a key the page heard, a sheet's button pressed, what is open as the
    // address names it, what the address asked to open (Back, Forward, a link), and Escape passed on to the page. What
    // only a window does (WINDOW_LOGIC): the screen the address shows, the running app asked for, the link copied, and
    // what is kept in this browser (each read and each write a browser effect's holder)
    place: [
        { op: 'set', field: 'keyHeard', type: 'object', default: { key: '', at: 0 } },
        { op: 'set', field: 'keyEscape', type: 'object', default: { key: '', typing: false } },
        ...texts('keyPress', 'sheetAsk', 'openNow', 'screenAt', 'modelKeptShown', 'appQuery'),
        { op: 'set', field: 'openAsked', type: 'object', default: { side: '', at: 0 } },
        { op: 'set', field: 'escapeAt', type: 'number', default: 0 },
        { op: 'set', field: 'escapeTyped', type: 'number', default: 0 },
        { op: 'set', field: 'escapeStep', type: 'object', default: { step: '', at: 0 } },
        { op: 'set', field: 'hostKey', type: 'any' },
        { op: 'set', field: 'appOpen', type: 'boolean', default: false },
        ...['copyLink', 'addressRead', 'addressBack', ...KEPT.flatMap((name) => [`${name}Kept`, `${name}Keep`])].map((field) => ({ op: 'set', field, type: 'object', default: {} })),
        ...['addressHeld', 'addressNext', 'addressMoved'].map((field) => ({ op: 'set', field, type: 'any' }))
    ],
    // The canvas: the view it shows (Screens, Statenet, Theme, Logic, Locale), the frame's device and size, the zoom, and
    // the language the board shows the app in while it is not the default (the line over the board and its way back)
    canvas: [
        ...texts('zoom', 'shownIn', 'backToDefault'),
        { op: 'set', field: 'view', type: 'string', default: 'screens' },
        { op: 'set', field: 'size', type: 'string', default: 'desktop' },
        // The frame's size among the common sizes of the device chosen (`1280x800`), and those sizes as options
        { op: 'set', field: 'frame', type: 'string', default: '1280x800' },
        { op: 'set', field: 'frames', type: 'object', default: {} },
        ...flags('notScreensView', 'noBoard', 'noShownIn'),
        // What the canvas's pages are handed (their embeddedApps' inputs) and keep here (their outputs): whether a page
        // offers the way back to Statenet, the theme Statenet opens in the Theme view, and the theme it shows; the language
        // the board shows the app in, and the Locale view's language translated into, the languages it holds unsaved and
        // what it asks (Show on the board, Open the run page)
        { op: 'set', field: 'noBack', type: 'boolean', default: true },
        ...texts('themeOpen', 'themeChosen', 'boardLocale', 'translating'),
        { op: 'set', field: 'languagesHeld', type: 'array', default: [] },
        { op: 'set', field: 'localeAsk', type: 'object', default: { go: '', locale: '', at: 0 } },
        // The Logic view's unit open at the side, and what the view asks (open a unit or a new one)
        ...texts('logicChosen'),
        { op: 'set', field: 'logicAsk', type: 'object', default: { go: '', unit: '', group: '', name: '', at: 0 } },
        // Statenet's page: the card the side shows, the parts made this visit, a stamp to read the tree again and what the
        // panels cover; back from it, where its view is and what it asks
        ...texts('statenetSide'),
        { op: 'set', field: 'statenetMade', type: 'array', default: [] },
        { op: 'set', field: 'statenetAgain', type: 'number', default: 0 },
        { op: 'set', field: 'statenetInset', type: 'object', default: { top: 0, right: 0, bottom: 0, left: 0 } },
        { op: 'set', field: 'statenetLook', type: 'object', default: { x: 0, y: 0, zoom: 1 } },
        { op: 'set', field: 'statenetAsk', type: 'object', default: { go: '', id: '', at: 0 } },
        // The side panel's page: whether it is hidden, the unit the Logic view asks it to open (with the app's scope for
        // the forms), and where it asks the editor to go
        { op: 'set', field: 'sideHidden', type: 'boolean', default: true },
        { op: 'set', field: 'sideUnitAsk', type: 'object', default: { go: '', unit: '', group: '', name: '', scope: {}, at: 0 } },
        { op: 'set', field: 'sideGo', type: 'object', default: { to: '', at: 0 } },
        // The views' logic (CANVAS_LOGIC): the view a card of Statenet led to, Back pressed in a view, where the Components
        // view's board is and how its write stands
        ...texts('viewLed'),
        { op: 'set', field: 'viewBack', type: 'number', default: 0 },
        { op: 'set', field: 'componentsLook', type: 'object', default: { x: 0, y: 0, zoom: 1 } },
        { op: 'set', field: 'componentsWritten', type: 'any' },
        // The live app (LIVE_LOGIC, 6p): what the page's host says the running app holds of a node and of its data, what
        // the editor reads of the document shown, what it asks of the live app (each a `live` browser effect's holder), a
        // unit asked for and the stamp that has the editor drawn again when it edits itself
        ...['liveNode', 'liveData', 'liveRevision', 'liveFollowAsk', 'liveSetAsk', 'liveUnitAsking', 'liveUnitAsked'].map((field) => ({ op: 'set', field, type: 'any' })),
        ...['liveLetGo', 'previewBackPressed'].map((field) => ({ op: 'set', field, type: 'boolean', default: false })),
        ...LIVE_ASKS.map((name) => ({ op: 'set', field: name, type: 'object', default: {} })),
        { op: 'set', field: 'editorWritten', type: 'number', default: 0 },
        { op: 'set', field: 'turnsSeen', type: 'number', default: -1 }
    ],
    // Code mode (docs/design/magnetic-code-mode.md): Preview or Code, the part shown ("<kind>:<name>") among the app's
    // parts, Stored or Expanded, the text, the path at the cursor, the problems of the last refused write, and what the
    // pane says
    code: [
        ...texts('codeText', 'codePath', 'codeStatus'),
        { op: 'set', field: 'codeMode', type: 'string', default: 'preview' },
        { op: 'set', field: 'codePart', type: 'string', default: '' },
        { op: 'set', field: 'codeParts', type: 'object', default: {} },
        { op: 'set', field: 'codeShown', type: 'string', default: 'stored' },
        { op: 'set', field: 'codeProblems', type: 'object', default: {} },
        ...flags('codeReadonly', 'noCodeStatus'),
        // What Code mode holds (codeStep: the drafts, the part read or written), the event folded into it, a press of
        // its head, its words, the revision a write answered, the part the cursor names on leaving, and the view route's
        // list, read and write
        ...['codeHeld', 'codeNext', 'codeEvent', 'codeWords', 'codeInspect'].map((field) => ({ op: 'set', field, type: 'any' })),
        { op: 'set', field: 'codePress', type: 'string', default: '' },
        { op: 'set', field: 'codeRevision', type: 'number', default: 0 },
        ...['codeList', 'codeRead', 'codeWrite'].map((field) => ({ op: 'set', field, type: 'object', default: {} })),
        ...['codeListed', 'codeAnswered'].map((field) => ({ op: 'set', field, type: 'any', default: null }))
    ],
    // The rail: the pointer tool, the layers on the screen tiles, and how its buttons look: solid while on, ghost while
    // off, the accent while on, the ink while off (the page writes the looks with the tool, the layers and the panels)
    rail: [
        { op: 'set', field: 'tool', type: 'string', default: 'use' },
        { op: 'set', field: 'layers', type: 'object', default: { layout: false, data: false, logic: false, boxes: false } },
        { op: 'set', field: 'sidePanel', type: 'string', default: '' },
        { op: 'set', field: 'sidePanelAsk', type: 'string', default: '' }
    ],
    // The Screens panel: the screen worked on, the names typed, what the last change said, and how many screens the
    // canvas lays side by side before it starts a new row
    screensPanel: [
        ...texts('screenName', 'screenRename', 'screenNew', 'screensStatus', 'screenPress', 'screenGoTo', 'boardPick'),
        { op: 'set', field: 'screenColumns', type: 'number', default: 5 },
        { op: 'set', field: 'screenNamesBelow', type: 'number', default: 0.4 },
        ...flags('isHome', 'notHome', 'noScreensStatus', 'screenNamesChosen', 'boardHand'),
        // The screens board's page (BOARD_BOUND): what the page script hands it until 6i, and what it hands back
        { op: 'set', field: 'boardEditing', type: 'boolean', default: true },
        ...['boardList', 'boardFrame', 'boardArea', 'boardInset', 'boardAddress', 'boardAsk', 'boardPan', 'boardPlaces'].map((field) => ({ op: 'set', field, type: 'object', default: {} })),
        ...['boardMark', 'boardDropping', 'boardGo', 'boardRelay', 'boardCodeAsk'].map((field) => ({ op: 'set', field, type: 'any' })),
        // Where a library block placed on the board goes (BLOCKS_LOGIC): 'board', 'gaps' or none
        { op: 'set', field: 'boardBlockZones', type: 'string', default: '' },
        { op: 'set', field: 'boardZoom', type: 'number', default: 1 },
        { op: 'set', field: 'boardClearNew', type: 'number', default: 0 }
    ],
    // The Connections panel: what it says of the workspace's connections, and whether the person may manage them
    connectionsPanel: [...texts('connectionsStatus'), ...flags('noConnectionsStatus', 'cannotManage')],
    // The Blocks modal (docs/design/magnetic-editor-blocks.md): whether it is open, the layer shown (components,
    // screens, themes, data or logic), and the group chosen among the layer's groups
    blocks: [
        { op: 'set', field: 'libraryOpen', type: 'boolean', default: false },
        { op: 'set', field: 'blockLayer', type: 'string', default: 'components' },
        { op: 'set', field: 'blockGroup', type: 'string', default: 'all' },
        { op: 'set', field: 'blockGroups', type: 'object', default: {} },
        { op: 'set', field: 'blockHint', type: 'string', default: '' },
        // The library opened by a + of the Layout layer: its components only, its tabs hidden
        { op: 'set', field: 'blockAimed', type: 'boolean', default: false },
        // The line over the board while a component is being placed: what to do, and whether it is hidden
        { op: 'set', field: 'placingHint', type: 'string', default: '' },
        ...flags('notPlacing'),
        // The Blocks as the editor's logic (BLOCKS_LOGIC, 6k): the words typed, a card pressed or grabbed, a drag let go and
        // Cancel (each made an ask), what the Blocks hold between runs, the reads of the catalog and of a layer, and what
        // the shown compute asks of the rest of the editor
        ...texts('blocksSearch', 'blocksPress', 'blocksGrab'),
        { op: 'set', field: 'blocksLetGo', type: 'boolean', default: false },
        { op: 'set', field: 'blocksCancel', type: 'boolean', default: false },
        { op: 'set', field: 'placingBusy', type: 'boolean', default: false },
        ...texts('blocksLayerShown', 'blocksGroupShown'),
        { op: 'set', field: 'iconsWrite', type: 'object', default: {} },
        ...['blocksAsk', 'blocksHeld', 'blocksNext', 'blocksRows', 'blocksIcons', 'blocksTool', 'blocksOpen', 'blocksSaid', 'blocksSelect', 'blocksChat', 'blocksWords'].map((field) => ({ op: 'set', field, type: 'any' })),
        { op: 'set', field: 'blocksCatalog', type: 'object', default: {} },
        { op: 'set', field: 'blocksLayerRead', type: 'object', default: {} }
    ],
    // The app's document writes (docs/design/editor-all-stateui.md, stage 3): the revision the editor holds, each
    // write effect's holder (request, status, value, error), and their Undo history (4d: { undo, redo, replayed, run })
    writes: [
        { op: 'set', field: 'heldRevision', type: 'number', default: 0 },
        { op: 'set', field: 'history', type: 'object', default: { undo: [], redo: [], replayed: 0 } },
        { op: 'set', field: 'nodesWrite', type: 'object', default: {} },
        { op: 'set', field: 'screensWrite', type: 'object', default: {} },
        { op: 'set', field: 'viewsWrite', type: 'object', default: {} },
        { op: 'set', field: 'logicWrite', type: 'object', default: {} },
        // The inspector's writes (INSPECT_WRITES_LOGIC, 6j): a part's nodes, and its logic units and translations
        { op: 'set', field: 'inspectWrite', type: 'object', default: {} },
        { op: 'set', field: 'inspectViewsWrite', type: 'object', default: {} },
        // The Blocks' writes (BLOCKS_LOGIC, 6k): a part placed or a dataset linked, and a library block put to use
        { op: 'set', field: 'placeWrite', type: 'object', default: {} },
        { op: 'set', field: 'blocksWrite', type: 'object', default: {} }
    ],
    // The selected part as its sections read it (docs/design/editor-all-stateui.md, 4c): what nodeInfo and nodeScope
    // read of it, and each section's view, the intent a person's action writes and the write a compute makes of it
    inspect: [
        { op: 'set', field: 'nodeInfo', type: 'any' },
        { op: 'set', field: 'nodeScope', type: 'any' },
        // The selection (INSPECT_READ_LOGIC, docs/design/editor-all-stateui.md 6i): the part asked for and the part selected,
        // what the live app shows (its document and part revision, which the page hands over), the reads of the app's source
        // and the editor library, and a stamp that reads the part again
        ...texts('inspectPath', 'inspectSelected'),
        { op: 'set', field: 'inspectLive', type: 'any' },
        { op: 'set', field: 'inspectSource', type: 'object', default: {} },
        { op: 'set', field: 'inspectLibrary', type: 'object', default: {} },
        { op: 'set', field: 'inspectAgain', type: 'number', default: 0 },
        // The inspector's writes (INSPECT_WRITES_LOGIC, 6j): a person's ask, what the writes hold between runs and the
        // next of it, and what they ask of the editor: what is said, a part read again, a part, view, unit or tab to
        // show, what a section holds; and the property inspectors' events heard
        ...['inspectAsk', 'writesHeld', 'writesNext', 'writesSaid', 'writesAgain', 'writesSelect', 'writesView', 'writesUnit', 'writesTab', 'writesKeep', 'propsChange', 'propsLink', 'styleChange'].map((field) => ({ op: 'set', field, type: 'any' })),
        // A part a section names, to select (a place that names the selected part)
        { op: 'set', field: 'goTo', type: 'string', default: '' },
        ...sectionFields('name'),
        ...sectionFields('data'),
        ...sectionFields('layout'),
        ...sectionFields('events'),
        { op: 'set', field: 'eventsHeld', type: 'any' },
        ...sectionFields('properties'),
        // What the properties section holds while the person works, the languages its translations are drawn in
        // besides the app's, and what its fields typed, by each field's key
        { op: 'set', field: 'propertiesHeld', type: 'any' },
        { op: 'set', field: 'propertiesLanguages', type: 'any' },
        { op: 'set', field: 'propertiesTyped', type: 'object', default: {} },
        // What the properties and name sections show, which their nodes link to: a node never links to another node's
        // settings (SUI-LINK-SETTING), so the Properties and Events tabs' inspectors both read the view here
        { op: 'set', field: 'propertiesView', type: 'object', default: { hidden: true, shapes: {}, groups: {}, values: {}, hide: [], choices: {}, replace: {} } },
        { op: 'set', field: 'nameValues', type: 'object', default: { name: '' } },
        // The values the selected part's events write as the live app holds them, which the Events tab shows
        // (inspect.js follows them), then its component's tokens and its own theme, which the Style tab shows
        { op: 'set', field: 'liveState', type: 'object', default: {} },
        { op: 'set', field: 'styleTokens', type: 'array', default: [] },
        { op: 'set', field: 'styleTheme', type: 'object', default: {} },
        { op: 'set', field: 'styleNoteHidden', type: 'boolean', default: true },
        // Make component (docs/design/make-component.md): its form open, the name it was asked with, its request effect's holder
        { op: 'set', field: 'makeOpen', type: 'boolean', default: false },
        { op: 'set', field: 'makeGo', type: 'string', default: '' },
        { op: 'set', field: 'makeWrite', type: 'object', default: { error: { reason: '' } } }
    ],
    // The Shared data panel: the same for the datasets shared with the workspace
    sharedPanel: [...texts('sharedStatus'), ...flags('noSharedStatus', 'cannotManageData')],
    // The Themes panel (THEMES_LOGIC): the app it reads, the stamp that reads it again, the read, the rows and choices made
    // of it, the theme the screens show, the theme taken in or out or made the default, the write, and whether it is open
    themesPanel: [
        ...texts('themesApp', 'themesShown', 'themesShownName', 'themesShownKey', 'themesToggle', 'themesDefault'),
        { op: 'set', field: 'themesStale', type: 'number', default: 0 },
        { op: 'set', field: 'themesRead', type: 'object', default: {} },
        { op: 'set', field: 'themesRows', type: 'any', default: [] },
        { op: 'set', field: 'themesShownOptions', type: 'object', default: {} },
        // the mode the screens show, the edited app's own and apart from the editor's: system follows the editor's setting
        { op: 'set', field: 'themesShownMode', type: 'string', default: 'system' },
        { op: 'set', field: 'themesWrite', type: 'object', default: { error: { reason: '' } } }
    ]
};
/** The model of a namespace of the editor's data */
const modelOf = (namespace) => `magnetic-editor-${namespace.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
/**
 * Where each field the page script names is: a field of the editor's data to its data path (`status` to
 * `$.data.chat.status`), made from the models, and each pane's flag (`chatHidden`) to a path under `$.data.panes`, which
 * is no data: a pane's flag is the pane's own `hidden`, and `EDITOR.own` takes a write there to the pane by its id. The
 * script (src/http/shell.ts, `ed`) keeps the field names and writes each at its path here
 */
export const EDITOR_FIELDS = (() => {
    const paths = {};
    const add = (field, path) => {
        if (paths[field] !== undefined)
            throw new Error(`The editor's field ${field} is in two namespaces`);
        paths[field] = path;
    };
    for (const [namespace, operations] of Object.entries(RECORDS))
        for (const operation of operations)
            add(String(operation['field']), `$.data.${namespace}.${String(operation['field'])}`);
    return paths;
})();
/** The data path of a field of the editor, or of a part of one (`layers.data`) */
function e(field) {
    const [name, ...rest] = field.split('.');
    const path = EDITOR_FIELDS[name];
    if (path === undefined)
        throw new Error(`The editor has no field ${String(name)}`);
    return [path, ...rest].join('.');
}
/** The models of the editor's data */
const MODELS = {
    ...Object.fromEntries(Object.entries(RECORDS).map(([namespace, operations]) => [modelOf(namespace), operations])),
    'magnetic-message': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'author', type: 'string', required: true },
        { op: 'set', field: 'text', type: 'string' },
        { op: 'set', field: 'time', type: 'string' }
    ],
    'magnetic-call': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'line', type: 'string', required: true }
    ],
    'magnetic-link': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'title', type: 'string', required: true },
        { op: 'set', field: 'note', type: 'string' },
        { op: 'set', field: 'url', type: 'string' },
        { op: 'set', field: 'revoked', type: 'boolean' }
    ],
    // A layer of what the app's state is laid over, lowest first, and which way it may move
    'magnetic-mount': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'title', type: 'string', required: true },
        { op: 'set', field: 'note', type: 'string' },
        { op: 'set', field: 'noUp', type: 'boolean' },
        { op: 'set', field: 'noDown', type: 'boolean' },
        { op: 'set', field: 'noRemove', type: 'boolean' }
    ],
    'magnetic-connection': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'title', type: 'string', required: true },
        { op: 'set', field: 'subtitle', type: 'string' }
    ],
    'magnetic-screen': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'name', type: 'string', required: true },
        { op: 'set', field: 'title', type: 'string' },
        { op: 'set', field: 'note', type: 'string' },
        { op: 'set', field: 'current', type: 'boolean' }
    ],
    'inspector-component': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'name', type: 'string', required: true },
        { op: 'set', field: 'summary', type: 'string' },
        { op: 'set', field: 'title', type: 'string' },
        { op: 'set', field: 'icon', type: 'string' }
    ],
    // A link of the selected part: its property and the state path, and the path's value and what reads and writes it
    'inspector-link': [
        { op: 'set', field: 'id', type: 'string', required: true },
        { op: 'set', field: 'line', type: 'string', required: true },
        { op: 'set', field: 'note', type: 'string' }
    ]
};
/**
 * The editor's own icons: the glyphs of the old hand-written editor, as 24×24 outline path data, written as icon assets of
 * Magnetic's owner under ui.system (ui_assets_write), so its buttons draw them rather than the nearest icons of the icons org. An owner's
 * icon wins over the org's of the same name, so Magnetic's pages that name `minus` or `plus` draw these (the same
 * strokes). A person's copy of the editor takes them along. The old `prefs` circle is a path here, since an icon is path
 * data only
 */
export const EDITOR_ICONS = {
    chat: { outline: ['M4 5h16v11H9l-5 4z'] },
    send: { outline: ['M12 19V5M5 12l7-7 7 7'] },
    pointer: { outline: ['M5 3l14 8-6 2-3 6z'] },
    select: { outline: ['M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4', 'M10 10l7 3-3 1-1 3z'] },
    hand: {
        outline: ['M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5v-6a1.5 1.5 0 0 1 3 0V11M14 6.5a1.5 1.5 0 0 1 3 0V11M17 8.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L4.3 14a1.5 1.5 0 0 1 2.4-1.8L8 14']
    },
    minus: { outline: ['M5 12h14'] },
    plus: { outline: ['M12 5v14M5 12h14'] },
    fit: { outline: ['M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'] },
    components: { outline: ['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z', 'M17 14v6M14 17h6'] },
    screens: { outline: ['M3 6h7v12H3zM14 6h7v12h-7z'] },
    connections: { outline: ['M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0z', 'M12 16v5'] },
    'shared-data': { outline: ['M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z', 'M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6', 'M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'] },
    bug: { outline: ['M9 9h6a3 3 0 0 1 3 3v3a6 6 0 0 1-12 0v-3a3 3 0 0 1 3-3z', 'M9 9V8a3 3 0 0 1 6 0v1M12 12v9M6 13H3M21 13h-3M6.5 18L4 20M17.5 18l2.5 2M7 10L5 8M17 10l2-2'] },
    prefs: { outline: ['M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0', { d: 'M12 4a8 8 0 0 0 0 16z', fill: true }] },
    mounts: { outline: ['M12 3l9 5-9 5-9-5z', 'M3 12.5l9 5 9-5', 'M3 17l9 5 9-5'] }
};
/** A small ghost button the page hears by `id` */
const button = (title, id, extra = {}) => ({ component: 'button', size: 'sm', variant: 'ghost', _title: title, '@id': id, ...extra });
const icon = (title, id, name, extra = {}) => button(title, id, { icon: name, iconPosition: 'only', corners: 'pill', tone: 'neutral', ...extra });
const caption = (text, extra = {}) => ({ component: 'text', textRole: 'caption', _text: text, ...extra });
const bound = (path, extra = {}) => ({ component: 'text', '<-_text': path, ...extra });
/** A panel floating over the canvas, at its place on the stage, as tight as the old editor's */
function float(placement, children, extra = {}) {
    return { component: 'panel', elevation: 'raised', variant: 'outline', padding: 'sm', density: 'compact', placement, layout: { type: 'column', gap: 'sm' }, children, ...extra };
}
/** Lengths that follow the window, as the old editor's CSS did: never wider than the window less its margins */
const fit = (width) => `min(${width}, calc(100% - 24px))`;
/** Below 760px the rail runs along the top, so what opens under the top corners starts lower */
const BELOW_RAIL = 'clamp(64px, (760px - 100vw) * 1000, 116px)';
/**
 * The inspector: at the right, below the corners, 320px wide; below 760px a sheet across the bottom, 45% of the height,
 * as the old editor's was, so the app stays in sight above it
 */
const INSPECTOR = {
    // Right of the rail with the other side panels, below the corners; while the chat bar would reach under it, as far above
    // it (the bar is 12px up and about 52px tall) as the inspector is below the corners
    // (760px - 100vw) * 1000 is far below the lower bound from 760px up and far above the upper one below it
    x: 'clamp(12px, (100vw - 760px) * 1000, 96px)',
    bottom: 'clamp(12px, (1432px - 100vw) * 1000, 80px)',
    y: 'clamp(76px, (760px - 100vw) * 1000, calc(55vh - 100px))',
    width: `clamp(${fit('320px')}, (760px - 100vw) * 1000, calc(100% - 24px))`
};
/**
 * The side panel of the views (Statenet, Theme, Logic): at the right, below the corners, down to above the chat bar,
 * 360px wide but never more than 45% of the window; below 760px a sheet across the bottom half, as the old sheet's was
 */
const SIDE_PLACEMENT = {
    right: '12px',
    bottom: 'clamp(96px, (760px - 100vw) * 1000, 132px)',
    y: 'clamp(64px, (760px - 100vw) * 1000, 50vh)',
    width: 'clamp(min(360px, 45%), (760px - 100vw) * 1000, calc(100% - 24px))'
};
/** The whole window, under every panel: where the board, Statenet and Theme are placed */
const WHOLE = { x: '0px', y: '0px', width: '100%', height: '100%' };
/**
 * Where Logic and Locale show: right of the rail, below the corners, down to above the chat bar; below 760px under the
 * rail along the top, down to above the chat bar and the zoom
 */
const VIEW_PLACEMENT = {
    x: 'clamp(12px, (100vw - 760px) * 1000, 96px)',
    y: 'clamp(76px, (760px - 100vw) * 1000, 116px)',
    right: '12px',
    bottom: 'clamp(96px, (760px - 100vw) * 1000, 132px)'
};
/** A canvas page has no frame of its own: no border, no corners, nothing behind it but its page */
const CANVAS_FRAME = { embed: { border: 'transparent', radius: '0px', fill: 'transparent' } };
/**
 * What the Theme view's page is handed and what it keeps in the editor (embeddedApp's `inputs` and `outputs`): the
 * app, its name and the revision the editor holds; the view shown, which reads the themes again when it is the
 * Theme view; whether it offers the way back and the theme Statenet opened; and back from it, the theme it shows
 */
const THEME_BOUND = {
    inputs: {
        '$.data.theme.app': '$.data.app.appId',
        '$.data.theme.appName': '$.data.app.appName',
        '$.data.theme.appRevision': '$.data.writes.heldRevision',
        '$.data.theme.shown': '$.data.canvas.view',
        '$.data.theme.noBack': '$.data.canvas.noBack',
        '$.data.theme.mapSelected': '$.data.canvas.themeOpen'
    },
    outputs: { '$.data.theme.chosen': '$.data.canvas.themeChosen', '$.data.theme.goBack': e('viewBack') }
};
/**
 * What the Locale view's page is handed and what it keeps in the editor: the app and the revision the editor holds,
 * which its own writes move on; the view shown, whether it offers the way back and the language the board shows the
 * app in; and back from it, the language translated into, the languages it holds unsaved and what it asks of the editor
 */
const LOCALE_BOUND = {
    inputs: {
        '$.data.locale.app': '$.data.app.appId',
        '$.data.locale.appRevision': '$.data.writes.heldRevision',
        '$.data.locale.live': e('inspectLive'),
        '$.data.locale.source': `${e('inspectSource')}.value`,
        '$.data.locale.library': `${e('inspectLibrary')}.value`,
        '$.data.locale.shown': '$.data.canvas.view',
        '$.data.locale.noBack': '$.data.canvas.noBack',
        '$.data.locale.board': '$.data.canvas.boardLocale'
    },
    outputs: {
        '$.data.locale.appRevision': '$.data.writes.heldRevision',
        '$.data.locale.choice.language': '$.data.canvas.translating',
        '$.data.locale.act.held': '$.data.canvas.languagesHeld',
        '$.data.locale.ask': '$.data.canvas.localeAsk',
        '$.data.locale.goBack': e('viewBack')
    }
};
/**
 * What Statenet's page is handed and what it keeps in the editor: the app and the revision the editor holds, the view
 * shown, the card the side shows, the parts made this visit, a stamp to read the tree again and what the panels cover; and back from it, where its view is (the editor's zoom shows it), what it
 * asks (open a card at the side, close the side, add under a card)
 */
const STATENET_BOUND = {
    inputs: {
        '$.data.statenet.app': '$.data.app.appId',
        '$.data.statenet.appRevision': '$.data.writes.heldRevision',
        '$.data.statenet.shown': '$.data.canvas.view',
        '$.data.statenet.side': '$.data.canvas.statenetSide',
        '$.data.statenet.made': '$.data.canvas.statenetMade',
        '$.data.statenet.again': '$.data.canvas.statenetAgain',
        '$.data.statenet.inset': '$.data.canvas.statenetInset',
        '$.data.statenet.zoomGo': e('zoomGo')
    },
    outputs: {
        '$.data.statenet.view': '$.data.canvas.statenetLook',
        '$.data.statenet.ask': '$.data.canvas.statenetAsk'
    }
};
/**
 * What the screens board's page is handed and what it keeps in the editor (docs/design/editor-all-stateui.md, 6h): the
 * app, whether the editor shows, the tool, layers, selection and Code mode, the screens listed, the frame, the areas the
 * panels leave, the address, the board's settings, the Screens panel's asks, a pan, what is placed, Escape and how the
 * screens write stands; and back from it the panel's rows and status, the screen worked on, where the address goes, the
 * zoom, the screen to zoom into, the cards' places, whether the hand pans, the write (sent by `screensWrite`), the Code
 * mode asked and the inspector's presses
 */
const BOARD_BOUND = {
    inputs: {
        '$.data.screens.app': '$.data.app.appId',
        '$.data.screens.editing': e('boardEditing'),
        '$.data.screens.tool': e('tool'),
        '$.data.screens.layers': e('layers'),
        '$.data.screens.mark': e('boardMark'),
        '$.data.screens.codeMode': '$.data.code.codeMode',
        '$.data.screens.list': e('boardList'),
        '$.data.screens.frame': e('boardFrame'),
        '$.data.screens.area': e('boardArea'),
        '$.data.screens.inset': e('boardInset'),
        '$.data.screens.address': e('boardAddress'),
        '$.data.screens.settings.columns': e('screenColumns'),
        '$.data.screens.settings.namesBelow': e('screenNamesBelow'),
        '$.data.screens.settings.chosen': e('screenNamesChosen'),
        '$.data.screens.ask': e('boardAsk'),
        '$.data.screens.zoomGo': e('zoomGo'),
        '$.data.screens.pan': e('boardPan'),
        '$.data.screens.dropping': e('boardDropping'),
        '$.data.screens.blockZones': e('boardBlockZones'),
        '$.data.screens.escape': e('escapeAt'),
        '$.data.screens.writeStatus': '$.data.writes.screensWrite.status',
        '$.data.screens.writeValue': '$.data.writes.screensWrite.value',
        '$.data.screens.writeError': '$.data.writes.screensWrite.error'
    },
    outputs: {
        '$.data.screens.rows': '$.data.screens',
        '$.data.screens.current': e('screenName'),
        '$.data.screens.isHome': e('isHome'),
        '$.data.screens.notHome': e('notHome'),
        '$.data.screens.status': e('screensStatus'),
        '$.data.screens.noStatus': e('noScreensStatus'),
        '$.data.screens.noScreens': e('noScreens'),
        '$.data.screens.clearNew': e('boardClearNew'),
        '$.data.screens.go': e('boardGo'),
        '$.data.screens.zoom': e('boardZoom'),
        '$.data.screens.pick': e('boardPick'),
        '$.data.screens.places': e('boardPlaces'),
        '$.data.screens.hand': e('boardHand'),
        '$.data.screens.write': '$.data.writes.screensWrite.request',
        '$.data.screens.codeAsk': e('boardCodeAsk'),
        '$.data.screens.relay': e('boardRelay')
    }
};
/**
 * What the Logic view's page is handed and what it keeps in the editor: the app and the revision the editor holds; the
 * view shown, whether it offers the way back and the unit open at the side; how the editor's
 * `logicWrite` stands; and back from it, the write it asks for (sent by `logicWrite` as a step of the Undo history)
 * and what it asks of the editor (open a unit at the side)
 */
const LOGIC_BOUND = {
    inputs: {
        '$.data.logic.app': '$.data.app.appId',
        '$.data.logic.appRevision': '$.data.writes.heldRevision',
        '$.data.logic.live': e('inspectLive'),
        '$.data.logic.source': `${e('inspectSource')}.value`,
        '$.data.logic.library': `${e('inspectLibrary')}.value`,
        '$.data.logic.shown': '$.data.canvas.view',
        '$.data.logic.noBack': '$.data.canvas.noBack',
        '$.data.logic.chosen': '$.data.canvas.logicChosen',
        '$.data.logic.written.status': '$.data.writes.logicWrite.status',
        '$.data.logic.written.error': '$.data.writes.logicWrite.error'
    },
    outputs: {
        '$.data.logic.write.request': '$.data.writes.logicWrite.request',
        '$.data.logic.ask': '$.data.canvas.logicAsk',
        '$.data.logic.goBack': e('viewBack')
    }
};
/**
 * What the Components view's page is handed and what it keeps in the editor: the app, the revision the editor holds and
 * the view shown, which read the components again, and the zoom asked; and back from it, where its board is (the
 * editor's zoom shows it) and how its write stands
 */
const COMPONENTS_BOUND = {
    inputs: {
        '$.data.components.app': '$.data.app.appId',
        '$.data.components.appRevision': '$.data.writes.heldRevision',
        '$.data.components.shown': '$.data.canvas.view',
        '$.data.components.zoomGo': e('zoomGo')
    },
    outputs: {
        '$.data.components.view': e('componentsLook'),
        '$.data.components.write.status': e('componentsWritten')
    }
};
/**
 * The canvas: Magnetic's pages the view selector shows (`$.data.canvas.view`), each a live embeddedApp the page's app
 * host opens by name, first on the stage so every panel lies over it. The screens board and Statenet take the whole
 * window, Logic and Locale the area the panels leave. Each stays mounted while hidden, so it keeps where the person left
 * it; the editor's logic shows one at a time through their own `hidden` (`boardPane`, `statenetPane`, `themePane`, `componentsPane`, `logicPane`, `localePane`). Each is
 * a stack of its own (`z: 0`), so what is drawn over a page's app, such as the inspector's layer, stays under the panels
 */
function canvasPages(t) {
    const page = (app, label, placement, pane, bound = {}) => ({
        component: 'embeddedApp', app, live: true, fill: true, _label: label, placement: { ...placement, z: 0 }, theme: CANVAS_FRAME, hidden: pane !== 'boardPane', '@id': pane, ...bound
    });
    return {
        board: page(SCREENS_APP, t['screens.board'], WHOLE, 'boardPane', BOARD_BOUND),
        statenet: page(STATENET_APP, t['shell.view.statenet'], WHOLE, 'statenetPane', STATENET_BOUND),
        theme: page(THEME_APP, t['shell.view.theme'], WHOLE, 'themePane', THEME_BOUND),
        components: page(COMPONENTS_APP, t['shell.view.components'], WHOLE, 'componentsPane', COMPONENTS_BOUND),
        logic: page(LOGIC_APP, t['shell.view.logic'], VIEW_PLACEMENT, 'logicPane', LOGIC_BOUND),
        locale: page(LOCALE_APP, t['shell.view.locale'], VIEW_PLACEMENT, 'localePane', LOCALE_BOUND)
    };
}
/**
 * What the side panel's page is handed and what it keeps in the editor: the app and the revision the editor holds,
 * which its own writes move on; what Statenet and the Logic view ask of it, whether it is hidden, and how the editor's
 * `logicWrite` stands; and back from it, the card and unit it shows, the parts made this visit, a stamp to read the tree
 * again, the unit's write (sent by `logicWrite` as a step of the Undo history), whether it is hidden and where the
 * editor goes
 */
const SIDE_BOUND = {
    inputs: {
        '$.data.side.app': '$.data.app.appId',
        '$.data.side.appRevision': '$.data.writes.heldRevision',
        '$.data.side.live': e('inspectLive'),
        '$.data.side.source': `${e('inspectSource')}.value`,
        '$.data.side.library': `${e('inspectLibrary')}.value`,
        '$.data.side.netAsk': '$.data.canvas.statenetAsk',
        '$.data.side.unitAsk': '$.data.canvas.sideUnitAsk',
        '$.data.side.hidden': '$.data.canvas.sideHidden',
        '$.data.side.written.status': '$.data.writes.logicWrite.status',
        '$.data.side.written.error': '$.data.writes.logicWrite.error'
    },
    outputs: {
        '$.data.side.appRevision': '$.data.writes.heldRevision',
        '$.data.side.node': '$.data.canvas.statenetSide',
        '$.data.side.chosen': '$.data.canvas.logicChosen',
        '$.data.side.made': '$.data.canvas.statenetMade',
        '$.data.side.again': '$.data.canvas.statenetAgain',
        '$.data.side.unitRequest': '$.data.writes.logicWrite.request',
        '$.data.side.hidden': '$.data.canvas.sideHidden',
        '$.data.side.go': '$.data.canvas.sideGo'
    }
};
/**
 * The side panel: Magnetic's page magnetic-side in a live embeddedApp that fills the float, shown while it is not
 * hidden (`sideHidden`); it stays mounted while hidden, so what it shows is kept
 */
function sidePanel(t) {
    return float(SIDE_PLACEMENT, { page: { component: 'embeddedApp', app: SIDE_APP, live: true, fill: true, _label: t['views.side'], ...SIDE_BOUND } }, { padding: 'none', hidden: true, '@id': 'sidePane' });
}
/**
 * The component library: right of the rail, below the corners, 288px wide and down to the bottom of the window less its
 * margin; while the centred chat bar (640px) would reach under it, below 1432px, it stops above the chat bar. Below 760px
 * a sheet across the bottom, as the inspector is
 */
const LIBRARY = {
    x: 'clamp(12px, (100vw - 760px) * 1000, 96px)',
    bottom: 'clamp(12px, (1432px - 100vw) * 1000, 80px)',
    y: 'clamp(76px, (760px - 100vw) * 1000, calc(55vh - 100px))',
    width: `clamp(${fit('288px')}, (760px - 100vw) * 1000, calc(100% - 24px))`
};
/** Below 760px the chat bar takes the whole bottom edge, so the zoom sits above it */
const ABOVE_CHAT = 'clamp(12px, (760px - 100vw) * 1000, 80px)';
/**
 * The chat bar never reaches the zoom in the bottom left corner (12px in, about 180px wide): from 760px it is centred
 * while that clears the zoom and otherwise starts beside it, narrowing to fit; below 760px it spans the window and the
 * zoom sits above it. Its handle and the chat above it follow it
 */
const CHAT_X = 'clamp(12px, (100vw - 760px) * 1000, max(212px, (100% - 640px) / 2))';
const CHAT_WIDTH = 'clamp(min(640px, 100% - 224px), (760px - 100vw) * 1000, min(640px, 100% - 24px))';
/** A row inside a floating panel; a spacer that grows pushes what follows it to the end */
function row(children, extra = {}) {
    return { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'center' }, children, ...extra };
}
const spacer = () => ({ component: 'panel', padding: 'none', placement: { grow: 1 }, children: {} });
/** Magnetic's logo, as the frame (which has no network) can show it */
const LOGO = `data:image/svg+xml;base64,${Buffer.from(LOGO_SVG).toString('base64')}`;
/** The row of a top corner: the gap between its parts as wide as the corner's own padding, so the spaces are even */
const CORNER_ROW = { layout: { type: 'row', gap: 'md', align: 'center' } };
/** The device of the frame: Desktop, Tablet or Phone; in the name corner, or below 760px on the top rail */
function frameSize(t, id, extra) {
    return {
        component: 'selectField',
        size: 'sm',
        variant: 'soft',
        width: 'auto',
        titlePosition: 'hidden',
        _label: t['shell.frameSize'],
        options: { desktop: { _label: t['shell.size.desktop'] }, tablet: { _label: t['shell.size.tablet'] }, phone: { _label: t['shell.size.phone'] } },
        '<-value': e('size'),
        '@id': id,
        ...extra
    };
}
/** The frame's size among the common sizes of its device (the page writes them to `frames`), beside the device */
function frameDimensions(t, id, extra) {
    return {
        component: 'selectField',
        size: 'sm',
        variant: 'soft',
        width: 'auto',
        titlePosition: 'hidden',
        _label: t['shell.frameDimensions'],
        '<-options': e('frames'),
        '<-value': e('frame'),
        '@id': id,
        ...extra
    };
}
/**
 * The rail's Screen button and its popover beside the rail: the frame's device, its size among the device's common sizes,
 * and the turn between landscape and portrait (its width and height swap). Below 760px the device and size are on the top rail
 */
function screenSize(t) {
    return {
        component: 'popover',
        anchor: 'end',
        width: 'sm',
        _label: t['shell.frameSize'],
        trigger: { component: 'button', size: 'sm', icon: 'devices', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['shell.frameSize'], '@id': 'screenSize' },
        body: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'sm', align: 'stretch' },
            children: {
                size: frameSize(t, 'sizeMenu', { width: 'fill', titlePosition: 'top' }),
                frame: frameDimensions(t, 'frameMenu', { width: 'fill', titlePosition: 'top' }),
                turn: button(t['shell.turnShort'], 'turn', { icon: 'rotate-rectangle', variant: 'soft', tone: 'neutral', on: { press: { command: 'toggle', target: e('turned') } } })
            }
        }
    };
}
/**
 * The board's settings, under the "..." at the top of the rail as in the Components view: how many screens a row holds,
 * and the zoom below which every screen shows only its name (the page keeps both in this browser)
 */
function boardSettings(t) {
    return {
        component: 'popover',
        anchor: 'end',
        width: 'sm',
        _label: t['screens.settings'],
        trigger: { component: 'button', size: 'sm', icon: 'dots', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['screens.settings'], '@id': 'screenSettings' },
        body: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'md', align: 'stretch' },
            children: {
                heading: { component: 'text', textRole: 'label', _text: t['screens.settings'] },
                columns: { component: 'sliderField', _label: t['screens.columns'], min: 1, max: SCREEN_COLUMNS_MOST, step: 1, showValue: true, '<-value': e('screenColumns'), '@id': 'screenColumns' },
                names: { component: 'sliderField', _label: t['screens.namesBelow'], min: 0.1, max: 0.8, step: 0.05, format: 'percent', showValue: true, '<-value': e('screenNamesBelow'), '@id': 'screenNamesBelow', on: { change: [{ command: 'set', target: e('screenNamesChosen'), value: true }] } }
            }
        }
    };
}
/** The corner at the top left: Magnetic's logo (back to the apps), the app's name, its workspace and Open, on one line; below 760px only the logo, the name and Open */
function nameCorner(t) {
    // Up to half the window, or all but the share corner when that is more; below 760px all but the share corner (its
    // bug, appearance, mounts and Share buttons, about 176px, and the gaps)
    return float({ x: '12px', y: '12px', maxWidth: 'clamp(calc(100% - 212px), (100vw - 760px) * 1000, max(calc(50% - 32px), calc(100% - 120px)))' }, {
        bar: row({
            home: { component: 'image', src: LOGO, _alt: t['shell.allApps'], interactive: true, backdrop: false, ratio: '1:1', fit: 'contain', placement: { height: '28px' }, '@id': 'home', on: { press: [{ command: 'navigate', target: '/' }] } },
            name: bound(e('appName'), { textRole: 'heading', truncate: 1, placement: { grow: 1 } }),
            // The workspace the app is in: the person's own, or an org's. Below 760px the corner has room only for the logo, the
            // name and Open, all on one line: the workspace is on the top rail
            workspace: bound(e('workspaceName'), { textRole: 'caption', muted: true, truncate: 1, ...shownBy('isNarrow', 'workspacePart') }),
            // Soft, so its box shows: every part of the bar is then a box with the same space either side
            open: button(t['shell.open'], 'open', { tone: 'accent', variant: 'soft', on: { press: [{ command: 'toggle', target: e('appOpen') }] } })
        }, { layout: { ...CORNER_ROW.layout, wrap: false } })
    });
}
/** The editor's views, in the order the selector shows them (docs/design/magnetic-show-views.md) */
export const EDITOR_VIEWS = ['screens', 'statenet', 'theme', 'components', 'logic', 'locale'];
/**
 * The corner at the top right (Preview and Code are on the live screen's card, screens.mjs): the view selector (a segmented control; below 760px a menu on the top rail instead),
 * the bug button (feedback), the person's choices, the layers the app's state is laid over (mounts) and Share
 */
function shareCorner(t) {
    return float({ right: '12px', y: '12px' }, {
        bar: row({
            views: { component: 'segmented', size: 'sm', _label: t['shell.view'], options: viewOptions(t), '<-value': e('view'), ...shownBy('isNarrow', 'views') },
            feedback: icon(t['feedback.open'], 'feedback', 'bug', SHEET_ASK('feedback')),
            prefs: icon(t['prefs.open'], 'prefs', 'prefs', SHEET_ASK('prefs')),
            mounts: icon(t['mounts.open'], 'mounts', 'mounts', SHEET_ASK('mounts')),
            share: { component: 'button', size: 'sm', _title: t['shell.share'], '@id': 'share', ...SHEET_ASK('share') }
        }, CORNER_ROW)
    });
}
/**
 * The Code pane (docs/design/magnetic-code-mode.md): in Code mode, over the area the panels leave, the JSON of one part
 * of the app (a screen, the app node, its logic, or a module, theme or model it uses) in a codeEditor. The head chooses
 * the part, Stored (edited) or Expanded (what the app runs, read only), lays the JSON out, reads it again, saves it and
 * goes back to the preview;
 * the editor's logic fills it and writes through the editor's view routes
 */
function codePanel(t) {
    return float(VIEW_PLACEMENT, {
        head: row({
            part: { component: 'selectField', size: 'sm', variant: 'soft', width: '24ch', titlePosition: 'hidden', _label: t['code.part'], '<-options': e('codeParts'), '<-value': e('codePart'), '@id': 'codePart' },
            shown: { component: 'segmented', size: 'sm', _label: t['code.shown'], options: { stored: { _label: t['code.stored'] }, expanded: { _label: t['code.expanded'] } }, '<-value': e('codeShown'), '@id': 'codeShown' },
            gap: spacer(),
            format: button(t['code.format'], 'codeFormat', { on: { press: { command: 'set', target: e('codePress'), value: 'format' } } }),
            reload: button(t['code.reload'], 'codeReload', { on: { press: { command: 'set', target: e('codePress'), value: 'reload' } } }),
            save: button(t['code.save'], 'codeSave', { variant: 'solid', tone: 'accent', '<-disabled': e('codeReadonly'), on: { press: { command: 'set', target: e('codePress'), value: 'save' } } }),
            // back to the screens: Code is entered from the live screen card's switch, which this pane covers
            preview: button(t['code.preview'], 'codePreview', { variant: 'soft', on: { press: { command: 'set', target: e('codeMode'), value: 'preview' } } })
        }, { layout: { type: 'row', gap: 'sm', align: 'center', wrap: true } }),
        status: bound(e('codeStatus'), { textRole: 'caption', 'own:hidden': e('noCodeStatus') }),
        codeEditor: { component: 'codeEditor', fill: true, _label: t['code.editor'], '<-value': e('codeText'), '<-path': e('codePath'), '<-problems': e('codeProblems'), '<-readonly': e('codeReadonly'), placement: { grow: 1 }, '@id': 'codeEditor', on: { save: { command: 'set', target: e('codePress'), value: 'save' } } }
    }, { hidden: true, '@id': 'codePane', padding: 'sm' });
}
/** The views by name, for the selector */
const viewOptions = (t) => Object.fromEntries(EDITOR_VIEWS.map((name) => [name, { _label: t[`shell.view.${name}`] }]));
/**
 * The rail at the left, in the Screens view: the board's settings ("..."), the pointer tools and panels, one above the other, a line, then the layers
 * the screen tiles show (layout, data, logic, boxes). Each is a button that is solid while on, which the frame's
 * logic draws (FRAME_LOGIC); a press sets the tool (`toolNow`) or presses the layer (`layerPress`) (ids `toolUse`…,
 * `layerLayout`…, the narrow rail's with `Top` after them). Below 760px the page shows the same rail along the top
 * instead (`narrow`), led by the view menu, which stays there in the other views when the tools hide
 */
function rail(t, narrow = false) {
    const top = narrow ? 'Top' : '';
    const tool = (name, key, glyph) => ({
        component: 'button',
        size: 'sm',
        icon: glyph,
        iconPosition: 'only',
        _title: t[key],
        variant: name === 'use' ? 'solid' : 'ghost',
        tone: name === 'use' ? 'accent' : 'neutral',
        '@id': `tool${name.charAt(0).toUpperCase()}${name.slice(1)}${top}`,
        on: { press: { command: 'set', target: e('toolNow'), value: name } }
    });
    const layer = (name, id, end = top) => ({
        component: 'button',
        size: 'sm',
        width: narrow ? 'auto' : 'fill',
        _title: t[`shell.layer.${name}`],
        variant: 'ghost',
        tone: 'neutral',
        '@id': id + end,
        on: { press: { command: 'set', target: e('layerPress'), value: name } }
    });
    const layers = (end) => ({ layerLayout: layer('layout', 'layerLayout', end), layerData: layer('data', 'layerData', end), layerLogic: layer('logic', 'layerLogic', end), layerBoxes: layer('boxes', 'layerBoxes', end) });
    // On a short window the wide rail's layers fold into a menu, whose copies of the buttons end in `Menu`
    const fold = (id) => (narrow ? {} : shownBy('isShort', id));
    const line = narrow ? 'row' : 'column';
    // Below 760px, the rail's tools are the Screens view's; the view menu shows in every view
    const screensOnly = (id) => (narrow ? shownBy('notScreensView', id) : {});
    // Centred on a short window, the rail keeps clear of the top corners and the chat bar and scrolls with arrows, as a row of tabs does
    return float(narrow ? { x: '12px', y: '64px', maxWidth: 'calc(100% - 24px)' } : { x: '12px', center: 'y', maxHeight: 'calc(100% - 148px)' }, {
        // The board's settings at the top, as in the Components view
        ...(!narrow && { settings: { component: 'panel', padding: 'none', layout: { type: 'column', align: 'center' }, children: { more: boardSettings(t) } }, settingsLine: { component: 'divider', orientation: 'horizontal' } }),
        ...(narrow && {
            viewMenu: { component: 'selectField', size: 'sm', variant: 'soft', width: 'auto', titlePosition: 'hidden', _label: t['shell.view'], options: viewOptions(t), '<-value': e('view'), '@id': 'viewMenu' }
        }),
        tools: {
            ...screensOnly('toolsPart'),
            component: 'panel',
            padding: 'none',
            layout: { type: line, gap: 'sm', align: 'center' },
            children: {
                use: tool('use', 'shell.useKey', 'pointer'),
                move: tool('move', 'shell.moveKey', 'hand'),
                select: tool('select', 'shell.selectKey', 'select'),
                // Solid while the library shows, as a tool is while it is on
                library: { component: 'button', size: 'sm', icon: 'components', iconPosition: 'only', _title: t['library.open'], variant: 'ghost', tone: 'neutral', '@id': 'library' + top, on: { press: [{ command: 'toggle', target: e('libraryOpen') }] } },
                // the side panels' buttons ask the page's logic for their panel (SIDE_LOGIC): pressed again, it closes
                screens: { component: 'button', size: 'sm', icon: 'screens', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['screens.open'], '@id': 'screensPanel' + top, on: { press: [{ command: 'set', target: e('sidePanelAsk'), value: 'screens' }] } },
                connections: { component: 'button', size: 'sm', icon: 'connections', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['connectionsPanel.open'], '@id': 'connectionsPanel' + top, on: { press: [{ command: 'set', target: e('sidePanelAsk'), value: 'connections' }] } },
                shared: { component: 'button', size: 'sm', icon: 'shared-data', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['sharedPanel.open'], '@id': 'sharedPanel' + top, on: { press: [{ command: 'set', target: e('sidePanelAsk'), value: 'shared' }] } },
                inspector: { component: 'button', size: 'sm', icon: 'adjustments', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['shell.inspector'], '@id': 'inspectorRail' + top, on: { press: [{ command: 'set', target: e('sidePanelAsk'), value: 'inspector' }] } },
                themes: { component: 'button', size: 'sm', icon: 'palette', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['themesPanel.open'], '@id': 'themesRail' + top, on: { press: [{ command: 'set', target: e('sidePanelAsk'), value: 'themes' }] } }
            }
        },
        line: { component: 'divider', orientation: narrow ? 'vertical' : 'horizontal', ...screensOnly('linePart') },
        layersLabel: caption(t['shell.layers'], { caps: true, muted: true, align: 'center', ...screensOnly('railTopLayersLabelPart'), ...fold('railLayersLabelPart') }),
        layers: {
            ...screensOnly('railTopLayersPart'),
            ...fold('railLayersPart'),
            component: 'panel',
            padding: 'none',
            layout: { type: line, gap: 'sm', align: 'stretch' },
            children: layers(top)
        },
        ...(!narrow && {
            layersMenu: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', align: 'center' },
                ...shownBy('notShort', 'layersMenuPart'),
                children: {
                    menu: {
                        component: 'popover',
                        anchor: 'end',
                        width: 'sm',
                        _label: t['shell.layers'],
                        trigger: { component: 'button', size: 'sm', icon: 'stack-2', iconPosition: 'only', variant: 'ghost', tone: 'neutral', _title: t['shell.layers'], '@id': 'layersMenu' },
                        body: { component: 'panel', padding: 'none', layout: { type: 'column', gap: 'sm', align: 'stretch' }, children: { heading: caption(t['shell.layers'], { caps: true, muted: true }), ...layers('Menu') } }
                    }
                }
            }
        }),
        // The screen's device, its size among the device's common sizes and its turn, in a popover beside the rail
        ...(!narrow && { screenLine: { component: 'divider', orientation: 'horizontal' }, screen: { component: 'panel', padding: 'none', layout: { type: 'column', align: 'center' }, children: { size: screenSize(t) } } }),
        // Below 760px the name corner has no room for the workspace and the frame size
        ...(narrow && { workspace: bound(e('workspaceName'), { textRole: 'caption', muted: true, truncate: 1 }), size: frameSize(t, 'sizeTop', shownBy('notScreensView')), frame: frameDimensions(t, 'frameTop', shownBy('notScreensView')) })
        // The divider and the Layers label get the room the buttons' own padding gives their icons, not the tools' tight gap
    }, narrow ? { hidden: true, '@id': 'narrowPane', layout: { type: 'row', gap: 'sm', align: 'center' } } : { hidden: false, overflow: 'steps', '@id': 'widePane', layout: { type: 'column', gap: 'md' } });
}
/** The zoom at the bottom left, above the chat bar when the window is too narrow for both; hidden in the views without the board (Theme, Logic) */
function zoom(t) {
    return float({ x: '12px', bottom: ABOVE_CHAT }, {
        bar: row({
            out: icon(t['shell.zoomOutKey'], 'zoomOut', 'minus', { on: { press: { command: 'set', target: e('framePress'), value: 'zoomOut' } } }),
            reset: { component: 'button', size: 'sm', variant: 'ghost', tone: 'neutral', '<-_title': e('zoom'), '@id': 'zoomReset', on: { press: { command: 'set', target: e('framePress'), value: 'zoomReset' } } },
            in: icon(t['shell.zoomInKey'], 'zoomIn', 'plus', { on: { press: { command: 'set', target: e('framePress'), value: 'zoomIn' } } }),
            fit: icon(t['shell.fitKey'], 'zoomFit', 'fit', { on: { press: { command: 'set', target: e('framePress'), value: 'zoomFit' } } })
        }, { layout: { type: 'row', gap: 'none', align: 'center' } })
    }, shownBy('noBoard', 'zoomPart'));
}
/** The chat bar at the bottom: what the next request is about, the request, the model and Send */
function chatBar(t) {
    // The lines above the bar sit in from its rounded ends, as the old ones did (0.9rem)
    const line = (children, hidden) => row(children, { padding: 'md', theme: { panel: { padding: '0px 14px' } }, ...hiddenBy(hidden) });
    return float({ x: CHAT_X, bottom: '12px', width: CHAT_WIDTH }, {
        // While the board shows the app in another language than its default (the Locale view's Show on the board): which
        // language, and Back to the default. In the chat bar, which no side panel reaches, rather than over the board,
        // where the library and the inspector lie over it on a narrow window; on a phone it wraps and Back is 44px tall
        shownIn: row({
            text: bound(e('shownIn'), { textRole: 'label' }),
            back: { component: 'button', size: 'sm', variant: 'soft', tone: 'accent', '<-_title': e('backToDefault'), '@id': 'previewBack', on: { press: { command: 'set', target: e('previewBackPressed'), value: true } } }
        }, { layout: { type: 'row', gap: 'sm', align: 'center', wrap: true }, theme: { panel: { padding: '0px 14px' }, size: LOCALE_TOUCH_SIZES }, ...hiddenBy(e('noShownIn')) }),
        status: line({ text: bound(e('status'), { textRole: 'caption', placement: { grow: 1 } }) }, e('noStatus')),
        // Each thing the next request is about is a chip with its own ×; Clear takes them all
        focus: line({
            about: { component: 'text', textRole: 'caption', _text: t['chat.about'] },
            chips: { component: 'chipList', size: 'sm', placement: { grow: 1 }, _label: t['chat.about'], '<-items': e('focusItems'), '@id': 'focusRemove', on: { remove: { command: 'set', target: e('chatFocusOut'), value: '$event' } } },
            clear: button(t['chat.clear'], 'focusClear', { on: { press: { command: 'set', target: e('chatFocus'), value: [] } } })
        }, e('noFocus')),
        dataLine: line({ text: bound(e('dataLine'), { textRole: 'caption', placement: { grow: 1 } }) }, e('noDataLine')),
        bar: {
            component: 'panel',
            padding: 'none',
            // One line however narrow, as the old chat bar was: the request narrows, the buttons keep their size. Every
            // part is one height, so the row lines them up both at one line and, at the bottom, as the request grows
            layout: { type: 'row', gap: 'md', align: 'end', wrap: false },
            // The small controls of the bar are as tall as the request (36px), as the old bar's were, with icons to match
            theme: { size: { control: { sm: '{size.control.md}' }, icon: { sm: '{size.icon.md}' } } },
            children: {
                chat: icon(t['shell.showChat'], 'chatToggle', 'chat', { on: { press: { command: 'toggle', target: e('chatHidden') } } }),
                // What the view shown tells the agent with each request: fixed chips, the view and in Screens each layer on, as tall
                // as the bar's controls (a chip is three quarters of the control height)
                view: { component: 'chipList', size: 'md', tone: 'accent', theme: { size: { control: { md: '48px' } } }, removable: false, _label: t['chat.view'], '<-items': e('contextItems') },
                input: {
                    component: 'textareaField',
                    variant: 'ghost',
                    placement: { grow: 1 },
                    // Round at one line, like the bar around it, so its focus ring follows the bar's shape; the text sits in
                    // from the round ends, as the lines above it do
                    theme: { control: { radius: '18px', padding: { inline: '14px' } } },
                    _label: t['shell.request'],
                    _placeholder: t['shell.placeholder'],
                    titlePosition: 'hidden',
                    autoGrow: true,
                    rows: 1,
                    sendOnEnter: true,
                    // Off while the person may not ask the agent (their agent use is spent); the agent-use ring's tip says why
                    '<-disabled': e('chatOff'),
                    '@id': 'request',
                    // The text sent is the chat's request (CHAT_LOGIC)
                    on: { send: [{ command: 'set', target: e('chatSent'), value: '$event' }, { command: 'clear' }] }
                },
                // The person's agent use as a ring, used against the whole budget; its tip says what is used and left, or,
                // once it is spent, that they can carry on by hand
                budget: {
                    component: 'tooltip',
                    side: 'top',
                    delay: 0,
                    '<-_text': e('budgetLine'),
                    'own:hidden': e('noBudget'),
                    // A small dial, 24px across, in the middle of the bar's height (36px)
                    placement: { height: '36px' },
                    trigger: { component: 'progress', shape: 'ring', size: 'sm', theme: { size: { icon: { sm: '9.6px' } } }, _label: t['chat.budgetRing'], '<-value': e('budgetUsed'), '<-max': e('budgetTotal'), 'own:tone': e('budgetTone') }
                },
                model: { component: 'selectField', size: 'sm', variant: 'soft', corners: 'pill', width: '20ch', titlePosition: 'hidden', _label: t['shell.model'], '<-options': e('models'), '<-value': e('model'), ...shownBy('noModels', 'model') },
                send: { component: 'button', size: 'sm', corners: 'pill', _title: t['shell.send'], icon: 'send', iconPosition: 'only', '<-disabled': e('chatOff'), on: { press: { command: 'send', target: '#bar.children.input' } } }
            }
        }
        // A round end at one line (half its 50px height), and the same corners when the lines above it show, as the
        // old bar's 1.6rem: a pill would round a taller bar into a lozenge
    }, { theme: { panel: { radius: '25px' } } });
}
/**
 * The chat bar's handle, under the bar at the bottom centre: down stows the bar past the bottom edge (its panel's
 * `stow`), leaving the handle, and up brings it back. Each handle hides itself and shows the other; all of it is the
 * person's own state in their instance, which the page script never writes
 */
function chatHandle(t) {
    const handle = (title, iconName, id, stow, other, hidden) => ({
        component: 'button',
        size: 'sm',
        variant: 'soft',
        tone: 'neutral',
        corners: 'pill',
        icon: iconName,
        iconPosition: 'only',
        _title: title,
        hidden,
        '@id': id,
        // Small, over the middle of the bar's bottom edge
        theme: { size: { control: { sm: '20px' }, icon: { sm: '14px' } } },
        on: {
            press: [
                { command: 'set', target: '#chatBar.stow', value: stow },
                { command: 'set', target: `#${id}.hidden`, value: true },
                { command: 'set', target: `#${other}.hidden`, value: false }
            ]
        }
    });
    return {
        component: 'panel',
        padding: 'none',
        passThrough: true,
        // As wide as the bar and passing presses through, with the handle in its middle
        placement: { x: CHAT_X, width: CHAT_WIDTH, bottom: '0px' },
        layout: { type: 'row', gap: 'none', align: 'center', justify: 'center' },
        children: {
            stow: handle(t['shell.stowChatBar'], 'chevron-down', 'chatBarStow', 'down', 'chatBarShow', false),
            show: handle(t['shell.showChatBar'], 'chevron-up', 'chatBarShow', 'none', 'chatBarStow', true)
        }
    };
}
/** The chat above the bar: the conversation, and the agent's activity while it works */
function chatPanel(t) {
    return float({ x: CHAT_X, bottom: '76px', width: CHAT_WIDTH, height: 'min(480px, calc(100% - 176px))' }, {
        head: row({ title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['shell.chat'] }, close: icon(t['shell.closeChat'], 'chatClose', 'x', { on: { press: { command: 'set', target: e('chatHidden'), value: true } } }) }),
        empty: caption(t['chat.empty'], { 'own:hidden': e('hasMessages') }),
        messages: { component: 'messageList', '<-records': '$.data.messages', 'own:hidden': e('noMessages'), placement: { grow: 1 } },
        // After a turn that reached a limit, while no turn runs: sends a fixed request to carry on
        continue: { component: 'button', size: 'sm', variant: 'soft', _title: t['shell.continue'], 'own:hidden': e('noContinue'), '<-disabled': e('chatOff'), '@id': 'continue', on: { press: { command: 'set', target: e('chatPress'), value: 'continue' } } },
        drawer: {
            component: 'panel',
            padding: 'none',
            hidden: true, '@id': 'drawerPane',
            layout: { type: 'column', gap: 'sm' },
            children: {
                head: row({
                    title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['shell.activity'] },
                    keep: { component: 'switchField', size: 'sm', _label: t['shell.keepOpen'], '<-checked': e('keepOpen'), '@id': 'keepOpen' },
                    stop: { component: 'button', size: 'sm', variant: 'soft', tone: 'danger', _title: t['shell.stop'], 'own:hidden': e('notWorking'), '@id': 'stop', on: { press: { command: 'set', target: e('chatPress'), value: 'stop' } } }
                }),
                note: bound(e('note'), { textRole: 'caption', truncate: 2 }),
                calls: { component: 'list', '<-items': '$.data.calls', density: 'compact', placement: { height: '120px' }, row: { component: 'text', truncate: 1, textRole: 'caption', '<-_text': '$row.line' } }
            }
        }
    }, { hidden: true, '@id': 'chatPane', layout: { type: 'column', gap: 'sm' } });
}
/** Over a blank app's frame: what to do first, and ideas to start from */
function blankHint(t) {
    const idea = (n) => ({ component: 'card', elevation: 'flat', padding: 'sm', interactive: true, _title: t[`shell.idea${n}`], '@id': `idea${n}`, on: { press: { command: 'set', target: e('chatPress'), value: `idea${n}` } } });
    return float({ center: 'both', width: fit('480px') }, {
        head: row({
            title: { component: 'text', textRole: 'heading', placement: { grow: 1 }, _text: t['shell.blankTitle'] },
            close: icon(t['shell.blankClose'], 'hintClose', 'x', { on: { press: { command: 'set', target: e('hintClosed'), value: true } } })
        }),
        text: caption(t['shell.blankText']),
        idea1: idea(1),
        idea2: idea(2),
        idea3: idea(3)
    }, { hidden: true, '@id': 'hintPane', padding: 'md' });
}
/** The Properties tab: a field per property of the selected node, its sections and Make component; with nothing selected, how to select */
function propertiesTab(t) {
    return {
        component: 'panel',
        placement: { _tab: t['inspector.properties'] },
        padding: 'sm',
        layout: { type: 'column', gap: 'sm' },
        children: {
            // How to select, while nothing is: a selected node shows its name and fields instead
            hint: bound(e('heading'), { textRole: 'label', '<-hidden': e('hasSelection'), '@id': 'selectHint' }),
            [EDITOR_KEYS.propertyFields]: propertiesSection(t),
            layout: layoutSection(t),
            data: dataSection(t),
            name: nameSection(t),
            // Making a component of the part is an action on it, after what it is
            make: makeSection(t)
        }
    };
}
/**
 * Make component (docs/design/make-component.md): a button that opens a name field with Make and Cancel, and what a
 * refusal said. Its compute hides it for a root; Make asks with the name typed (makeGo), which its effect sends
 */
function makeSection(t) {
    return {
        component: 'panel',
        padding: 'none',
        hidden: true,
        layout: { type: 'column', gap: 'sm' },
        '@id': 'makePart',
        children: {
            line: { component: 'divider', orientation: 'horizontal' },
            open: { component: 'button', size: 'sm', variant: 'soft', _title: t['inspector.makeComponent'], '@id': 'makeOpenButton', on: { press: [setTo('makeOpen', true)] } },
            form: {
                component: 'panel',
                padding: 'none',
                hidden: true,
                layout: { type: 'column', gap: 'sm' },
                '@id': 'makeForm',
                children: {
                    name: { component: 'textField', size: 'sm', _label: t['inspector.makeName'], _placeholder: t['inspector.makePlaceholder'], '@id': 'makeName' },
                    actions: {
                        component: 'toolbar',
                        children: {
                            go: { component: 'button', size: 'sm', variant: 'solid', _title: t['inspector.make'], '@id': 'makeGoButton', on: { press: [setFrom('makeGo', '#makeName.value')] } },
                            cancel: { component: 'button', size: 'sm', variant: 'ghost', _title: t['inspector.makeCancel'], '@id': 'makeCancel', on: { press: [setTo('makeOpen', false)] } }
                        }
                    }
                }
            },
            refused: { component: 'alert', tone: 'danger', hidden: true, '<-_text': `${e('makeWrite')}.error.reason`, '@id': 'makeRefused' }
        }
    };
}
/** The words the properties section's compute reads, each a hidden text of its composition */
const PROPERTIES_WORDS = [
    'intentAt', 'typedAt', 'locale',
    'showDataIn', 'linkedTo', 'linkChange', 'unlink', 'unlinkWhat', 'emptyUntilChosen', 'notTranslated', 'nothingFits', 'noData', 'openStatenet',
    'noList', 'linkFrom', 'linkField', 'expressionField', 'expressionHint', 'computedApply', 'cancel', 'fromRow', 'fromSelected',
    'allRecords', 'fromSync', 'syncStatus', 'syncMode', 'syncWaiting', 'fromParts', 'computed', 'countOf', 'sumOf', 'smallestOf',
    'largestOf', 'expressionOf', 'expression', 'setByRule', 'remove', 'openLogic', 'inDefault', 'translationOf',
    'expressionBraces', 'expressionBrackets', 'expressionUnreadable', 'expressionFunction', 'expressionData', 'expressionNoField', 'expressionReads',
    'ruleRemove', 'keep', 'notSet', 'showTranslations', 'addLanguage', 'noTranslations'
];
/**
 * The properties section of the selected part (docs/design/editor-all-stateui.md, 4c): the property inspector, whose
 * state its compute writes (the part's shapes and values, and in place of a field what a linked or computed property
 * reads, the Link chooser and a text's translations, whose own `on` set the section's intent), then its words
 */
function propertiesSection(t) {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        children: {
            props: { component: 'propertyInspector', ...propertiesViewLinks(), '@id': 'props', on: { change: [setTo('propsChange', '$event')], link: [setTo('propsLink', '$event')] } },
            words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(PROPERTIES_WORDS.map((word) => [word, { component: 'text', _text: t[`props.${word}`], '@id': `prW_${word}` }])) }
        }
    };
}
/** What the properties section's compute gives (`propertiesView`), as the links of a property inspector that shows it */
const PROPERTIES_VIEW = ['hidden', 'shapes', 'groups', 'values', 'hide', 'choices', 'replace'];
function propertiesViewLinks() {
    return Object.fromEntries(PROPERTIES_VIEW.map((name) => [`<-${name}`, e(`propertiesView.${name}`)]));
}
/**
 * The values the selected part's events write, which their actions read: a property inspector showing only those, as
 * the running app holds them, fed what the properties section's compute gives the Properties tab's
 */
function eventValues() {
    return { component: 'propertyInspector', show: 'events', '@id': 'eventValues', ...propertiesViewLinks(), '<-live': e('liveState'), on: { state: { command: 'set', target: e('liveSetAsk'), value: '$event' } } };
}
/** The Style tab: what the selected part is, then its component's tokens, each set to the theme's or its own value */
function styleTab(t) {
    return {
        component: 'panel',
        placement: { _tab: t['inspector.style'] },
        padding: 'sm',
        layout: { type: 'column', gap: 'sm' },
        children: {
            heading: bound(e('heading'), { textRole: 'label' }),
            style: { component: 'propertyInspector', show: 'style', '@id': 'styleProps', '<-hidden': e('noSelection'), '<-tokens': e('styleTokens'), '<-overrides': e('styleTheme'), on: { style: [setTo('styleChange', '$event')] } },
            styleNote: { component: 'text', muted: true, textRole: 'caption', _text: t['inspector.noStyle'], '<-hidden': e('styleNoteHidden') }
        }
    };
}
/** The Events tab: what the selected part is, the values its events write, then what its events do */
function eventsTab(t) {
    return {
        component: 'panel',
        placement: { _tab: t['inspector.events'] },
        padding: 'sm',
        layout: { type: 'column', gap: 'sm' },
        children: {
            heading: bound(e('heading'), { textRole: 'label' }),
            values: eventValues(),
            events: eventsSection(t)
        }
    };
}
/** Sets a field of the editor's data to a value, as an `on` command */
const setTo = (field, value) => ({ command: 'set', target: e(field), value });
/** Sets a field of the editor's data to what a path holds, as an `on` command */
const setFrom = (field, from) => ({ command: 'set', target: e(field), from });
/** Sets a property of a node, by its name, as an `on` or logic command */
const setNode = (target, value) => ({ command: 'set', target, value });
/**
 * The places that use the selected part's name (docs/design/editor-all-stateui.md, 4c), each a part to select or a logic
 * unit, and why a name cannot change; the name itself is edited in place above (`nameInline`). What it shows the name
 * section's compute writes into its nodes (SECTION_OUTPUTS), and the name it read into `nameValues`
 */
function nameSection(t) {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        '<-hidden': e('noSelection'),
        children: {
            // The places that name the part, folded away like the sections above it
            used: {
                component: 'disclosure',
                _title: t['inspector.usedIn'],
                hidden: true,
                '@id': 'nameUsed',
                layout: { type: 'column', gap: 'sm' },
                children: {
                    places: {
                        component: 'repeat',
                        '@id': 'namePlaces',
                        direction: 'column',
                        gap: 'sm',
                        row: row({
                            part: { component: 'button', variant: 'link', size: 'sm', '<-_title': '$row.label', '<-hidden': '$row.unit', on: { press: [{ command: 'set', target: e('goTo'), value: '$row.path' }] } },
                            unit: { component: 'text', muted: true, '<-_text': '$row.label', '<-hidden': '$row.part' }
                        })
                    }
                }
            },
            fixed: { component: 'text', muted: true, _text: t['inspector.nameFixed'], hidden: true, '@id': 'nameFixedNote' }
        }
    };
}
/**
 * The Layout and Place sections of the selected part (docs/design/editor-all-stateui.md, 4c): the type it lays its
 * parts out with and that type's settings, then the fields its parent's layout places it by, each folded away. Each
 * field is a repeat's row that shows the one field its spec's kind takes (a choice, a switch, a number or a text); a
 * change writes the section's intent, { type }, { setting, value } or { place, value }
 */
function layoutSection(t) {
    const intent = (value) => ({ command: 'set', target: e('layoutIntent'), value });
    // A set's value is literal (only $row is read in it): a field's choice reaches the intent through from, written after
    // an empty intent and before the literal keys, so no step between is an intent the section acts on
    const intentFrom = (literal, refs) => [
        intent({}),
        ...Object.entries(refs).map(([key, from]) => ({ command: 'set', target: e(`layoutIntent.${key}`), from })),
        ...Object.entries(literal).map(([key, value]) => ({ command: 'set', target: e(`layoutIntent.${key}`), value }))
    ];
    const field = (key) => ({
        component: 'panel',
        padding: 'none',
        children: {
            choice: { component: 'selectField', size: 'sm', '<-_label': '$row.label', '<-options': '$row.options', '<-value': '$row.choice', '<-hidden': '$row.choiceHidden', on: { change: [intent({ [key]: '$row.name', value: '$row.choice' })] } },
            on: { component: 'switchField', size: 'sm', '<-_label': '$row.label', '<-checked': '$row.checked', '<-hidden': '$row.switchHidden', on: { change: [intent({ [key]: '$row.name', value: '$row.checked' })] } },
            number: { component: 'numberField', size: 'sm', '<-_label': '$row.label', '<-value': '$row.number', '<-min': '$row.min', '<-max': '$row.max', '<-hidden': '$row.numberHidden', on: { change: [intent({ [key]: '$row.name', value: '$row.number' })] } },
            text: { component: 'textField', size: 'sm', '<-_label': '$row.label', '<-value': '$row.text', '<-hidden': '$row.textHidden', on: { change: [intent({ [key]: '$row.name', value: '$row.text' })] } }
        }
    });
    const group = (title, id, children) => ({ component: 'disclosure', _title: title, hidden: true, '@id': id, layout: { type: 'column', gap: 'sm' }, children });
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        '<-hidden': e('noSelection'),
        children: {
            notSet: { component: 'text', hidden: true, _text: t['inspector.notSet'], '@id': 'layoutNotSet' },
            layout: group(t['inspector.layout'], 'layoutGroup', {
                type: { component: 'selectField', size: 'sm', _label: t['inspector.layoutType'], '@id': 'layoutType', on: { change: intentFrom({}, { type: '#layoutType.value' }) } },
                settings: { component: 'repeat', '@id': 'layoutSettings', direction: 'column', gap: 'sm', row: field('setting') }
            }),
            place: group(t['inspector.placement'], 'placeGroup', {
                fields: { component: 'repeat', '@id': 'placeFields', direction: 'column', gap: 'sm', row: field('place') }
            })
        }
    };
}
/** The words the events section's compute reads, each a hidden text of its composition */
const EVENTS_WORDS = [
    'whenPressed', 'whenEvent', 'eventChange', 'eventInput', 'eventSelect', 'eventActivate', 'eventSubmit', 'eventInvalid',
    'goTo', 'actNavigate', 'actSet', 'actToggle', 'actShowHide', 'actTell', 'actUndo', 'actRedo', 'actOther', 'actSave', 'actAdd',
    'actNavigateAt', 'whereAt', 'setToAt', 'partAt', 'showHideAt', 'whatAt', 'valueAt', 'actUpAt', 'actRemoveAt',
    'where', 'part', 'what', 'show', 'hide', 'switchShown', 'setTo', 'beforeSave', 'thisPart', 'fromRow', 'fromSelected', 'around',
    'commandClear', 'commandClose', 'commandFocus', 'commandOpen', 'commandReset', 'commandSubmit', 'commandValidate',
    'actRuns', 'saveSentence', 'saveNoNumber', 'saveNoKindNeeded', 'saveNoKind', 'saveNothing', 'saveRequired', 'saveFrom',
    'saveGuard', 'stayHere', 'saveNames', 'rulesRemove', 'actRemove'
];
/**
 * The events section of the selected part (docs/design/editor-all-stateui.md, 4c): a line for each event's title, each
 * of its actions as a sentence with its choices, Move up and Remove, and Add…; under the press the logic units its
 * state triggers, each with Remove (asked first), and the Save a record form while it is open. Every line is a row of
 * one repeat that shows the fields its line has; a change writes the section's intent, and what the section holds
 * while the person works (eventsHeld) its writes hand back
 */
function eventsSection(t) {
    const intent = (value) => ({ command: 'set', target: e('eventsIntent'), value });
    // A set's value is literal (only $row is read in it): a field's choice reaches the intent through from, written after
    // an empty intent and before the literal keys, so no step between is an intent the section acts on
    const intentFrom = (literal, refs) => [
        intent({}),
        ...Object.entries(refs).map(([key, from]) => ({ command: 'set', target: e(`eventsIntent.${key}`), from })),
        ...Object.entries(literal).map(([key, value]) => ({ command: 'set', target: e(`eventsIntent.${key}`), value }))
    ];
    const at = { event: '$row.event', n: '$row.n' };
    const choice = (letter, more = {}) => ({ component: 'selectField', size: 'sm', titlePosition: 'hidden', '<-_label': `$row.${letter}Label`, '<-options': `$row.${letter}Options`, '<-value': `$row.${letter}Value`, on: { change: [intent({ pick: letter.toUpperCase(), ...at, value: `$row.${letter}Value` })] }, ...more });
    const small = (icon, title, hidden, value) => ({ component: 'button', variant: 'soft', size: 'sm', icon, iconPosition: 'only', '<-_title': title, '<-hidden': hidden, on: { press: [intent(value)] } });
    const line = {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        children: {
            title: { component: 'text', textRole: 'label', '<-_text': '$row.title', '<-hidden': '$row.titleHidden' },
            sentence: { component: 'text', '<-_text': '$row.sentence', '<-hidden': '$row.sentenceHidden' },
            a: choice('a', { '<-hidden': '$row.aHidden', '<-disabled': '$row.aDisabled' }),
            bChoice: choice('b', { '<-hidden': '$row.bChoiceHidden' }),
            bSwitch: { component: 'switchField', size: 'sm', '<-_label': '$row.bLabel', '<-checked': '$row.bChecked', '<-hidden': '$row.bSwitchHidden', on: { change: [intent({ pick: 'B', ...at, value: '$row.bChecked' })] } },
            bNumber: { component: 'numberField', size: 'sm', titlePosition: 'hidden', keepTyped: true, _placeholder: t['events.setTo'], '<-_label': '$row.bLabel', '<-value': '$row.bNumber', '<-hidden': '$row.bNumberHidden', on: { change: [intent({ pick: 'B', ...at, value: '$row.bNumber' })] } },
            bText: { component: 'textField', size: 'sm', titlePosition: 'hidden', keepTyped: true, _placeholder: t['events.setTo'], '<-_label': '$row.bLabel', '<-value': '$row.bText', '<-hidden': '$row.bTextHidden', on: { change: [intent({ pick: 'B', ...at, value: '$row.bText' })] } },
            c: choice('c', { '<-hidden': '$row.cHidden' }),
            note: { component: 'text', muted: true, '<-_text': '$row.note', '<-hidden': '$row.noteHidden' },
            saved: { component: 'button', variant: 'link', size: 'sm', '<-_title': '$row.saveLine', '<-hidden': '$row.saveLineHidden', on: { press: [intent({ editSave: '$row.unit' })] } },
            stale: { component: 'text', muted: true, _text: t['events.saveStale'], '<-hidden': '$row.staleHidden' },
            runs: { component: 'text', '<-_text': '$row.runs', '<-hidden': '$row.runsHidden' },
            tools: row({
                up: small('arrow-up', '$row.upTitle', '$row.upHidden', { up: true, ...at }),
                remove: small('trash', '$row.removeTitle', '$row.removeHidden', { remove: true, ...at }),
                open: { component: 'button', variant: 'soft', size: 'sm', _title: t['events.openLogic'], '<-hidden': '$row.runsHidden', on: { press: [intent({ openUnit: '$row.unit' })] } },
                drop: small('trash', '$row.dropTitle', '$row.dropHidden', { removeUnits: '$row.unit' })
            }),
            confirm: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                '<-hidden': '$row.confirmHidden',
                children: {
                    text: { component: 'text', '<-_text': '$row.confirm' },
                    buttons: row({
                        sure: { component: 'button', tone: 'danger', size: 'sm', _title: t['events.actRemove'], on: { press: [intent({ removeUnits: '$row.unit', sure: true })] } },
                        keep: { component: 'button', variant: 'soft', size: 'sm', _title: t['inspector.cancel'], on: { press: [intent({ keepUnits: true })] } }
                    })
                }
            },
            add: { component: 'selectField', size: 'sm', titlePosition: 'hidden', _label: t['events.actAdd'], '<-options': '$row.addOptions', '<-value': '$row.addValue', '<-hidden': '$row.addHidden', on: { change: [intent({ add: '$row.event', kind: '$row.addValue' })] } }
        }
    };
    const save = (value) => intent({ save: value });
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        '<-hidden': e('noSelection'),
        children: {
            words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(EVENTS_WORDS.map((word) => [word, { component: 'text', _text: t[`events.${word}`], '@id': `evW_${word}` }])) },
            lines: { component: 'repeat', '@id': 'eventLines', direction: 'column', gap: 'sm', hidden: true, row: line },
            save: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                hidden: true,
                '@id': 'savePart',
                children: {
                    title: { component: 'text', textRole: 'label', _text: t['events.actSave'] },
                    none: row({
                        text: { component: 'text', _text: t['inspector.noData'] },
                        open: { component: 'button', size: 'sm', _title: t['inspector.openStatenet'], on: { press: [save('open')] } }
                    }, { hidden: true, '@id': 'saveNoData' }),
                    into: { component: 'selectField', size: 'sm', _label: t['events.saveInto'], '@id': 'saveInto', on: { change: intentFrom({ save: 'into' }, { value: '#saveInto.value' }) } },
                    form: { component: 'switchField', size: 'sm', _label: t['events.saveForm'], hidden: true, '@id': 'saveForm', on: { change: intentFrom({ save: 'form' }, { value: '#saveForm.checked' }) } },
                    sources: {
                        component: 'repeat',
                        '@id': 'saveSources',
                        direction: 'column',
                        gap: 'sm',
                        row: {
                            component: 'panel',
                            padding: 'none',
                            children: {
                                from: { component: 'selectField', size: 'sm', '<-_label': '$row.label', '<-options': '$row.options', '<-value': '$row.value', '<-hidden': '$row.choiceHidden', on: { change: [intent({ save: 'from', field: '$row.field', value: '$row.value' })] } },
                                note: { component: 'text', muted: true, '<-_text': '$row.note', '<-hidden': '$row.noteHidden' }
                            }
                        }
                    },
                    guard: { component: 'text', muted: true, hidden: true, _text: '', '@id': 'saveGuardNote' },
                    clear: { component: 'switchField', size: 'sm', _label: t['events.saveClear'], checked: true, '@id': 'saveClear', on: { change: intentFrom({ save: 'clear' }, { value: '#saveClear.checked' }) } },
                    then: { component: 'selectField', size: 'sm', _label: t['events.saveThen'], '@id': 'saveThen', on: { change: intentFrom({ save: 'then' }, { value: '#saveThen.value' }) } },
                    names: {
                        component: 'repeat',
                        '@id': 'saveNames',
                        direction: 'column',
                        gap: 'sm',
                        row: { component: 'textField', size: 'sm', '<-_label': '$row.label', '<-value': '$row.value', on: { change: [intent({ save: 'name', path: '$row.path', value: '$row.value' })] } }
                    },
                    buttons: row({
                        apply: { component: 'button', size: 'sm', _title: t['events.saveApply'], '@id': 'saveApply', on: { press: [save('apply')] } },
                        cancel: { component: 'button', variant: 'soft', size: 'sm', _title: t['inspector.cancel'], on: { press: [save('cancel')] } }
                    })
                }
            },
            more: { component: 'selectField', size: 'sm', _label: t['events.evAdd'], hidden: true, '@id': 'eventsMore', on: { change: intentFrom({}, { open: '#eventsMore.value' }) } }
        }
    };
}
/**
 * The Data section of a selected list or table (docs/design/editor-all-stateui.md, 4c): Shows, Nothing or one of the
 * app's datasets; for a list what each row shows (or that the row is made of parts, with Edit the row); for a table a
 * switch for each field of the dataset's model, with the column's title while it is on, the rest folded past twelve.
 * What it shows its compute writes into its nodes (SECTION_OUTPUTS); a choice writes the section's intent
 */
function dataSection(t) {
    const intent = (value) => ({ command: 'set', target: e('dataIntent'), value });
    // A set's value is literal (only $row is read in it): a field's choice reaches the intent through from, written after
    // an empty intent and before the literal keys, so no step between is an intent the section acts on
    const intentFrom = (literal, refs) => [
        intent({}),
        ...Object.entries(refs).map(([key, from]) => ({ command: 'set', target: e(`dataIntent.${key}`), from })),
        ...Object.entries(literal).map(([key, value]) => ({ command: 'set', target: e(`dataIntent.${key}`), value }))
    ];
    const column = {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        children: {
            misfit: { component: 'text', muted: true, _text: t['inspector.columnMisfit'], '<-values': '$row.values', '<-hidden': '$row.misfitHidden' },
            on: { component: 'switchField', size: 'sm', '<-_label': '$row.name', '<-checked': '$row.on', on: { change: [intent({ column: '$row.index', on: '$row.off' })] } },
            title: { component: 'textField', size: 'sm', _label: t['inspector.columnTitle'], '<-value': '$row.title', '<-hidden': '$row.titleHidden', on: { change: [intent({ title: '$row.index', value: '$row.title' })] } }
        }
    };
    const columns = (id) => ({ component: 'repeat', '@id': id, direction: 'column', gap: 'sm', row: column });
    return {
        component: 'disclosure',
        _title: t['inspector.data'],
        layout: { type: 'column', gap: 'sm' },
        hidden: true,
        '@id': 'dataPart',
        children: {
            // The word of the choice of Nothing, which the compute puts among the datasets
            nothing: { component: 'text', hidden: true, _text: t['inspector.showsNothing'], '@id': 'dataNothing' },
            none: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                hidden: true,
                '@id': 'dataNone',
                children: {
                    text: { component: 'text', _text: t['inspector.noData'] },
                    open: { component: 'button', size: 'sm', _title: t['inspector.openStatenet'], on: { press: [intent({ open: 'statenet' })] } }
                }
            },
            shows: { component: 'selectField', size: 'sm', _label: t['inspector.shows'], '@id': 'dataShows', on: { change: intentFrom({}, { shows: '#dataShows.value' }) } },
            rows: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                hidden: true,
                '@id': 'dataRows',
                children: {
                    parts: { component: 'text', hidden: true, _text: t['inspector.rowParts'], '@id': 'dataRowParts' },
                    shows: { component: 'selectField', size: 'sm', hidden: true, _label: t['inspector.rowShows'], '@id': 'dataRowShows', on: { change: intentFrom({}, { row: '#dataRowShows.value' }) } },
                    misfit: { component: 'text', muted: true, hidden: true, _text: t['inspector.rowMisfit'], '@id': 'dataRowMisfit' },
                    edit: { component: 'button', variant: 'soft', size: 'sm', hidden: true, _title: t['inspector.rowEdit'], '@id': 'dataRowEdit', on: { press: [intent({ edit: 'row' })] } }
                }
            },
            columns: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column', gap: 'sm' },
                hidden: true,
                '@id': 'dataColumns',
                children: {
                    first: columns('dataFirstColumns'),
                    more: { component: 'disclosure', hidden: true, _title: t['inspector.moreColumns'], '@id': 'dataMore', layout: { type: 'column', gap: 'sm' }, children: { rest: columns('dataMoreColumns') } }
                }
            }
        }
    };
}
/**
 * The Connections panel, in the library's place beside the rail (the three take turns): the outside APIs of the app's
 * workspace and their endpoints, never a key. Pressing an endpoint asks the agent to show what it answers; Manage opens
 * the Connections page for those who manage the workspace's connections
 */
function connectionsPanel(t) {
    return float(LIBRARY, {
        head: row({
            title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['connectionsPanel.title'] },
            close: icon(t['connectionsPanel.close'], 'connectionsClose', 'x', { on: { press: [{ command: 'set', target: e('sidePanel'), value: '' }] } })
        }),
        hint: caption(t['connectionsPanel.hint']),
        status: bound(e('connectionsStatus'), { textRole: 'caption', muted: true, 'own:hidden': e('noConnectionsStatus') }),
        list: {
            component: 'list',
            '<-items': '$.data.connections',
            rowHeight: 'xl',
            placement: { grow: 1 },
            row: { component: 'card', elevation: 'flat', padding: 'sm', interactive: true, '<-_title': '$row.title', '<-_subtitle': '$row.subtitle', '@id': 'connectionAsk', on: { press: [sheetRow('$row.ask'), sheetPress('ask')] } }
        },
        manage: button(t['connectionsPanel.manage'], 'connectionsManage', { variant: 'soft', 'own:hidden': e('cannotManage'), on: { press: [sheetPress('connectionsManage')] } })
    }, { hidden: true, '@id': 'connectionsPane' });
}
/**
 * The Shared data panel, in the library's place too: the datasets other owners shared with the app's workspace, read
 * only, with who shared each and its fields. Pressing one asks the agent to show it in the app; Manage data opens the
 * Data page for those who manage the workspace
 */
function sharedPanel(t) {
    return float(LIBRARY, {
        head: row({
            title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['sharedPanel.title'] },
            close: icon(t['sharedPanel.close'], 'sharedClose', 'x', { on: { press: [{ command: 'set', target: e('sidePanel'), value: '' }] } })
        }),
        hint: caption(t['sharedPanel.hint']),
        status: bound(e('sharedStatus'), { textRole: 'caption', muted: true, 'own:hidden': e('noSharedStatus') }),
        list: {
            component: 'list',
            '<-items': '$.data.shared',
            rowHeight: 'xl',
            placement: { grow: 1 },
            row: { component: 'card', elevation: 'flat', padding: 'sm', interactive: true, '<-_title': '$row.title', '<-_subtitle': '$row.subtitle', '@id': 'sharedAsk', on: { press: [sheetRow('$row.ask'), sheetPress('ask')] } }
        },
        manage: button(t['sharedPanel.manage'], 'sharedManage', { variant: 'soft', 'own:hidden': e('cannotManageData'), on: { press: [sheetPress('sharedManage')] } })
    }, { hidden: true, '@id': 'sharedPane' });
}
/**
 * The Themes panel, in the library's place beside the rail (the panels take turns): every theme of the app's workspace,
 * the app's own first, the first its default. A theme's check takes it in or out of the app (the app keeps one), its star
 * makes it the default, and the choice at the top is the theme the screens show, which the page script hands the live
 * app as the view's own (nothing is written). Its reads and writes are the page's logic (THEMES_LOGIC)
 */
function themesPanel(t) {
    return float(LIBRARY, {
        head: row({
            title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['themesPanel.title'] },
            close: icon(t['themesPanel.close'], 'themesClose', 'x', { on: { press: [{ command: 'set', target: e('sidePanel'), value: '' }] } })
        }),
        shown: { component: 'selectField', size: 'sm', _label: t['themesPanel.shown'], '<-options': e('themesShownOptions'), '<-value': e('themesShown') },
        mode: { component: 'segmented', size: 'sm', _label: t['themesPanel.mode'], options: { system: { _label: t['themesPanel.modeSystem'] }, light: { _label: t['themesPanel.modeLight'] }, dark: { _label: t['themesPanel.modeDark'] } }, '<-value': e('themesShownMode') },
        hint: caption(t['themesPanel.hint'], { muted: true }),
        // a refusal says why at the top, above the list (the route names the first problem a theme would bring)
        refused: { component: 'alert', tone: 'danger', hidden: true, '<-_text': `${e('themesWrite')}.error.reason`, '@id': 'themesRefused' },
        list: {
            component: 'repeat',
            '<-items': e('themesRows'),
            gap: 'none',
            row: row({
                include: { component: 'button', iconPosition: 'only', size: 'sm', tone: 'accent', '<-icon': '$row.includeIcon', '<-variant': '$row.includeLook', '<-_title': '$row.includeTitle', '<-disabled': '$row.noToggle', on: { press: [{ command: 'set', target: e('themesToggle'), value: '$row.name' }] } },
                name: { component: 'text', textRole: 'label', truncate: 1, placement: { grow: 1 }, '<-_text': '$row.name' },
                note: { component: 'badge', '<-_text': '$row.note', '<-hidden': '$row.noNote' },
                star: { component: 'button', icon: 'star', iconPosition: 'only', variant: 'ghost', size: 'sm', tone: 'neutral', _title: t['themesPanel.makeDefault'], '<-hidden': '$row.noDefault', on: { press: [{ command: 'set', target: e('themesDefault'), value: '$row.name' }] } }
            })
        },
        words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(THEMES_WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `thpW_${word}` }])) }
    }, { hidden: true, overflow: 'scroll', '@id': 'themesPane' });
}
/** The words the Themes panel's compute reads, each a hidden text of the panel (`thpW_<word>`), so the page's locale translates them */
const THEMES_WORDS = { isDefault: 'themesPanel.default', include: 'themesPanel.include', takeOut: 'themesPanel.takeOut' };
/** The layers of blocks the Blocks modal offers, each with its icon (docs/design/magnetic-editor-blocks.md) */
export const BLOCK_LAYERS = { components: 'components', assets: 'photo', screens: 'layout-dashboard', themes: 'palette', data: 'database', logic: 'git-branch' };
/**
 * The Blocks modal, opened by the rail's Blocks button or A: a layer of blocks (the components, or the library's screens,
 * themes, data or logic) chosen at the top, a group of it, and a grid of cards with an icon and a name, narrowed by the
 * words typed. A component is dragged onto the app, or pressed and then placed with a click; a block of another layer
 * is pressed to put it to use in the app
 */
function library(t) {
    return {
        component: 'modal',
        width: 'lg',
        open: false,
        _title: t['library.title'],
        _closeLabel: t['library.close'],
        '@id': 'libraryPane',
        // Its own close (its button, Escape, the backdrop)
        on: { close: [{ command: 'set', target: e('libraryOpen'), value: false }] },
        body: libraryBody(t)
    };
}
/** The most screens the canvas lays side by side in a row (statenet's `SCREEN_COLUMNS_MOST`) */
const SCREEN_COLUMNS_MOST = 10;
/**
 * The Screens panel, in the library's place beside the rail (the two take turns): the app's screens, the one worked
 * on marked, a new one by name, and what can be done to the one worked on. Each screen shows on the canvas as a frame
 * of its own; pressing one here or there makes it the screen the editor works on
 */
function screensPanel(t) {
    const name = (id, label, valuePath, extra = {}) => ({
        component: 'textField',
        size: 'sm',
        _label: label,
        '<-value': valuePath,
        placement: { grow: 1 },
        '@id': id,
        ...extra
    });
    return float(LIBRARY, {
        head: row({
            title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['screens.title'] },
            close: icon(t['screens.close'], 'screensClose', 'x', { on: { press: [{ command: 'set', target: e('sidePanel'), value: '' }] } })
        }),
        hint: caption(t['screens.pick']),
        list: {
            component: 'list',
            '<-items': '$.data.screens',
            rowHeight: 'xl',
            placement: { grow: 1 },
            row: { component: 'card', elevation: 'flat', padding: 'sm', interactive: true, '<-selected': '$row.current', '<-_title': '$row.title', '<-_subtitle': '$row.note', '@id': 'screenGo', on: { press: [{ command: 'set', target: e('screenGoTo'), value: '$row.name' }] } }
        },
        add: row({ name: name('screenNew', t['screens.new'], e('screenNew'), { _placeholder: t['screens.newPlaceholder'] }), go: button(t['screens.add'], 'screenAdd', { on: { press: [{ command: 'set', target: e('screenPress'), value: 'add' }] }, variant: 'soft', tone: 'accent' }) }, { layout: { type: 'row', gap: 'sm', align: 'end' } }),
        thisTitle: { component: 'text', textRole: 'label', _text: t['screens.this'] },
        rename: row({ name: name('screenRenameText', t['screens.rename'], e('screenRename')), go: button(t['screens.rename'], 'screenRename', { on: { press: [{ command: 'set', target: e('screenPress'), value: 'rename' }] }, variant: 'soft' }) }, { layout: { type: 'row', gap: 'sm', align: 'end' } }),
        actions: row({
            copy: button(t['screens.copy'], 'screenCopy', { on: { press: [{ command: 'set', target: e('screenPress'), value: 'copy' }] }, variant: 'soft' }),
            home: button(t['screens.makeHome'], 'screenHome', { on: { press: [{ command: 'set', target: e('screenPress'), value: 'home' }] }, variant: 'soft', '<-hidden': e('isHome') }),
            isHome: caption(t['screens.isHome'], { muted: true, '<-hidden': e('notHome') }),
            remove: button(t['screens.delete'], 'screenDelete', { on: { press: [{ command: 'set', target: e('screenPress'), value: 'delete' }] }, variant: 'soft', tone: 'danger' })
        }, { layout: { type: 'row', gap: 'sm', align: 'center', wrap: true } }),
        status: bound(e('screensStatus'), { textRole: 'caption', tone: 'danger', '<-hidden': e('noScreensStatus') })
    }, { hidden: true, '@id': 'screensPane' });
}
function libraryBody(t) {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        children: {
            search: { component: 'searchBox', size: 'sm', _label: t['inspector.find'], _placeholder: t['inspector.find'], '<-value': e('blocksSearch'), '@id': 'search' },
            layer: {
                component: 'segmented',
                _label: t['blocks.layer'],
                options: Object.fromEntries(Object.entries(BLOCK_LAYERS).map(([name, glyph]) => [name, { _label: t[`blocks.${name}`], icon: glyph }])),
                overflow: 'scroll',
                '<-value': e('blockLayer'),
                'own:hidden': e('blockAimed'),
                '@id': 'blockLayer'
            },
            // The layer's groups: the components' categories, or the first part of the library's names (business, science…)
            category: { component: 'segmented', _label: t['inspector.category'], overflow: 'scroll', '<-options': e('blockGroups'), '<-value': e('blockGroup'), '@id': 'category' },
            // How the layer's blocks are used: a component dragged or placed, a library block pressed
            hint: { component: 'text', textRole: 'caption', '<-_text': e('blockHint') },
            // A drag source, each card: it holds the pointer and says where it is, so the page sees the drag cross out of
            // the editor's frame (which covers the window) onto the canvas, and takes the drop; under its name, two lines of its summary
            cards: {
                component: 'recordGrid',
                '<-records': '$.data.components',
                placement: { height: 'min(56vh, 520px)' },
                row: {
                    component: 'card',
                    elevation: 'flat',
                    padding: 'sm',
                    interactive: true,
                    draggable: true,
                    truncate: 2,
                    '<-_title': '$row.title',
                    // the icon over the name, the way a block is told apart at a glance: in a panel with padding, since the
                    // card's media runs to its edges
                    media: { component: 'panel', padding: 'sm', children: { icon: { component: 'icon', decorative: true, '<-name': '$row.icon' } } },
                    children: { summary: { component: 'text', textRole: 'caption', truncate: 2, muted: true, '<-_text': '$row.summary' } },
                    '@id': 'libraryCard',
                    on: {
                        press: [{ command: 'set', target: e('blocksPress'), value: '$row.name' }],
                        dragStart: [{ command: 'set', target: e('blocksGrab'), value: '$row.name' }],
                        dragEnd: [{ command: 'set', target: e('blocksLetGo'), value: true }]
                    }
                }
            },
            words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(BLOCKS_WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `bkW_${word}` }])) }
        }
    };
}
/** The Data tab: `$.data` as a tree, what uses the chosen path, and the changes as they happen */
/**
 * Show data, atop the Data tab (docs/design/inspector-links.md): what each property of the selected part reads, with
 * Change and Unlink, then "Show data in…" the properties that may read data and do not. Choosing one, or Change, opens
 * the Link chooser in place of that property's field in the Properties tab; the properties section's compute fills it
 */
function showData(t) {
    const intent = (value) => ({ command: 'set', target: e('propertiesIntent'), value });
    const toProperties = setTo('tab', 'properties');
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'sm' },
        hidden: true,
        '@id': 'showDataPart',
        children: {
            title: { component: 'text', textRole: 'label', _text: t['inspector.showData'] },
            links: {
                component: 'repeat',
                '@id': 'showDataLinks',
                direction: 'column',
                gap: 'sm',
                row: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'column', gap: 'sm' },
                    children: {
                        line: { component: 'text', '<-_text': '$row.line' },
                        buttons: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm' },
                            children: {
                                change: { component: 'button', variant: 'soft', size: 'sm', _title: t['props.linkChange'], on: { press: [intent({ link: '$row.name' }), toProperties] } },
                                unlink: { component: 'button', variant: 'soft', size: 'sm', icon: 'x', _title: t['props.unlink'], '<-hidden': '$row.unlinkHidden', on: { press: [intent({ unlink: '$row.name' })] } }
                            }
                        }
                    }
                }
            },
            // A set's value is literal: the choice is kept among the section's typed texts, which the intent names
            add: {
                component: 'selectField',
                size: 'sm',
                titlePosition: 'hidden',
                _label: t['props.showDataIn'],
                '@id': 'showDataIn',
                on: { change: [{ command: 'set', target: e('propertiesTyped.showDataIn'), from: '#showDataIn.value' }, intent({ link: true, typed: 'showDataIn' }), toProperties] }
            }
        }
    };
}
/** The Data tab: what the selected part shows, and its links to state */
function dataTab(t) {
    return {
        component: 'panel',
        placement: { _tab: t['inspector.data'] },
        padding: 'sm',
        layout: { type: 'column', gap: 'sm' },
        children: {
            showData: showData(t),
            // The selected part's links to state, each with its path's value and what reads and writes the path
            links: {
                component: 'list',
                '<-items': '$.data.partData',
                rowHeight: 'xl',
                overflow: 'visible',
                _empty: t['inspector.noPartData'],
                row: {
                    component: 'panel',
                    padding: 'none',
                    layout: { type: 'column', gap: 'none' },
                    children: {
                        line: { component: 'text', textRole: 'label', truncate: 1, '<-_text': '$row.line' },
                        note: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.note' }
                    }
                }
            }
        }
    };
}
/** The inspector, a side panel beside the rail: its title and close button, what it is doing, the selected part's breadcrumb and name, and its tabs, Properties, Style, Events and Data (the library is a panel of its own) */
function inspector(t) {
    return float(INSPECTOR, {
        head: row({
            title: { component: 'text', textRole: 'label', _text: t['shell.inspector'] },
            status: bound(e('inspectorStatus'), { textRole: 'caption', truncate: 1, placement: { grow: 1 } }),
            close: icon(t['shell.closeInspector'], 'inspectorClose', 'x', { on: { press: [{ command: 'set', target: e('sidePanel'), value: '' }, { command: 'set', target: e('inspectPath'), value: '' }, { command: 'set', target: e('toolNow'), value: 'use' }] } })
        }),
        // The selected part, whichever tab is open: the breadcrumb to its parent and its name
        part: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'column', gap: 'sm' },
            children: {
                crumbs: { component: 'breadcrumb', '<-items': e('crumbs'), allLinks: true, '<-hidden': e('noCrumbs'), '@id': 'crumb', on: { select: [{ command: 'set', target: e('crumbPressed'), value: '$event' }] } },
                words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(INSPECT_WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `inW_${word}` }])) },
                writeWords: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WRITE_WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `iwW_${word}` }])) },
                // A line between where the part is and what it is called; neither shows for a screen or the app, which have no parent
                crumbLine: { component: 'divider', orientation: 'horizontal', '<-hidden': e('noCrumbs'), '@id': 'crumbLine' },
                // The selected part's name, edited in place: a press turns it into a field, Enter or leaving it saves (the name
                // section's intent, which its compute makes the node write of), Escape keeps the name; empty for a part with no name
                title: {
                    component: 'editableText',
                    textRole: 'heading',
                    _label: t['inspector.rename'],
                    _placeholder: t['inspector.nameIt'],
                    '<-value': e('nameValues.name'),
                    '<-hidden': e('noSelection'),
                    '@id': 'nameInline',
                    on: { change: [setFrom('nameIntent', '#nameInline.value')] }
                }
            }
        },
        // The tabs take the inspector's height below its head, and the open tab scrolls
        tabs: { component: 'tabs', placement: { grow: 1 }, '<-active': e('tab'), '@id': 'tab', children: { properties: propertiesTab(t), style: styleTab(t), events: eventsTab(t), data: dataTab(t) } }
    }, { hidden: true, '@id': 'inspectorPane' });
}
/**
 * Share, under its button: for an app in an org, whether everyone in the org may open and use it (org public) and
 * whether the preview runs the org's team defaults; then two tabs. Links: who may do what with a new link, and the
 * links made, each with Copy and Revoke. People: a branch of the person's own state of the app shared with a person of
 * the app's org, who mounts it, and the branches shared, each with Revoke
 */
function shareSheet(t) {
    return float({ right: '12px', y: BELOW_RAIL, width: fit('352px') }, {
        head: row({ title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['shell.shareThis'] }, close: icon(t['editor.close'], 'shareClose', 'x', { on: { press: [{ command: 'set', target: e('shareHidden'), value: true }] } }) }),
        org: { component: 'switchField', size: 'sm', _label: t['shell.orgOpen'], '<-checked': e('orgOpen'), 'own:hidden': e('notInOrg'), '@id': 'orgOpen', on: { change: [sheetPress('orgOpen')] } },
        // The org's team defaults: the preview runs them, and what it changes is every member's starting value
        defaults: { component: 'switchField', size: 'sm', _label: t['shell.teamDefaults'], '<-checked': e('teamDefaultsPick'), 'own:hidden': e('notInOrg'), '@id': 'teamDefaults' },
        defaultsNote: caption(t['shell.teamDefaultsNote'], { 'own:hidden': e('notInOrg') }),
        shareTabs: {
            component: 'tabs',
            children: {
                linksTab: {
                    component: 'panel',
                    placement: { _tab: t['share.linksTab'] },
                    padding: 'none',
                    layout: { type: 'column', gap: 'sm' },
                    children: {
                        make: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'end' },
                            children: {
                                right: {
                                    component: 'selectField',
                                    size: 'sm',
                                    placement: { grow: 1 },
                                    _label: t['shell.shareCan'],
                                    options: { use: { _label: t['shell.right.use'] }, view: { _label: t['shell.right.view'] }, remix: { _label: t['shell.right.remix'] } },
                                    '<-value': e('shareRight'),
                                    '@id': 'shareRight'
                                },
                                make: { component: 'button', size: 'sm', _title: t['shell.makeLink'], '@id': 'shareMake', on: { press: [sheetPress('shareMake')] } }
                            }
                        },
                        note: caption(t['shell.shareNote']),
                        links: {
                            component: 'list',
                            '<-items': '$.data.links',
                            divided: true,
                            rowHeight: 'xl',
                            placement: { height: '200px' },
                            _empty: t['share.none'],
                            row: row({
                                text: {
                                    component: 'panel',
                                    padding: 'none',
                                    placement: { grow: 1 },
                                    layout: { type: 'column', gap: 'none' },
                                    children: { title: { component: 'text', textRole: 'label', '<-_text': '$row.title' }, note: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.note' } }
                                },
                                copy: { component: 'button', size: 'sm', variant: 'soft', _title: t['share.copy'], '<-hidden': '$row.revoked', '@id': 'linkCopy', on: { press: [sheetRow('$row.url'), sheetPress('linkCopy')] } },
                                revoke: { component: 'button', size: 'sm', variant: 'ghost', tone: 'danger', _title: t['share.revoke'], '<-hidden': '$row.revoked', '@id': 'linkRevoke', on: { press: [sheetRow('$row.id'), sheetPress('linkRevoke')] } }
                            })
                        }
                    }
                },
                peopleTab: {
                    component: 'panel',
                    placement: { _tab: t['branch.tab'] },
                    padding: 'none',
                    layout: { type: 'column', gap: 'sm' },
                    children: {
                        // A branch of the person's own state of the app, shared with a person of the app's org, who mounts it
                        branchTitle: { component: 'text', textRole: 'label', _text: t['branch.title'] },
                        branchNote: caption(t['branch.note'], { muted: true }),
                        branchNone: caption(t['branch.noPeople'], { muted: true, 'own:hidden': e('hasBranchPeople') }),
                        branchPerson: { component: 'selectField', size: 'sm', _label: t['branch.person'], '<-options': e('branchPeople'), '<-value': e('branchPerson'), 'own:hidden': e('noBranchPeople'), '@id': 'branchPerson' },
                        branchPath: { component: 'textField', size: 'sm', _label: t['branch.path'], '<-value': e('branchPath'), 'own:hidden': e('noBranchPeople'), '@id': 'branchPath' },
                        branchMake: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'end' },
                            'own:hidden': e('noBranchPeople'),
                            children: {
                                right: {
                                    component: 'selectField',
                                    size: 'sm',
                                    placement: { grow: 1 },
                                    _label: t['branch.right'],
                                    options: { read: { _label: t['branch.read'] }, write: { _label: t['branch.write'] } },
                                    '<-value': e('branchRight'),
                                    '@id': 'branchRight'
                                },
                                share: { component: 'button', size: 'sm', _title: t['branch.share'], '@id': 'branchShare', on: { press: [sheetPress('branchShare')] } }
                            }
                        },
                        branches: {
                            component: 'list',
                            '<-items': '$.data.branches',
                            divided: true,
                            rowHeight: 'xl',
                            placement: { height: '112px' },
                            _empty: t['branch.none'],
                            row: row({
                                text: {
                                    component: 'panel',
                                    padding: 'none',
                                    placement: { grow: 1 },
                                    layout: { type: 'column', gap: 'none' },
                                    children: { title: { component: 'text', textRole: 'label', '<-_text': '$row.title' }, note: { component: 'text', textRole: 'caption', truncate: 1, '<-_text': '$row.note' } }
                                },
                                revoke: { component: 'button', size: 'sm', variant: 'ghost', tone: 'danger', _title: t['branch.revoke'], '@id': 'branchRevoke', on: { press: [sheetRow('$row.id'), sheetPress('branchRevoke')] } }
                            })
                        }
                    }
                }
            }
        },
        status: bound(e('shareStatus'), { textRole: 'caption' })
    }, { hidden: true, '@id': 'sharePane', padding: 'md' });
}
/** The settings' motions (statenet's src/edge/person/settings.ts), as on Your apps' Profile tab */
const MOTIONS = ['system', 'reduced', 'full'];
/**
 * The person's choices, under their button: light, dark or the system's, the motion, the language Magnetic speaks,
 * and the persona this device uses (shown once the person has one), as on Your apps' Profile tab; the note says when a
 * persona is in use
 */
function prefsSheet(t) {
    return float({ right: '12px', y: BELOW_RAIL, width: fit('240px') }, {
        head: row({ title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['prefs.title'] }, close: icon(t['editor.close'], 'prefsClose', 'x', { on: { press: [{ command: 'set', target: e('prefsHidden'), value: true }] } }) }),
        mode: { component: 'selectField', size: 'sm', _label: t['prefs.mode'], options: Object.fromEntries(MODES.map((mode) => [mode, { _label: t[`prefs.${mode}`] }])), '<-value': e('lookMode'), '@id': 'settingsMode' },
        motion: { component: 'selectField', size: 'sm', _label: t['prefs.motion'], options: Object.fromEntries(MOTIONS.map((motion) => [motion, { _label: t[`prefs.${motion}`] }])), '<-value': e('lookMotion'), '@id': 'settingsMotion' },
        language: { component: 'selectField', size: 'sm', _label: t['prefs.language'], options: Object.fromEntries(LANGUAGES.map((language) => [language, { _label: LANGUAGE_NAMES[language] }])), '<-value': e('lookLanguage'), '@id': 'settingsLanguage' },
        persona: { component: 'selectField', size: 'sm', _label: t['personas.device'], '<-options': e('personas'), '<-value': e('persona'), 'own:hidden': e('noPersonas'), '@id': 'settingsPersona' },
        inUse: caption(t['prefs.inUse'], { muted: true, 'own:hidden': e('noPersonaNote') }),
        status: bound(e('prefsStatus'), { textRole: 'caption' })
    }, { hidden: true, '@id': 'prefsPane', padding: 'md' });
}
/**
 * What the app's state is laid over, under the layers button (docs/design/instance-layers-and-history.md, "Mounts"):
 * the layers, lowest first, from the definition to the person's own state of the app and the branches others shared
 * that they mounted, each mount with whether it is read only; the person's state and the mounts move up and down, and
 * a mount is removed. Below, the shares of this app held that are not mounted, each with Mount
 */
function mountsSheet(t) {
    const text = { component: 'panel', padding: 'none', placement: { grow: 1 }, layout: { type: 'column', gap: 'none' }, children: { title: { component: 'text', textRole: 'label', truncate: 1, '<-_text': '$row.title' }, note: { component: 'text', textRole: 'caption', truncate: 1, muted: true, '<-_text': '$row.note' } } };
    return float({ right: '12px', y: BELOW_RAIL, width: fit('352px') }, {
        head: row({ title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['mounts.title'] }, close: icon(t['editor.close'], 'mountsClose', 'x', { on: { press: [{ command: 'set', target: e('mountsHidden'), value: true }] } }) }),
        note: caption(t['mounts.note'], { muted: true }),
        layers: {
            component: 'list',
            '<-items': '$.data.mounts',
            divided: true,
            rowHeight: 'xl',
            placement: { height: '200px' },
            row: row({
                text,
                up: icon(t['mounts.up'], 'mountUp', 'chevron-up', { '<-hidden': '$row.noUp', on: { press: [sheetRow('$row.id'), sheetPress('mountUp')] } }),
                down: icon(t['mounts.down'], 'mountDown', 'chevron-down', { '<-hidden': '$row.noDown', on: { press: [sheetRow('$row.id'), sheetPress('mountDown')] } }),
                remove: icon(t['mounts.remove'], 'mountRemove', 'x', { tone: 'danger', '<-hidden': '$row.noRemove', on: { press: [sheetRow('$row.id'), sheetPress('mountRemove')] } })
            })
        },
        sharedTitle: { component: 'text', textRole: 'label', _text: t['mounts.shared'] },
        shared: {
            component: 'list',
            '<-items': '$.data.mountable',
            divided: true,
            rowHeight: 'xl',
            placement: { height: '112px' },
            _empty: t['mounts.noneShared'],
            row: row({ text, mount: { component: 'button', size: 'sm', variant: 'soft', _title: t['mounts.add'], '@id': 'mountAdd', on: { press: [sheetRow('$row.id'), sheetPress('mountAdd')] } } })
        },
        status: bound(e('mountsStatus'), { textRole: 'caption' })
    }, { hidden: true, '@id': 'mountsPane', padding: 'md' });
}
/**
 * Feedback, under the bug button: a bug, a comment or a feature request, in the person's words, sent to whoever runs
 * the server with the app's name, the frame size and the browser
 */
function feedbackSheet(t) {
    return float({ right: '12px', y: BELOW_RAIL, width: fit('352px') }, {
        head: row({ title: { component: 'text', textRole: 'label', placement: { grow: 1 }, _text: t['feedback.title'] }, close: icon(t['editor.close'], 'feedbackClose', 'x', { on: { press: [{ command: 'set', target: e('feedbackHidden'), value: true }] } }) }),
        kind: {
            component: 'selectField',
            size: 'sm',
            _label: t['feedback.kind'],
            options: { bug: { _label: t['feedback.kind.bug'] }, comment: { _label: t['feedback.kind.comment'] }, feature: { _label: t['feedback.kind.feature'] } },
            '<-value': e('feedbackKind'),
            '@id': 'feedbackKind'
        },
        text: {
            component: 'textareaField',
            size: 'sm',
            rows: 5,
            maxLength: 4000,
            _label: t['feedback.text'],
            _placeholder: t['feedback.placeholder'],
            '<-value': e('feedbackText'),
            '@id': 'feedbackText'
        },
        note: caption(t['feedback.note'], { muted: true }),
        send: row({ status: bound(e('feedbackStatus'), { textRole: 'caption', placement: { grow: 1 } }), send: button(t['feedback.send'], 'feedbackSend', { variant: 'solid', tone: 'accent', on: { press: [sheetPress('feedback')] } }) })
    }, { hidden: true, '@id': 'feedbackPane', padding: 'md' });
}
/** A revoke asks first: the question, and Revoke or Cancel */
function sheetsConfirm(t) {
    return {
        component: 'modal',
        width: 'sm',
        '@id': 'shConfirm',
        _title: t['share.revoke'],
        _closeLabel: t['screens.cancel'],
        body: { component: 'text', '<-_text': e('sheetsQuestion') },
        footer: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center', justify: 'end' },
            children: {
                cancel: { component: 'button', variant: 'ghost', _title: t['screens.cancel'], on: { press: [{ command: 'set', target: '#shConfirm.open', value: false }] } },
                revoke: { component: 'button', variant: 'solid', tone: 'danger', _title: t['share.revoke'], on: { press: [sheetPress('confirm')] } }
            }
        }
    };
}
/** The words the frame's logic says, each a hidden text (`frW_<word>`), so the editor's locale translates them */
function frameWords(t) {
    return { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(FRAME_WORDS).map(([each, key]) => [each, { component: 'text', _text: t[key], '@id': `frW_${each}` }])) };
}
/** The words the chat's functions say, each a hidden text (`chW_<word>`), so the editor's locale translates them */
function chatWords(t) {
    return { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(CHAT_WORDS).map(([each, key]) => [each, { component: 'text', _text: t[key], '@id': `chW_${each}` }])) };
}
/** The words the sheets' functions say, each a hidden text (`shW_<word>`), so the editor's locale translates them */
/** The words Code mode's functions say, each a hidden text (`cdW_<word>`), so the editor's locale translates them */
function codeWords(t) {
    return { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(CODE_WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `cdW_${word}` }])) };
}
function sheetsWords(t) {
    return { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(SHEET_WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `shW_${word}` }])) };
}
/**
 * The editor's screen: a stage as big as the window, whose children float at their places (the adhoc layout holds each
 * to its edges): first the canvas's pages, then over them the name corner, the Share corner, the rail, the zoom, the chat bar and the chat,
 * the inspector, the two sheets, the blank app's hint and the notice. The stage and the screen let a press anywhere
 * else through to the canvas (`passThrough`)
 */
/**
 * The editor's keys: each chord bound on its screen's root names the key it is (`keyPress`), which PLACE_LOGIC hears as
 * `keyHeard`. They come from the editor, from the page with nothing focused, and from an app inside it (the board, the
 * live app) that has no binding of its own for the press. A letter or digit never fires while the person types; Undo,
 * Redo and Alt+Up or Alt+Down are a field's own there; Escape there is the field's (keyEscape's `typing`)
 */
const KEY_CHORDS = {
    v: 'v', h: 'h', s: 's', a: 'a', p: 'p', c: 'c', d: 'd', 0: '0', 1: '1', equal: '=', plus: '=', minus: '-',
    'mod+z': 'undo', 'mod+shift+z': 'redo', delete: 'delete', backspace: 'delete', 'alt+up': 'moveUp', 'alt+down': 'moveDown',
    // Ctrl+Shift+= and Ctrl+Shift+- (Cmd on a Mac): the characters they make, + and _
    'mod+plus': 'appZoomIn', 'mod+underscore': 'appZoomOut'
};
const KEY_ON = {
    ...Object.fromEntries(Object.entries(KEY_CHORDS).map(([chord, key]) => [`key.${chord}`, [{ command: 'set', target: e('keyPress'), value: key }]])),
    'key.escape': [{ command: 'set', target: e('keyEscape'), value: '$event' }]
};

function editorScreen(t) {
    return {
        component: 'panel',
        padding: 'none',
        passThrough: true,
        layout: { type: 'column', gap: 'none' },
        on: KEY_ON,
        children: {
            // The stage keeps where its children are (`measure`), which the canvas's logic places the board and Statenet by
            [EDITOR_KEYS.stage]: {
                component: 'panel',
                padding: 'none',
                passThrough: true,
                measure: true,
                '@id': 'stage',
                placement: { height: 'calc(100vh - 2px)' },
                layout: { type: 'adhoc' },
                children: {
                    ...canvasPages(t),
                    nameCorner: nameCorner(t),
                    shareCorner: shareCorner(t),
                    rail: rail(t),
                    railTop: rail(t, true),
                    zoom: zoom(t),
                    hint: blankHint(t),
                    chat: chatPanel(t),
                    chatBar: chatBar(t),
                    chatHandle: chatHandle(t),
                    library: library(t),
                    screens: screensPanel(t),
                    connections: connectionsPanel(t),
                    shared: sharedPanel(t),
                    themes: themesPanel(t),
                    side: sidePanel(t),
                    inspector: inspector(t),
                    code: codePanel(t),
                    share: shareSheet(t),
                    prefs: prefsSheet(t),
                    mounts: mountsSheet(t),
                    feedback: feedbackSheet(t),
                    sheetsConfirm: sheetsConfirm(t),
                    sheetsWords: sheetsWords(t),
                    codeWords: codeWords(t),
                    chatWords: chatWords(t),
                    frameWords: frameWords(t),
                    // While a component is being placed: what to do with it, and a way out; above the chat bar, and above the zoom
                    // where the zoom sits over the chat bar (below 1120px)
                    placing: float({ center: 'x', bottom: 'clamp(100px, (1120px - 100vw) * 1000, 168px)', width: fit('520px') }, {
                        line: row({ text: bound(e('placingHint'), { placement: { grow: 1 } }), cancel: button(t['placing.cancel'], 'placingCancel', { variant: 'outline', on: { press: [{ command: 'set', target: e('blocksCancel'), value: true }] } }) })
                    }, { 'own:hidden': e('notPlacing'), elevation: 'overlay' }),
                    notice: float({ center: 'x', y: '12px', width: fit('480px') }, { text: bound(e('notice'), { tone: 'danger' }) }, { 'own:hidden': e('noNotice') })
                }
            }
        }
    };
}
/** The editor's definition, in English: the other languages are written over it as locales */
function definition() {
    const t = textsOf('en');
    const data = {
        ...Object.fromEntries(Object.keys(RECORDS).map((namespace) => [namespace, { model: modelOf(namespace), scope: 'person' }])),
        messages: { model: 'magnetic-message', scope: 'person' },
        calls: { model: 'magnetic-call', scope: 'person' },
        links: { model: 'magnetic-link', scope: 'person' },
        components: { model: 'inspector-component', scope: 'person' },
        screens: { model: 'magnetic-screen', scope: 'person' },
        connections: { model: 'magnetic-connection', scope: 'person' },
        shared: { model: 'magnetic-connection', scope: 'person' },
        mounts: { model: 'magnetic-mount', scope: 'person' },
        mountable: { model: 'magnetic-mount', scope: 'person' },
        branches: { model: 'magnetic-link', scope: 'person' },
        partData: { model: 'inspector-link', scope: 'person' }
    };
    return { title: t['editor.title'], data, app: { seeThrough: true, on: { 'address.moved': [setAt(e('addressMoved'), '$event')], 'message.live': [setAt(e('inspectLive'), '$event')], 'message.hostKey': [setAt(e('hostKey'), '$event')], 'message.liveNode': [setAt(e('liveNode'), '$event')], 'message.liveData': [setAt(e('liveData'), '$event')] } }, home: editorScreen(t) };
}
/**
 * The app's document writes: request effects sent one at a time at the revision the editor holds, each answer moving it
 * on. Nodes and screens answer `revision`; the views' writes of the app (logic, locale, blocks, add, theme) `appRevision`.
 * `logicWrite` is the Logic view's page's (`LOGIC_BOUND`): a unit moved or deleted there
 */
/** The history of the editor's document writes: Undo and Redo (docs/design/editor-all-stateui.md, 4d) */
const HISTORY = '$.data.writes.history';
const WRITE_ROUTES = {
    nodesWrite: ['/edit/{app}/nodes', 'revision'],
    screensWrite: ['/edit/{app}/screens', 'revision'],
    viewsWrite: ['/edit/{app}/views/{what}', 'appRevision'],
    logicWrite: ['/edit/{app}/views/logic', 'appRevision'],
    inspectWrite: ['/edit/{app}/nodes', 'revision'],
    inspectViewsWrite: ['/edit/{app}/views/{what}', 'appRevision'],
    placeWrite: ['/edit/{app}/nodes', 'revision'],
    blocksWrite: ['/edit/{app}/views/blocks', 'appRevision']
};
const WRITES_LOGIC = Object.fromEntries(
    Object.entries(WRITE_ROUTES).map(([name, [route, from]]) => {
        const at = `$.data.writes.${name}`;
        // A request's undo field ({ what, back }) makes it a step of the history, which Undo and Redo replay
        return [`effects.${name}`, { request: `${at}.request`, method: 'POST', route, status: `${at}.status`, value: `${at}.value`, error: `${at}.error`, revision: { at: '$.data.writes.heldRevision', from, history: HISTORY, step: 'undo' } }];
    })
);
/** A function of embeddedApp's, which the Themes panel's computes run */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;
/** The words of the inspector's selection (stateui-components' `INSPECT_WORDS`), each a hidden text of the inspector (`inW_<word>`) */
const INSPECT_WORDS = { app: 'inspect.app', row: 'inspect.slotRow', empty: 'inspect.slotEmpty', cell: 'inspect.slotCell', pressS: 'inspect.pressS' };
const SOURCE_READ = e('inspectSource');
const LIBRARY_READ = e('inspectLibrary');
/** Reads the app's source again: with each document the live app gets while a part is asked for */
const SOURCE_ASK = [{ command: 'set', target: `${SOURCE_READ}.request`, value: { app: '{{ $.data.app.appId }}', at: '{{ nowMs() }}' } }];
/**
 * The inspector's selection (docs/design/editor-all-stateui.md, 6i): `inspectRead` reads the part asked for
 * (`inspectPath`) from what the browser holds, the live app's document (`inspectLive`, which the page hands over with
 * each document), the app's source and the editor library, each a request effect read when a part is asked for. It
 * writes the node and what it may name, which the sections' computes read, the breadcrumb, the heading, the Style tab's
 * tokens and the part outlined on the live card. A part asked for opens the inspector on its Properties tab; another
 * side panel opened in its place lets the selection go. A part the document does not hold shows as no selection, and
 * is selected once the document holds it (a part added, Undo of a remove)
 */
const INSPECT_READ_LOGIC = {
    // The views read in the page too (6x): a live document of a revision the source is not at reads the source again, and
    // in Code mode every one does, since a theme or module the pane shows moves the document and not the app's revision
    'rules.inspectSourceLive': { when: { path: e('inspectLive'), if: `${e('inspectPath')} != '' || ${e('codeMode')} == 'code' || (${e('inspectLive')}.part ?? ${e('inspectLive')}.revision) != ${SOURCE_READ}.value.revision` }, do: SOURCE_ASK, runs: 'browser' },
    // Any write of the app (a view's, the side's, the agent's) reads the source again, so a part made while nothing was
    // selected is in the scope of the next selection
    'rules.inspectSourceRevised': { when: { path: '$.data.writes.heldRevision' }, do: SOURCE_ASK, runs: 'browser' },
    'rules.inspectSourceAsked': { when: { path: e('inspectPath'), if: `${e('inspectPath')} != '' && ${SOURCE_READ}.status.state != 'ready'` }, do: SOURCE_ASK, runs: 'browser' },
    'effects.inspectSource': { request: `${SOURCE_READ}.request`, method: 'GET', route: '/edit/{app}/source', status: `${SOURCE_READ}.status`, value: `${SOURCE_READ}.value`, error: `${SOURCE_READ}.error` },
    'rules.inspectLibraryAsked': { when: { path: e('inspectPath'), if: `${e('inspectPath')} != '' && ${LIBRARY_READ}.status.state != 'ready' && ${LIBRARY_READ}.status.state != 'loading'` }, do: [{ command: 'set', target: `${LIBRARY_READ}.request`, value: { at: '{{ nowMs() }}' } }], runs: 'browser' },
    // The library is read once the live app shows: the Locale and Logic views and the Code pane read with it too
    'rules.inspectLibraryLive': { when: { path: e('inspectLive'), if: `${LIBRARY_READ}.status.state != 'ready' && ${LIBRARY_READ}.status.state != 'loading'` }, do: [{ command: 'set', target: `${LIBRARY_READ}.request`, value: { at: '{{ nowMs() }}' } }], runs: 'browser' },
    'effects.inspectLibrary': { request: `${LIBRARY_READ}.request`, method: 'GET', route: '/assets/editor-library.json', status: `${LIBRARY_READ}.status`, value: `${LIBRARY_READ}.value`, error: `${LIBRARY_READ}.error` },
    'computes.inspectRead': {
        inputs: { asked: e('inspectPath'), live: e('inspectLive'), source: `${SOURCE_READ}.value`, library: `${LIBRARY_READ}.value`, again: e('inspectAgain'), ...Object.fromEntries(Object.keys(INSPECT_WORDS).map((word) => [word, `#inW_${word}._text`])) },
        run: fn('inspectRead'),
        outputs: {
            selected: e('inspectSelected'), info: e('nodeInfo'), scope: e('nodeScope'), crumbs: e('crumbs'), noCrumbs: e('noCrumbs'), noSelection: e('noSelection'), hasSelection: e('hasSelection'),
            heading: e('heading'), styleTokens: e('styleTokens'), styleTheme: e('styleTheme'), styleNoteHidden: e('styleNoteHidden'), mark: e('boardMark')
        },
        runs: 'browser'
    },
    'computes.inspectCrumb': { inputs: { pressed: e('crumbPressed'), crumbs: e('crumbs'), at: e('inspectAgain') }, run: fn('inspectCrumb'), outputs: { ask: e('crumbAsk') }, runs: 'browser' },
    // A crumb pressed selects its part, and is let go of
    'rules.inspectCrumb': { when: { path: e('crumbAsk'), if: `${e('crumbAsk')} != null` }, do: [{ command: 'set', target: e('inspectPath'), value: `{{ ${e('crumbAsk')}.path }}` }, { command: 'set', target: e('crumbPressed'), value: null }], runs: 'browser' },
    // A part a section names (a list's row) is selected
    'rules.inspectGoTo': { when: { path: e('goTo'), if: `${e('goTo')} != ''` }, do: [{ command: 'set', target: e('inspectPath'), value: `{{ ${e('goTo')} }}` }, { command: 'set', target: e('goTo'), value: '' }], runs: 'browser' },
    // A part asked for opens the inspector on its Properties tab
    'rules.inspectAsked': { when: { path: e('inspectPath'), if: `${e('inspectPath')} != ''` }, do: [{ command: 'set', target: e('sidePanel'), value: 'inspector' }, { command: 'set', target: e('tab'), value: '' }, { command: 'set', target: e('tab'), value: 'properties' }], runs: 'browser' },
    // Another side panel in the inspector's place, or the inspector closed, lets the selection go
    'rules.inspectClosed': { when: { path: e('sidePanel'), if: `${e('sidePanel')} != 'inspector' && ${e('inspectPath')} != ''` }, do: [{ command: 'set', target: e('inspectPath'), value: '' }], runs: 'browser' }
};
/**
 * The Themes panel's logic: it reads the theme view of the app (`viewRead`), again whenever the revision the editor holds
 * moves and after a write refused; makes the rows and choices of it (`appThemes`); and sends a theme taken in or out or
 * made the default (`appThemeWrite`) as a document write at the revision the editor holds, which its answer moves on
 */
const THEMES_READ = e('themesRead');
const THEMES_WRITE = e('themesWrite');
const THEMES_LOGIC = {
    'computes.themesRead': { inputs: { app: e('themesApp'), stale: e('themesStale') }, run: fn('viewRead'), outputs: { request: `${THEMES_READ}.request` }, runs: 'browser' },
    'effects.themesRead': { request: `${THEMES_READ}.request`, method: 'GET', route: '/edit/{app}/views/theme', status: `${THEMES_READ}.status`, value: `${THEMES_READ}.value`, error: `${THEMES_READ}.error` },
    'computes.appThemes': {
        inputs: { read: `${THEMES_READ}.value`, shown: e('themesShown'), ...Object.fromEntries(Object.keys(THEMES_WORDS).map((word) => [word, `#thpW_${word}._text`])) },
        run: fn('appThemes'),
        outputs: { rows: e('themesRows'), shownOptions: e('themesShownOptions'), shownName: e('themesShownName'), shownKey: e('themesShownKey') },
        runs: 'browser'
    },
    'computes.appThemeWrite': {
        inputs: { app: e('themesApp'), read: `${THEMES_READ}.value`, makeDefault: e('themesDefault'), toggle: e('themesToggle') },
        run: fn('appThemeWrite'),
        outputs: { request: `${THEMES_WRITE}.request` },
        runs: 'browser'
    },
    'effects.appThemeWrite': {
        request: `${THEMES_WRITE}.request`,
        method: 'POST',
        route: '/edit/{app}/views/theme',
        status: `${THEMES_WRITE}.status`,
        value: `${THEMES_WRITE}.value`,
        error: `${THEMES_WRITE}.error`,
        revision: { at: '$.data.writes.heldRevision', from: 'appRevision' }
    },
    // An answer lets go of what was asked; a refusal says why and reads the themes again
    'rules.themesWritten': {
        when: { path: `${THEMES_WRITE}.status.state` },
        do: [
            { command: 'set', target: '#themesRefused.hidden', value: `{{ ${THEMES_WRITE}.status.state != 'error' }}` },
            { command: 'set', target: e('themesDefault'), value: `{{ ${THEMES_WRITE}.status.state == 'loading' ? ${e('themesDefault')} : '' }}` },
            { command: 'set', target: e('themesToggle'), value: `{{ ${THEMES_WRITE}.status.state == 'loading' ? ${e('themesToggle')} : '' }}` },
            { command: 'set', target: e('themesStale'), value: `{{ ${THEMES_WRITE}.status.state == 'error' ? nowMs() : ${e('themesStale')} }}` }
        ],
        runs: 'browser'
    },
    // The choice shows the theme the screens show: the one chosen while the app includes it, else the default
    'rules.themesShown': { when: { path: e('themesShownKey') }, do: [{ command: 'set', target: e('themesShown'), value: `{{ ${e('themesShownKey')} }}` }], runs: 'browser' },
    // Any write of the app (this panel's, the agent's, another view's) reads the themes again
    'rules.themesRevised': { when: { path: '$.data.writes.heldRevision' }, do: [{ command: 'set', target: e('themesStale'), value: '{{ nowMs() }}' }], runs: 'browser' }
};
/** A sheet's button asks the address's logic for its sheet (PLACE_LOGIC): pressed again, it closes */
const SHEET_ASK = (name) => ({ on: { press: [{ command: 'set', target: e('sheetAsk'), value: name }] } });
/** The side panels beside the rail, by sidePanel's value: each panel's pane and its buttons on the rail and the top rail */
const SIDE_PANELS = { screens: ['screensPane', 'screensPanel'], connections: ['connectionsPane', 'connectionsPanel'], shared: ['sharedPane', 'sharedPanel'], themes: ['themesPane', 'themesRail'], inspector: ['inspectorPane', 'inspectorRail'] };
/**
 * One side panel at a time (docs/design/editor-all-stateui.md): a button asks for its panel through sidePanelAsk, which
 * opens it, or closes it when it is the open one, and lets go of the ask; a close sets sidePanel empty. sidePanel shows
 * its pane, hides the others and marks its buttons; the page script follows it for the address and the lists it fetches
 */
const SIDE_LOGIC = {
    // The side panel's page shows itself and hides itself
    'rules.sideHidden': { when: { path: e('sideHidden') }, do: [{ command: 'set', target: '#sidePane.hidden', value: `{{ ${e('sideHidden')} }}` }], runs: 'browser' },
    'rules.sidePanelAsk': {
        when: { path: e('sidePanelAsk') },
        do: [
            { command: 'set', target: e('sidePanel'), value: `{{ ${e('sidePanelAsk')} == '' ? ${e('sidePanel')} : ${e('sidePanel')} == ${e('sidePanelAsk')} ? '' : ${e('sidePanelAsk')} }}` },
            { command: 'set', target: e('sidePanelAsk'), value: '' }
        ],
        runs: 'browser'
    },
    'rules.sidePanel': {
        when: { path: e('sidePanel') },
        do: Object.entries(SIDE_PANELS).flatMap(([name, [pane, button]]) => [
            { command: 'set', target: `#${pane}.hidden`, value: `{{ ${e('sidePanel')} != '${name}' }}` },
            ...[button, button + 'Top'].flatMap((id) => [
                { command: 'set', target: `#${id}.variant`, value: `{{ ${e('sidePanel')} == '${name}' ? 'soft' : 'ghost' }}` },
                { command: 'set', target: `#${id}.tone`, value: `{{ ${e('sidePanel')} == '${name}' ? 'accent' : 'neutral' }}` }
            ])
        ]),
        runs: 'browser'
    }
};
/**
 * The inspector's sections (docs/design/editor-all-stateui.md, 4c): each a compute of propertyInspector's functions
 * from the selected part's nodeInfo and nodeScope and the section's intent, to its view and its write; and a rule that
 * lets go of each section's intent when the part is read anew (selected, or written)
 */
/** Where each section's compute writes what the section shows: an output of its function to a node's own property */
const SECTION_OUTPUTS = {
    name: {
        values: e('nameValues'),
        notUsed: '#nameUsed.hidden',
        places: '#namePlaces.items',
        notFixed: '#nameFixedNote.hidden',
        fixed: '#nameInline.disabled'
    },
    data: {
        hidden: '#dataPart.hidden',
        noneHidden: '#dataNone.hidden',
        showsOptions: '#dataShows.options',
        showsValue: '#dataShows.value',
        rowsHidden: '#dataRows.hidden',
        rowPartsHidden: '#dataRowParts.hidden',
        rowShowsHidden: '#dataRowShows.hidden',
        rowOptions: '#dataRowShows.options',
        rowValue: '#dataRowShows.value',
        misfitHidden: '#dataRowMisfit.hidden',
        misfitValues: '#dataRowMisfit.values',
        rowEditHidden: '#dataRowEdit.hidden',
        columnsHidden: '#dataColumns.hidden',
        columns: '#dataFirstColumns.items',
        moreColumns: '#dataMoreColumns.items',
        moreHidden: '#dataMore.hidden',
        moreValues: '#dataMore.values'
    },
    layout: {
        layoutHidden: '#layoutGroup.hidden',
        typeOptions: '#layoutType.options',
        typeValue: '#layoutType.value',
        settings: '#layoutSettings.items',
        placeHidden: '#placeGroup.hidden',
        places: '#placeFields.items'
    },
    events: {
        eventsHidden: '#eventLines.hidden',
        lines: '#eventLines.items',
        moreHidden: '#eventsMore.hidden',
        moreOptions: '#eventsMore.options',
        saveHidden: '#savePart.hidden',
        noDataHidden: '#saveNoData.hidden',
        intoHidden: '#saveInto.hidden',
        intoOptions: '#saveInto.options',
        intoValue: '#saveInto.value',
        formHidden: '#saveForm.hidden',
        formChecked: '#saveForm.checked',
        sources: '#saveSources.items',
        guard: '#saveGuardNote._text',
        guardHidden: '#saveGuardNote.hidden',
        clearChecked: '#saveClear.checked',
        thenOptions: '#saveThen.options',
        thenValue: '#saveThen.value',
        names: '#saveNames.items',
        applyDisabled: '#saveApply.disabled'
    },
    properties: {
        ...Object.fromEntries(PROPERTIES_VIEW.map((name) => [name, e(`propertiesView.${name}`)])),
        linksHidden: '#showDataPart.hidden',
        links: '#showDataLinks.items',
        linkOptions: '#showDataIn.options',
        linkChosen: '#showDataIn.value'
    }
};
/** What a section's compute reads besides the part and the intent: the words its composition gives it */
const SECTION_INPUTS = {
    name: {},
    data: { nothing: '#dataNothing._text' },
    layout: { notSet: '#layoutNotSet._text' },
    events: { held: e('eventsHeld'), ...Object.fromEntries(EVENTS_WORDS.map((word) => [word, `#evW_${word}._text`])) },
    properties: { held: e('propertiesHeld'), languages: e('propertiesLanguages'), typed: e('propertiesTyped'), ...Object.fromEntries(PROPERTIES_WORDS.map((word) => [word, `#prW_${word}._text`])) }
};
const INSPECT_LOGIC = {
    ...Object.fromEntries(Object.entries(SECTION_OUTPUTS).map(([section, outputs]) => [`computes.${section}Section`, {
        inputs: { info: e('nodeInfo'), scope: e('nodeScope'), intent: e(`${section}Intent`), ...SECTION_INPUTS[section] },
        run: `$.components.propertyInspector.functions.${section}Section`,
        outputs: { ...outputs, write: e(`${section}Write`) },
        runs: 'browser'
    }])),
    // Another part read (or this one again, after a write) closes the name field
    // and lets go of an intent no write was made of
    'rules.nodeRead': { when: { path: e('nodeInfo') }, do: [...Object.keys(SECTION_OUTPUTS).map((section) => setTo(section + 'Intent', null)), setTo('makeOpen', false)], runs: 'browser' }
};
/**
 * Make component's logic (docs/design/make-component.md): its compute hides it for a root and makes the request of the
 * name asked for, which its effect sends at the revision the editor holds; the answer moves that on. The form opens and
 * closes with makeOpen; a request out lets go of the name asked for, an answer closes the form and a refusal is said
 */
const MAKE_WRITE = e('makeWrite');
const MAKE_LOGIC = {
    'computes.componentMake': {
        inputs: { app: e('themesApp'), info: e('nodeInfo'), go: e('makeGo') },
        run: '$.components.propertyInspector.functions.componentMake',
        outputs: { hidden: '#makePart.hidden', request: `${MAKE_WRITE}.request` },
        runs: 'browser'
    },
    'effects.componentMake': {
        request: `${MAKE_WRITE}.request`,
        method: 'POST',
        route: '/edit/{app}/components',
        status: `${MAKE_WRITE}.status`,
        value: `${MAKE_WRITE}.value`,
        error: `${MAKE_WRITE}.error`,
        revision: { at: '$.data.writes.heldRevision', from: 'revision' }
    },
    'rules.makeOpen': {
        when: { path: e('makeOpen') },
        do: [
            { command: 'set', target: '#makeForm.hidden', value: `{{ ${e('makeOpen')} != true }}` },
            { command: 'set', target: '#makeOpenButton.hidden', value: `{{ ${e('makeOpen')} }}` },
            { command: 'set', target: '#makeRefused.hidden', value: true }
        ],
        runs: 'browser'
    },
    'rules.makeWritten': {
        when: { path: `${MAKE_WRITE}.status.state` },
        do: [
            { command: 'set', target: '#makeRefused.hidden', value: `{{ ${MAKE_WRITE}.status.state != 'error' }}` },
            { command: 'set', target: e('makeGo'), value: `{{ ${MAKE_WRITE}.status.state == 'loading' ? ${e('makeGo')} : '' }}` },
            { command: 'set', target: e('makeOpen'), value: `{{ ${MAKE_WRITE}.status.state == 'ready' ? false : ${e('makeOpen')} }}` }
        ],
        runs: 'browser'
    }
};
/**
 * The words of the sheets' functions (stateui-components' `SHEET_WORDS`), by the page's word: the key with `_` for each
 * `.`, each a hidden text of the editor (`sheetsWords`)
 */
const SHEET_WORDS = Object.fromEntries([
    'share.use', 'share.view', 'share.remix', 'share.openedOne', 'share.opened', 'share.revokedLine', 'share.made', 'share.orgOpened', 'share.orgClosed',
    'share.revokeConfirm', 'share.revokedDone', 'share.loadFailed', 'branch.shared', 'branch.revoked', 'branch.revokeConfirm', 'branch.loadFailed',
    'mounts.someone', 'mounts.write', 'mounts.read', 'mounts.from', 'mounts.ended', 'mounts.definition', 'mounts.defaults', 'mounts.settings', 'mounts.own',
    'mounts.definitionNote', 'mounts.defaultsNote', 'mounts.settingsNote', 'mounts.ownNote', 'mounts.added', 'mounts.removed', 'mounts.moved', 'mounts.loadFailed',
    'share.copied', 'feedback.empty', 'feedback.sending', 'feedback.thanks', 'feedback.failed', 'chat.requestRefused',
    'connectionsPanel.askText', 'connectionsPanel.off', 'connectionsPanel.none', 'sharedPanel.askText', 'sharedPanel.none', 'sharedPanel.by'
].filter((key) => EDITOR_TEXTS[key] !== undefined).map((key) => [key.replace(/[.-]/g, '_'), key]));
const setAt = (target, value) => ({ command: 'set', target, value });
const NOW = '{{ nowMs() }}';
/** A press of a sheet, which a rule of SHEETS_LOGIC acts on */
const sheetPress = (name) => setAt(e('sheetsPress'), name);
/** What a row's press acts on (its id, its link, what it asks the agent), kept before the press */
const sheetRow = (value) => setAt(e('sheetsRow'), value);
/** The routes each press writes to, by the request effect's name (stateui-components' `SHEET_WRITES`) */
const SHEET_ROUTES = {
    shareMake: '/edit/{app}/share',
    orgOpen: '/edit/{app}/share/org',
    linkRevoke: '/edit/{app}/share/{id}/revoke',
    branchShare: '/edit/{app}/branches',
    branchRevoke: '/edit/{app}/branches/{id}/revoke',
    mountAdd: '/edit/{app}/mounts',
    mountRemove: '/edit/{app}/mounts/{id}/remove',
    mountOrder: '/edit/{app}/mounts/order',
    feedback: '/edit/{app}/feedback'
};
/** The routes the sheets read */
const SHEET_READS = {
    shareRead: '/edit/{app}/share',
    branchesRead: '/edit/{app}/branches',
    mountsRead: '/edit/{app}/mounts',
    connectionsRead: '/edit/{app}/connections',
    sharedRead: '/edit/{app}/shared-data'
};
/** The presses a sheet acts on: each snapshots what the sheets hold into `sheetsAct` as `do` (manage opens the page that manages a panel's list) */
const SHEET_PRESSES = {
    shareMake: 'shareMake', orgOpen: 'orgOpen', teamDefaults: 'teamDefaults', linkCopy: 'linkCopy', linkRevoke: 'linkRevoke', branchShare: 'branchShare',
    branchRevoke: 'branchRevoke', mountAdd: 'mountAdd', mountRemove: 'mountRemove', mountUp: 'mountUp', mountDown: 'mountDown', feedback: 'feedback', ask: 'ask',
    connectionsManage: 'manage', sharedManage: 'manage'
};
const ROW_OF = { connectionsManage: `{{ ${e('connectionsManageUrl')} }}`, sharedManage: `{{ ${e('sharedManageUrl')} }}` };
/** The Blocks' cards drawn, and when: once the icons they name that the core set lacks are the runtime's */
const BLOCKS_DRAWN = [setAt('$.data.components', null), setAt('$.data.components', `{{ ${e('blocksRows')} }}`)];
const ICONS_ANSWERED = `${e('iconsWrite')}.status.state == 'ready' || ${e('iconsWrite')}.status.state == 'error'`;
const ICONS_HELD = `empty(${e('blocksIcons')}) || ${ICONS_ANSWERED}`;
const holder = (name) => ({ request: `${e(name)}.request`, status: `${e(name)}.status`, value: `${e(name)}.value`, error: `${e(name)}.error` });
const readNow = (name) => setAt(`${e(name)}.request`, { app: `{{ ${e('appId')} }}`, at: NOW });
const ASKED = e('sheetsAsked');
/**
 * What an effect of the sheets answered, as `sheetsAnswered`. Only feedback says anything while it loads; another's
 * loading would come in the chain of the answer before it (a write answered reads its list again at once) and take its
 * place before `sheetSaid` reads it
 */
const answeredRules = (name) => Object.fromEntries((name === 'feedbackWrite' ? ['loading', 'ready', 'error'] : ['ready', 'error']).map((state) => [
    `rules.${name}_${state}`,
    {
        when: { path: `${e(name)}.status.state`, is: state },
        do: [setAt(e('sheetsAnswered'), { name: name.replace(/Write$/, ''), state, error: `{{ ${e(name)}.error }}`, request: `{{ ${e(name)}.request }}`, at: NOW })],
        runs: 'browser'
    }
]));
/** What a write answered does next */
const afterReady = (name, commands) => ({ [`rules.${name}_after`]: { when: { path: `${e(name)}.status.state`, is: 'ready' }, do: commands, runs: 'browser' } });
/** A line said on its sheet: the answer's (`sheetSaid`) or the press's own (`sheetAct`'s note) */
const sayRules = (from) => Object.fromEntries([['share', 'shareStatus'], ['mounts', 'mountsStatus'], ['feedback', 'feedbackStatus']].map(([sheet, field]) => [
    `rules.${from}_${sheet}`,
    { when: { path: `${ASKED}.${from}.at`, if: `${ASKED}.${from}.sheet == '${sheet}'` }, do: [setAt(e(field), `{{ ${ASKED}.${from}.text }}`)], runs: 'browser' }
]));
/** A sheet shown: its pane, and with it its line emptied and its lists read */
const shownRules = (flag, pane, field, reads) => ({
    [`rules.${flag}`]: { when: { path: e(flag) }, do: [setAt(`#${pane}.hidden`, `{{ ${e(flag)} }}`)], runs: 'browser' },
    [`rules.${flag}_read`]: { when: { path: e(flag), if: `${e(flag)} == false` }, do: [setAt(e(field), ''), ...reads.map(readNow)], runs: 'browser' }
});
/**
 * The editor's sheets as its own logic (docs/design/editor-all-stateui.md, 6b): Share (its links, the org's switches,
 * the branches shared with people of the org), Mounts and feedback, and the Connections and Shared data panels. A sheet
 * shown reads its routes; a panel beside the rail read when it opens. What each route answered is drawn by the sheets'
 * functions (`shareRows`, `branchRows`, `mountRows`, `askRows`). A press snapshots what the sheets hold into `sheetsAct`,
 * and `sheetAct` makes the request of its route, the question a revoke asks first, where the editor goes (`shellGo`,
 * which the shell carries out: copy, open, leave, ask the agent) or a line. Once answered, `sheetSaid` says the line,
 * and a change of the links reads them again, of the branches or mounts shows the list the route answered with
 */
const SHEETS_LOGIC = {
    'computes.sheetsWords': { inputs: Object.fromEntries(Object.keys(SHEET_WORDS).map((word) => [word, `#shW_${word}._text`])), run: fn('sideWords'), outputs: { words: e('sheetsWords') }, runs: 'browser' },
    ...shownRules('shareHidden', 'sharePane', 'shareStatus', ['shareRead', 'branchesRead']),
    ...shownRules('mountsHidden', 'mountsPane', 'mountsStatus', ['mountsRead']),
    ...shownRules('feedbackHidden', 'feedbackPane', 'feedbackStatus', []),
    // A panel beside the rail opened reads its list
    ...Object.fromEntries([['connections', 'connectionsRead'], ['shared', 'sharedRead']].map(([panel, read]) => [
        `rules.${panel}Panel_read`,
        { when: { path: e('sidePanel'), is: panel }, do: [readNow(read)], runs: 'browser' }
    ])),
    ...Object.fromEntries(Object.entries(SHEET_READS).map(([name, route]) => [`effects.${name}`, { ...holder(name), method: 'GET', route }])),
    ...Object.fromEntries(Object.entries(SHEET_ROUTES).map(([name, route]) => [`effects.${name}Write`, { ...holder(`${name}Write`), method: 'POST', route }])),
    // The switch shows the mode the page runs, and a pick of the other mode leaves for it. A field raises a change
    // when the page sets its value too, so only a pick that differs from the mode is pressed
    'rules.teamDefaults_shown': { when: { path: e('teamDefaults') }, onLoad: true, do: [setAt(e('teamDefaultsPick'), `{{ ${e('teamDefaults')} }}`)], runs: 'browser' },
    'rules.teamDefaults_picked': { when: { path: e('teamDefaultsPick'), if: `${e('teamDefaultsPick')} != ${e('teamDefaults')}` }, do: [sheetPress('teamDefaults')], runs: 'browser' },
    'computes.shareRows': { inputs: { read: `${e('shareRead')}.value`, words: e('sheetsWords') }, run: fn('shareRows'), outputs: { links: '$.data.links', notInOrg: e('notInOrg'), orgOpen: e('orgOpen') }, runs: 'browser' },
    'rules.branchesRead_shown': { when: { path: `${e('branchesRead')}.status.state`, is: 'ready' }, do: [setAt(e('branchesShown'), `{{ ${e('branchesRead')}.value }}`)], runs: 'browser' },
    'computes.branchRows': {
        inputs: { read: e('branchesShown'), words: e('sheetsWords') },
        run: fn('branchRows'),
        outputs: { branches: '$.data.branches', people: e('branchPeople'), first: e('branchFirst'), noPeople: e('noBranchPeople'), hasPeople: e('hasBranchPeople') },
        runs: 'browser'
    },
    // The first person of the org is chosen while none is
    'rules.branchFirst': { when: { path: e('branchFirst') }, do: [setAt(e('branchPerson'), `{{ ${e('branchPerson')} != '' ? ${e('branchPerson')} : ${e('branchFirst')} }}`)], runs: 'browser' },
    'rules.mountsRead_shown': { when: { path: `${e('mountsRead')}.status.state`, is: 'ready' }, do: [setAt(e('mountsShown'), `{{ ${e('mountsRead')}.value }}`)], runs: 'browser' },
    'computes.mountRows': { inputs: { read: e('mountsShown'), words: e('sheetsWords') }, run: fn('mountRows'), outputs: { layers: '$.data.mounts', mountable: '$.data.mountable', order: e('mountOrder') }, runs: 'browser' },
    'computes.connectionRows': {
        inputs: { read: `${e('connectionsRead')}.value`, words: e('sheetsWords') },
        run: fn('askRows'),
        outputs: { rows: '$.data.connections', status: e('connectionsStatus'), noStatus: e('noConnectionsStatus'), manage: e('connectionsManageUrl'), cannotManage: e('cannotManage') },
        runs: 'browser'
    },
    'computes.sharedRows': {
        inputs: { read: `${e('sharedRead')}.value`, words: e('sheetsWords') },
        run: fn('askRows'),
        outputs: { rows: '$.data.shared', status: e('sharedStatus'), noStatus: e('noSharedStatus'), manage: e('sharedManageUrl'), cannotManage: e('cannotManageData') },
        runs: 'browser'
    },
    // A press: what the sheets hold now, for sheetAct
    ...Object.fromEntries(Object.entries(SHEET_PRESSES).map(([press, act]) => [
        `rules.sheet_${press}`,
        {
            when: { path: e('sheetsPress'), is: press },
            do: [
                setAt(e('sheetsAct'), {
                    do: act,
                    app: `{{ ${e('appId')} }}`,
                    row: ROW_OF[press] ?? `{{ ${e('sheetsRow')} }}`,
                    right: `{{ ${e('shareRight')} }}`,
                    open: `{{ ${e('orgOpen')} }}`,
                    on: `{{ ${e('teamDefaultsPick')} }}`,
                    person: `{{ ${e('branchPerson')} }}`,
                    path: `{{ ${e('branchPath')} }}`,
                    branchRight: `{{ ${e('branchRight')} }}`,
                    kind: `{{ ${e('feedbackKind')} }}`,
                    text: `{{ ${e('feedbackText')} }}`,
                    size: `{{ ${e('size')} }}`,
                    frame: `{{ ${e('frame')} }}`,
                    language: `{{ ${e('lookLanguage')} }}`,
                    order: `{{ ${e('mountOrder')} }}`,
                    at: NOW
                }),
                setAt(e('sheetsPress'), '')
            ],
            runs: 'browser'
        }
    ])),
    'rules.sheet_confirm': { when: { path: e('sheetsPress'), is: 'confirm' }, do: [setAt(e('sheetsConfirmed'), `{{ ${e('sheetsAct')}.at }}`), setAt('#shConfirm.open', false), setAt(e('sheetsPress'), '')], runs: 'browser' },
    'computes.sheetAct': {
        inputs: { act: e('sheetsAct'), confirmed: e('sheetsConfirmed'), words: e('sheetsWords') },
        run: fn('sheetAct'),
        outputs: { ...Object.fromEntries(Object.keys(SHEET_ROUTES).map((name) => [name, `${e(`${name}Write`)}.request`])), ask: `${ASKED}.ask`, go: e('shellGo'), note: `${ASKED}.note` },
        runs: 'browser'
    },
    'rules.sheetQuestion': { when: { path: `${ASKED}.ask`, if: `${ASKED}.ask != null` }, do: [setAt(e('sheetsQuestion'), `{{ ${ASKED}.ask.question }}`), setAt('#shConfirm.open', true)], runs: 'browser' },
    ...Object.assign({}, ...[...Object.keys(SHEET_ROUTES).map((name) => `${name}Write`), 'shareRead', 'branchesRead', 'mountsRead'].map(answeredRules)),
    'computes.sheetSaid': { inputs: { answered: e('sheetsAnswered'), words: e('sheetsWords') }, run: fn('sheetSaid'), outputs: { said: `${ASKED}.said` }, runs: 'browser' },
    ...sayRules('said'),
    ...sayRules('note'),
    // Once answered: the links read again, the branches and mounts the route answered with shown, the feedback sent emptied;
    // a refused switch reads the share again, so it shows what holds
    ...afterReady('shareMakeWrite', [readNow('shareRead')]),
    ...afterReady('linkRevokeWrite', [readNow('shareRead')]),
    'rules.orgOpenWrite_refused': { when: { path: `${e('orgOpenWrite')}.status.state`, is: 'error' }, do: [readNow('shareRead')], runs: 'browser' },
    ...afterReady('branchShareWrite', [setAt(e('branchesShown'), `{{ ${e('branchShareWrite')}.value }}`)]),
    ...afterReady('branchRevokeWrite', [setAt(e('branchesShown'), `{{ ${e('branchRevokeWrite')}.value }}`)]),
    ...Object.assign({}, ...['mountAddWrite', 'mountRemoveWrite', 'mountOrderWrite'].map((name) => afterReady(name, [setAt(e('mountsShown'), `{{ ${e(name)}.value }}`)]))),
    ...afterReady('feedbackWrite', [setAt(e('feedbackText'), '')])
};
/**
 * The words of the chat's functions (stateui-components' `CHAT_WORDS`), by the page's word: the key with `_` for each
 * `.`, each a hidden text of the editor (`chatWords`)
 */
const CODE_WORDS = Object.fromEntries([
    'code.kind.screen', 'code.kind.app', 'code.kind.appLogic', 'code.kind.module', 'code.kind.theme', 'code.kind.model', 'code.loadFailed', 'code.readonly',
    'code.changedElsewhere', 'code.notJson', 'code.notObject', 'code.saving', 'code.saved', 'code.unchanged', 'code.unreachable', 'code.refused', 'code.refusedOne'
].map((key) => [key.replace(/[.-]/g, '_'), key]));
/** A Code mode event, stamped so that the same one twice is two */
const codeEvent = (fields) => setAt(e('codeEvent'), { ...fields, at: NOW });
const CODE_HELD = e('codeHeld');
const SELECTED = `{{ ${e('nodeInfo')}.path ?? '' }}`;
/**
 * Code mode as the editor's logic (docs/design/editor-all-stateui.md, 6g). Each thing a person does in the pane, and each
 * answer of the view route, is an event (`codeEvent`) that `codeStep` folds into what the pane holds (`codeHeld`): the
 * parts listed, a draft per part read this visit, the part read or written now. `codeShown` draws it, and makes the
 * requests of the view route the list, read and write effects send. Entering (the board's Code switch, which writes
 * `codeMode`) opens the part the view was about; leaving selects the node at the cursor (goTo). A write's revision is
 * the editor's (heldRevision), and the app's revision moving reads a part of the app shown here again
 */
const CODE_LOGIC = {
    'computes.codeWords': { inputs: Object.fromEntries(Object.keys(CODE_WORDS).map((word) => [word, `#cdW_${word}._text`])), run: fn('sideWords'), outputs: { words: e('codeWords') }, runs: 'browser' },
    'computes.codeStep': { inputs: { held: CODE_HELD, event: e('codeEvent'), words: e('codeWords') }, run: fn('codeStep'), outputs: { next: e('codeNext') }, runs: 'browser' },
    'rules.codeNext': { when: { path: e('codeNext') }, do: [setAt(CODE_HELD, `{{ ${e('codeNext')} }}`)], runs: 'browser' },
    'computes.codeShown': {
        inputs: { held: CODE_HELD, app: e('appId'), words: e('codeWords') },
        run: fn('codeShown'),
        outputs: {
            parts: e('codeParts'), part: e('codePart'), shown: e('codeShown'), text: e('codeText'), path: e('codePath'), readonly: e('codeReadonly'), problems: e('codeProblems'),
            status: e('codeStatus'), noStatus: e('noCodeStatus'), list: `${e('codeList')}.request`, read: `${e('codeRead')}.request`, write: `${e('codeWrite')}.request`,
            revision: e('codeRevision'), inspect: e('codeInspect')
        },
        runs: 'browser'
    },
    // Entering and leaving: the pane shown over the board, what the view was about, the editor focused
    'rules.code_enter': {
        when: { path: e('codeMode'), is: 'code' },
        do: [
            { command: 'set', target: '#codePane.hidden', value: false },
            codeEvent({ kind: 'enter', view: `{{ ${e('view')} }}`, theme: `{{ ${e('themeChosen')} }}`, selected: SELECTED, screen: `{{ ${e('screenAt')} }}` }),
            { command: 'node-command', target: '#codeEditor', name: 'focus' }
        ],
        runs: 'browser'
    },
    'rules.code_leave': { when: { path: e('codeMode'), is: 'preview' }, do: [{ command: 'set', target: '#codePane.hidden', value: true }, codeEvent({ kind: 'leave', selected: SELECTED })], runs: 'browser' },
    // What a person does in the pane: the controls write their fields, the head's buttons a press
    'rules.code_part': { when: { path: e('codePart') }, do: [codeEvent({ kind: 'part', value: `{{ ${e('codePart')} }}` })], runs: 'browser' },
    'rules.code_shown': { when: { path: e('codeShown') }, do: [codeEvent({ kind: 'shown', value: `{{ ${e('codeShown')} }}` })], runs: 'browser' },
    'rules.code_input': { when: { path: e('codeText') }, do: [codeEvent({ kind: 'input', value: `{{ ${e('codeText')} }}` })], runs: 'browser' },
    'rules.code_cursor': { when: { path: e('codePath') }, do: [codeEvent({ kind: 'cursor', value: `{{ ${e('codePath')} }}` })], runs: 'browser' },
    'rules.code_format': { when: { path: e('codePress'), is: 'format' }, do: [{ command: 'node-command', target: '#codeEditor', name: 'format' }, setAt(e('codePress'), '')], runs: 'browser' },
    ...Object.fromEntries(['reload', 'save'].map((what) => [`rules.code_${what}`, { when: { path: e('codePress'), is: what }, do: [codeEvent({ kind: what }), setAt(e('codePress'), '')], runs: 'browser' }])),
    // The view route: the parts, one part, a part written
    // The parts listed and a part's code are read in the page, from the live app's document and the app's source (6x)
    'computes.codeAnswers': {
        inputs: { live: e('inspectLive'), source: `${SOURCE_READ}.value`, list: `${e('codeList')}.request`, read: `${e('codeRead')}.request` },
        run: fn('codeAnswers'),
        outputs: { listed: e('codeListed'), part: e('codeAnswered') },
        runs: 'browser'
    },
    'effects.codeWrite': { ...holder('codeWrite'), method: 'POST', route: '/edit/{app}/views/code' },
    'rules.codeListed': { when: { path: e('codeListed'), if: `${e('codeListed')} != null` }, do: [codeEvent({ kind: 'listed', seq: `{{ ${e('codeListed')}.at }}`, parts: `{{ ${e('codeListed')}.parts }}` })], runs: 'browser' },
    'rules.codeAnswered': {
        when: { path: e('codeAnswered'), if: `${e('codeAnswered')} != null` },
        do: [codeEvent({ kind: 'read', seq: `{{ ${e('codeAnswered')}.at }}`, answer: `{{ ${e('codeAnswered')}.answer ?? null }}`, failed: `{{ ${e('codeAnswered')}.failed ?? null }}` })],
        runs: 'browser'
    },
    // A part written reads the source again, so the part is read as it is now
    'rules.codeWrite_ready': { when: { path: `${e('codeWrite')}.status.state`, is: 'ready' }, do: [codeEvent({ kind: 'saved', seq: `{{ ${CODE_HELD}.writing.seq }}`, answer: `{{ ${e('codeWrite')}.value }}` }), ...SOURCE_ASK], runs: 'browser' },
    'rules.codeWrite_error': {
        when: { path: `${e('codeWrite')}.status.state`, is: 'error' },
        do: [codeEvent({ kind: 'refused', seq: `{{ ${CODE_HELD}.writing.seq }}`, status: `{{ ${e('codeWrite')}.error.status }}`, value: `{{ ${e('codeWrite')}.error.value }}`, reason: `{{ ${e('codeWrite')}.error.reason }}` })],
        runs: 'browser'
    },
    // The app's revision: a write here moves the editor's, and the editor's moving reads the app's parts again
    'rules.code_revised': { when: { path: e('codeRevision'), if: `${e('codeRevision')} > ${e('heldRevision')}` }, do: [setAt(e('heldRevision'), `{{ ${e('codeRevision')} }}`)], runs: 'browser' },
    'rules.code_revision': { when: { path: e('heldRevision') }, do: [codeEvent({ kind: 'revision', revision: `{{ ${e('heldRevision')} }}` })], runs: 'browser' },
    // Leaving selects the node at the cursor
    'rules.code_inspect': { when: { path: e('codeInspect'), if: `${e('codeInspect')}.path != ''` }, do: [setAt(e('goTo'), `{{ ${e('codeInspect')}.path }}`)], runs: 'browser' }
};
const CHAT_WORDS = Object.fromEntries([
    'editor.you', 'editor.agent', 'chat.oneStep', 'chat.steps', 'chat.done', 'chat.working', 'chat.stopped', 'chat.limit', 'chat.refused', 'chat.failed',
    'chat.budget', 'chat.spentByHand', 'chat.budgetLine', 'chat.continueRequest', 'chat.requestRefused', 'chat.disconnected', 'shell.idea1', 'shell.idea2', 'shell.idea3'
].map((key) => [key.replace(/[.-]/g, '_'), key]));
const word = (key) => `${e('chatWords')}.${key.replace(/[.-]/g, '_')}`;
/** A press of the chat that sends a fixed request: Continue, and the blank app's ideas */
const CHAT_ASKS = { continue: 'chat.continueRequest', idea1: 'shell.idea1', idea2: 'shell.idea2', idea3: 'shell.idea3' };
const TURNS = e('turnsWrite');
const EVENTS = e('agentEvents');
/** True once the agent's events stream ended, or could not be opened */
const LOST = `${EVENTS}.status.state == 'ready' || ${EVENTS}.status.state == 'error'`;
/**
 * The editor's chat as its own logic (docs/design/editor-all-stateui.md, 6c and 6l). A streaming read of the agent's
 * events (`agentEvents`), opened with the app and again 3 seconds after it ends, keeps the events it heard, numbered and
 * timed; `chatFold` folds them into the conversation (`chatHeld`), and `chatShown` draws it:
 * the messages, the agent's calls, whether a turn runs, Continue, what the agent notes and the chat bar's line. A request
 * typed and sent, Continue, an idea of the blank app, or a row of a panel beside the rail asking the agent, is
 * `chatSent`: what the editor holds then (the view, its layers, the language translated into, the model, what the
 * request is about) is kept with it, and `chatSend` makes the request of the agent's route. The chips of what the next
 * request is about are `chatFocus`; the person's agent use is read when the editor opens, after a turn and after a
 * refused request
 */
const CHAT_LOGIC = {
    'computes.chatWords': { inputs: Object.fromEntries(Object.keys(CHAT_WORDS).map((each) => [each, `#chW_${each}._text`])), run: fn('sideWords'), outputs: { words: e('chatWords') }, runs: 'browser' },
    // The agent's events: the stream opens with the conversation so far, which chatFold folds in afresh
    'effects.agentEvents': { ...holder('agentEvents'), route: '/edit/{app}/events', stream: true },
    'rules.agentEvents_open': { when: { path: e('appId') }, do: [readNow('agentEvents')], runs: 'browser' },
    'rules.agentEvents_lost': { when: { path: `${EVENTS}.status.state`, if: LOST }, do: [setAt(e('chatSaid'), `{{ ${word('chat.disconnected')} }}`)], runs: 'browser' },
    'rules.agentEvents_again': { when: { path: `${EVENTS}.status.state`, debounce: 3000, if: LOST }, do: [readNow('agentEvents')], runs: 'browser' },
    'rules.agentEvents_back': {
        when: { path: `${EVENTS}.value`, if: `${e('chatSaid')} == ${word('chat.disconnected')}` },
        do: [setAt(e('chatSaid'), '')],
        runs: 'browser'
    },
    'computes.chatFold': { inputs: { held: e('chatHeld'), inbox: `${EVENTS}.value` }, run: fn('chatFold'), outputs: { next: e('chatNext') }, runs: 'browser' },
    'rules.chatNext': { when: { path: e('chatNext') }, do: [setAt(e('chatHeld'), `{{ ${e('chatNext')} }}`)], runs: 'browser' },
    'computes.chatShown': {
        inputs: { held: e('chatHeld'), said: e('chatSaid'), words: e('chatWords') },
        run: fn('chatShown'),
        outputs: {
            messages: '$.data.messages', calls: '$.data.calls', hasMessages: e('hasMessages'), noMessages: e('noMessages'), working: e('working'), notWorking: e('notWorking'),
            noContinue: e('noContinue'), note: e('note'), status: e('status'), noStatus: e('noStatus')
        },
        runs: 'browser'
    },
    // A turn starting says no more what was said of the last request; one ending reads the agent use again
    'rules.chatStarted': { when: { path: e('working'), is: true }, do: [setAt(e('chatSaid'), '')], runs: 'browser' },
    'rules.chatEnded': { when: { path: e('working'), is: false }, do: [readNow('budgetRead')], runs: 'browser' },
    // A request sent, with what the editor holds now
    'rules.chatSent': {
        when: { path: e('chatSent'), if: `${e('chatSent')} != ''` },
        do: [
            setAt(e('chatAsk'), {
                text: `{{ ${e('chatSent')} }}`,
                app: `{{ ${e('appId')} }}`,
                view: `{{ ${e('view')} }}`,
                layers: `{{ ${e('layers')} }}`,
                translating: `{{ ${e('translating')} }}`,
                model: `{{ ${e('model')} }}`,
                models: `{{ ${e('models')} }}`,
                focus: `{{ ${e('chatFocus')} }}`,
                running: `{{ ${e('working')} }}`,
                at: NOW
            }),
            setAt(e('chatSent'), '')
        ],
        runs: 'browser'
    },
    ...Object.fromEntries(Object.entries(CHAT_ASKS).map(([press, key]) => [
        `rules.chat_${press}`,
        { when: { path: e('chatPress'), is: press }, do: [setAt(e('chatSent'), `{{ ${word(key)} }}`), setAt(e('chatPress'), '')], runs: 'browser' }
    ])),
    // A row of the Connections or Shared data panel asks the agent (sheetAct)
    'rules.chat_sheetAsk': { when: { path: e('shellGo'), if: `${e('shellGo')}.go == 'ask'` }, do: [setAt(e('chatSent'), `{{ ${e('shellGo')}.value }}`)], runs: 'browser' },
    'computes.chatSend': { inputs: { ask: e('chatAsk') }, run: fn('chatSend'), outputs: { request: `${TURNS}.request` }, runs: 'browser' },
    'effects.turnsWrite': { ...holder('turnsWrite'), method: 'POST', route: '/edit/{app}/turns' },
    // Sent: what it was about is let go of, and the app is no longer blank, so its hint goes; refused: the chat bar says why
    'rules.turnsWrite_ready': {
        when: { path: `${TURNS}.status.state`, is: 'ready' },
        do: [setAt(e('chatFocus'), []), setAt(e('blank'), false)],
        runs: 'browser'
    },
    'rules.turnsWrite_refused': {
        when: { path: `${TURNS}.status.state`, is: 'error' },
        do: [setAt(e('chatSaid'), `{{ ${TURNS}.error.value.message != null && ${TURNS}.error.value.message != '' ? ${TURNS}.error.value.message : ${word('chat.requestRefused')} }}`), readNow('budgetRead')],
        runs: 'browser'
    },
    'rules.chat_stop': { when: { path: e('chatPress'), is: 'stop' }, do: [readNow('stopWrite'), setAt(e('chatPress'), '')], runs: 'browser' },
    'effects.stopWrite': { ...holder('stopWrite'), method: 'POST', route: '/edit/{app}/stop' },
    // What the next request is about: a chip each, and the one removed let go of
    'computes.chatFocusShown': { inputs: { focus: e('chatFocus') }, run: fn('chatFocusShown'), outputs: { items: e('focusItems'), noFocus: e('noFocus') }, runs: 'browser' },
    'computes.chatFocusOut': { inputs: { focus: e('chatFocus'), out: e('chatFocusOut'), added: e('chatFocusAdd') }, run: fn('chatFocusOut'), outputs: { next: e('chatFocusNext') }, runs: 'browser' },
    'rules.chatFocusNext': { when: { path: e('chatFocusNext') }, do: [setAt(e('chatFocus'), `{{ ${e('chatFocusNext')} }}`), setAt(e('chatFocusOut'), ''), setAt(e('chatFocusAdd'), null)], runs: 'browser' },
    // The person's agent use
    'rules.budget_open': { when: { path: e('appId') }, do: [readNow('budgetRead')], runs: 'browser' },
    'effects.budgetRead': { ...holder('budgetRead'), method: 'GET', route: '/edit/{app}/budget' },
    'computes.budgetShown': {
        inputs: { read: `${e('budgetRead')}.value`, words: e('chatWords') },
        run: fn('budgetShown'),
        outputs: { line: e('budgetLine'), noBudget: e('noBudget'), chatOff: e('chatOff'), used: e('budgetUsed'), total: e('budgetTotal'), tone: e('budgetTone') },
        runs: 'browser'
    }
};
/** The words the frame's logic says, each a hidden text of the editor (`frameWords`) */
const FRAME_WORDS = {
    prefs_failed: 'prefs.failed',
    shownIn: 'shell.shownIn', backToDefault: 'shell.backToDefault',
    value: 'inspect.value', readBy: 'inspect.readBy', writtenBy: 'inspect.writtenBy', nothing: 'inspect.nothing', andMore: 'inspect.andMore',
    ...Object.fromEntries(EDITOR_VIEWS.map((view) => [`view_${view}`, `shell.view.${view}`])),
    ...Object.fromEntries(['layout', 'data', 'logic', 'boxes'].map((layer) => [`layer_${layer}`, `shell.layer.${layer}`]))
};
/** The zoom control's buttons, each a press of the frame that the page carries out on the board (`zoomGo`) */
const ZOOMS = ['zoomIn', 'zoomOut', 'zoomReset', 'zoomFit'];
const TOOLS = ['use', 'move', 'select'];
const LAYER_NAMES = ['layout', 'data', 'logic', 'boxes'];
/** The Appearance sheet's menus, by the setting each shows */
const LOOKS = { lookMode: 'mode', lookMotion: 'motion', lookLanguage: 'language' };
/** The tool the rail shows: placing shows as Select */
const TOOL_SHOWN = `(${e('toolNow')} == 'place' ? 'select' : ${e('toolNow')})`;
/** A pane shown by a field of the editor's data */
const paneRule = (flag, pane) => ({ [`rules.${flag}`]: { when: { path: e(flag) }, do: [setAt(`#${pane}.hidden`, `{{ ${e(flag)} }}`)], runs: 'browser' } });
/** The drawer closes a moment after the agent stops, unless kept open */
const drawerClose = (path) => ({ when: { path, debounce: 4000, if: `${e('working')} == false && ${e('keepOpen')} != true` }, do: [setAt(e('drawerHidden'), true)], runs: 'browser' });
/**
 * The editor's frame and choices as its own logic (docs/design/editor-all-stateui.md, 6d): the frame's sizes for its
 * device and the turn (`frameShown`), the zoom asked of the board (`zoomGo`, which the page carries out), the tools and
 * the layers the rail shows, the chat and the agent's activity opened and closed, the blank app's hint (`hintShown`), the
 * inspector opened by the Select tool and closed by the Use tool, and the Appearance sheet's menus, which show the
 * settings in use as the editor hears them and write a choice, said when it is not saved (settingsLogic.mjs)
 */
/** The editor's keys (pressed on the page while not typing, or named by an app in it): each to the field it sets */
const KEY_SETS = {
    use: ['v', 'toolNow', 'use'],
    move: ['h', 'toolNow', 'move'],
    select: ['s', 'toolNow', 'select'],
    zoomIn: ['=', 'framePress', 'zoomIn'],
    zoomOut: ['-', 'framePress', 'zoomOut'],
    zoomReset: ['0', 'framePress', 'zoomReset'],
    zoomFit: ['1', 'framePress', 'zoomFit'],
    screens: ['p', 'sidePanelAsk', 'screens'],
    connections: ['c', 'sidePanelAsk', 'connections'],
    shared: ['d', 'sidePanelAsk', 'shared']
};
const SHEET_NAMES = ['share', 'prefs', 'mounts', 'feedback'];
const keyIs = (key) => `${e('keyHeard')}.key == '${key}'`;
/**
 * Where the person is and the editor's keys as its own logic (docs/design/editor-all-stateui.md, 6e): a sheet's button
 * opens its sheet, or closes it when it shows, one sheet at a time; Prefs shown empties its line. `openShown` names what
 * is open as the address does, which the page keeps in the address and history; what the address asks to open (Back,
 * Forward, a link) opens it, the inspector kept. A key the page hears picks a tool, zooms, opens a side panel or the
 * Blocks modal; Escape closes the Blocks modal, else is passed on to the page (placing, the selection), which closes the
 * chat when nothing there took it. The Blocks modal marks its buttons, and a view other than Screens closes it and the
 * side panel
 */
/** A value kept in this browser, read: what a read's answer holds */
const keptValue = (name) => `${e(`${name}Kept`)}.value`;
/** A rule that keeps a value in this browser when one of its fields changes, once what was kept is read (or could not be) */
const keepRules = (name, fields, key, value) => Object.fromEntries(fields.map((field) => [
    `rules.${name}Keep_${field}`,
    {
        when: { path: e(field), if: `${e(`${name}Kept`)}.status.state == 'ready' || ${e(`${name}Kept`)}.status.state == 'error'` },
        do: [setAt(`${e(`${name}Keep`)}.request`, { key, value })],
        runs: 'browser'
    }
]));
const keptReady = (name) => ({ path: `${e(`${name}Kept`)}.status.state`, is: 'ready' });
/**
 * What only a window does, as the editor's logic (docs/design/editor-all-stateui.md, 6f): the logo leaves for the board
 * of apps; Open shows the running app in a new tab, on the screen the address shows; the sheets' `shellGo` copies a link
 * (the clipboard, a browser effect: Share says it is copied, or shows the link to copy by hand), opens a page of the
 * origin in a new tab or leaves for one. What the editor keeps in this browser are browser effects too (`kept`): read
 * once the app is known (`keptReads`), then each change kept
 */
const WINDOW_LOGIC = {
    'rules.appOpen': {
        when: { path: e('appOpen') },
        do: [{ command: 'navigate', target: `{{ '/apps/' + ${e('appId')} + (${e('screenAt')} != '' ? '/screens/' + ${e('screenAt')} : '') }}`, tab: true }],
        runs: 'browser'
    },
    'effects.copyLink': { ...holder('copyLink'), browser: 'clipboard', runs: 'browser' },
    'rules.shellGo_copy': { when: { path: e('shellGo'), if: `${e('shellGo')}.go == 'copy' && ${e('shellGo')}.value != ''` }, do: [setAt(`${e('copyLink')}.request`, { text: `{{ ${e('shellGo')}.value }}`, at: NOW })], runs: 'browser' },
    'rules.copyLink_ready': { when: { path: `${e('copyLink')}.status.state`, is: 'ready' }, do: [setAt(e('shareStatus'), `{{ ${e('sheetsWords')}.share_copied }}`)], runs: 'browser' },
    // The clipboard refused: the link shows, to copy by hand
    'rules.copyLink_refused': { when: { path: `${e('copyLink')}.status.state`, is: 'error' }, do: [setAt(e('shareStatus'), `{{ ${e('copyLink')}.request.text }}`)], runs: 'browser' },
    'rules.shellGo_open': { when: { path: e('shellGo'), if: `${e('shellGo')}.go == 'open' && ${e('shellGo')}.value != ''` }, do: [{ command: 'navigate', target: `{{ ${e('shellGo')}.value }}`, tab: true }], runs: 'browser' },
    'rules.shellGo_leave': { when: { path: e('shellGo'), if: `${e('shellGo')}.go == 'leave' && ${e('shellGo')}.value != ''` }, do: [{ command: 'navigate', target: `{{ ${e('shellGo')}.value }}` }], runs: 'browser' },
    'computes.keptReads': {
        inputs: { app: e('appId'), narrow: e('isNarrow') },
        run: fn('keptReads'),
        outputs: Object.fromEntries(KEPT.map((name) => [name, `${e(`${name}Kept`)}.request`])),
        runs: 'browser'
    },
    ...Object.assign({}, ...KEPT.flatMap((name) => [
        { [`effects.${name}Kept`]: { ...holder(`${name}Kept`), browser: 'kept', runs: 'browser' } },
        { [`effects.${name}Keep`]: { ...holder(`${name}Keep`), browser: 'kept', runs: 'browser' } }
    ])),
    // The frame kept for the app, else the device the window suits and its default size
    'rules.frameKept': {
        when: keptReady('frame'),
        do: [
            setAt(e('size'), `{{ ${keptValue('frame')}.size ?? (${e('isNarrow')} ? 'phone' : 'desktop') }}`),
            setAt(e('frame'), `{{ ${keptValue('frame')}.frame ?? (${e('isNarrow')} ? '390x844' : '1280x800') }}`),
            setAt(e('turned'), `{{ ${keptValue('frame')}.turned == true }}`)
        ],
        runs: 'browser'
    },
    ...keepRules('frame', ['size', 'frame', 'turned'], `{{ 'magnetic.frame.' + ${e('appId')} }}`, { size: `{{ ${e('size')} }}`, frame: `{{ ${e('frame')} }}`, turned: `{{ ${e('turned')} }}` }),
    'rules.layersKept': { when: keptReady('layers'), do: LAYER_NAMES.map((name) => setAt(`${e('layers')}.${name}`, `{{ ${keptValue('layers')}.${name} == true }}`)), runs: 'browser' },
    ...keepRules('layers', ['layers'], 'magnetic.layers', `{{ ${e('layers')} }}`),
    // The model kept while it is still offered, else the first
    'computes.modelKept': { inputs: { kept: keptValue('model'), models: e('models') }, run: fn('keptModel'), outputs: { model: e('modelKeptShown') }, runs: 'browser' },
    'rules.modelKept': { when: { path: e('modelKeptShown') }, do: [setAt(e('model'), `{{ ${e('modelKeptShown')} }}`)], runs: 'browser' },
    ...keepRules('model', ['model'], 'magnetic.model', `{{ ${e('model')} }}`),
    'rules.modeKept': { when: keptReady('mode'), do: [setAt(e('themesShownMode'), `{{ ${keptValue('mode')} ?? 'system' }}`)], runs: 'browser' },
    ...keepRules('mode', ['themesShownMode'], `{{ 'magnetic.screensMode.' + ${e('appId')} }}`, `{{ ${e('themesShownMode')} }}`)
};
/**
 * The Screens panel and the board's settings (docs/design/editor-all-stateui.md, 6h): a screen pressed in the list or a
 * button pressed is an ask of the board's page (`boardAsk`), which does it; the rename field follows the screen worked
 * on, the new name clears once it is added, and the live card's Preview and Code are the editor's Code mode. Screens in
 * a row and names below a zoom are kept in this browser
 */
const BOARD_PANEL_LOGIC = {
    'rules.screenGoTo': {
        when: { path: e('screenGoTo'), if: `${e('screenGoTo')} != ''` },
        do: [setAt(e('boardAsk'), { ask: 'go', value: `{{ ${e('screenGoTo')} }}`, at: NOW }), setAt(e('screenGoTo'), '')],
        runs: 'browser'
    },
    'rules.screenPress': {
        when: { path: e('screenPress'), if: `${e('screenPress')} != ''` },
        do: [setAt(e('boardAsk'), { ask: `{{ ${e('screenPress')} }}`, value: `{{ ${e('screenPress')} == 'add' ? ${e('screenNew')} : ${e('screenRename')} }}`, at: NOW }), setAt(e('screenPress'), '')],
        runs: 'browser'
    },
    'rules.screenNewCleared': { when: { path: e('boardClearNew') }, do: [setAt(e('screenNew'), '')], runs: 'browser' },
    'rules.screenRenameFollows': { when: { path: e('screenName') }, do: [setAt(e('screenRename'), `{{ ${e('screenName')} }}`)], runs: 'browser' },
    'rules.boardCodeAsk': {
        when: { path: e('boardCodeAsk'), if: `${e('boardCodeAsk')}.mode == 'code' || ${e('boardCodeAsk')}.mode == 'preview'` },
        do: [setAt('$.data.code.codeMode', `{{ ${e('boardCodeAsk')}.mode }}`)],
        runs: 'browser'
    },
    'rules.boardKept': {
        when: keptReady('board'),
        do: [
            setAt(e('screenColumns'), `{{ ${keptValue('board')}.columns ?? 5 }}`),
            setAt(e('screenNamesBelow'), `{{ ${keptValue('board')}.namesBelow ?? 0.4 }}`),
            setAt(e('screenNamesChosen'), `{{ ${keptValue('board')}.namesBelow != null }}`)
        ],
        runs: 'browser'
    },
    ...keepRules('board', ['screenColumns', 'screenNamesBelow'], 'magnetic.board', { columns: `{{ ${e('screenColumns')} }}`, namesBelow: `{{ ${e('screenNamesChosen')} == true ? ${e('screenNamesBelow')} : null }}` })
};
/** The words of the inspector's writes (stateui-components' `WRITE_WORDS`), each a hidden text of the inspector (`iwW_<word>`) */
const WRITE_WORDS = {
    saving: 'inspect.saving', saved: 'inspect.saved', changedElsewhere: 'views.changedElsewhere', changeRefused: 'inspect.changeRefused', refusedElsewhere: 'inspect.refused.elsewhere',
    refusedScreen: 'inspect.refused.screen', refusedParams: 'inspect.refused.params', refusedLink: 'inspect.refused.link', refusedOnLinked: 'inspect.refused.onLinked', refusedRule: 'inspect.refused.rule',
    expressionInvalid: 'inspect.expressionInvalid', translationNotSaved: 'inspect.translationNotSaved', refusedPath: 'views.locale.refused.path', refusedLinked: 'views.locale.refused.linked',
    refusedDefault: 'views.locale.refused.default', nameTaken: 'inspect.nameTaken', nameFixed: 'inspect.nameFixed', nameInUse: 'inspect.nameInUse', nameShape: 'inspect.nameShape',
    nameTooMany: 'inspect.nameTooMany', lang: 'views.locale.lang'
};
/** The sections whose writes go through the inspector's, and those that keep what they hold once a write is made */
const WRITING_SECTIONS = ['name', 'data', 'layout', 'events', 'properties'];
const HOLDING_SECTIONS = ['events', 'properties'];
const ASK = e('inspectAsk');
/** An ask of the person's, stamped, as a rule's set */
const ask = (value) => ({ command: 'set', target: ASK, value: { ...value, at: '{{ nowMs() }}' } });
/**
 * The inspector's writes (docs/design/editor-all-stateui.md, 6j): every change a person makes to the selected part is
 * an ask (`inspectAsk`): a section's write, a property or the theme a property inspector changed, Delete (the part
 * removed) and Alt+Arrow (moved before or after its sibling). `inspectStep` queues them and sends them one at a time
 * through the inspector's write effects, each with its Undo step; it reads each answer: what the inspector says, a
 * refusal in the person's words by its code, the part read again and what the fields typed dropped after a refusal.
 * `inspectShown` gives the requests and what follows a write: a part selected or let go of, a view or logic unit
 * opened (the page carries those out until 6m), a tab shown, what a section holds. Ctrl+Z and Ctrl+Shift+Z step the
 * history of the editor's writes
 */
const INSPECT_WRITES_LOGIC = {
    ...Object.fromEntries(WRITING_SECTIONS.map((section) => [`rules.${section}Write`, {
        when: { path: e(`${section}Write`), if: `${e(`${section}Write`)} != null` },
        do: [ask({ kind: 'section', section, write: `{{ ${e(`${section}Write`)} }}` }), setAt(e(`${section}Intent`), null), setAt(e(`${section}Write`), null)],
        runs: 'browser'
    }])),
    // The name field keeps what was typed as its own value, which the name it reads never changes back: once the intent
    // is let go of, in a chain of its own (the name section's compute fired in the intent's), the field shows the part's
    // name again, so a name refused is not left standing; a name written shows once the part is read again
    'rules.nameShown': {
        when: { path: e('nameIntent'), debounce: 1, if: `${e('nameIntent')} == null` },
        do: [setAt('#nameInline.value', `{{ ${e('nodeInfo')} != null && ${e('nodeInfo')}.id != null ? ${e('nodeInfo')}.id : '' }}`)],
        runs: 'browser'
    },
    'rules.propsChange': { when: { path: e('propsChange'), if: `${e('propsChange')} != null` }, do: [ask({ kind: 'property', name: `{{ ${e('propsChange')}.name }}`, value: `{{ ${e('propsChange')}.value }}` }), setAt(e('propsChange'), null)], runs: 'browser' },
    'rules.styleChange': { when: { path: e('styleChange'), if: `${e('styleChange')} != null` }, do: [ask({ kind: 'theme', theme: `{{ ${e('styleChange')}.theme }}` }), setAt(e('styleChange'), null)], runs: 'browser' },
    // A field's Link button opens the properties section's chooser on it
    'rules.propsLink': { when: { path: e('propsLink'), if: `${e('propsLink')} != null` }, do: [setAt(e('propertiesIntent'), { link: `{{ ${e('propsLink')}.name }}` }), setAt(e('propsLink'), null)], runs: 'browser' },
    'computes.inspectStep': {
        inputs: {
            held: e('writesHeld'), app: e('appId'), selected: e('inspectSelected'), info: e('nodeInfo'), live: e('inspectLive'), tab: e('tab'), ask: ASK,
            nodesStatus: '$.data.writes.inspectWrite.status', nodesError: '$.data.writes.inspectWrite.error', viewsStatus: '$.data.writes.inspectViewsWrite.status', viewsError: '$.data.writes.inspectViewsWrite.error',
            ...Object.fromEntries(Object.keys(WRITE_WORDS).map((word) => [word, `#iwW_${word}._text`]))
        },
        run: fn('inspectStep'),
        outputs: { next: e('writesNext') },
        runs: 'browser'
    },
    'rules.writesNext': { when: { path: e('writesNext') }, do: [setAt(e('writesHeld'), `{{ ${e('writesNext')} }}`)], runs: 'browser' },
    'computes.inspectShown': {
        inputs: { held: e('writesHeld'), app: e('appId') },
        run: fn('inspectShown'),
        outputs: {
            nodes: '$.data.writes.inspectWrite.request', views: '$.data.writes.inspectViewsWrite.request', said: e('writesSaid'), again: e('writesAgain'), select: e('writesSelect'),
            view: e('writesView'), unit: e('writesUnit'), tab: e('writesTab'), keep: e('writesKeep')
        },
        runs: 'browser'
    },
    'rules.writesSaid': { when: { path: e('writesSaid'), if: `${e('writesSaid')} != null` }, do: [setAt(e('inspectorStatus'), `{{ ${e('writesSaid')}.text }}`)], runs: 'browser' },
    // A write refused: the part is read again as it is, and what its fields typed is dropped
    'rules.writesAgain': { when: { path: e('writesAgain'), if: `${e('writesAgain')} > 0` }, do: [setAt(e('inspectAgain'), NOW), { command: 'node-command', target: '#props', name: 'drop' }], runs: 'browser' },
    // A part a write selects (Edit the row, a part removed) is selected in a chain of its own: the sections' computes ran in
    // the write's chain, and a unit fires once per chain, so they would draw the part selected before
    'rules.writesSelect': { when: { path: e('writesSelect'), debounce: 1, if: `${e('writesSelect')} != null` }, do: [setAt(e('inspectPath'), `{{ ${e('writesSelect')}.path }}`)], runs: 'browser' },
    'rules.writesTab': { when: { path: e('writesTab'), if: `${e('writesTab')} != null` }, do: [setAt(e('tab'), ''), setAt(e('tab'), `{{ ${e('writesTab')}.tab }}`)], runs: 'browser' },
    // What a section holds is kept in a chain of its own: the section's compute already ran in the chain of the intent
    // that made it, and a unit fires once per chain, so it reads the held state only in the next
    ...Object.fromEntries(HOLDING_SECTIONS.map((section) => [`rules.writesKeep_${section}`, {
        when: { path: e('writesKeep'), debounce: 1, if: `${e('writesKeep')} != null && ${e('writesKeep')}.section == '${section}'` },
        do: [setAt(e(`${section}Held`), `{{ ${e('writesKeep')}.held }}`)],
        runs: 'browser'
    }])),
    // The editor's keys of the writes: Undo and Redo, and the selected part removed or moved
    'rules.key_undo': { when: { path: e('keyHeard'), if: `${e('keyHeard')}.key == 'undo'` }, do: [setAt('$.data.writes.history.run', 'undo')], runs: 'browser' },
    'rules.key_redo': { when: { path: e('keyHeard'), if: `${e('keyHeard')}.key == 'redo'` }, do: [setAt('$.data.writes.history.run', 'redo')], runs: 'browser' },
    'rules.key_delete': { when: { path: e('keyHeard'), if: `${e('keyHeard')}.key == 'delete' && ${e('inspectSelected')} != ''` }, do: [ask({ kind: 'remove' })], runs: 'browser' },
    'rules.key_moveUp': { when: { path: e('keyHeard'), if: `${e('keyHeard')}.key == 'moveUp' && ${e('inspectSelected')} != ''` }, do: [ask({ kind: 'move', step: -1 })], runs: 'browser' },
    'rules.key_moveDown': { when: { path: e('keyHeard'), if: `${e('keyHeard')}.key == 'moveDown' && ${e('inspectSelected')} != ''` }, do: [ask({ kind: 'move', step: 1 })], runs: 'browser' }
};
/** The library's groups whose names are words of the page (statenet's blocks: the first part of a block's name, an asset's taxonomy root) */
const BLOCK_GROUPS = ['business', 'common', 'industry', 'personal', 'science', 'universal', 'theme', 'ui', 'diagrams', 'illustration', 'nature', 'people', 'objects', 'places', 'textures', 'scenes'];
/** The words of the Blocks and placing (stateui-components' `BLOCKS_WORDS`), each a hidden text of the modal (`bkW_<word>`) */
const BLOCKS_WORDS = {
    saving: 'inspect.saving', saved: 'inspect.saved', changedElsewhere: 'views.changedElsewhere', changeRefused: 'inspect.changeRefused', failed: 'inspect.failed', cancelled: 'inspect.cancelled',
    pick: 'inspector.pick', hint: 'blocks.hint', all: 'blocks.all', placeInto: 'inspect.placeInto', placeIntoHint: 'inspect.placeIntoHint', placeComponent: 'inspect.placeComponent',
    placeDrop: 'inspect.placeDrop', placeData: 'inspect.placeData', placeDataApp: 'inspect.placeDataApp', placeTheme: 'inspect.placeTheme', placeLogic: 'inspect.placeLogic',
    placeScreen: 'inspect.placeScreen', undoPlace: 'inspect.undoPlace', blocksFailed: 'blocks.failed', clip: 'blocks.clip', askScreen: 'blocks.askScreen', askLogic: 'blocks.askLogic',
    screenFirst: 'blocks.screenFirst', screenAfter: 'blocks.screenAfter', bound: 'blocks.bound', linked: 'blocks.linked', themed: 'blocks.themed', layoutName: 'library.layoutName',
    ...Object.fromEntries(['row', 'column', 'grid', 'adhoc'].map((type) => [`layout_${type}`, `library.layout.${type}`])),
    ...Object.fromEntries(COMPONENT_CATEGORIES.map((name) => [`cat_${name}`, `inspector.cat.${name}`])),
    ...Object.fromEntries(BLOCK_GROUPS.map((name) => [`group_${name}`, `blocks.group.${name}`]))
};
const CATALOG_READ = e('blocksCatalog');
const LAYER_READ = e('blocksLayerRead');
const PLACE_WRITE = '$.data.writes.placeWrite';
const BLOCKS_WRITE = '$.data.writes.blocksWrite';
/** A field a person's press sets, made an ask of the Blocks, stamped, and cleared */
const blocksAsk = (field, kind, cleared, name) => ({
    when: { path: e(field), if: cleared === '' ? `${e(field)} != ''` : `${e(field)} == true` },
    do: [setAt(e('blocksAsk'), { kind, ...(name && { name: `{{ ${e(field)} }}` }), at: NOW }), setAt(e(field), cleared)],
    runs: 'browser'
});
/**
 * The Blocks modal and placing (docs/design/editor-all-stateui.md, 6k). `blocksStep` folds what a person does (the
 * layer, group and words of the modal, a card pressed or dragged, a drag let go, Cancel, Escape, the tool), what the
 * board relays (a drop zone of the live card, a zone of the board, a + of the Layout layer) and the answers of the
 * catalog's and a layer's reads and of its writes. `blocksShown` draws the cards and the placing line and asks the
 * rest of the editor: the drop zones of the live card or the board, the tool, the modal, the part to select, a request
 * for the agent, and each write, sent through `placeWrite` (nodes, with its Undo step) or `blocksWrite` (a library
 * block put to use)
 */
const BLOCKS_LOGIC = {
    'computes.blocksWords': { inputs: Object.fromEntries(Object.keys(BLOCKS_WORDS).map((word) => [word, `#bkW_${word}._text`])), run: fn('sideWords'), outputs: { words: e('blocksWords') }, runs: 'browser' },
    'rules.blocksPress': blocksAsk('blocksPress', 'press', '', true),
    'rules.blocksGrab': blocksAsk('blocksGrab', 'grab', '', true),
    'rules.blocksLetGo': blocksAsk('blocksLetGo', 'dragEnd', false),
    'rules.blocksCancel': blocksAsk('blocksCancel', 'cancel', false),
    // The catalog of components is read once the app is known; the editor library, which says which parts show records, once the modal opens
    'rules.blocksCatalogAsked': { when: { path: e('appId'), if: `${e('appId')} != ''` }, do: [setAt(`${CATALOG_READ}.request`, { app: `{{ ${e('appId')} }}`, at: NOW })], runs: 'browser' },
    'effects.blocksCatalog': { ...holder('blocksCatalog'), method: 'GET', route: '/edit/{app}/components' },
    'effects.blocksLayerRead': { ...holder('blocksLayerRead'), method: 'GET', route: '/edit/{app}/views/blocks' },
    'rules.blocksLibraryAsked': {
        when: { path: e('libraryOpen'), if: `${e('libraryOpen')} == true && ${LIBRARY_READ}.status.state != 'ready' && ${LIBRARY_READ}.status.state != 'loading'` },
        do: [setAt(`${LIBRARY_READ}.request`, { at: NOW })],
        runs: 'browser'
    },
    'computes.blocksStep': {
        inputs: {
            held: e('blocksHeld'), app: e('appId'), tool: e('toolNow'), open: e('libraryOpen'), live: e('inspectLive'), screen: e('screenName'), library: `${LIBRARY_READ}.value`,
            catalog: `${CATALOG_READ}.value`, catalogStatus: `${CATALOG_READ}.status`, layerValue: `${LAYER_READ}.value`, layerStatus: `${LAYER_READ}.status`,
            layer: e('blockLayer'), group: e('blockGroup'), search: e('blocksSearch'), heard: e('keyHeard'), ask: e('blocksAsk'), relay: e('boardRelay'),
            nodesStatus: `${PLACE_WRITE}.status`, nodesValue: `${PLACE_WRITE}.value`, nodesError: `${PLACE_WRITE}.error`,
            blocksStatus: `${BLOCKS_WRITE}.status`, blocksValue: `${BLOCKS_WRITE}.value`, blocksError: `${BLOCKS_WRITE}.error`, words: e('blocksWords')
        },
        run: fn('blocksStep'),
        outputs: { next: e('blocksNext') },
        runs: 'browser'
    },
    'rules.blocksNext': { when: { path: e('blocksNext') }, do: [setAt(e('blocksHeld'), `{{ ${e('blocksNext')} }}`)], runs: 'browser' },
    'computes.blocksShown': {
        inputs: { held: e('blocksHeld'), app: e('appId'), words: e('blocksWords') },
        run: fn('blocksShown'),
        outputs: {
            rows: e('blocksRows'), icons: e('blocksIcons'), groups: e('blockGroups'), layer: e('blocksLayerShown'), group: e('blocksGroupShown'), hint: e('blockHint'), aimed: e('blockAimed'),
            placingHint: e('placingHint'), notPlacing: e('notPlacing'), busy: e('placingBusy'), dropping: e('boardDropping'), zones: e('boardBlockZones'), tool: e('blocksTool'), open: e('blocksOpen'),
            said: e('blocksSaid'), select: e('blocksSelect'), chat: e('blocksChat'), nodes: `${PLACE_WRITE}.request`, blocks: `${BLOCKS_WRITE}.request`, layerRead: `${LAYER_READ}.request`
        },
        runs: 'browser'
    },
    // The cards in the order ranked: the old ones let go first, so the grid takes the new keys in order. Cards that name
    // icons the core set lacks wait for the runtime to hold them (`iconsWrite` answered), or the icons are drawn unknown
    'rules.blocksRows': { when: { path: e('blocksRows'), if: ICONS_HELD }, do: BLOCKS_DRAWN, runs: 'browser' },
    'rules.blocksIconsHeld': { when: { path: `${e('iconsWrite')}.status`, if: ICONS_ANSWERED }, do: BLOCKS_DRAWN, runs: 'browser' },
    'rules.blocksLayer': { when: { path: e('blocksLayerShown'), if: `${e('blocksLayerShown')} != '' && ${e('blocksLayerShown')} != ${e('blockLayer')}` }, do: [setAt(e('blockLayer'), `{{ ${e('blocksLayerShown')} }}`)], runs: 'browser' },
    'rules.blocksGroup': { when: { path: e('blocksGroupShown'), if: `${e('blocksGroupShown')} != '' && ${e('blocksGroupShown')} != ${e('blockGroup')}` }, do: [setAt(e('blockGroup'), `{{ ${e('blocksGroupShown')} }}`)], runs: 'browser' },
    // The icons the Blocks' cards name that the core set lacks: the runtime's icons, which only the window writes
    'effects.iconsWrite': { ...holder('iconsWrite'), browser: 'icons', runs: 'browser' },
    'rules.blocksIcons': {
        when: { path: e('blocksIcons'), if: `empty(${e('blocksIcons')}) == false` },
        do: [setAt(`${e('iconsWrite')}.request`, { icons: `{{ ${e('blocksIcons')} }}`, at: NOW })],
        runs: 'browser'
    },
    'rules.blocksTool': { when: { path: e('blocksTool'), if: `${e('blocksTool')} != null` }, do: [setAt(e('toolNow'), `{{ ${e('blocksTool')}.value }}`)], runs: 'browser' },
    'rules.blocksOpen': { when: { path: e('blocksOpen'), if: `${e('blocksOpen')} != null` }, do: [setAt(e('libraryOpen'), `{{ ${e('blocksOpen')}.value }}`)], runs: 'browser' },
    'rules.blocksSaid': { when: { path: e('blocksSaid'), if: `${e('blocksSaid')} != null` }, do: [setAt(e('inspectorStatus'), `{{ ${e('blocksSaid')}.text }}`)], runs: 'browser' },
    'rules.blocksSelect': { when: { path: e('blocksSelect'), if: `${e('blocksSelect')} != null` }, do: [setAt(e('inspectPath'), `{{ ${e('blocksSelect')}.path }}`)], runs: 'browser' },
    'rules.blocksChat': { when: { path: e('blocksChat'), if: `${e('blocksChat')} != null` }, do: [setAt(e('chatSent'), `{{ ${e('blocksChat')}.text }}`)], runs: 'browser' }
};
/** The screen zooming in shows the running app on: the one picked on the board, else the one worked on, else the address's */
const ZOOM_PICK = `(${e('boardPick')} != '' ? ${e('boardPick')} : ${e('screenName')} != '' ? ${e('screenName')} : ${e('screenAt')})`;
/**
 * The address as the editor's logic (docs/design/editor-all-stateui.md, 6n): the page's address is an `address` browser
 * effect, read once the app is known and moved as `addressStep` asks; Back and Forward come as the app event
 * `address.moved`. `addressShown` hands out what the address opens (`openAsked`), the screen it shows (`screenAt`), the
 * board's address and the running app's query. Ctrl+Shift+= leaves for the running app on the screen picked, and
 * Ctrl+Shift+- for the board of apps
 */
const ADDRESS_LOGIC = {
    'effects.addressRead': { ...holder('addressRead'), browser: 'address', runs: 'browser' },
    'rules.addressMoved': {
        when: { path: e('addressMoved'), if: `${e('addressMoved')} != null` },
        do: [setAt(e('addressBack'), { address: `{{ ${e('addressMoved')} }}`, at: NOW }), setAt(e('addressMoved'), null)],
        runs: 'browser'
    },
    'computes.addressStep': {
        inputs: {
            held: e('addressHeld'), app: e('appId'), read: `${e('addressRead')}.value`, moved: e('addressBack'), open: e('openNow'), go: e('boardGo'),
            language: e('lookLanguage'), pageLanguage: e('pageLanguage'), board: e('boardLocale')
        },
        run: fn('addressStep'),
        outputs: { next: e('addressNext') },
        runs: 'browser'
    },
    'rules.addressNext': { when: { path: e('addressNext') }, do: [setAt(e('addressHeld'), `{{ ${e('addressNext')} }}`)], runs: 'browser' },
    'computes.addressShown': {
        inputs: { held: e('addressHeld') },
        run: fn('addressShown'),
        outputs: { request: `${e('addressRead')}.request`, asked: e('openAsked'), screen: e('screenAt'), board: e('boardAddress'), appQuery: e('appQuery') },
        runs: 'browser'
    },
    'rules.key_appZoomIn': {
        when: { path: e('keyHeard'), if: `${e('keyHeard')}.key == 'appZoomIn'` },
        do: [{ command: 'navigate', target: `{{ '/apps/' + ${e('appId')} + (${ZOOM_PICK} != '' ? '/screens/' + ${ZOOM_PICK} : '') + ${e('appQuery')} }}` }],
        runs: 'browser'
    },
    'rules.key_appZoomOut': {
        when: { path: e('keyHeard'), if: `${e('keyHeard')}.key == 'appZoomOut'` },
        do: [{ command: 'navigate', target: `{{ ${e('boardUrl')} != '' ? ${e('boardUrl')} : '/' }}` }],
        runs: 'browser'
    }
};
/** The Link chooser open on the selected part (the properties section's, INSPECT_WRITES_LOGIC) */
const LINK_OPEN = `(${e('inspectSelected')} != '' && ${e('propertiesHeld')} != null && ${e('propertiesHeld')}.linking != null && ${e('propertiesHeld')}.path == ${e('inspectSelected')})`;
/** The zoom chords the page takes from the live app (statenet's editor page, `data-host-keys`) */
export const HOST_KEYS = { in: 'mod+shift+=', out: 'mod+shift+-' };
const PLACE_LOGIC = {
    'rules.keyPress': {
        when: { path: e('keyPress'), if: `${e('keyPress')} != ''` },
        do: [setAt(e('keyHeard'), { key: `{{ ${e('keyPress')} }}`, at: '{{ nowMs() }}' }), setAt(e('keyPress'), '')],
        runs: 'browser'
    },
    'rules.keyEscape': {
        when: { path: e('keyEscape'), if: `${e('keyEscape')}.key == 'escape'` },
        do: [
            setAt(e('keyPress'), `{{ ${e('keyEscape')}.typing == true ? '' : 'escape' }}`),
            // Escape typed in the open Link chooser's From or Field, which hold the focus while it is open, closes it
            setAt(e('escapeTyped'), `{{ ${e('keyEscape')}.typing == true && ${LINK_OPEN} ? nowMs() : ${e('escapeTyped')} }}`),
            setAt(e('keyEscape'), { key: '', typing: false })
        ],
        runs: 'browser'
    },
    // The Link chooser's cancel is asked in a chain of its own: the inspector's writes step already ran in the key's chain,
    // and a unit fires once per chain, so the ask would wait for the next
    'rules.escapeTyped': { when: { path: e('escapeTyped'), debounce: 1, if: `${e('escapeTyped')} > 0` }, do: [setAt(e('propertiesIntent'), { cancel: true })], runs: 'browser' },
    // Escape the Blocks did not take lets go of one thing, in turn: a view's side panel, the Link chooser, the selection,
    // else the chat closes
    'rules.escapeAt': {
        when: { path: e('escapeAt'), if: `${e('escapeAt')} > 0` },
        do: [setAt(e('escapeStep'), {
            step: `{{ ${e('view')} != 'screens' && ${e('sideHidden')} != true ? 'side' : ${LINK_OPEN} ? 'link' : ${e('inspectSelected')} != '' ? 'select' : 'chat' }}`,
            at: NOW
        })],
        runs: 'browser'
    },
    'rules.escape_side': { when: { path: e('escapeStep'), if: `${e('escapeStep')}.step == 'side'` }, do: [setAt(e('sideHidden'), true)], runs: 'browser' },
    'rules.escape_link': { when: { path: e('escapeStep'), debounce: 1, if: `${e('escapeStep')}.step == 'link'` }, do: [setAt(e('propertiesIntent'), { cancel: true })], runs: 'browser' },
    'rules.escape_select': { when: { path: e('escapeStep'), if: `${e('escapeStep')}.step == 'select'` }, do: [setAt(e('inspectPath'), '')], runs: 'browser' },
    'rules.escape_chat': { when: { path: e('escapeStep'), if: `${e('escapeStep')}.step == 'chat'` }, do: [setAt(e('chatHidden'), true)], runs: 'browser' },
    // The live app's zoom chords, which the page takes from it (data-host-keys), are the editor's keys
    'rules.hostKey': {
        when: { path: e('hostKey'), if: `${e('hostKey')} != null` },
        do: [setAt(e('keyPress'), `{{ ${e('hostKey')}.key == '${HOST_KEYS.in}' ? 'appZoomIn' : ${e('hostKey')}.key == '${HOST_KEYS.out}' ? 'appZoomOut' : '' }}`)],
        runs: 'browser'
    },
    ...Object.fromEntries(Object.entries(KEY_SETS).map(([name, [key, field, value]]) => [`rules.key_${name}`, { when: { path: e('keyHeard'), if: keyIs(key) }, do: [setAt(e(field), value)], runs: 'browser' }])),
    'rules.key_library': { when: { path: e('keyHeard'), if: keyIs('a') }, do: [setAt(e('libraryOpen'), `{{ ${e('libraryOpen')} != true }}`)], runs: 'browser' },
    'rules.key_escape': {
        when: { path: e('keyHeard'), if: keyIs('escape') },
        do: [setAt(e('escapeAt'), `{{ ${e('libraryOpen')} == true || ${e('placingBusy')} == true ? ${e('escapeAt')} : nowMs() }}`), setAt(e('libraryOpen'), false)],
        runs: 'browser'
    },
    'rules.libraryOpen': {
        when: { path: e('libraryOpen') },
        do: [
            setAt('#libraryPane.open', `{{ ${e('libraryOpen')} }}`),
            ...['library', 'libraryTop'].flatMap((id) => [
                setAt(`#${id}.variant`, `{{ ${e('libraryOpen')} == true ? 'soft' : 'ghost' }}`),
                setAt(`#${id}.tone`, `{{ ${e('libraryOpen')} == true ? 'accent' : 'neutral' }}`)
            ])
        ],
        runs: 'browser'
    },
    'rules.appView_closes': { when: { path: e('appView'), is: true }, do: [setAt(e('libraryOpen'), false), setAt(e('sidePanel'), '')], runs: 'browser' },
    'rules.sheetAsk': {
        when: { path: e('sheetAsk'), if: `${e('sheetAsk')} != ''` },
        do: [
            ...SHEET_NAMES.map((name) => setAt(e(`${name}Hidden`), `{{ ${e('sheetAsk')} == '${name}' ? (${e(`${name}Hidden`)} == false) : true }}`)),
            setAt(e('sheetAsk'), '')
        ],
        runs: 'browser'
    },
    ...shownRules('prefsHidden', 'prefsPane', 'prefsStatus', []),
    'computes.openShown': {
        inputs: { side: e('sidePanel'), ...Object.fromEntries(SHEET_NAMES.map((name) => [name, e(`${name}Hidden`)])) },
        run: fn('openShown'),
        outputs: { open: e('openNow') },
        runs: 'browser'
    },
    'rules.openAsked': {
        when: { path: e('openAsked'), if: `${e('openAsked')}.at > 0` },
        do: [
            setAt(e('sidePanel'), `{{ ${e('openAsked')}.side != '' ? ${e('openAsked')}.side : ${e('sidePanel')} == 'inspector' ? 'inspector' : '' }}`),
            ...SHEET_NAMES.map((name) => setAt(e(`${name}Hidden`), `{{ ${e('openAsked')}.${name} != true }}`))
        ],
        runs: 'browser'
    }
};
/** Each view's page on the canvas */
const VIEW_PANES = { screens: 'boardPane', statenet: 'statenetPane', theme: 'themePane', components: 'componentsPane', logic: 'logicPane', locale: 'localePane' };
const GO = e('sideGo');
const goTo = (to, also = '') => ({ path: GO, if: `${GO}.to == '${to}' && ${GO}.at > 0${also}` });
const LOCALE_ASK = e('localeAsk');
/** A request of the live app (a `live` browser effect's), stamped */
const liveAsk = (name, value) => setAt(`${e(name)}.request`, { ...value, at: NOW });
const LIVE = e('inspectLive');
/** The node writes drawn in the live app before the server answers, and the writes that change the app */
const DRAWN_WRITES = ['inspectWrite', 'placeWrite'];
const APP_WRITES = ['inspectWrite', 'inspectViewsWrite', 'placeWrite', 'blocksWrite'];
const RELAY = e('boardRelay');
const relayIs = (kind) => ({ path: RELAY, if: `${RELAY} != null && ${RELAY}.kind == '${kind}'` });
const UNIT_ASK = e('liveUnitAsking');
/** A unit to open at the Logic view's side, by its id, from what names it */
const openUnit = (unit) => [setAt(e('view'), 'logic'), setAt(UNIT_ASK, { go: 'open', unit, at: NOW })];
/**
 * The live app as the editor's logic (docs/design/editor-all-stateui.md, 6p). The page's host says what the live app
 * shows (`message.live`: its document, drawn ahead or the server's, revision and part revision, the app's language and
 * the one shown, the screen), which the selection reads (`inspectLive`); `liveShown` gives from it the board's list of
 * screens, the revision the writes send (it only moves on), the line saying the language the board shows the app in,
 * the languages the properties section translates into, and whether the part selected is on a screen no longer shown.
 * Each ask of the live app is a `live` browser effect: the screen worked on, the language, theme and mode shown, a node
 * write drawn before the server answers (taken back when it is refused), what the Events and Data tabs follow
 * (`message.liveNode`, `message.liveData`) and a value the Events tab sets. A unit asked for by the Logic view, the
 * inspector or the X-ray opens at the side with the app's scope; an X-ray's ask points the chat at its part. A write of
 * the app has the app no longer blank and, while the editor edits itself, the editor drawn again (`editorWritten`)
 */
const LIVE_LOGIC = {
    ...Object.fromEntries(LIVE_ASKS.map((name) => [`effects.${name}`, { ...holder(name), browser: 'live', runs: 'browser' }])),
    'computes.liveShown': {
        inputs: { live: LIVE, appView: e('appView'), held: e('languagesHeld'), selected: e('inspectSelected'), language: e('pageLanguage'), words: e('frameWords') },
        run: fn('liveShown'),
        outputs: {
            revision: e('liveRevision'), list: e('boardList'), boardLocale: e('boardLocale'), noShownIn: e('noShownIn'), shownIn: e('shownIn'), backToDefault: e('backToDefault'),
            languages: e('propertiesLanguages'), letGo: e('liveLetGo')
        },
        runs: 'browser'
    },
    'rules.liveRevised': {
        when: { path: e('liveRevision'), if: `${e('liveRevision')} != null && ${e('liveRevision')} > ${e('heldRevision')}` },
        do: [setAt(e('heldRevision'), `{{ ${e('liveRevision')} }}`)],
        runs: 'browser'
    },
    // The live app goes to the screen worked on: when it changes, and with each new document, which may now hold it
    ...Object.fromEntries(['screenName', 'liveRevision'].map((field) => [`rules.liveNavigate_${field}`, {
        when: { path: e(field), if: `${e('screenName')} != '' && ${LIVE} != null && ${LIVE}.screen != ${e('screenName')}` },
        do: [liveAsk('liveNavigate', { navigate: `{{ ${e('screenName')} }}` })],
        runs: 'browser'
    }])),
    // The live app went to another screen: a part of the screen left is let go of
    'rules.liveLetGo': { when: { path: e('liveLetGo'), is: true }, do: [setAt(e('inspectPath'), '')], runs: 'browser' },
    ...Object.fromEntries(DRAWN_WRITES.flatMap((name) => [
        [`rules.${name}_drawn`, {
            when: { path: `$.data.writes.${name}.request`, if: `$.data.writes.${name}.request != null && $.data.writes.${name}.request.operations != null` },
            do: [liveAsk('liveDraw', { draw: `{{ $.data.writes.${name}.request.operations }}` })],
            runs: 'browser'
        }],
        [`rules.${name}_undrawn`, { when: { path: `$.data.writes.${name}.status.state`, is: 'error' }, do: [liveAsk('liveUndraw', { undraw: true })], runs: 'browser' }]
    ])),
    ...Object.fromEntries(APP_WRITES.map((name) => [`rules.${name}_written`, {
        when: { path: `$.data.writes.${name}.status.state`, is: 'ready' },
        do: [setAt(e('editorWritten'), NOW), setAt(e('blank'), false)],
        runs: 'browser'
    }])),
    // Undo or Redo replayed a step of the history
    'rules.historyReplayed': {
        when: { path: `${HISTORY}.replayed`, if: `${HISTORY}.replayed > 0` },
        do: [setAt(e('editorWritten'), NOW), setAt(e('blank'), false)],
        runs: 'browser'
    },
    // The editor editing itself: the page opens again on what was written, on the screen worked on
    'rules.editorAgain': {
        when: { path: e('editorWritten'), if: `${e('editorWritten')} > 0 && ${e('editorId')} != '' && ${e('appId')} == ${e('editorId')}` },
        do: [{ command: 'navigate', target: `{{ '/edit/' + ${e('appId')} + (${e('screenName')} != '' ? '/screens/' + ${e('screenName')} : '') + ${e('appQuery')} }}` }],
        runs: 'browser'
    },
    'rules.statenetWritten': { when: { path: e('statenetAgain'), if: `${e('statenetAgain')} > 0` }, do: [setAt(e('editorWritten'), NOW)], runs: 'browser' },
    'rules.componentsWritten': {
        when: { path: e('componentsWritten'), if: `${e('componentsWritten')} == 'ready' || ${e('componentsWritten')}.state == 'ready'` },
        do: [setAt(e('editorWritten'), NOW)],
        runs: 'browser'
    },
    // A turn of the agent ended: the count of turns done moved on since the editor was drawn
    'rules.turnsWritten': {
        when: { path: e('chatHeld'), if: `${e('chatHeld')} != null` },
        do: [
            setAt(e('editorWritten'), `{{ ${e('turnsSeen')} >= 0 && (${e('chatHeld')}.done ?? 0) > ${e('turnsSeen')} ? nowMs() : ${e('editorWritten')} }}`),
            setAt(e('turnsSeen'), `{{ ${e('chatHeld')}.done ?? 0 }}`)
        ],
        runs: 'browser'
    },
    // The Events tab follows the values the part's events write, the Data tab the app's data
    'computes.liveFollow': { inputs: { selected: e('inspectSelected'), info: e('nodeInfo'), tab: e('tab') }, run: fn('liveFollow'), outputs: { ask: e('liveFollowAsk') }, runs: 'browser' },
    'rules.liveFollow': {
        when: { path: e('liveFollowAsk'), if: `${e('liveFollowAsk')} != null` },
        do: [
            liveAsk('liveFollow', { follow: `{{ ${e('liveFollowAsk')}.follow }}` }),
            setAt(e('liveData'), `{{ ${e('liveFollowAsk')}.follow != null && ${e('liveFollowAsk')}.follow.data == true ? ${e('liveData')} : null }}`)
        ],
        runs: 'browser'
    },
    'computes.liveNodeShown': { inputs: { node: e('liveNode'), selected: e('inspectSelected') }, run: fn('liveNodeShown'), outputs: { state: e('liveState') }, runs: 'browser' },
    'computes.livePartData': {
        inputs: { live: LIVE, data: e('liveData'), library: `${LIBRARY_READ}.value`, selected: e('inspectSelected'), words: e('frameWords') },
        run: fn('livePartData'),
        outputs: { rows: '$.data.partData' },
        runs: 'browser'
    },
    'rules.liveSet': {
        when: { path: e('liveSetAsk'), if: `${e('liveSetAsk')} != null && ${e('inspectSelected')} != ''` },
        do: [liveAsk('liveSet', { set: { path: `{{ ${e('inspectSelected')} }}`, name: `{{ ${e('liveSetAsk')}.name }}`, value: `{{ ${e('liveSetAsk')}.value }}` } }), setAt(e('liveSetAsk'), null)],
        runs: 'browser'
    },
    // The theme and the mode the Themes panel shows the screens in, and Back to the app's own language
    'rules.liveTheme': { when: { path: e('themesShownName'), if: `${e('themesShownName')} != ''` }, do: [liveAsk('liveTheme', { view: { theme: `{{ ${e('themesShownName')} }}` } })], runs: 'browser' },
    'rules.liveMode': { when: { path: e('themesShownMode'), if: `${e('themesShownMode')} != ''` }, do: [liveAsk('liveMode', { view: { mode: `{{ ${e('themesShownMode')} }}` } })], runs: 'browser' },
    'rules.previewBack': {
        when: { path: e('previewBackPressed'), is: true },
        do: [liveAsk('liveLocale', { view: { locale: `{{ ${LIVE}.base ?? 'en' }}` } }), setAt(e('previewBackPressed'), false)],
        runs: 'browser'
    },
    // What the inspector's writes ask: a view, a unit open at the Logic view's side
    'rules.writesView': { when: { path: e('writesView'), if: `${e('writesView')} != null && ${e('writesView')}.view != null` }, do: [setAt(e('view'), `{{ ${e('writesView')}.view }}`)], runs: 'browser' },
    'rules.writesUnit': { when: { path: e('writesUnit'), if: `${e('writesUnit')} != null && ${e('writesUnit')}.unit != null` }, do: openUnit(`{{ ${e('writesUnit')}.unit }}`), runs: 'browser' },
    'rules.logicAsk': {
        when: { path: e('logicAsk'), if: `${e('logicAsk')}.go != '' && ${e('logicAsk')}.at > 0` },
        do: [setAt(UNIT_ASK, { go: `{{ ${e('logicAsk')}.go }}`, unit: `{{ ${e('logicAsk')}.unit ?? '' }}`, group: `{{ ${e('logicAsk')}.group ?? '' }}`, name: `{{ ${e('logicAsk')}.name ?? '' }}`, at: NOW })],
        runs: 'browser'
    },
    // What the live card relays: a part's box pressed selects it; the X-ray removes a part, opens its unit or asks about it
    'rules.relay_box': { when: relayIs('box'), do: [setAt(e('inspectPath'), `{{ ${RELAY}.value }}`)], runs: 'browser' },
    'rules.relay_xrayRemove': { when: relayIs('xrayRemove'), do: [setAt(e('inspectAsk'), { kind: 'remove', path: `{{ ${RELAY}.value }}`, at: NOW })], runs: 'browser' },
    'rules.relay_xrayUnit': { when: { path: RELAY, if: `${RELAY} != null && ${RELAY}.kind == 'xrayUnit' && ${RELAY}.value != ''` }, do: openUnit(`{{ ${RELAY}.value }}`), runs: 'browser' },
    'rules.relay_xrayAsk': {
        when: relayIs('xrayAsk'),
        do: [setAt(e('chatFocusAdd'), { path: `{{ ${RELAY}.value }}`, label: `{{ ${RELAY}.value }}` }), setAt(e('chatHidden'), false)],
        runs: 'browser'
    },
    // A unit asked for reads the app's source and the library, which give its scope
    'rules.liveUnitSource': { when: { path: UNIT_ASK, if: `${UNIT_ASK} != null` }, do: SOURCE_ASK, runs: 'browser' },
    'rules.liveUnitLibrary': {
        when: { path: UNIT_ASK, if: `${UNIT_ASK} != null && ${LIBRARY_READ}.status.state != 'ready' && ${LIBRARY_READ}.status.state != 'loading'` },
        do: [setAt(`${LIBRARY_READ}.request`, { at: NOW })],
        runs: 'browser'
    },
    'computes.liveUnitAsk': {
        inputs: { asking: UNIT_ASK, live: LIVE, source: `${SOURCE_READ}.value`, sourceStatus: `${SOURCE_READ}.status`, library: `${LIBRARY_READ}.value`, libraryStatus: `${LIBRARY_READ}.status` },
        run: fn('liveUnitAsk'),
        outputs: { asked: e('liveUnitAsked') },
        runs: 'browser'
    },
    'rules.liveUnitAsked': {
        when: { path: e('liveUnitAsked'), if: `${e('liveUnitAsked')} != null` },
        do: [setAt(e('sideUnitAsk'), `{{ ${e('liveUnitAsked')} }}`), setAt(UNIT_ASK, null)],
        runs: 'browser'
    }
};
/**
 * The canvas and the views as the editor's logic (docs/design/editor-all-stateui.md, 6o). The stage measures its
 * children (a panel's `boxes`), and `canvasShown` gives from them and the view what the board and Statenet are
 * handed (the areas the panels leave, the inset), the frame the board draws, the zoom shown, the view's page alone,
 * the chips, the way back and the window's room; each flag shows its nodes (`SHOWN_BY`). The view is kept in this
 * browser per app; changing it closes the side, and a view other than Screens takes the Use tool. Back in a view goes
 * to Statenet; where the side panel asks to go (`sideGo`) and what the Locale view asks (`localeAsk`) are done here
 */
const CANVAS_LOGIC = {
    'computes.canvasShown': {
        inputs: {
            boxes: '#stage.boxes',
            sidePanel: e('sidePanel'),
            sideHidden: e('sideHidden'),
            view: e('view'),
            frame: e('frame'),
            turned: e('turned'),
            boardZoom: e('boardZoom'),
            statenetLook: e('statenetLook'),
            componentsLook: e('componentsLook'),
            led: e('viewLed'),
            words: e('frameWords'),
            layers: e('layers'),
            models: e('models')
        },
        run: fn('canvasShown'),
        outputs: {
            area: e('boardArea'),
            inset: e('boardInset'),
            statenetInset: e('statenetInset'),
            boardFrame: e('boardFrame'),
            zoom: e('zoom'),
            ...Object.fromEntries(Object.entries(VIEW_PANES).map(([view, pane]) => [`${view === 'screens' ? 'board' : view}Hidden`, `#${pane}.hidden`])),
            notScreensView: e('notScreensView'),
            noBoard: e('noBoard'),
            appView: e('appView'),
            noBack: e('noBack'),
            contextItems: e('contextItems'),
            isNarrow: e('isNarrow'),
            isShort: e('isShort'),
            notShort: e('notShort'),
            narrowHidden: '#narrowPane.hidden',
            wideHidden: '#widePane.hidden',
            noModels: e('noModels')
        },
        runs: 'browser'
    },
    ...Object.fromEntries(Object.entries(SHOWN_BY).map(([flag, ids]) => [
        `rules.${flag}_shown`,
        { when: { path: e(flag) }, do: ids.map((id) => setAt(`#${id}.hidden`, `{{ ${e(flag)} }}`)), runs: 'browser' }
    ])),
    'rules.view': { when: { path: e('view') }, do: [setAt(e('sideHidden'), true)], runs: 'browser' },
    'rules.view_use': { when: { path: e('view'), if: `${e('view')} != 'screens'` }, do: [setAt(e('toolNow'), 'use')], runs: 'browser' },
    'rules.view_led': { when: { path: e('view'), if: `${e('viewLed')} != ${e('view')}` }, do: [setAt(e('viewLed'), '')], runs: 'browser' },
    'rules.viewBack': { when: { path: e('viewBack'), if: `${e('viewBack')} > 0` }, do: [setAt(e('view'), 'statenet')], runs: 'browser' },
    // The view kept for the app, while it is one of the views
    'rules.viewKept': {
        when: keptReady('view'),
        do: [setAt(e('view'), `{{ ${EDITOR_VIEWS.map((view) => `${keptValue('view')} == '${view}'`).join(' || ')} ? ${keptValue('view')} : 'screens' }}`)],
        runs: 'browser'
    },
    ...keepRules('view', ['view'], `{{ 'magnetic.editorView.' + ${e('appId')} }}`, `{{ ${e('view')} }}`),
    'rules.sideGo_screen': { when: goTo('screen'), do: [setAt(e('view'), 'screens'), setAt(e('boardAsk'), { ask: 'go', value: `{{ ${GO}.name }}`, at: NOW })], runs: 'browser' },
    'rules.sideGo_theme': {
        when: goTo('theme'),
        do: [setAt(e('themeOpen'), `{{ ${GO}.name ?? '' }}`), setAt(e('viewLed'), `{{ ${e('view')} == 'statenet' ? 'theme' : '' }}`), setAt(e('view'), 'theme')],
        runs: 'browser'
    },
    'rules.sideGo_logic': { when: goTo('logic'), do: [setAt(e('viewLed'), `{{ ${e('view')} == 'statenet' ? 'logic' : '' }}`), setAt(e('view'), 'logic')], runs: 'browser' },
    'rules.sideGo_app': { when: goTo('app', ` && ${GO}.id != null`), do: [{ command: 'navigate', target: `{{ '/edit/' + ${GO}.id }}` }], runs: 'browser' },
    'rules.sideGo_connections': { when: goTo('connections'), do: [{ command: 'navigate', target: '/settings/connections' }], runs: 'browser' },
    'rules.sideGo_url': { when: goTo('url', ` && ${GO}.url != null`), do: [{ command: 'navigate', target: `{{ ${GO}.url }}`, tab: true }], runs: 'browser' },
    'rules.sideGo_inspect': {
        when: goTo('inspect', ` && ${GO}.path != null`),
        do: [setAt(e('view'), 'screens'), setAt(e('sideHidden'), true), setAt(e('inspectPath'), `{{ ${GO}.path }}`)],
        runs: 'browser'
    },
    'rules.sideGo_inspectScreen': {
        when: goTo('inspect', ` && ${GO}.screen != null && ${GO}.screen != ''`),
        do: [setAt(e('boardAsk'), { ask: 'go', value: `{{ ${GO}.screen }}`, at: NOW })],
        runs: 'browser'
    },
    // Show on the board shows the Screens view with the live app in the language chosen; Open the run page opens the app in it in a new tab
    'rules.localeAsk_board': {
        when: { path: LOCALE_ASK, if: `${LOCALE_ASK}.go == 'board' && ${LOCALE_ASK}.locale != ''` },
        do: [setAt(e('view'), 'screens'), liveAsk('liveLocale', { view: { locale: `{{ ${LOCALE_ASK}.locale }}` } })],
        runs: 'browser'
    },
    'rules.localeAsk_run': {
        when: { path: LOCALE_ASK, if: `${LOCALE_ASK}.go == 'run' && ${LOCALE_ASK}.locale != ''` },
        do: [{ command: 'navigate', target: `{{ '/apps/' + ${e('appId')} + '?locale=' + ${LOCALE_ASK}.locale }}`, tab: true }],
        runs: 'browser'
    }
};
const FRAME_LOGIC = {
    'computes.frameWords': { inputs: Object.fromEntries(Object.keys(FRAME_WORDS).map((each) => [each, `#frW_${each}._text`])), run: fn('sideWords'), outputs: { words: e('frameWords') }, runs: 'browser' },
    'computes.frameShown': { inputs: { size: e('size'), frame: e('frame') }, run: fn('frameShown'), outputs: { frames: e('frames'), next: e('frameNext') }, runs: 'browser' },
    'rules.frameNext': { when: { path: e('frameNext'), if: `${e('frameNext')} != ${e('frame')}` }, do: [setAt(e('frame'), `{{ ${e('frameNext')} }}`)], runs: 'browser' },
    'rules.zoom': { when: { path: e('framePress'), is: ZOOMS }, do: [setAt(e('zoomGo'), { kind: `{{ ${e('framePress')} }}`, view: `{{ ${e('view')} }}`, at: NOW }), setAt(e('framePress'), '')], runs: 'browser' },
    'rules.toolNow': {
        when: { path: e('toolNow') },
        do: [
            setAt(e('tool'), `{{ ${TOOL_SHOWN} }}`),
            ...TOOLS.flatMap((name) => ['', 'Top'].map((end) => `tool${name.charAt(0).toUpperCase()}${name.slice(1)}${end}`).flatMap((id) => [
                setAt(`#${id}.variant`, `{{ ${TOOL_SHOWN} == '${name}' ? 'solid' : 'ghost' }}`),
                setAt(`#${id}.tone`, `{{ ${TOOL_SHOWN} == '${name}' ? 'accent' : 'neutral' }}`)
            ]))
        ],
        runs: 'browser'
    },
    // One layer at a time: the one on turns off, another switches to it
    ...Object.fromEntries(LAYER_NAMES.map((name) => [
        `rules.layer_${name}`,
        {
            when: { path: e('layerPress'), is: name },
            do: [
                ...LAYER_NAMES.filter((other) => other !== name).map((other) => setAt(`${e('layers')}.${other}`, false)),
                setAt(`${e('layers')}.${name}`, `{{ ${e('layers')}.${name} != true }}`),
                setAt(e('layerPress'), '')
            ],
            runs: 'browser'
        }
    ])),
    'rules.layers': {
        when: { path: e('layers') },
        do: LAYER_NAMES.flatMap((name) => ['', 'Menu', 'Top'].map((end) => `layer${name.charAt(0).toUpperCase()}${name.slice(1)}${end}`).flatMap((id) => [
            setAt(`#${id}.variant`, `{{ ${e('layers')}.${name} == true ? 'solid' : 'ghost' }}`),
            setAt(`#${id}.tone`, `{{ ${e('layers')}.${name} == true ? 'accent' : 'neutral' }}`)
        ])),
        runs: 'browser'
    },
    ...paneRule('chatHidden', 'chatPane'),
    ...paneRule('drawerHidden', 'drawerPane'),
    ...paneRule('hintHidden', 'hintPane'),
    // The agent working opens the chat on its activity
    'rules.drawerOpen': { when: { path: e('working'), is: true }, do: [setAt(e('drawerHidden'), false), setAt(e('chatHidden'), false)], runs: 'browser' },
    'rules.drawerClose': drawerClose(e('working')),
    'rules.drawerKept': drawerClose(e('keepOpen')),
    'computes.hintShown': {
        inputs: { closed: e('hintClosed'), chatHidden: e('chatHidden'), blank: e('blank'), noScreens: e('noScreens'), appView: e('appView'), tool: e('toolNow') },
        run: fn('hintShown'),
        outputs: { hidden: e('hintHidden') },
        runs: 'browser'
    },
    // The Appearance sheet: the settings in use show in the editor, its menus and the live app ('-' is the base
    // settings); a choice is written, and one not saved says so (settingsLogic.mjs)
    ...settingsLogic('$.data.appearance', {
        shows: (now) => [
            ...Object.entries(LOOKS).map(([field, key]) => setAt(e(field), `{{ ${now}.${key} }}`)),
            setAt(e('persona'), `{{ ${now}.persona == '' ? '-' : ${now}.persona }}`),
            setAt(e('noPersonaNote'), `{{ ${now}.persona == '' }}`),
            setAt(e('prefsStatus'), '')
        ],
        chosen: { ...Object.fromEntries(Object.entries(LOOKS).map(([field, key]) => [key, e(field)])), persona: e('persona') },
        refused: [setAt(e('prefsStatus'), `{{ ${e('frameWords')}.prefs_failed }}`)]
    }),
    // The Select tool opens the inspector; the Use tool closes it and lets the selection go: nothing stays outlined in
    // an app being used. Panning with the hand keeps both
    'rules.toolSelect': { when: { path: e('toolNow'), is: 'select' }, do: [setAt(e('sidePanel'), 'inspector')], runs: 'browser' },
    'rules.toolUse': {
        when: { path: e('toolNow'), is: 'use' },
        do: [setAt(e('sidePanel'), `{{ ${e('sidePanel')} == 'inspector' ? '' : ${e('sidePanel')} }}`), setAt(e('inspectPath'), '')],
        runs: 'browser'
    }
};
/** The editor as a page of Magnetic's, which a person's copy and an admin's draft are made from */
/**
 * The settings the page shows from a fact of its data: the notice while there is one, the personas while the person has
 * any besides the base (`-`)
 */
const FACT_LOGIC = {
    'rules.factNotice': { when: { path: e('notice') }, onLoad: true, do: [setAt(e('noNotice'), `{{ ${e('notice')} == '' }}`)], runs: 'browser' },
    'rules.factPersonas': { when: { path: e('personas') }, onLoad: true, do: [setAt(e('noPersonas'), `{{ size(${e('personas')}) <= 1 }}`)], runs: 'browser' }
};
/**
 * The editor's data: the facts the edge writes (the app, its workspace and page, its notice, whether it is blank, the
 * team's defaults, the themes app, the chat's models and the person's personas). Every other field of its models is a
 * node's setting or a working value of its logic (split.mjs)
 */
const EDITOR_DATA = ['appId', 'appName', 'workspaceName', 'boardUrl', 'pageLanguage', 'editorId', 'notice', 'blank', 'teamDefaults', 'themesApp', 'models', 'personas'].map(e);
const SPEC = pageSpec({
    data: EDITOR_DATA,
    records: Object.keys(RECORDS).map((namespace) => ({ path: `$.data.${namespace}`, model: modelOf(namespace) })),
    name: EDITOR_APP,
    title: 'The editor',
    themed: true,
    required: ['request', 'home'],
    keys: [EDITOR_KEYS.stage, EDITOR_KEYS.propertyFields],
    models: MODELS,
    logic: { ...WRITES_LOGIC, ...INSPECT_READ_LOGIC, ...INSPECT_LOGIC, ...INSPECT_WRITES_LOGIC, ...MAKE_LOGIC, ...THEMES_LOGIC, ...SIDE_LOGIC, ...SHEETS_LOGIC, ...CHAT_LOGIC, ...FRAME_LOGIC, ...CANVAS_LOGIC, ...PLACE_LOGIC, ...ADDRESS_LOGIC, ...BLOCKS_LOGIC, ...WINDOW_LOGIC, ...CODE_LOGIC, ...BOARD_PANEL_LOGIC, ...LIVE_LOGIC, ...FACT_LOGIC },
    definition
});
/** The editor */
export const EDITOR = SPEC;
/** The data paths of the editor: the only fields its models keep */
export const EDITOR_DATA_PATHS = EDITOR_DATA;
/** Where each other field of the editor's sources went: a node's setting (`#id.prop`) or a working value (`$.work.…`) */
export const EDITOR_PLACES = SPEC.moved;
