import { hearingIds } from '../../http/raised.js';
import type { Hearing } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { pageSpec } from '../../pages/PageSpec.js';
import type { ModelOperations } from '../../pages/PageSpec.js';
import { boxTheme, fieldTheme, foot, heading, SPACER, top } from '../app/look.js';
import { AREA_HEIGHT, field, FLAT_PANELS, narrow, PANEL_BORDERS, sideFields, sidePanel, wide } from '../board/pages.js';
import { kicker, panelColumn } from '../board/panel.js';
import { saveBar, saveBarField, saveBarHearing } from '../board/saveBar.js';
import { choice, coded, countWord } from '../board/words.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import { M2_PAGE_THEME } from '../theme.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { noPanel, TEXT_KINDS } from './board.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.locale;
/** The page's record */
const D = '$.data.locale';
const P = `${D}.panel`;
const t = m2En;

/**
 * What the Locale page hears: the filter chips (layer, every app or the app's chip, missing only), the texts (rows of
 * the table), the panel's two language fields, its saves (here, shared with every app, and the save bar's "Save to N
 * apps" / "Copy for one app"), Add a language (the top bar's button opens the panel's form) and the agent's question
 */
export const LOCALE_HEARING: Hearing = {
    'layerAll.change': { name: 'layer', send: 'all' },
    'layerApp.change': { name: 'layer', send: 'app' },
    'layerOwner.change': { name: 'layer', send: 'owner' },
    'layerComponent.change': { name: 'layer', send: 'component' },
    'everyApp.change': { name: 'pickApp', send: '' },
    'chipApp.change': { name: 'pickChip' },
    'missing.change': { name: 'missing' },
    'texts.select': { name: 'select' },
    'lang1Value.change': { name: 'edit1' },
    'lang1Missing.change': { name: 'edit1' },
    'lang2Value.change': { name: 'edit2' },
    'lang2Missing.change': { name: 'edit2' },
    'saveHere.press': { name: 'saveHere' },
    'share.press': { name: 'share' },
    ...saveBarHearing(P),
    'askAgent.press': { name: 'ask' },
    'addPick.change': { keep: `${D}.addLanguage` },
    'addConfirm.press': { name: 'addLanguage', from: `${D}.addLanguage` },
    'addCancel.press': { name: 'addCancel' },
    'langRemove.press': { name: 'removeLanguage', from: 'row.id' }
};

const MODEL: ModelOperations = [
    field('title', 'string', ''),
    field('ownerName', 'string', ''),
    field('sourceName', 'string', ''),
    field('lang1', 'object', { id: '', name: '', percent: 0 }),
    field('lang2', 'object', { id: '', name: '', percent: 0 }),
    field('noLang1', 'boolean', true),
    field('noLang2', 'boolean', true),
    field('rows', 'array', []),
    field('hasRows', 'boolean', false),
    field('noRows', 'boolean', true),
    field('hasTexts', 'boolean', true),
    field('notFilteredOut', 'boolean', true),
    field('languages', 'array', []),
    field('noLanguages', 'boolean', true),
    field('hasLanguages', 'boolean', false),
    field('language', 'string', ''),
    field('layer', 'string', 'all'),
    field('layerOn_all', 'boolean', true),
    field('layerOn_app', 'boolean', false),
    field('layerOn_owner', 'boolean', false),
    field('layerOn_component', 'boolean', false),
    field('missing', 'boolean', false),
    field('missingCount', 'number', 0),
    field('app', 'string', ''),
    field('allApps', 'boolean', true),
    field('everyLit', 'boolean', false),
    field('chipApp', 'string', ''),
    field('chipName', 'string', ''),
    field('chipOn', 'boolean', false),
    field('noChip', 'boolean', true),
    field('noAppFilter', 'boolean', false),
    field('addOptions', 'array', []),
    field('addLanguage', 'string', ''),
    field('adding', 'boolean', false),
    field('notAdding', 'boolean', true),
    field('noAdd', 'boolean', true),
    field('selected', 'string', ''),
    field('panel', 'object', noPanel()),
    field('revisions', 'object', { owner: 0, apps: {} }),
    field('ask', 'string', ''),
    field('sent', 'boolean', false),
    field('notSent', 'boolean', true)
];

/** The words of each kind of text (`TEXT_KINDS`) */
const KIND_WORDS: Record<(typeof TEXT_KINDS)[number], string> = Object.fromEntries(TEXT_KINDS.map((kind) => [kind, t(`m2.locale.kind.${kind}` as Parameters<typeof t>[0])])) as Record<(typeof TEXT_KINDS)[number], string>;

const sampleRow = (id: string, kind: string, layer: string, where: string, whereKind: string, source: string, v1: string, v2: string, extra: Json = {}): Json => ({
    id,
    source,
    component: '',
    part: source,
    kindCoded: true,
    ...Object.fromEntries(TEXT_KINDS.map((each) => [`kindNot_${each}`, each !== kind])),
    where,
    ...Object.fromEntries(['place', 'apps', 'every', 'property'].map((each) => [`whereNot_${each}`, each !== whereKind])),
    v1,
    miss1: v1 === '',
    has1: v1 !== '',
    v2,
    miss2: v2 === '',
    has2: v2 !== '',
    uses: 2,
    usesOne: false,
    usesMany: true,
    ...Object.fromEntries(['app', 'owner', 'component'].map((each) => [`layerNot_${each}`, each !== layer])),
    layerName: 'Northwind',
    changed: false,
    unchanged: true,
    selected: false,
    notSelected: true,
    ...extra
});

const SAMPLE: Json = {
    title: 'Northwind',
    ownerName: 'Northwind',
    sourceName: 'English',
    lang1: { id: 'de', name: 'Deutsch', percent: 98 },
    lang2: { id: 'fr', name: 'Français', percent: 91 },
    noLang1: false,
    noLang2: false,
    rows: [
        sampleRow('tsample1', 'statLabel', 'app', 'Orders desk · Home', 'place', 'Open orders', 'Offene Bestellungen', 'Commandes ouvertes'),
        sampleRow('tsample2', 'emptyList', 'app', 'Orders desk · Orders', 'place', 'No orders yet', 'Noch keine Bestellungen', '', { selected: true, notSelected: false }),
        sampleRow('tsample3', 'field', 'owner', '', 'apps', 'Customer', 'Kunde', 'Client'),
        sampleRow('tsample4', 'table', 'component', 'empty table', 'property', 'Nothing here', 'Hier ist nichts', 'Rien ici', { changed: true, unchanged: false })
    ],
    hasRows: true,
    noRows: false,
    missingCount: 1,
    chipApp: 'sample',
    chipName: 'Orders desk',
    noChip: false,
    selected: 'tsample2',
    noAdd: false,
    addOptions: [{ id: 'es', name: 'Español' }]
};

const text = (path: string, extra: Json = {}): Json => ({ component: 'text', '<-_text': path, ...extra });
const words = (value: string, extra: Json = {}): Json => ({ component: 'text', _text: value, ...extra });
/** A row of parts with no box; `gap` a length (a space between words is 0.3em) */
const line = (children: Json, gap = '4px', extra: Json = {}): Json => ({ component: 'panel', padding: 'none', theme: { space: { gap: { sm: gap } } }, layout: { type: 'row', gap: 'sm', align: 'center' }, children, ...extra });
const column = (children: Json, gap: string, extra: Json = {}): Json => ({ component: 'panel', padding: 'none', theme: { space: { gap: { sm: gap } } }, layout: { type: 'column', gap: 'sm' }, children, ...extra });

/** The artboard's colours that are not the theme's: a chip's edges, the lavender and teal tags, a missing text's amber edge */
const C = {
    teal: '#7fd6cc',
    tealEdge: '#3b7f78',
    lavender: '#2e2a4f',
    lavenderText: '#d4ceff',
    dashed: '#4a4d5a',
    amberEdge: '#6b5a2a',
    placeholder: '#74768a'
} as const;

/**
 * A filter chip as S7 draws it: 12px, 5px by 10px in, a 1px edge, 400 (600 when on: the soft violet with the violet edge).
 * `look` sets its tone's colours
 */
function chip(id: string, extra: Json, look: Json = {}): Json {
    return {
        component: 'chip',
        size: 'sm',
        selectable: true,
        edge: 'solid',
        '@id': id,
        ...extra,
        theme: {
            color: { neutral: { soft: '{color.surface.raised}', base: '{color.text.base}' }, ...((look['color'] as Json | undefined) ?? {}) },
            chip: { weight: '400', selected: { fill: C.lavender, color: '{color.text.base}', edge: '{color.accent.base}', weight: '600' }, ...((look['chip'] as Json | undefined) ?? {}) },
            text: { label: { leading: '1.2083' } },
            size: { control: { sm: '35.34px' } },
            space: { inset: { md: '10px' } }
        }
    };
}

/** The filters (S7): All layers, App, the owner, Components; every app or the app's chip; then Missing only with its count */
function filters(): Json {
    return line(
        {
            all: chip('layerAll', { _text: t('m2.locale.layer.all'), '<-selected': `${D}.layerOn_all` }),
            app: chip('layerApp', { _text: t('m2.locale.layer.app'), '<-selected': `${D}.layerOn_app` }),
            owner: chip('layerOwner', { tone: 'info', '<-_text': `${D}.ownerName`, '<-selected': `${D}.layerOn_owner` }, { color: { info: { base: C.teal } }, chip: { edge: C.tealEdge } }),
            component: chip('layerComponent', { variant: 'ghost', edge: 'dashed', _text: t('m2.locale.layer.component'), '<-selected': `${D}.layerOn_component` }, { color: { neutral: { base: '{color.text.muted}' } }, chip: { edge: C.dashed } }),
            rule: {
                component: 'panel',
                padding: 'md',
                // A vertical divider is at least 1em tall: the body size makes it the artboard's 20px
                theme: { panel: { padding: '0px 4px' }, text: { body: { size: '20px' } } },
                layout: { type: 'row' },
                ...hiddenBy(`${D}.noChip`),
                children: { line: { component: 'divider', orientation: 'vertical' } }
            },
            everyApp: chip('everyApp', { _text: t('m2.locale.everyApp'), '<-selected': `${D}.everyLit`, ...hiddenBy(`${D}.noChip`) }),
            chipApp: chip('chipApp', { '<-_text': `${D}.chipName`, '<-selected': `${D}.chipOn`, ...hiddenBy(`${D}.noChip`) }),
            spacer: SPACER,
            missing: chip('missing', { tone: 'warning', _text: t('m2.locale.missing'), '<-count': `${D}.missingCount`, '<-selected': `${D}.missing` }, { chip: { edge: C.amberEdge } })
        },
        '8px',
        // On a phone the chips wrap to a second line, and a third (a long app name) scrolls inside the two
        { scroll: true, placement: { x: wide('16px', '32px'), y: narrow('14px', '20px'), width: narrow('calc(100% - 32px)', 'calc(100% - 64px)'), height: narrow('70px', '36px') }, layout: { type: 'row', gap: 'sm', align: 'center', wrap: true } }
    );
}

/** The x of a column of the table, past the first: 14px in, 12px apart, the columns 1.1fr 1fr 1fr 1fr */
const COLUMN_X = ['14px', 'calc(26px + (100% - 64px) * 0.26829)', 'calc(38px + (100% - 64px) * 0.51220)', 'calc(50px + (100% - 64px) * 0.75610)'] as const;
const COLUMN_WIDTH = 'calc((100% - 64px) * 0.24390)';
/**
 * On a phone the table is the list form (artboard Phone): a row is its kind over where it shows, 14px and 13px, 68px
 * tall, with the missing tag and a chevron at the end. The desktop's columns move past the row's end (it clips), and
 * the phone's parts sit past it on a desktop
 */
/** A row's height: 55px, 68px on a phone (the row's own box has no height, its parts are placed, so the bar takes this) */
const ROW_HEIGHT = narrow('68px', '55px');
const deskOnly = (x: string): string => narrow('200%', x);
const phoneOnly = (x: string): string => wide(x, '200%');

/** A layer tag (S7): 10.5px 600, 6px in, 4px corners */
function tag(extra: Json, look: Json = {}): Json {
    return {
        component: 'badge',
        ...extra,
        theme: { text: { label: { size: '10.5px', weight: '600', leading: '1.4286' } }, badge: { padding: { block: '0px', inline: '6px' }, ...((look['badge'] as Json | undefined) ?? {}) }, radius: { full: '4px' }, ...(look['color'] !== undefined ? { color: look['color'] } : {}) }
    };
}

/** A translation that is missing (S7): "missing" in amber on a dashed amber edge, 2px by 8px in, 6px corners, 12px */
function missingPill(hidden: string, extra: Json = {}): Json {
    return {
        component: 'badge',
        tone: 'warning',
        edge: 'dashed',
        _text: t('m2.locale.missingTag'),
        '<-hidden': hidden,
        ...extra,
        theme: { badge: { edge: C.amberEdge, padding: { block: '2px', inline: '8px' } }, radius: { full: '6px' }, text: { label: { size: '12px', weight: '400', leading: '1.2083' } } }
    };
}

/** A row of the table: its kind and where it shows, its words in the source and the first two languages, selected with a violet bar */
function tableRow(): Json {
    const at = (x: string, y: string, node: Json, width?: string): Json => ({ ...node, placement: { x, y, ...(width !== undefined && { width }) } });
    const cell = (n: number, value: string, missing: string, present: string): Json =>
        at(deskOnly(COLUMN_X[n] as string), '11px', {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'none', align: 'start' },
            children: { value: text(value, { '<-hidden': missing }), missing: missingPill(present) }
        }, COLUMN_WIDTH);
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'adhoc' },
        children: {
            bar: { component: 'panel', padding: 'none', elevation: 'raised', '<-hidden': '$row.notSelected', theme: { color: { surface: { raised: '{color.accent.base}' } }, elevation: { raised: { shadow: 'none' } }, panel: { radius: '0px' } }, placement: { x: '0px', y: '0px', width: '3px', height: ROW_HEIGHT } },
            rule: { component: 'divider', placement: { x: '0px', y: '0px', width: '100%', height: '1px' } },
            kind: at('14px', narrow('12px', '11px'), coded('$row', '$row.component', 'kind', KIND_WORDS, { textRole: 'label', theme: { text: { label: { size: narrow('14px', '13px'), leading: '1.3077' } } } })),
            meta: at(
                '14px',
                narrow('32px', '30px'),
                line(
                    {
                        app: tag({ tone: 'accent', _text: t('m2.locale.tag.app'), '<-hidden': '$row.layerNot_app' }, { color: { accent: { soft: C.lavender, base: C.lavenderText } } }),
                        owner: tag({ tone: 'info', '<-_text': '$row.layerName', '<-hidden': '$row.layerNot_owner' }, { color: { info: { base: C.teal } } }),
                        component: tag({ variant: 'ghost', edge: 'dashed', _text: t('m2.locale.tag.component'), '<-hidden': '$row.layerNot_component' }, { badge: { edge: C.dashed }, color: { neutral: { base: '{color.text.muted}' } } }),
                        changed: line(
                            { by: words(t('m2.locale.changedBy')), name: text('$row.layerName') },
                            '4px',
                            {
                                component: 'panel',
                                elevation: 'raised',
                                '<-hidden': '$row.unchanged',
                                theme: { space: { gap: { sm: '4px' } }, color: { surface: { raised: '{color.info.soft}' }, text: { base: C.teal } }, elevation: { raised: { shadow: 'none' } }, panel: { padding: '0px 6px', radius: '4px', border: { width: '0px' } }, text: { body: { size: '10.5px', weight: '600', leading: '1.4286' } } }
                            }
                        ),
                        place: text('$row.where', { '<-hidden': '$row.whereNot_place' }),
                        property: text('$row.where', { '<-hidden': '$row.whereNot_property' }),
                        every: words(t('m2.locale.everyAppWord'), { '<-hidden': '$row.whereNot_every' }),
                        apps: line({ count: text('$row.uses'), words: countWord('$row', 'uses', t('m2.board.app'), t('m2.board.apps')) }, '4px', { '<-hidden': '$row.whereNot_apps' })
                    },
                    '6px',
                    { theme: { space: { gap: { sm: '6px' } }, text: { body: { size: narrow('13px', '11.5px'), leading: '1.3043' } }, color: { text: { base: '{color.text.muted}' } } } }
                )
            ),
            source: at(deskOnly(COLUMN_X[1]), '11px', text('$row.source'), COLUMN_WIDTH),
            lang1: cell(2, '$row.v1', '$row.miss1', '$row.has1'),
            lang2: cell(3, '$row.v2', '$row.miss2', '$row.has2'),
            phoneMissing: at(phoneOnly('calc(100% - 100px)'), '22px', missingPill('$row.has1')),
            chevron: at(phoneOnly('calc(100% - 26px)'), '23px', words('›', { muted: true }))
        }
    };
}

/**
 * A column's heading on one line: words, then " · " and a second part. It is as wide as its words up to the column's
 * width; past that the first part (the language's name) ends in an ellipsis
 */
function headCell(n: number, children: Json): Json {
    return { ...line(children), placement: { x: deskOnly(COLUMN_X[n] as string), y: '12px', maxWidth: COLUMN_WIDTH } };
}
/** A heading's first part: a name that gives way, cut to one line */
const headName = (path: string): Json => text(path, { textRole: 'caption', caps: true, muted: true, truncate: 1, placement: { grow: 1 } });

/** The table (S7): a card 14px round with the column headings, then a row a text (55px), the selected one violet */
function table(): Json {
    const percent = (lang: string): Json => line({ value: text(`${D}.${lang}.percent`, { textRole: 'caption', muted: true }), sign: words('%', { textRole: 'caption', muted: true }) }, '0px');
    return {
        component: 'panel',
        padding: 'none',
        bordered: true,
        elevation: 'raised',
        theme: { ...PANEL_BORDERS, panel: { radius: '14px', border: { width: '{border.width.thin}' } }, elevation: { raised: { shadow: 'none' } }, color: { surface: { base: 'transparent' } } },
        placement: { x: wide('16px', '32px'), y: narrow('94px', '68px'), width: narrow('calc(100% - 32px)', 'calc(100% - 64px)'), bottom: wide('0px', '112px') },
        layout: { type: 'adhoc', clip: true },
        children: {
            head: {
                component: 'panel',
                padding: 'none',
                theme: { text: { caption: { leading: '1.2083' } } },
                placement: { x: '0px', y: '0px', width: '100%', height: '38.5px' },
                layout: { type: 'adhoc', clip: true },
                children: {
                    text: { ...words(t('m2.locale.column.text'), { textRole: 'caption', caps: true, muted: true }), placement: { x: COLUMN_X[0], y: '12px' } },
                    source: headCell(1, { name: headName(`${D}.sourceName`), dot: words(t('m2.locale.dot'), { textRole: 'caption', muted: true }), source: words(t('m2.locale.source'), { textRole: 'caption', caps: true, muted: true }) }),
                    lang1: { ...headCell(2, { name: headName(`${D}.lang1.name`), dot: words(t('m2.locale.dot'), { textRole: 'caption', muted: true }), percent: { ...percent('lang1'), theme: { space: { gap: { sm: '0px' } } } } }), ...hiddenBy(`${D}.noLang1`) },
                    // On a phone the first language's heading sits over the missing tags
                    phoneLang: { ...line({ name: text(`${D}.lang1.name`, { textRole: 'caption', caps: true, muted: true }), dot: words(t('m2.locale.dot'), { textRole: 'caption', muted: true }), percent: percent('lang1') }), placement: { x: phoneOnly('calc(100% - 132px)'), y: '12px', width: '118px' }, ...hiddenBy(`${D}.noLang1`) },
                    lang2: { ...headCell(3, { name: headName(`${D}.lang2.name`), dot: words(t('m2.locale.dot'), { textRole: 'caption', muted: true }), percent: { ...percent('lang2'), theme: { space: { gap: { sm: '0px' } } } } }), ...hiddenBy(`${D}.noLang2`) }
                }
            },
            list: {
                component: 'list',
                key: 'id',
                selectable: 'single',
                placement: { x: '0px', y: '38.5px', width: '100%', bottom: '0px' },
                theme: { recordlist: { row: ROW_HEIGHT }, space: { inset: { md: '0px' } }, color: { surface: { sunken: '{color.accent.soft}' } }, text: { body: { size: '13px', leading: '1.3077' } } },
                '<-items': `${D}.rows`,
                '<-selected': `${D}.selected`,
                _empty: '',
                row: tableRow(),
                '@id': 'texts'
            },
            // What an empty table says: no texts at all yet, or none that the filters let through
            noTexts: { ...words(t('m2.locale.noTexts'), { muted: true }), placement: { x: '16px', y: '54px', right: '16px' }, ...hiddenBy(`${D}.hasTexts`) },
            noMatch: { ...words(t('m2.locale.noRows'), { muted: true }), placement: { x: '16px', y: '54px', right: '16px' }, ...hiddenBy(`${D}.notFilteredOut`) }
        }
    };
}

/** A field's label over its box (S7): 12px muted, 6px over a box on the overlay fill */
function langField(n: 1 | 2): Json {
    const lang = `${D}.lang${n}`;
    const value = {
        component: 'textField',
        titlePosition: 'hidden',
        '<-_label': `${lang}.name`,
        '<-value': `${P}.v${n}`,
        '<-readonly': `${P}.readonly`
    };
    return column(
        {
            label: text(`${lang}.name`, { textRole: 'caption', muted: true, ...hiddenBy(`${P}.miss${n}`) }),
            missingLabel: line(
                {
                    name: text(`${lang}.name`, { textRole: 'caption', tone: 'warning' }),
                    dot: words(t('m2.locale.dot'), { textRole: 'caption', tone: 'warning' }),
                    missing: words(t('m2.locale.missingField'), { textRole: 'caption', tone: 'warning' }),
                    source: text(`${D}.sourceName`, { textRole: 'caption', tone: 'warning' })
                },
                '4px',
                hiddenBy(`${P}.has${n}`)
            ),
            value: { ...value, '<-_placeholder': `${P}.ph${n}`, theme: fieldTheme(), '@id': `lang${n}Value`, ...hiddenBy(`${P}.miss${n}`) },
            missing: {
                ...value,
                _placeholder: t('m2.locale.typeTranslation'),
                theme: fieldTheme({ color: { surface: { base: '{color.surface.overlay}' }, border: { strong: C.amberEdge }, text: { muted: C.placeholder } } }),
                '@id': `lang${n}Missing`,
                ...hiddenBy(`${P}.has${n}`)
            }
        },
        '6px',
        hiddenBy(`${D}.noLang${n}`)
    );
}

/** A box on the overlay fill, words at the start and a muted 12px value at the end */
function box(start: Json, end: Json, extra: Json = {}): Json {
    return {
        component: 'panel',
        elevation: 'raised',
        theme: boxTheme(),
        layout: { type: 'row', gap: 'md', align: 'center' },
        ...extra,
        children: { start: { ...start, placement: { grow: 1 } }, end }
    };
}

const caption = (extra: Json = {}): Json => ({ textRole: 'caption', muted: true, align: 'end', ...extra });

/** Add a language: the owner's languages with how much is translated and Remove, then a language to add */
function adding(): Json {
    return column(
        {
            heading: heading(t('m2.locale.addTitle')),
            list: {
                component: 'list',
                key: 'id',
                fit: true,
                theme: { recordlist: { row: '41.6px' }, space: { inset: { md: '0px' } } },
                '<-items': `${D}.languages`,
                ...hiddenBy(`${D}.noLanguages`),
                row: box(
                    text('$row.name'),
                    line({
                        percent: line({ value: text('$row.percent', caption()), words: words(t('m2.locale.translated'), caption()) }, '0px'),
                        remove: { component: 'button', size: 'sm', variant: 'ghost', tone: 'danger', _title: t('m2.locale.removeLanguage'), '<-hidden': '$row.noRemove', '@id': 'langRemove' }
                    }, '8px')
                )
            },
            pick: { component: 'select', _label: t('m2.locale.addPick'), optionValue: 'id', optionLabel: 'name', '<-options': `${D}.addOptions`, '<-value': `${D}.addLanguage`, theme: fieldTheme(), '@id': 'addPick' },
            actions: line(
                {
                    add: { component: 'button', variant: 'solid', _title: t('m2.locale.addConfirm'), '@id': 'addConfirm', ...hiddenBy(`${D}.noAdd`) },
                    cancel: { component: 'button', variant: 'outline', tone: 'neutral', _title: t('m2.locale.cancel'), '@id': 'addCancel' }
                },
                '8px'
            )
        },
        '6px',
        hiddenBy(`${D}.notAdding`)
    );
}

/** The panel (S7): the text's kind and where it is, its words in the source and two languages, where it shows, its layer, Save and Ask the agent */
function panel(): Json {
    return panelColumn({
        adding: adding(),
        pick: words(t('m2.locale.pick'), { muted: true, ...hiddenBy(`${P}.some`) }),
        text: {
            component: 'panel',
            padding: 'none',
            placement: { grow: 1 },
            layout: { type: 'column', gap: 'md' },
            ...hiddenBy(`${P}.none`),
            children: {
                top: top(
                    line({ in: kicker(t('m2.locale.kicker.in')), where: { component: 'text', textRole: 'caption', caps: true, muted: true, '<-_text': `${P}.where` } }),
                    coded(P, `${P}.title`, 'kind', KIND_WORDS, { textRole: 'heading', element: 'h2' })
                ),
                source: column(
                    {
                        label: line({ name: text(`${D}.sourceName`, { textRole: 'caption', muted: true }), dot: words(t('m2.locale.dot'), { textRole: 'caption', muted: true }), source: words(t('m2.locale.source'), { textRole: 'caption', muted: true }) }),
                        value: { component: 'textField', titlePosition: 'hidden', readonly: true, '<-_label': `${D}.sourceName`, '<-value': `${P}.source`, theme: fieldTheme() }
                    },
                    '6px'
                ),
                lang1: langField(1),
                lang2: langField(2),
                where: column(
                    {
                        heading: heading(t('m2.locale.whereShows')),
                        places: {
                            component: 'list',
                            key: 'id',
                            fit: true,
                            theme: { recordlist: { row: '41.6px' }, space: { inset: { md: '0px' } } },
                            '<-items': `${P}.places`,
                            row: box(text('$row.where'), line({ empty: words(t('m2.locale.whenEmpty'), caption({ '<-hidden': '$row.whenNot_empty' })), part: text('$row.part', caption({ '<-hidden': '$row.whenNot_part' })) }, '0px'))
                        }
                    },
                    '6px'
                ),
                layer: column(
                    {
                        heading: heading(t('m2.locale.layer')),
                        which: box(
                            line({
                                word: choice(P, 'layer', { app: t('m2.locale.layer.appWord'), owner: t('m2.locale.layer.ownerWord'), component: t('m2.locale.layer.componentWord') }),
                                dot: words(t('m2.locale.dot')),
                                name: text(`${P}.layerName`)
                            }),
                            line(
                                {
                                    only: words(t('m2.locale.onlyApp'), caption({ '<-hidden': `${P}.noOnly` })),
                                    share: { component: 'button', variant: 'link', size: 'sm', _title: t('m2.locale.share'), '@id': 'share', ...hiddenBy(`${P}.noShare`) },
                                    uses: line({ count: text(`${P}.uses`, caption()), words: countWord(P, 'uses', t('m2.board.app'), t('m2.board.apps'), caption()) }, '4px', { '<-hidden': `${P}.layerNot_owner` })
                                },
                                '0px'
                            )
                        ),
                        nearest: line(
                            {
                                start: words(t('m2.locale.nearestStart'), { textRole: 'caption', muted: true }),
                                end: line({ owner: text(`${D}.ownerName`, { textRole: 'caption', muted: true }), rest: words(t('m2.locale.nearestEnd'), { textRole: 'caption', muted: true }) }, '0px')
                            },
                            '4px',
                            { layout: { type: 'row', gap: 'sm', align: 'center', wrap: true }, theme: { space: { gap: { sm: '4px' } }, text: { caption: { leading: '1.4167' } } } }
                        )
                    },
                    '6px'
                ),
                saveBar: saveBar(P),
                spacer: SPACER,
                actions: foot(
                    { component: 'button', variant: 'solid', _title: t('m2.locale.save'), '@id': 'saveHere', ...hiddenBy(`${P}.noSaveHere`) },
                    { component: 'button', _title: t('m2.locale.ask'), '@id': 'askAgent', ...hiddenBy(`${P}.noAsk`) }
                )
            }
        }
    }, { placement: { grow: 1 } });
}

/** The Locale page's spec (S7): the filters and the table of texts beside the panel, on a phone the table above the panel */
export const LOCALE_SPEC = pageSpec({
    records: [{ path: D, model: INFO.name }],
    name: INFO.name,
    title: `Magnetic 2: ${t('m2.locale.locale.title')}`,
    themed: false,
    theme: M2_PAGE_THEME,
    required: hearingIds(LOCALE_HEARING),
    keys: ['main', 'side'],
    sample: { [D]: SAMPLE },
    models: { [INFO.name]: [...MODEL, saveBarField(), field('onPhone', 'boolean', false), ...sideFields()] },
    definition: () => ({
        title: `Magnetic 2: ${t('m2.locale.locale.title')}`,
        data: { locale: { model: INFO.name, scope: 'person' } },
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
                    children: {
                        ...sidePanel('55%', panel(), {
                            data: D,
                            mainOnPhone: true,
                            main: {
                                main: {
                                    component: 'panel',
                                    padding: 'none',
                                    elevation: 'flat',
                                    theme: { color: { surface: { base: '{color.surface.sunken}' } } },
                                    placement: { x: '0px', y: '0px', width: '100%', height: wide('55%', '100%') },
                                    layout: { type: 'adhoc' },
                                    children: { filters: filters(), texts: table() }
                                }
                            }
                        })
                    }
                }
            }
        }
    })
});

/**
 * The script: loads the board for the address (org, the app of an app's Locale, and the filters and selection of the
 * query) into `$.data.locale`, turns the chips and the selection into the address, keeps the panel's edits by language,
 * and posts the saves and language changes at the revisions it read. Data only
 */
export const LOCALE_SCRIPT = String.raw`const D = page.data;
let record = { revisions: { owner: 0, apps: {} }, panel: {}, lang1: {}, lang2: {} };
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
page.on('pickApp', (value) => page.query('app', value || ''));
page.on('pickChip', (on) => page.query('app', on ? record.chipApp || '' : ''));
page.on('missing', (on) => page.query('missing', on ? 'true' : ''));
page.on('select', (keys) => {
    const id = Array.isArray(keys) ? keys[0] : keys;
    page.select(typeof id === 'string' && id !== '' ? 'text:' + id : '');
});
const value = (v) => String(v && typeof v === 'object' && 'value' in v ? v.value : v == null ? '' : v);
page.on('edit1', (v) => { if (record.lang1 && record.lang1.id) edits[record.lang1.id] = value(v); });
page.on('edit2', (v) => { if (record.lang2 && record.lang2.id) edits[record.lang2.id] = value(v); });
function adding(on) {
    page.write(D + '.adding', on);
    page.write(D + '.notAdding', !on);
}
async function owner(change) {
    await page.post('/m2/api/locale/owner', { ...where(), change, revision: record.revisions.owner });
    await load();
}
page.on('addLanguage', (code) => {
    if (!code) { adding(true); return; }
    owner({ op: 'addLanguage', language: code }).catch(() => undefined);
});
page.on('addCancel', () => adding(false));
page.on('removeLanguage', (code) => { if (code) owner({ op: 'removeLanguage', language: code }).then(() => adding(true)).catch(() => undefined); });
async function save(to, copyFor) {
    if (!record.selected) return;
    await page.post('/m2/api/locale/save', { ...where(), id: record.selected, values: edits, to, ...(copyFor ? { copyFor } : {}), ...(to === 'all' ? { uses: record.panel.uses } : {}), revisions: record.revisions });
    await load();
}
page.on('saveHere', () => { save('here').catch(() => undefined); });
page.on('share', () => { save('share').catch(() => undefined); });
page.on('saveAll', () => { save('all').catch(() => undefined); });
page.on('saveCopy', (appId) => { if (appId) save('copy', appId).catch(() => undefined); });
page.on('ask', () => {
    const appId = record.panel && record.panel.appId;
    if (!appId) return;
    page.focus(record.panel.focus || [], record.panel.title || '');
});
`;

/** The Locale page (S7) as magnetic2 registers it */
export const LOCALE_PAGE: M2Page = { spec: LOCALE_SPEC, hearing: LOCALE_HEARING, script: m2PageScript(INFO.name, LOCALE_SCRIPT) };
