import { backPress, backRules, hearingIds, hiddenBy, pressOf, pressRulesOf, textsOf } from './common.mjs';
/** The app name of the Locale view's page, in every workspace that has it */
export const LOCALE_APP = 'magnetic-locale';
/** The most texts the list shows before Show more, and how many more each press shows (stateui-components' `LOCALE_PAGE_ROWS`) */
export const LOCALE_PAGE_ROWS = 100;
const L = '$.data.locale';
const press = pressOf(L);
const pressRules = pressRulesOf(L);
/** What the page script hears of the Locale view: nothing; Back is the page's output `goBack` (6o) */
export const LOCALE_HEARING = {};
/** The page's functions, embeddedApp's (stateui-components `src/functions/embeddedApp.ts`) */
const fn = (name) => `$.components.embeddedApp.functions.${name}`;
/** The words the page's computes read (stateui-components' `LOCALE_WORDS`), each a hidden text of the page (`lcW_<word>`), so the page's locale translates them */
const WORDS = {
    ...Object.fromEntries(['default', 'translated', 'unsaved', 'translateInto', 'removeNamed', 'other', 'notSet', 'appNode', 'all', 'translationOf', 'row', 'libraryOnly', 'noTexts', 'noLanguages', 'noTextsHere', 'allDone', 'allDoneHere', 'codeShape', 'isDefault', 'removeConfirm', 'lang'].map((word) => [word, `views.locale.${word}`])),
    staleCount: 'views.locale.stale',
    linkedCount: 'views.locale.linked',
    refusedPath: 'views.locale.refused.path',
    refusedLinked: 'views.locale.refused.linked',
    refusedDefault: 'views.locale.refused.default',
    saving: 'views.saving',
    saved: 'views.saved',
    refused: 'views.refused',
    changedElsewhere: 'views.changedElsewhere'
};
const words = Object.fromEntries(Object.keys(WORDS).map((word) => [word, `#lcW_${word}._text`]));
/** A set command */
const set = (target, value) => ({ command: 'set', target, value });
/** A choice changed: the list shows its first rows again */
const firstRows = set(`${L}.choice.shown`, LOCALE_PAGE_ROWS);
/** What happened last of a request: its state */
const state = (at) => `${L}.${at}.status.state`;
/** A save refused for a conflict goes once more once the page holds a newer revision than it was sent at */
const retryNow = `${state('save')} == 'error' && ${L}.save.error.status == 409 && ${L}.retried == false && (${L}.read.value.revision ?? 0) != ${L}.sentAt`;
const retrying = [set(`${L}.retried`, true), set(`${L}.retry`, '{{ nowMs() }}')];

/**
 * The Locale view's logic (docs/design/editor-all-stateui.md, 5b). The page reads the app's texts and translations
 * in the page (`localeRead`, from the live app's document, the app's source and the editor library the editor hands
 * it) and draws them from what the person chose (`localeView`), whose choices as
 * they show are kept as the choice (`settled`). A translation typed is saved once its field is left or typing pauses:
 * the rows as they are then (`typed`) against the app's (`localeSave`), at the revision the page holds; a save refused for a conflict
 * goes once more once the page holds the app as it is now. Add, Remove (confirmed in a dialog for a language the app holds), Make it the
 * default language and Remove them follow `localeAct` and `localeChange`. The line at the top says what happened last
 * (`localeSaid`). Show on the board and Open the run page ask the editor (`ask`, kept there as `localeAsk`)
 */
const LOCALE_LOGIC = {
    ...backRules(L),
    // The texts are read in the page, from the live app's document, the app's source and the library the editor hands it (6x)
    'computes.localeRead': { inputs: { live: `${L}.live`, source: `${L}.source`, library: `${L}.library` }, run: fn('localeRead'), outputs: { read: `${L}.read.value` }, runs: 'browser' },
    'computes.localeView': {
        inputs: { read: `${L}.read.value`, pick: `${L}.choice`, board: `${L}.board`, ...words },
        run: fn('localeView'),
        outputs: Object.fromEntries(['languages', 'addOptions', 'noOther', 'defaultOptions', 'stale', 'noStale', 'languageOptions', 'whereOptions', 'rows', 'hasRows', 'noRows', 'empty', 'noMore', 'linked', 'noLinked', 'previewOptions', 'settled'].map((name) => [name, `${L}.view.${name}`])),
        runs: 'browser'
    },
    // The choices as they show are the choice: a language no longer held, a place gone or a preview no longer offered fall back
    'rules.settled': {
        when: { path: `${L}.view.settled` },
        do: ['language', 'where', 'preview', 'newLanguage', 'defaultLanguage'].map((name) => set(`${L}.choice.${name}`, `{{ ${L}.view.settled.${name} }}`)),
        runs: 'browser'
    },
    'rules.language': { when: { path: `${L}.choice.language` }, do: [firstRows], runs: 'browser' },
    'rules.where': { when: { path: `${L}.choice.where` }, do: [firstRows], runs: 'browser' },
    'rules.missing': { when: { path: `${L}.choice.onlyMissing` }, do: [firstRows], runs: 'browser' },
    'computes.localeAct': {
        inputs: { read: `${L}.read.value`, pick: `${L}.choice`, removing: `${L}.removing`, ...words },
        run: fn('localeAct'),
        outputs: Object.fromEntries(['held', 'addCode', 'addRefusal', 'addedWith', 'removeHeld', 'addedWithout', 'removeQuestion', 'removeFor'].map((name) => [name, `${L}.act.${name}`])),
        runs: 'browser'
    },
    // Remove: a language only held goes at once; one the app holds is confirmed in the dialog first
    'rules.removing': {
        when: { path: `${L}.act.removeFor`, if: `${L}.act.removeFor != ''` },
        do: [
            set(`${L}.choice.added`, `{{ ${L}.act.removeHeld ? ${L}.act.addedWithout : ${L}.choice.added }}`),
            set('#lcConfirm.open', `{{ !${L}.act.removeHeld }}`),
            set(`${L}.removing`, `{{ ${L}.act.removeHeld ? '' : ${L}.removing }}`)
        ],
        runs: 'browser'
    },
    // A refusal said again opens its line, which the person may have closed
    'rules.refused': { when: { path: `${L}.said.refusalOpen` }, do: [set('#lcRefused.open', `{{ ${L}.said.refusalOpen }}`)], runs: 'browser' },
    // A translation typed is saved once its field is left, or once typing pauses
    'rules.typed': { when: { path: `${L}.view.rows`, debounce: 600 }, do: [set(`${L}.typed`, `{{ ${L}.view.rows }}`)], runs: 'browser' },
    // Another language picked: what was typed in the one before goes before its rows are drawn again
    // The rows as typed are the list's own (`#localeRows.records`): the list is set from the view's rows and keeps what is typed
    'rules.typedSwitch': { when: { path: `${L}.choice.language` }, do: [set(`${L}.typed`, '{{ #localeRows.records }}')], runs: 'browser' },
    // A field left saves at once, so a Remove that took the focus counts it; a translation still waiting for its pause in
    // a language being removed goes with it (`localeSave`'s `removing`)
    'rules.left': { when: { path: `${L}.left`, is: true }, do: [set(`${L}.typed`, '{{ #localeRows.records }}'), set(`${L}.left`, false)], runs: 'browser' },
    'computes.localeSave': {
        inputs: { app: `${L}.app`, read: `${L}.read.value`, typed: `${L}.typed`, language: `${L}.choice.language`, retry: `${L}.retry`, removing: `${L}.removing` },
        run: fn('localeSave'),
        outputs: { request: `${L}.save.request` },
        runs: 'browser'
    },
    'effects.localeSave': { request: `${L}.save.request`, method: 'POST', route: '/edit/{app}/views/locale', status: `${L}.save.status`, value: `${L}.save.value`, error: `${L}.save.error`, revision: { at: `${L}.appRevision`, from: 'appRevision' } },
    // A save refused because the app changed elsewhere goes once more once the page holds the app as it is now (the
    // source's revision moves on); once only, so a refusal that holds is said rather than sent without end
    // The revision the page held when it sent the save; the retry waits for a newer one, which may come before the refusal
    'rules.sentAt': { when: { path: `${L}.save.request`, if: `${L}.save.request != null` }, do: [set(`${L}.sentAt`, `{{ ${L}.read.value.revision ?? 0 }}`)], runs: 'browser' },
    'rules.retry': { when: { path: `${L}.read.value.revision`, if: retryNow }, do: retrying, runs: 'browser' },
    'rules.retryRefused': { when: { path: state('save'), if: retryNow }, do: retrying, runs: 'browser' },
    'rules.saved': { when: { path: state('save'), is: 'ready' }, do: [set(`${L}.retried`, false)], runs: 'browser' },
    'computes.localeChange': {
        inputs: { app: `${L}.app`, read: `${L}.read.value`, pick: `${L}.choice`, go: `${L}.go`, removing: `${L}.removing`, retry: `${L}.changeRetry` },
        run: fn('localeChange'),
        outputs: { request: `${L}.change.request` },
        runs: 'browser'
    },
    'effects.localeChange': { request: `${L}.change.request`, method: 'POST', route: '/edit/{app}/views/locale', status: `${L}.change.status`, value: `${L}.change.value`, error: `${L}.change.error`, revision: { at: `${L}.appRevision`, from: 'appRevision' } },
    // A change refused because the app changed meanwhile (a translation saved as its field was left, say) goes again once
    // the revision moves on
    'rules.changeRetry': { when: { path: `${L}.appRevision`, if: `${state('change')} == 'error' && ${L}.change.error.status == 409 && ${L}.go != ''` }, do: [set(`${L}.changeRetry`, '{{ nowMs() }}')], runs: 'browser' },
    // A change answered lets go of what was asked, a language removed leaves the languages held, and the texts are read again;
    // one refused for a conflict is kept to go again
    'rules.changed': {
        when: { path: state('change'), if: `${state('change')} == 'ready' || (${state('change')} == 'error' && ${L}.change.error.status != 409)` },
        do: [
            set(`${L}.choice.added`, `{{ ${L}.go == 'remove' ? ${L}.act.addedWithout : ${L}.choice.added }}`),
            // The rows typed were of the language as it was: saved again, they would write a removed language back
            set(`${L}.typed`, []),
            // A default refused shows the app's default again, which the read says: set here, since the select follows the
            // choice by a rule, which fires once in a chain and would miss the value settled after it
            set(`${L}.choice.defaultLanguage`, `{{ ${L}.go == 'default' && ${state('change')} == 'error' ? ${L}.read.value.locale : ${L}.choice.defaultLanguage }}`),
            set(`${L}.go`, ''),
            set(`${L}.removing`, '')
        ],
        runs: 'browser'
    },
    'computes.localeSaid': {
        inputs: { save: `${L}.save.status`, saveError: `${L}.save.error`, change: `${L}.change.status`, changeError: `${L}.change.error`, addRefusal: `${L}.addRefusal`, addAt: `${L}.addAt`, pick: `${L}.choice`, read: `${L}.read.value`, ...words },
        run: fn('localeSaid'),
        outputs: { status: `${L}.said.status`, refusal: `${L}.said.refusal`, noRefusal: `${L}.said.noRefusal`, refusalOpen: `${L}.said.refusalOpen` },
        runs: 'browser'
    }
};

/** Add a language: the one chosen or the code typed is held and picked to translate into, saved with its first translation; a refusal is said */
const ADD = [
    set(`${L}.addRefusal`, `{{ ${L}.act.addRefusal }}`),
    set(`${L}.addAt`, '{{ nowMs() }}'),
    set(`${L}.choice.added`, `{{ ${L}.act.addedWith }}`),
    set(`${L}.choice.language`, `{{ ${L}.act.addCode != null ? ${L}.act.addCode : ${L}.choice.language }}`),
    set(`${L}.choice.otherLanguage`, `{{ ${L}.act.addCode != null ? '' : ${L}.choice.otherLanguage }}`),
    set(`${L}.choice.newLanguage`, `{{ ${L}.act.addCode != null ? '' : ${L}.choice.newLanguage }}`)
];
/** Show on the board or Open the run page, in the language chosen: asked of the editor */
const ask = (go) => [set(`${L}.ask.go`, go), set(`${L}.ask.locale`, `{{ ${L}.choice.preview }}`), set(`${L}.ask.at`, '{{ nowMs() }}')];

// What a press asks (`press`): an `on` entry writes its name, and the rule computes what it does, then lets it go
Object.assign(LOCALE_LOGIC, pressRules({
    add: () => ADD,
    more: () => [set(`${L}.choice.shown`, `{{ ${L}.choice.shown + ${LOCALE_PAGE_ROWS} }}`)],
    board: () => ask('board'),
    run: () => ask('run'),
    closed: () => [set(`${L}.removing`, `{{ ${L}.go == 'remove' ? ${L}.removing : '' }}`)]
}));

const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });
/**
 * The page's controls below 760px: 44px tall, a touch target, from the small buttons to the fields; from 760px up the
 * theme's own sizes. (760px - 100vw) * 1000 is far below the lower bound from 760px up and far above 44px below it
 */
export const LOCALE_TOUCH_SIZES = {
    control: {
        sm: 'clamp({scale.size.5}, (760px - 100vw) * 1000, 44px)',
        md: 'clamp({scale.size.6}, (760px - 100vw) * 1000, 44px)'
    }
};
/**
 * One language's row: its name and code, how many texts are translated (Default, or that it is saved with its first
 * translation), and Translate and Remove, named with the language. On a phone the name and each button are a line each
 */
function languageRow() {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center', collapseBelow: 'sm' },
        children: {
            about: {
                component: 'panel',
                padding: 'none',
                placement: { grow: 1 },
                layout: { type: 'column', gap: 'none' },
                children: {
                    name: { component: 'text', textRole: 'label', truncate: 1, '<-_text': '$row.name' },
                    count: { component: 'text', textRole: 'caption', muted: true, truncate: 1, '<-_text': '$row.count' }
                }
            },
            actions: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center', collapseBelow: 'sm' },
                children: {
                    translate: { component: 'button', size: 'sm', variant: 'outline', '<-_title': '$row.translate', '<-hidden': '$row.isDefault', on: { press: [set(`${L}.choice.language`, '$row.code'), firstRows] } },
                    remove: { component: 'button', size: 'sm', variant: 'outline', '<-_title': '$row.remove', '<-hidden': '$row.isDefault', on: { press: [set(`${L}.removing`, '$row.code')] } }
                }
            }
        }
    };
}
/** One text's row: where it is, the text in the default language (whole, on as many lines as it needs), and its translation in the language picked, saved once it is left or typing pauses */
function textRow() {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            shown: { component: 'text', textRole: 'caption', tone: 'accent', truncate: 1, '<-_text': '$row.shown' },
            base: { component: 'text', '<-_text': '$row.base' },
            value: { component: 'textField', titlePosition: 'hidden', '<-value': '$row.value', '<-_label': '$row.label', '<-_placeholder': '$row.placeholder', on: { leave: [{ command: 'set', target: `${L}.left`, value: true }] } }
        }
    };
}
/**
 * The Locale view as a page of Magnetic's (docs/design/magnetic-editor-locale.md): the app's languages with how much of
 * each is translated, and its texts, each with its translation in the language picked. The page reads and writes
 * through its own logic (`LOCALE_LOGIC`). The editor hands it `app`, `appRevision`, the view `shown`, `noBack` and
 * `board` (the language the board shows the app in) through its embeddedApp's inputs, and keeps the revision, the
 * language translated into, the languages held and what it asks (`ask`) and `goBack` (Back
 * pressed) through its outputs. Its data holds the person's `choice` (`language`, `where`, `onlyMissing`, `shown`,
 * `added`, `newLanguage`, `otherLanguage`, `defaultLanguage`, `preview`), the read's holder `read`, what it shows
 * (`view`: `languages`, the choices' options, `rows` and the lines), what Add and Remove do (`act`), the language
 * Remove was pressed for (`removing`), which a dialog confirms for a language the app holds, the change asked (`go`) and
 * its holder `change`, the rows as typing paused (`typed`) and their holder `save`, and the line it says (`said`)
 *
 * Its source: the editor splits it with what it binds into it (pages.mjs).
 */
export const LOCALE_SOURCE = {
    records: [{ path: L, model: LOCALE_APP }],
    name: LOCALE_APP,
    title: 'Locale',
    themed: true,
    required: hearingIds(LOCALE_HEARING),
    logic: LOCALE_LOGIC,
    sample: {
        [L]: {
            choice: { language: 'de', where: 'all', onlyMissing: false, shown: LOCALE_PAGE_ROWS, added: [], newLanguage: '', otherLanguage: '', defaultLanguage: 'en', preview: 'en' },
            view: {
                languages: [
                    { id: 'en', code: 'en', name: 'English · en', count: 'Default', translate: '', remove: '', isDefault: true, notDefault: false, saved: true },
                    { id: 'de', code: 'de', name: 'German · de', count: '1 of 2 translated', translate: 'Translate into German', remove: 'Remove German', isDefault: false, notDefault: true, saved: true }
                ],
                addOptions: { fr: { _label: 'French' }, other: { _label: 'Another code' } },
                noOther: true,
                defaultOptions: { en: { _label: 'English (not set)' }, fr: { _label: 'French' } },
                languageOptions: { de: { _label: 'German' } },
                whereOptions: { all: { _label: 'All' }, app: { _label: 'The app itself' }, 'screen-home': { _label: 'Home' } },
                rows: [
                    { id: 'home:root.children.title._text', where: 'Home', part: 'title', base: 'Orders', value: 'Bestellungen', label: 'title in German', placeholder: '', shown: 'Home · title' },
                    { id: 'home:root.children.add._title', where: 'Home', part: 'add', base: 'Add', value: '', label: 'add in German', placeholder: '', shown: 'Home · add' }
                ],
                hasRows: true,
                noRows: false,
                noMore: true,
                noStale: true,
                linked: 'Linked texts follow their data and are not translated here: 2',
                noLinked: false,
                previewOptions: { en: { _label: 'English' }, de: { _label: 'German' }, es: { _label: 'Spanish (built-in texts only)' }, fr: { _label: 'French (built-in texts only)' } }
            }
        }
    },
    models: {
        [LOCALE_APP]: [
            field('app', 'string', ''),
            field('appRevision', 'number', 0),
            field('shown', 'string', ''),
            field('noBack', 'boolean', true),
            field('backPressed', 'boolean', false),
            field('goBack', 'number', 0),
            field('board', 'string', ''),
            field('read', 'object', {}),
            field('live', 'any'),
            field('source', 'object', {}),
            field('library', 'object', {}),
            field('choice', 'object', { language: '', where: 'all', onlyMissing: false, shown: LOCALE_PAGE_ROWS, added: [], newLanguage: '', otherLanguage: '', defaultLanguage: '', preview: '' }),
            // every line the page links is there from the start
            field('view', 'object', { languages: [], addOptions: {}, noOther: true, defaultOptions: {}, stale: '', noStale: true, languageOptions: {}, whereOptions: {}, rows: [], hasRows: false, noRows: true, empty: '', noMore: true, linked: '', noLinked: true, previewOptions: {}, settled: {} }),
            field('act', 'object', { held: [], addCode: null, addRefusal: '', addedWith: [], removeHeld: false, addedWithout: [], removeQuestion: '', removeFor: '' }),
            field('removing', 'string', ''),
            field('changeRetry', 'number', 0),
            field('retried', 'boolean', false),
            field('sentAt', 'number', 0),
            field('press', 'string', ''),
            field('go', 'string', ''),
            field('change', 'object', {}),
            field('typed', 'array', []),
            field('left', 'boolean', false),
            field('retry', 'number', 0),
            field('save', 'object', {}),
            field('addRefusal', 'string', ''),
            field('addAt', 'number', 0),
            field('said', 'object', { status: '', refusal: '', noRefusal: true, refusalOpen: false }),
            field('ask', 'object', { go: '', locale: '', at: 0 })
        ]
    },
    definition: () => {
        const t = textsOf('en');
        return {
            title: t['shell.view.locale'],
            data: { locale: { model: LOCALE_APP, scope: 'person' } },
            home: {
                component: 'panel',
                elevation: 'raised',
                padding: 'md',
                layout: { type: 'column', gap: 'md' },
                theme: { size: LOCALE_TOUCH_SIZES },
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                        children: {
                            back: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.backToGraph'], hidden: true, '@id': 'back', on: backPress(L) },
                            status: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, align: 'end', '<-_text': `${L}.said.status` }
                        }
                    },
                    refused: { component: 'alert', tone: 'danger', '<-_text': `${L}.said.refusal`, dismissible: true, '<-hidden': `${L}.said.noRefusal`, '@id': 'lcRefused' },
                    languagesTitle: { component: 'text', textRole: 'label', _text: t['views.locale.languages'] },
                    // The translations whose texts are gone, above the list, with the way to remove them
                    staleLine: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center', collapseBelow: 'sm' },
                        '<-hidden': `${L}.view.noStale`,
                        children: {
                            stale: { component: 'alert', tone: 'warning', placement: { grow: 1 }, '<-_text': `${L}.view.stale` },
                            removeStale: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.locale.removeStale'], on: { press: [set(`${L}.go`, 'stale')] } }
                        }
                    },
                    // One column of rows that grow with what they hold: on a phone a row stacks its name and buttons
                    languages: {
                        component: 'recordGrid',
                        theme: { recordgrid: { itemmin: '100%', itemheight: 'calc({size.control.md} * 1.5)' } },
                        '<-records': `${L}.view.languages`,
                        row: languageRow()
                    },
                    // Add a language: one of the common languages, or another code typed; it is saved with its first translation
                    add: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            newLanguage: { component: 'selectField', _label: t['views.locale.add'], placement: { grow: 1 }, '<-options': `${L}.view.addOptions`, '<-value': `${L}.choice.newLanguage` },
                            otherLanguage: { component: 'textField', _label: t['views.locale.other'], _placeholder: t['views.locale.otherHint'], placement: { grow: 1 }, '<-value': `${L}.choice.otherLanguage`, '<-hidden': `${L}.view.noOther` },
                            addLanguage: { component: 'button', variant: 'outline', _title: t['views.locale.addButton'], on: { press: [press('add')] } }
                        }
                    },
                    // The language the app's texts are written in: chosen, then made the default with the button; naming it moves no text
                    writtenIn: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            defaultLanguage: { component: 'selectField', _label: t['views.locale.writtenIn'], placement: { grow: 1 }, '<-options': `${L}.view.defaultOptions`, '<-value': `${L}.choice.defaultLanguage` },
                            setDefault: { component: 'button', variant: 'outline', _title: t['views.locale.makeDefault'], on: { press: [set(`${L}.go`, 'default')] } }
                        }
                    },
                    textsTitle: { component: 'text', textRole: 'label', _text: t['views.locale.texts'] },
                    choices: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            language: { component: 'selectField', _label: t['views.locale.into'], placement: { grow: 1 }, '<-options': `${L}.view.languageOptions`, '<-value': `${L}.choice.language` },
                            where: { component: 'selectField', _label: t['views.locale.where'], placement: { grow: 1 }, '<-options': `${L}.view.whereOptions`, '<-value': `${L}.choice.where` },
                            onlyMissing: { component: 'checkField', _label: t['views.locale.onlyMissing'], placement: { grow: 1 }, '<-checked': `${L}.choice.onlyMissing` }
                        }
                    },
                    empty: { component: 'text', muted: true, '<-_text': `${L}.view.empty`, '<-hidden': `${L}.view.hasRows` },
                    // One column of rows that grow with their text: a long text wraps instead of being cut off
                    rows: {
                        '@id': 'localeRows',
                        component: 'recordGrid',
                        theme: { recordgrid: { itemmin: '100%', itemheight: 'calc({size.control.md} * 3)' } },
                        '<-hidden': `${L}.view.noRows`,
                        '<-records': `${L}.view.rows`,
                        row: textRow()
                    },
                    moreRows: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.locale.more'], '<-hidden': `${L}.view.noMore`, on: { press: [press('more')] } },
                    linked: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${L}.view.linked`, '<-hidden': `${L}.view.noLinked` },
                    // Show the app in: the language the board or the run page shows the app in, which saves nothing
                    showIn: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            previewLanguage: { component: 'selectField', _label: t['views.locale.showIn'], placement: { grow: 1 }, '<-options': `${L}.view.previewOptions`, '<-value': `${L}.choice.preview` },
                            previewBoard: { component: 'button', variant: 'outline', _title: t['views.locale.showBoard'], on: { press: [press('board')] } },
                            previewRun: { component: 'button', variant: 'outline', _title: t['views.locale.openRun'], on: { press: [press('run')] } }
                        }
                    },
                    // Remove of a language the app holds, confirmed with its name and how many translations go with it
                    confirm: {
                        component: 'modal',
                        width: 'sm',
                        '@id': 'lcConfirm',
                        // Closed without Remove, it lets go of the language
                        on: { close: [press('closed')] },
                        _title: t['views.locale.removeTitle'],
                        _closeLabel: t['screens.cancel'],
                        body: { component: 'text', '<-_text': `${L}.act.removeQuestion` },
                        footer: {
                            component: 'panel',
                            padding: 'none',
                            layout: { type: 'row', gap: 'sm', align: 'center', justify: 'end' },
                            children: {
                                cancel: { component: 'button', variant: 'ghost', _title: t['screens.cancel'], on: { press: [set('#lcConfirm.open', false), set(`${L}.removing`, '')] } },
                                remove: { component: 'button', variant: 'solid', tone: 'danger', _title: t['views.locale.removeYes'], on: { press: [set(`${L}.go`, 'remove'), set('#lcConfirm.open', false)] } }
                            }
                        }
                    },
                    words: { component: 'panel', padding: 'none', hidden: true, children: Object.fromEntries(Object.entries(WORDS).map(([word, key]) => [word, { component: 'text', _text: t[key], '@id': `lcW_${word}` }])) }
                }
            }
        };
    }
};
