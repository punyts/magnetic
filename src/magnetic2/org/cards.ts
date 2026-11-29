import { cardRecord } from '../board/cards.js';
import type { CardInput, CardRecord } from '../board/cards.js';
import { choice, choiceFlags, countFlags, countWord } from '../board/words.js';
import { m2En } from '../texts.js';

type Json = Record<string, unknown>;

/**
 * The cards of the org's boards (S2 Org board, S9 Data, S14 New app). A card says what it is (its type's caption),
 * its name, up to two counts with their words ("5 screens", "4 rules · 1 machine") and a line of data (a date, the apps
 * that use it). The counts are numbers in the data and their words are the document's, chosen by a unit code with one
 * and many forms, so an admin edits and translates every word from /admin/pages. A branch's heading is its type's
 * words alone; a shared part adds its count of apps, teal; the New app card is dashed
 */

/** Each card type of the org's boards, by its code, with its caption in English */
export const ORG_TYPES = {
    org: 'm2.org.type.org',
    apps: 'm2.org.type.apps',
    parts: 'm2.org.type.parts',
    locale: 'm2.org.type.locale',
    data: 'm2.org.type.data',
    models: 'm2.org.type.models',
    datasets: 'm2.org.type.datasets',
    connections: 'm2.org.type.connections',
    app: 'm2.org.type.app',
    theme: 'm2.org.type.theme',
    logic: 'm2.org.type.logic',
    language: 'm2.org.type.language',
    dataset: 'm2.org.type.dataset',
    model: 'm2.org.type.model',
    connection: 'm2.org.type.connection',
    newApp: 'm2.org.type.newApp'
} as const;
export type OrgCardType = keyof typeof ORG_TYPES;
export const ORG_TYPE_CODES = Object.keys(ORG_TYPES) as OrgCardType[];

/** The units a card counts, each with its one and many words */
export const UNITS = {
    app: ['m2.org.unit.app.one', 'm2.org.unit.app.many'],
    screen: ['m2.org.unit.screen.one', 'm2.org.unit.screen.many'],
    person: ['m2.org.unit.person.one', 'm2.org.unit.person.many'],
    theme: ['m2.org.unit.theme.one', 'm2.org.unit.theme.many'],
    logic: ['m2.org.unit.logic.one', 'm2.org.unit.logic.many'],
    rule: ['m2.org.unit.rule.one', 'm2.org.unit.rule.many'],
    machine: ['m2.org.unit.machine.one', 'm2.org.unit.machine.many'],
    language: ['m2.org.unit.language.one', 'm2.org.unit.language.many'],
    percent: ['m2.org.unit.percent', 'm2.org.unit.percent'],
    dataset: ['m2.org.unit.dataset.one', 'm2.org.unit.dataset.many'],
    model: ['m2.org.unit.model.one', 'm2.org.unit.model.many'],
    record: ['m2.org.unit.record.one', 'm2.org.unit.record.many'],
    field: ['m2.org.unit.field.one', 'm2.org.unit.field.many'],
    call: ['m2.org.unit.call.one', 'm2.org.unit.call.many'],
    service: ['m2.org.unit.service.one', 'm2.org.unit.service.many']
} as const;
export type Unit = keyof typeof UNITS;
const UNIT_CODES = Object.keys(UNITS) as Unit[];

/** A count on a card: how many, of what */
export interface Fact {
    readonly count: number;
    readonly unit: Unit;
}

/** A card of the org's boards as the server makes it: data only */
export interface OrgCardInput extends Omit<CardInput, 'type'> {
    readonly type: OrgCardType;
    /** Up to two counts, in order */
    readonly facts?: readonly Fact[];
}

/** The flags of up to two counts, `f1`/`f2`, for `factsRow` */
export function factFlags(facts: readonly Fact[] = []): Json {
    const out: Json = {};
    for (const index of [1, 2]) {
        const fact = facts[index - 1];
        out[`f${index}`] = fact?.count ?? 0;
        out[`noF${index}`] = fact === undefined;
        Object.assign(out, choiceFlags(`u${index}`, fact === undefined ? '' : `${fact.unit}_${fact.count === 1 ? 'one' : 'many'}`, UNIT_CODES.flatMap((unit) => [`${unit}_one`, `${unit}_many`])));
    }
    out['noF2Gap'] = facts.length < 2;
    return out;
}

/** A card's record: `cardRecord`'s flags with the org board's types and the counts' flags */
export function orgCard(input: OrgCardInput): CardRecord {
    const { facts, ...card } = input;
    const ownSpace = input.type === 'org' && input.title === '';
    return { ...cardRecord(card, ORG_TYPE_CODES), ...factFlags(facts), ownSpace, notOwnSpace: !ownSpace };
}

/** The words of every unit, one text per form, for `choice` */
function unitWords(): Record<string, string> {
    return Object.fromEntries(UNIT_CODES.flatMap((unit) => [[`${unit}_one`, m2En(UNITS[unit][0])], [`${unit}_many`, m2En(UNITS[unit][1])]]));
}

/** The caption of a card's type, by its code, from the record at `base` */
export function typeWords(base: string, text: Json = {}): Json {
    return choice(base, 'type', Object.fromEntries(ORG_TYPE_CODES.map((code) => [code, m2En(ORG_TYPES[code])])), text);
}

/** A record's counts with their words: "5 screens · edited", each hidden when it has none */
export function factsRow(base: string, text: Json = { textRole: 'caption', muted: true }): Json {
    const one = (index: number): Json => ({
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center' },
        '<-hidden': `${base}.noF${index}`,
        children: {
            count: { component: 'text', ...text, '<-_text': `${base}.f${index}` },
            unit: choice(base, `u${index}`, unitWords(), text)
        }
    });
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
        children: { first: one(1), dot: { component: 'text', ...text, _text: '·', '<-hidden': `${base}.noF2Gap` }, second: one(2) }
    };
}

/** A shared part's count of apps, teal */
function usesRow(base: string): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center' },
        children: {
            count: { component: 'text', textRole: 'caption', tone: 'info', '<-_text': `${base}.uses` },
            words: countWord(base, 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), { textRole: 'caption', tone: 'info' })
        }
    };
}

const TEAL: Json = { color: { surface: { raised: '{color.info.soft}' }, border: { base: '{color.info.base}' } } };
const GHOST: Json = { color: { surface: { raised: 'transparent' }, border: { base: '{color.border.strong}' } } };

/**
 * The card template of the org's boards (`treeDiagram`'s `card` and the phone list's `row`): one card per kind, each
 * hidden unless the record is that kind
 */
export function orgCardTemplate(): Json {
    const R = '$row';
    const head = (): Json => ({
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            type: typeWords(R, { textRole: 'caption', tone: 'accent', caps: true }),
            title: ownOr(R, `${R}.title`, { textRole: 'label' }),
            facts: factsRow(R),
            note: { component: 'text', textRole: 'caption', muted: true, '<-_text': `${R}.note`, '<-hidden': `${R}.noNote` }
        }
    });
    const mark: Json = { changed: { component: 'badge', tone: 'accent', _text: m2En('m2.board.changed'), '<-hidden': `${R}.unchanged` } };
    const card = (kind: string, children: Json, extra: Json = {}): Json => ({
        component: 'card',
        padding: kind === 'branch' ? 'sm' : 'md',
        '<-selected': `${R}.selected`,
        '<-hidden': `${R}.kindNot_${kind}`,
        layout: { type: 'column', gap: 'sm' },
        children: { ...children, ...mark },
        ...extra
    });
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            plain: card('plain', { head: head() }),
            branch: card('branch', { name: typeWords(R, { textRole: 'label' }), facts: factsRow(R) }, { corners: 'pill', elevation: 'flat' }),
            shared: card('shared', { head: head(), uses: usesRow(R) }, { theme: TEAL }),
            ghost: card('ghost', { name: typeWords(R, { textRole: 'label', muted: true }), making: { component: 'text', textRole: 'caption', muted: true, _text: m2En('m2.org.card.beingMade') } }, { elevation: 'flat', theme: GHOST })
        }
    };
}

/**
 * A name from data at `path`, or for the person's own space (an org card or record with no name, `ownSpace`) the
 * document's words
 */
export function ownOr(base: string, path: string, text: Json = {}): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'none', align: 'center' },
        children: {
            name: { component: 'text', ...text, '<-_text': path, '<-hidden': `${base}.ownSpace` },
            own: { component: 'text', ...text, _text: m2En('m2.frame.ownSpace'), '<-hidden': `${base}.notOwnSpace` }
        }
    };
}

/** The flags of a count of apps for `countWord` (a shared part's "N apps") */
export const usesFlags = (uses: number): Record<string, boolean> => countFlags('uses', uses);

/** An empty selection, every field a selected card's details have (`detailOf` in server.ts): the model's default */
export function emptySelection(): Json {
    return {
        id: '',
        title: '',
        note: '',
        noNote: true,
        href: '',
        noHref: true,
        ...choiceFlags('type', '', ORG_TYPE_CODES),
        ...factFlags([]),
        uses: 0,
        ...usesFlags(0),
        usedBy: '',
        noUsedBy: true
    };
}
