import { cardTemplate } from '../board/cards.js';
import type { CardTemplateOptions } from '../board/cards.js';
import { choice, countWord } from '../board/words.js';
import { m2En } from '../texts.js';

type Json = Record<string, unknown>;

/** The card types of the app's board (S3) and of the agent turn's (S15), with their captions */
export const APP_CARD_TYPES: Readonly<Record<string, string>> = {
    app: m2En('m2.app.type.app'),
    screen: m2En('m2.app.type.screen'),
    theme: m2En('m2.app.type.theme'),
    logic: m2En('m2.app.type.logic'),
    locale: m2En('m2.app.type.locale'),
    data: m2En('m2.app.type.data'),
    model: m2En('m2.app.type.model'),
    component: m2En('m2.app.type.component'),
    pattern: m2En('m2.app.type.pattern'),
    add: m2En('m2.app.type.add'),
    screens: m2En('m2.app.branch.screens'),
    parts: m2En('m2.app.branch.parts')
};

export const APP_CARD_CODES = Object.keys(APP_CARD_TYPES);

/** The words of a branch card by its type: the branch cards carry no words of their own */
const BRANCH_WORDS: Readonly<Record<string, string>> = { screens: m2En('m2.app.branch.screens'), parts: m2En('m2.app.branch.parts') };

/**
 * The app board's card template: the boards' template (src/magnetic2/board/cards.ts) with the branch pills worded by
 * their type, and the marks a card of an app shows by its flags: the start screen (`notStart` false), a data set's
 * record count (`records`, `recordsOne`/`recordsMany`, hidden by `noRecords`) and a locale's languages (`languages`,
 * `languagesOne`/`languagesMany`, hidden by `noLanguages`)
 */
export function appCardTemplate(options: Omit<CardTemplateOptions, 'types'> = {}): Json {
    const template = cardTemplate({ types: APP_CARD_TYPES, uses: { one: m2En('m2.board.app'), many: m2En('m2.board.apps') }, ...options });
    const children = template['children'] as Record<string, Json>;
    const marks: Json = {
        start: { component: 'badge', tone: 'accent', _text: m2En('m2.app.card.start'), '<-hidden': '$row.notStart' },
        records: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center' },
            '<-hidden': '$row.noRecords',
            children: {
                count: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.records' },
                words: countWord('$row', 'records', m2En('m2.app.card.record'), m2En('m2.app.card.records'), { textRole: 'caption', muted: true })
            }
        },
        languages: {
            component: 'panel',
            padding: 'none',
            layout: { type: 'row', gap: 'sm', align: 'center' },
            '<-hidden': '$row.noLanguages',
            children: {
                count: { component: 'text', textRole: 'caption', muted: true, '<-_text': '$row.languages' },
                words: countWord('$row', 'languages', m2En('m2.app.card.language'), m2En('m2.app.card.languages'), { textRole: 'caption', muted: true })
            }
        }
    };
    for (const kind of ['plain', 'shared'] as const) {
        const card = children[kind] as Json;
        card['children'] = { ...(card['children'] as Json), ...marks };
    }
    const branch = children['branch'] as Json;
    const branchChildren = branch['children'] as Json;
    branch['children'] = { ...branchChildren, title: choice('$row', 'type', BRANCH_WORDS, { textRole: 'label' }) };
    return template;
}

/** A card's marks as data: whether it is the start screen, its record count, its language count */
export function cardMarks(marks: { readonly start?: boolean; readonly records?: number; readonly languages?: number }): Json {
    const records = marks.records;
    const languages = marks.languages;
    return {
        notStart: marks.start !== true,
        records: records === undefined ? '' : String(records),
        noRecords: records === undefined,
        recordsOne: records === 1,
        recordsMany: records !== 1,
        languages: languages === undefined ? '' : String(languages),
        noLanguages: languages === undefined,
        languagesOne: languages === 1,
        languagesMany: languages !== 1
    };
}
