import { hiddenBy } from '../pages/own.js';
import { pageSpec } from '../pages/PageSpec.js';
import type { PageSpec } from '../pages/PageSpec.js';
import { textsOf } from '../http/text.js';
import { hearingIds } from '../http/raised.js';
import type { Hearing } from '../http/raised.js';

/** The app name of the Locale view's page, in every workspace that has it */
export const LOCALE_APP = 'magnetic-locale';

/**
 * The languages Add a language offers (Decision 9), by code: any other is typed as Another code. Shown by their names in
 * the editor's language, without the app's default and the languages the app or the page already holds
 */
export const LOCALE_LANGUAGES: readonly string[] = ['ar', 'bn', 'cs', 'da', 'de', 'el', 'en', 'es', 'fa', 'fi', 'fr', 'he', 'hi', 'hu', 'id', 'it', 'ja', 'ko', 'nb', 'nl', 'pl', 'pt', 'pt-BR', 'ro', 'ru', 'sv', 'th', 'tr', 'uk', 'vi', 'zh', 'zh-TW'];

/** The most texts the list shows before Show more, and how many more each press shows */
export const LOCALE_PAGE_ROWS = 100;

const L = '$.data.locale';

/**
 * What the page script hears of the Locale view (src/http/raised.ts): a language's Translate picks it to translate
 * into and its Remove removes it, Add a language adds the language chosen (or typed as Another code, which the choice
 * shows), Remove them removes the stale translations, the default language's choice names the language the app's texts
 * are written in, the three choices of the texts list change what it shows, a
 * translation typed comes with its row, Show more shows the next rows, and Show the app in picks the language that
 * Show on the board and Open the run page show the app in
 */
export const LOCALE_HEARING: Hearing = {
    'back.press': { name: 'back' },
    'refused.close': { name: 'dismiss' },
    'newLanguage.change': { name: 'chooseNew', keep: '$.data.locale.newLanguage' },
    'otherLanguage.change': { keep: '$.data.locale.otherLanguage' },
    'addLanguage.press': { name: 'addLanguage' },
    'languageTranslate.press': { name: 'translate', from: 'row.id' },
    'languageRemove.press': { name: 'removeLanguage', from: 'row.id' },
    'removeStale.press': { name: 'removeStale' },
    'defaultLanguage.change': { name: 'chooseDefault' },
    'setDefault.press': { name: 'setDefault' },
    'translationValue.change': { name: 'translation', from: 'row', merge: 'value' },
    'language.change': { name: 'pickLanguage' },
    'where.change': { name: 'pickWhere' },
    'onlyMissing.change': { name: 'pickMissing' },
    'moreRows.press': { name: 'more' },
    'previewLanguage.change': { name: 'choosePreview', keep: '$.data.locale.preview' },
    'previewBoard.press': { name: 'previewBoard' },
    'previewRun.press': { name: 'previewRun' }
};

const field = (name: string, type: string, value: unknown): Record<string, unknown> => ({ op: 'set', field: name, type, default: value });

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
function languageRow(): Record<string, unknown> {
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
                    translate: { component: 'button', size: 'sm', variant: 'outline', '<-_title': '$row.translate', ...hiddenBy('$row.isDefault'), '@id': 'languageTranslate' },
                    remove: { component: 'button', size: 'sm', variant: 'outline', '<-_title': '$row.remove', ...hiddenBy('$row.isDefault'), '@id': 'languageRemove' }
                }
            }
        }
    };
}

/** One text's row: where it is, the text in the default language (whole, on as many lines as it needs), and its translation in the language picked, saved as it is typed */
function textRow(): Record<string, unknown> {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            shown: { component: 'text', textRole: 'caption', tone: 'accent', truncate: 1, '<-_text': '$row.shown' },
            base: { component: 'text', '<-_text': '$row.base' },
            value: { component: 'textField', titlePosition: 'hidden', '<-value': '$row.value', '<-_label': '$row.label', '<-_placeholder': '$row.placeholder', '@id': 'translationValue' }
        }
    };
}

/**
 * The Locale view as a page of Magnetic's (docs/design/magnetic-editor-locale.md): the app's languages with how much of
 * each is translated, and its texts, each with its translation in the language picked. The page script (`views.ts`)
 * drives it through `$.data.locale` and hears it through the ids of its nodes only (`LOCALE_HEARING`):
 *
 * - It writes `languages` (one record per language: `id` and `code` its code, `name`, `count` (how many texts it has
 *   translated, Default, or that it is saved with its first translation), `translate` and `remove` (the names of its
 *   buttons), `isDefault`, `notDefault`, `saved` (false for a language the page holds until its first translation)),
 *   `addOptions` (Add a language's choices: never the default or a language held, and Another code) with `newLanguage`,
 *   `otherLanguage` and `noOther`, `defaultLanguage` (the default, or the language chosen and not yet made it) with
 *   `defaultOptions` (the default and the languages added and offered that hold no translations, in an order a new
 *   default does not change), `stale` with `noStale`, `language` with
 *   `languageOptions` (never the default), `where` with `whereOptions` (`all`, `app`, `screen-<name>`), `onlyMissing`,
 *   `rows` (one record per text shown: `id` its tree and path, `where`, `part`, `base`, `value`, `label`,
 *   `placeholder` the component's own translation, `shown` its where and part in a line), `hasRows` with `noRows`,
 *   `empty` (why no row shows), `noMore`, `linked` with `noLinked`, `preview` with `previewOptions` (the default, the
 *   app's languages and the library's, a library language the app lacks named as built-in texts only), `status`,
 *   `refusal` with `noRefusal`, and `noBack`.
 * - It hears `translate` and `removeLanguage` with a language's code, `chooseNew` with Add a language's choice (and
 *   keeps it and the code typed), `addLanguage`, `removeStale`, `chooseDefault` with the language chosen in
 *   "The app's texts are written in", `setDefault` (Make it the default language), `translation` with a text's row and the value typed,
 *   `pickLanguage`, `pickWhere` and `pickMissing` with the choice's value, `more`, `choosePreview` with the language
 *   chosen in Show the app in (and keeps it), `previewBoard` (Show on the board), `previewRun` (Open the run page,
 *   whose address the page script opens: no URL is in the page), and `back` (to Statenet).
 */
export const LOCALE: PageSpec = pageSpec({
    records: [{ path: L, model: LOCALE_APP }],
    name: LOCALE_APP,
    title: 'Locale',
    themed: true,
    required: hearingIds(LOCALE_HEARING),
    sample: {
        [L]: {
            languages: [
                { id: 'en', code: 'en', name: 'English · en', count: 'Default', translate: '', remove: '', isDefault: true, notDefault: false, saved: true },
                { id: 'de', code: 'de', name: 'German · de', count: '1 of 2 translated', translate: 'Translate into German', remove: 'Remove German', isDefault: false, notDefault: true, saved: true }
            ],
            addOptions: { fr: { _label: 'French' }, other: { _label: 'Another code' } },
            newLanguage: '',
            otherLanguage: '',
            noOther: true,
            defaultLanguage: 'en',
            defaultOptions: { en: { _label: 'English (not set)' }, fr: { _label: 'French' } },
            language: 'de',
            languageOptions: { de: { _label: 'German' } },
            where: 'all',
            whereOptions: { all: { _label: 'All' }, app: { _label: 'The app itself' }, 'screen-home': { _label: 'Home' } },
            rows: [
                { id: 'home:root.children.title._text', where: 'Home', part: 'title', base: 'Orders', value: 'Bestellungen', label: 'title in German', placeholder: '', shown: 'Home · title' },
                { id: 'home:root.children.add._title', where: 'Home', part: 'add', base: 'Add', value: '', label: 'add in German', placeholder: '', shown: 'Home · add' }
            ],
            hasRows: true,
            noRows: false,
            linked: 'Linked texts follow their data and are not translated here: 2',
            noLinked: false,
            preview: 'en',
            previewOptions: { en: { _label: 'English' }, de: { _label: 'German' }, es: { _label: 'Spanish (built-in texts only)' }, fr: { _label: 'French (built-in texts only)' } }
        }
    },
    models: {
        [LOCALE_APP]: [
            field('languages', 'array', []),
            field('addOptions', 'object', {}),
            field('newLanguage', 'string', ''),
            field('otherLanguage', 'string', ''),
            field('noOther', 'boolean', true),
            field('defaultLanguage', 'string', ''),
            field('defaultOptions', 'object', {}),
            field('stale', 'string', ''),
            field('noStale', 'boolean', true),
            field('language', 'string', ''),
            field('languageOptions', 'object', {}),
            field('where', 'string', 'all'),
            field('whereOptions', 'object', {}),
            field('onlyMissing', 'boolean', false),
            field('rows', 'array', []),
            field('hasRows', 'boolean', false),
            field('noRows', 'boolean', true),
            field('empty', 'string', ''),
            field('noMore', 'boolean', true),
            field('linked', 'string', ''),
            field('noLinked', 'boolean', true),
            field('preview', 'string', ''),
            field('previewOptions', 'object', {}),
            field('status', 'string', ''),
            field('refusal', 'string', ''),
            field('noRefusal', 'boolean', true),
            field('refusalOpen', 'boolean', true),
            field('noBack', 'boolean', true)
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
                            back: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.backToGraph'], 'own:hidden': `${L}.noBack`, '@id': 'back' },
                            status: { component: 'text', textRole: 'caption', muted: true, placement: { grow: 1 }, align: 'end', '<-_text': `${L}.status` }
                        }
                    },
                    refused: { component: 'alert', tone: 'danger', '<-_text': `${L}.refusal`, dismissible: true, 'own:hidden': `${L}.noRefusal`, 'own:open': `${L}.refusalOpen`, '@id': 'refused' },
                    languagesTitle: { component: 'text', textRole: 'label', _text: t['views.locale.languages'] },
                    // The translations whose texts are gone, above the list, with the way to remove them
                    staleLine: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center', collapseBelow: 'sm' },
                        'own:hidden': `${L}.noStale`,
                        children: {
                            stale: { component: 'alert', tone: 'warning', placement: { grow: 1 }, '<-_text': `${L}.stale` },
                            removeStale: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.locale.removeStale'], '@id': 'removeStale' }
                        }
                    },
                    // One column of rows that grow with what they hold: on a phone a row stacks its name and buttons
                    languages: {
                        component: 'recordGrid',
                        theme: { recordgrid: { itemmin: '100%', itemheight: 'calc({size.control.md} * 1.5)' } },
                        '<-records': `${L}.languages`,
                        row: languageRow()
                    },
                    // Add a language: one of the common languages, or another code typed; it is saved with its first translation
                    add: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            newLanguage: { component: 'selectField', _label: t['views.locale.add'], placement: { grow: 1 }, '<-options': `${L}.addOptions`, '<-value': `${L}.newLanguage`, '@id': 'newLanguage' },
                            otherLanguage: { component: 'textField', _label: t['views.locale.other'], _placeholder: t['views.locale.otherHint'], placement: { grow: 1 }, '<-value': `${L}.otherLanguage`, 'own:hidden': `${L}.noOther`, '@id': 'otherLanguage' },
                            addLanguage: { component: 'button', variant: 'outline', _title: t['views.locale.addButton'], '@id': 'addLanguage' }
                        }
                    },
                    // The language the app's texts are written in: chosen, then made the default with the button; naming it moves no text
                    writtenIn: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            defaultLanguage: { component: 'selectField', _label: t['views.locale.writtenIn'], placement: { grow: 1 }, '<-options': `${L}.defaultOptions`, '<-value': `${L}.defaultLanguage`, '@id': 'defaultLanguage' },
                            setDefault: { component: 'button', variant: 'outline', _title: t['views.locale.makeDefault'], '@id': 'setDefault' }
                        }
                    },
                    textsTitle: { component: 'text', textRole: 'label', _text: t['views.locale.texts'] },
                    choices: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            language: { component: 'selectField', _label: t['views.locale.into'], placement: { grow: 1 }, '<-options': `${L}.languageOptions`, '<-value': `${L}.language`, '@id': 'language' },
                            where: { component: 'selectField', _label: t['views.locale.where'], placement: { grow: 1 }, '<-options': `${L}.whereOptions`, '<-value': `${L}.where`, '@id': 'where' },
                            onlyMissing: { component: 'checkField', _label: t['views.locale.onlyMissing'], placement: { grow: 1 }, '<-checked': `${L}.onlyMissing`, '@id': 'onlyMissing' }
                        }
                    },
                    empty: { component: 'text', muted: true, '<-_text': `${L}.empty`, 'own:hidden': `${L}.hasRows` },
                    // One column of rows that grow with their text: a long text wraps instead of being cut off
                    rows: {
                        component: 'recordGrid',
                        theme: { recordgrid: { itemmin: '100%', itemheight: 'calc({size.control.md} * 3)' } },
                        'own:hidden': `${L}.noRows`,
                        '<-records': `${L}.rows`,
                        row: textRow()
                    },
                    moreRows: { component: 'button', size: 'sm', variant: 'outline', _title: t['views.locale.more'], 'own:hidden': `${L}.noMore`, '@id': 'moreRows' },
                    linked: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${L}.linked`, 'own:hidden': `${L}.noLinked` },
                    // Show the app in: the language the board or the run page shows the app in, which saves nothing
                    showIn: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'end', collapseBelow: 'sm' },
                        children: {
                            previewLanguage: { component: 'selectField', _label: t['views.locale.showIn'], placement: { grow: 1 }, '<-options': `${L}.previewOptions`, '<-value': `${L}.preview`, '@id': 'previewLanguage' },
                            previewBoard: { component: 'button', variant: 'outline', _title: t['views.locale.showBoard'], '@id': 'previewBoard' },
                            previewRun: { component: 'button', variant: 'outline', _title: t['views.locale.openRun'], '@id': 'previewRun' }
                        }
                    }
                }
            }
        };
    }
});
