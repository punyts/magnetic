import { hiddenBy } from '../pages/own.js';
import { pageSpec } from '../pages/PageSpec.js';
import type { PageSpec } from '../pages/PageSpec.js';
import { textsOf } from '../http/text.js';
import { hearingIds } from '../http/raised.js';
import type { Hearing } from '../http/raised.js';

/** The app name of the Locale view's page, in every workspace that has it */
export const LOCALE_APP = 'magnetic-locale';

/** The most texts the list shows before Show more, and how many more each press shows */
export const LOCALE_PAGE_ROWS = 100;

const L = '$.data.locale';

/**
 * What the page script hears of the Locale view (src/http/raised.ts): a language's Translate picks it to translate
 * into, the three choices of the texts list change what it shows, and Show more shows the next rows
 */
export const LOCALE_HEARING: Hearing = {
    'back.press': { name: 'back' },
    'refused.close': { name: 'dismiss' },
    'languageTranslate.press': { name: 'translate', from: 'row.id' },
    'language.change': { name: 'pickLanguage' },
    'where.change': { name: 'pickWhere' },
    'onlyMissing.change': { name: 'pickMissing' },
    'moreRows.press': { name: 'more' }
};

const field = (name: string, type: string, value: unknown): Record<string, unknown> => ({ op: 'set', field: name, type, default: value });

/** One language's row: its name and code, how many texts are translated (or Default), and Translate, named with the language */
function languageRow(): Record<string, unknown> {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center' },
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
            translate: { component: 'button', size: 'sm', variant: 'outline', '<-_title': '$row.translate', ...hiddenBy('$row.isDefault'), '@id': 'languageTranslate' }
        }
    };
}

/** One text's row: where it is, the text in the default language (whole, on as many lines as it needs), and its translation in the language picked */
function textRow(): Record<string, unknown> {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            shown: { component: 'text', textRole: 'caption', tone: 'accent', truncate: 1, '<-_text': '$row.shown' },
            base: { component: 'text', '<-_text': '$row.base' },
            value: { component: 'textField', readonly: true, titlePosition: 'hidden', '<-value': '$row.value', '<-_label': '$row.label', '<-_placeholder': '$row.placeholder' }
        }
    };
}

/**
 * The Locale view as a page of Magnetic's (docs/design/magnetic-editor-locale.md): the app's languages with how much of
 * each is translated, and its texts, each with its translation in the language picked. The page script (`views.ts`)
 * drives it through `$.data.locale` and hears it through the ids of its nodes only (`LOCALE_HEARING`):
 *
 * - It writes `languages` (one record per language: `id` and `code` its code, `name`, `count` (how many texts it has
 *   translated, or Default), `translate` (the name of its Translate button), `isDefault`, `notDefault`, `saved`),
 *   `stale` with `noStale`, `language` with
 *   `languageOptions` (never the default), `where` with `whereOptions` (`all`, `app`, `screen-<name>`), `onlyMissing`,
 *   `rows` (one record per text shown: `id` its tree and path, `where`, `part`, `base`, `value`, `label`,
 *   `placeholder` the component's own translation, `shown` its where and part in a line), `hasRows` with `noRows`,
 *   `empty` (why no row shows), `noMore`, `linked` with `noLinked`, `status`, `refusal` with `noRefusal`, and `noBack`.
 * - It hears `translate` with a language's code, `pickLanguage`, `pickWhere` and `pickMissing` with the choice's value,
 *   `more`, and `back` (to Statenet).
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
                { id: 'en', code: 'en', name: 'English · en', count: 'Default', translate: '', isDefault: true, notDefault: false, saved: true },
                { id: 'de', code: 'de', name: 'German · de', count: '1 of 2 translated', translate: 'Translate into German', isDefault: false, notDefault: true, saved: true }
            ],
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
            noLinked: false
        }
    },
    models: {
        [LOCALE_APP]: [
            field('languages', 'array', []),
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
                    stale: { component: 'alert', tone: 'warning', '<-_text': `${L}.stale`, 'own:hidden': `${L}.noStale` },
                    languages: { component: 'list', divided: true, rowHeight: 'xl', '<-items': `${L}.languages`, row: languageRow() },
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
                    linked: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${L}.linked`, 'own:hidden': `${L}.noLinked` }
                }
            }
        };
    }
});
