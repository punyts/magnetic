import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations } from '../../pages/PageSpec.js';
import { AREA_HEIGHT, field, narrow, PANEL_WIDTH, wide } from '../board/pages.js';
import { kicker, panelColumn } from '../board/panel.js';
import { saveBar, saveBarField, saveBarHearing } from '../board/saveBar.js';
import { countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { noPanel } from './board.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.locale;
/** The page's record */
const D = '$.data.locale';
const P = `${D}.panel`;
const t = m2En;

/**
 * What the Locale page hears: the filters (layer, app, missing only, the Translation column's language), the owner's
 * languages (add, remove), the texts (a table on a desktop, a list on a phone), the panel's fields, its saves (here,
 * shared with every app, and the save bar's "Save to N apps" / "Copy for one app") and the agent's question
 */
export const LOCALE_HEARING: Hearing = {
    'layer.change': { name: 'layer' },
    'everyApp.change': { name: 'everyApp' },
    'appPick.change': { name: 'pickApp' },
    'missing.change': { name: 'missing' },
    'langPick.change': { name: 'pickLang' },
    'addPick.change': { keep: `${D}.addLanguage` },
    'addLanguage.press': { name: 'addLanguage', from: `${D}.addLanguage` },
    'langRemove.press': { name: 'removeLanguage', from: 'row.id' },
    'texts.select': { name: 'select' },
    'phoneTexts.select': { name: 'select' },
    'langValue.change': { name: 'edit', from: 'row', merge: 'value' },
    'saveHere.press': { name: 'saveHere' },
    'share.press': { name: 'share' },
    ...saveBarHearing(P),
    'askText.change': { keep: `${D}.ask` },
    'askAgent.press': { name: 'ask', from: `${D}.ask` }
};

const MODEL: ModelOperations = [
    field('title', 'string', ''),
    field('ownerName', 'string', ''),
    field('rows', 'array', []),
    field('hasRows', 'boolean', false),
    field('noRows', 'boolean', true),
    field('languages', 'array', []),
    field('noLanguages', 'boolean', true),
    field('hasLanguages', 'boolean', false),
    field('language', 'string', ''),
    field('languageOptions', 'array', []),
    field('layer', 'string', 'all'),
    field('missing', 'boolean', false),
    field('missingCount', 'number', 0),
    field('app', 'string', ''),
    field('allApps', 'boolean', true),
    field('appOptions', 'array', []),
    field('noAppFilter', 'boolean', false),
    field('addOptions', 'array', []),
    field('addLanguage', 'string', ''),
    field('noAdd', 'boolean', true),
    field('selected', 'string', ''),
    field('panel', 'object', noPanel()),
    field('revisions', 'object', { owner: 0, apps: {} }),
    field('ask', 'string', ''),
    field('sent', 'boolean', false),
    field('notSent', 'boolean', true)
];

const SAMPLE: Json = {
    title: 'Northwind',
    ownerName: 'Northwind',
    rows: [
        { id: 'tsample1', source: 'Orders', component: 'text', part: 'title', where: 'Orders · Home', noWhere: false, value: 'Bestellungen', missing: false, present: true, layerNot_app: false, layerNot_owner: true, layerNot_component: true, layerName: '', changed: false, unchanged: true, selected: false },
        { id: 'tsample2', source: 'Save', component: 'button', part: 'save', where: '', noWhere: true, value: '', missing: true, present: false, layerNot_app: true, layerNot_owner: false, layerNot_component: true, layerName: 'Northwind', changed: false, unchanged: true, selected: false }
    ],
    hasRows: true,
    noRows: false,
    languages: [{ id: 'de', name: 'German', percent: 50, missing: 1, noRemove: false }],
    noLanguages: false,
    language: 'de',
    languageOptions: [{ id: 'de', name: 'German' }],
    noAdd: false,
    addOptions: [{ id: 'fr', name: 'French' }]
};

const text = (path: string, extra: Json = {}): Json => ({ component: 'text', '<-_text': path, ...extra });
const words = (value: string, extra: Json = {}): Json => ({ component: 'text', _text: value, ...extra });
const row = (children: Json, extra: Json = {}): Json => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'center', wrap: true }, children, ...extra });
const column = (children: Json, extra: Json = {}): Json => ({ component: 'panel', padding: 'none', layout: { type: 'column', gap: 'sm' }, children, ...extra });

/** A row's layer tags, as badges: the app's, the owner's (by name) or the component's (by name), and "changed by the owner" */
function layerTags(base: string): Json {
    return row(
        {
            app: { component: 'badge', size: 'sm', tone: 'accent', _text: t('m2.locale.tag.app'), '<-hidden': `${base}.layerNot_app` },
            owner: { component: 'badge', size: 'sm', tone: 'info', '<-_text': `${base}.layerName`, '<-hidden': `${base}.layerNot_owner` },
            component: { component: 'badge', size: 'sm', tone: 'neutral', '<-_text': `${base}.component`, '<-hidden': `${base}.layerNot_component` },
            changed: { component: 'badge', size: 'sm', tone: 'warning', _text: t('m2.locale.changedTag'), '<-hidden': `${base}.unchanged` }
        },
        { layout: { type: 'row', gap: 'sm', align: 'center', wrap: true } }
    );
}

/** A row's translation in the language picked, or "missing" */
function translation(base: string): Json {
    return row({
        value: text(`${base}.value`),
        missing: { component: 'badge', size: 'sm', tone: 'warning', _text: t('m2.locale.missingTag'), '<-hidden': `${base}.present` }
    });
}

/** The filters: layer, every app or one, missing only */
function filters(): Json {
    return row({
        layer: {
            component: 'segmented',
            size: 'sm',
            _label: t('m2.locale.layer.label'),
            options: { all: { _label: t('m2.locale.layer.all') }, app: { _label: t('m2.locale.layer.app') }, owner: { _label: t('m2.locale.layer.owner') }, component: { _label: t('m2.locale.layer.component') } },
            '<-value': `${D}.layer`,
            '@id': 'layer'
        },
        everyApp: { component: 'chip', selectable: true, _text: t('m2.locale.everyApp'), '<-selected': `${D}.allApps`, '<-hidden': `${D}.noAppFilter`, '@id': 'everyApp' },
        appPick: { component: 'select', size: 'sm', _label: t('m2.locale.pickApp'), optionValue: 'id', optionLabel: 'name', '<-options': `${D}.appOptions`, '<-value': `${D}.app`, '<-hidden': `${D}.noAppFilter`, '@id': 'appPick' },
        missing: { component: 'chip', selectable: true, tone: 'warning', _text: t('m2.locale.missing'), '<-selected': `${D}.missing`, '@id': 'missing' }
    });
}

/** The owner's languages: each with how much is translated and Remove; Add a language */
function languages(): Json {
    return column({
        heading: words(t('m2.locale.languages'), { textRole: 'label' }),
        none: { component: 'text', textRole: 'caption', muted: true, _text: t('m2.locale.noLanguages'), '<-hidden': `${D}.hasLanguages` },
        list: {
            component: 'list',
            key: 'id',
            rowHeight: 'sm',
            '<-items': `${D}.languages`,
            '<-hidden': `${D}.noLanguages`,
            row: row({
                name: text('$row.name', { textRole: 'label' }),
                percent: row({ value: text('$row.percent', { textRole: 'caption' }), words: words(t('m2.locale.translated'), { textRole: 'caption', muted: true }) }, { layout: { type: 'row', gap: 'none', align: 'center' } }),
                remove: { component: 'button', size: 'sm', variant: 'ghost', tone: 'danger', _title: t('m2.locale.removeLanguage'), '<-hidden': '$row.noRemove', '@id': 'langRemove' }
            })
        },
        add: row(
            {
                pick: { component: 'select', size: 'sm', _label: t('m2.locale.addPick'), optionValue: 'id', optionLabel: 'name', '<-options': `${D}.addOptions`, '<-value': `${D}.addLanguage`, '@id': 'addPick' },
                button: { component: 'button', size: 'sm', variant: 'outline', icon: 'plus', _title: t('m2.locale.addLanguage'), '@id': 'addLanguage' }
            },
            { '<-hidden': `${D}.noAdd` }
        )
    });
}

/** The texts: a table on a desktop (Text with its tags, Where, Source, Translation), a list of the same on a phone */
function texts(): Json {
    const textCell = column({ part: text('$row.part', { textRole: 'label' }), tags: layerTags('$row') }, { layout: { type: 'column', gap: 'none' } });
    const wherePlaceholder = { component: 'text', muted: true, '<-_text': '$row.where' };
    return {
        component: 'panel',
        padding: 'none',
        placement: { grow: 1 },
        layout: { type: 'adhoc', clip: true },
        children: {
            table: {
                component: 'table',
                key: 'id',
                selectable: 'single',
                density: 'compact',
                placement: { x: '0px', y: '0px', width: wide('0px', '100%'), bottom: '0px' },
                '<-items': `${D}.rows`,
                '<-selected': `${D}.selected`,
                _empty: t('m2.locale.noRows'),
                columns: {
                    text: { _title: t('m2.locale.column.text'), field: 'part', width: '2fr', cell: textCell },
                    where: { _title: t('m2.locale.column.where'), field: 'where', width: '1fr', cell: wherePlaceholder },
                    source: { _title: t('m2.locale.column.source'), field: 'source', width: '2fr' },
                    translation: { _title: t('m2.locale.column.translation'), field: 'value', width: '2fr', cell: translation('$row') }
                },
                '@id': 'texts'
            },
            list: {
                component: 'list',
                key: 'id',
                selectable: 'single',
                divided: true,
                rowHeight: 'xl',
                placement: { x: '0px', y: '0px', width: narrow('100%', '0px'), bottom: '0px' },
                '<-items': `${D}.rows`,
                '<-selected': `${D}.selected`,
                _empty: t('m2.locale.noRows'),
                row: column({ head: row({ part: text('$row.part', { textRole: 'label' }), tags: layerTags('$row') }), source: text('$row.source', { muted: true }), translation: translation('$row') }, { layout: { type: 'column', gap: 'none' } }),
                '@id': 'phoneTexts'
            }
        }
    };
}

/** The panel: one text in each language, where it shows, which layer, and its saves */
function panel(): Json {
    const layerWord = (code: string, key: string): Json => words(t(key), { textRole: 'caption', muted: true, '<-hidden': `${P}.layerNot_${code}` });
    return panelColumn({
        pick: { component: 'text', muted: true, _text: t('m2.locale.pick'), '<-hidden': `${P}.some` },
        text: column(
            {
                kicker: row({ app: { ...kicker(t('m2.locale.kicker.app')), '<-hidden': `${P}.layerNot_app` }, owner: { ...kicker(t('m2.locale.kicker.owner')), '<-hidden': `${P}.layerNot_owner` }, component: { ...kicker(t('m2.locale.kicker.component')), '<-hidden': `${P}.layerNot_component` } }, { layout: { type: 'row', gap: 'none', align: 'center' } }),
                title: text(`${P}.title`, { textRole: 'heading', element: 'h2' }),
                source: row({ label: words(t('m2.locale.source'), { muted: true }), value: text(`${P}.source`) }),
                changed: { component: 'badge', size: 'sm', tone: 'warning', _text: t('m2.locale.changedTag'), '<-hidden': `${P}.unchanged` },
                fields: {
                    component: 'list',
                    key: 'id',
                    rowHeight: 'xl',
                    '<-items': `${P}.fields`,
                    row: column(
                        {
                            value: { component: 'textField', '<-_label': '$row.name', '<-value': '$row.value', '<-_placeholder': '$row.placeholder', '<-readonly': '$row.readonly', '@id': 'langValue' },
                            missing: { component: 'text', textRole: 'caption', tone: 'warning', _text: t('m2.locale.fieldMissing'), '<-hidden': '$row.present' }
                        },
                        { layout: { type: 'column', gap: 'none' } }
                    )
                },
                where: column({
                    heading: words(t('m2.locale.whereShows'), { textRole: 'label' }),
                    places: {
                        component: 'list',
                        key: 'id',
                        rowHeight: 'sm',
                        '<-items': `${P}.places`,
                        row: row({ app: text('$row.app'), screen: text('$row.screen', { muted: true, '<-hidden': '$row.noScreen' }), part: text('$row.part', { textRole: 'caption', muted: true }) })
                    }
                }),
                layer: column({
                    heading: words(t('m2.locale.layer'), { textRole: 'label' }),
                    which: row({ app: layerWord('app', 'm2.locale.layer.appWord'), owner: layerWord('owner', 'm2.locale.layer.ownerWord'), component: layerWord('component', 'm2.locale.layer.componentWord'), name: text(`${P}.layerName`) }),
                    uses: row({ usedBy: words(t('m2.board.usedBy'), { textRole: 'caption', muted: true }), count: text(`${P}.uses`, { textRole: 'caption' }), words: countWord(P, 'uses', t('m2.board.app'), t('m2.board.apps'), { textRole: 'caption' }) }),
                    nearest: words(t('m2.locale.nearest'), { textRole: 'caption', muted: true })
                }),
                actions: row({
                    save: { component: 'button', variant: 'solid', _title: t('m2.locale.save'), '<-hidden': `${P}.noSaveHere`, '@id': 'saveHere' },
                    share: { component: 'button', variant: 'outline', _title: t('m2.locale.share'), '<-hidden': `${P}.noShare`, '@id': 'share' }
                }),
                saveBar: saveBar(P),
                ask: column(
                    {
                        question: { component: 'textField', _label: t('m2.locale.askText'), '<-value': `${D}.ask`, '@id': 'askText' },
                        send: { component: 'button', variant: 'soft', _title: t('m2.locale.ask'), '@id': 'askAgent' },
                        sent: { component: 'text', textRole: 'caption', tone: 'success', _text: t('m2.locale.sent'), '<-hidden': `${D}.notSent` }
                    },
                    { '<-hidden': `${P}.noAsk` }
                )
            },
            { layout: { type: 'column', gap: 'md' }, '<-hidden': `${P}.none` }
        )
    });
}

/** The Locale page's spec (S7): the board of texts beside the panel, and on a phone the texts above the panel */
export const LOCALE_SPEC = pageSpec({
    records: [{ path: D, model: INFO.name }],
    name: INFO.name,
    title: `Magnetic 2: ${t('m2.locale.locale.title')}`,
    themed: false,
    theme: M2_PAGE_THEME,
    required: hearingIds(LOCALE_HEARING),
    keys: ['main', 'side'],
    sample: { [D]: SAMPLE },
    models: { [INFO.name]: [...MODEL, saveBarField()] },
    definition: () => ({
        title: `Magnetic 2: ${t('m2.locale.locale.title')}`,
        data: { locale: { model: INFO.name, scope: 'person' } },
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
                            padding: 'md',
                            placement: { x: '0px', y: '0px', width: narrow('100%', `calc(100% - ${PANEL_WIDTH})`), height: wide('55%', '100%') },
                            layout: { type: 'column', gap: 'md' },
                            children: {
                                head: column({ title: text(`${D}.title`, { textRole: 'heading', element: 'h2' }), label: words(t('m2.locale.label'), { textRole: 'caption', muted: true }) }, { layout: { type: 'column', gap: 'none' } }),
                                filters: filters(),
                                languages: languages(),
                                showIn: row(
                                    {
                                        label: words(t('m2.locale.showIn'), { muted: true }),
                                        pick: { component: 'select', size: 'sm', _label: t('m2.locale.showIn'), optionValue: 'id', optionLabel: 'name', '<-options': `${D}.languageOptions`, '<-value': `${D}.language`, '@id': 'langPick' }
                                    },
                                    { '<-hidden': `${D}.noLanguages` }
                                ),
                                texts: texts()
                            }
                        },
                        side: {
                            component: 'panel',
                            padding: 'none',
                            bordered: true,
                            elevation: 'flat',
                            placement: { right: '0px', y: narrow('55%', '0px'), width: narrow('100%', PANEL_WIDTH), bottom: '0px' },
                            layout: { type: 'column', gap: 'none' },
                            children: { body: panel() }
                        }
                    }
                }
            }
        }
    })
});

/**
 * The script: loads the board for the address (org, the app of an app's Locale, and the filters and selection of the
 * query) into `$.data.locale`, turns the filters and the selection into the address, and posts the saves and language
 * changes at the revisions it read. Data only
 */
export const LOCALE_SCRIPT = String.raw`const D = page.data;
let record = { revisions: { owner: 0, apps: {} }, panel: {} };
let edits = {};
const where = () => ({ org: page.place.params.orgId || 'me', page: page.place.params.appId || '' });
async function load() {
    const q = page.place.query || {};
    const at = where();
    const query = new URLSearchParams({ org: at.org, page: at.page, app: q.app || '', layer: q.layer || '', missing: q.missing || '', lang: q.lang || '', sel: q.sel || '' });
    record = await page.get('/m2/api/locale/board?' + query.toString());
    edits = {};
    page.write(D, record);
}
const reload = () => load().catch(() => undefined);
page.on('route', reload);
page.on('layer', (value) => page.query('layer', value === 'all' ? '' : value));
page.on('everyApp', (on) => { if (on) page.query('app', ''); });
page.on('pickApp', (value) => page.query('app', value || ''));
page.on('missing', (on) => page.query('missing', on ? 'true' : ''));
page.on('pickLang', (value) => page.query('lang', value || ''));
page.on('select', (keys) => {
    const id = Array.isArray(keys) ? keys[0] : keys;
    page.select(typeof id === 'string' && id !== '' ? 'text:' + id : '');
});
page.on('edit', (row) => { if (row && typeof row.id === 'string') edits[row.id] = String(row.value == null ? '' : row.value); });
async function owner(change) {
    await page.post('/m2/api/locale/owner', { ...where(), change, revision: record.revisions.owner });
    await load();
}
page.on('addLanguage', (code) => { if (code) owner({ op: 'addLanguage', language: code }).catch(() => undefined); });
page.on('removeLanguage', (code) => { if (code) owner({ op: 'removeLanguage', language: code }).catch(() => undefined); });
async function save(to, copyFor) {
    if (!record.selected) return;
    await page.post('/m2/api/locale/save', { ...where(), id: record.selected, values: edits, to, ...(copyFor ? { copyFor } : {}), ...(to === 'all' ? { uses: record.panel.uses } : {}), revisions: record.revisions });
    await load();
}
page.on('saveHere', () => { save('here').catch(() => undefined); });
page.on('share', () => { save('share').catch(() => undefined); });
page.on('saveAll', () => { save('all').catch(() => undefined); });
page.on('saveCopy', (appId) => { if (appId) save('copy', appId).catch(() => undefined); });
page.on('ask', async (text) => {
    const words = String(text || '').trim();
    const appId = record.panel && record.panel.appId;
    if (words === '' || !appId) return;
    page.focus(record.panel.focus || [], record.panel.title || '');
    await page.post('/edit/' + encodeURIComponent(appId) + '/turns', { text: words, focus: record.panel.focus || [] }).catch(() => undefined);
    page.write(D + '.sent', true);
    page.write(D + '.notSent', false);
    page.write(D + '.ask', '');
});
`;

/** The Locale page (S7) as magnetic2 registers it */
export const LOCALE_PAGE: M2Page = { spec: LOCALE_SPEC, hearing: LOCALE_HEARING, script: m2PageScript(INFO.name, LOCALE_SCRIPT) };
