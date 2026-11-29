import { m2En } from '../texts.js';
import { choice, choiceFlags, countFlags, countWord } from './words.js';

type Json = Record<string, unknown>;

/**
 * The kinds of card on a board (docs/design/magnetic-boards.md, artboards S1-S16):
 * - `plain`: a part, an app, a screen; selected, it is drawn in the accent;
 * - `branch`: a branch's heading (Apps, Themes and logic, Locale, Data), a pill;
 * - `shared`: a part more than one app uses, teal (the theme's `info`), with "N apps";
 * - `waiting`: something waiting for the person (a share, an invite), amber (`warning`), with two answers;
 * - `ghost`: a dashed card that makes something new (New app).
 */
export const CARD_KINDS = ['plain', 'branch', 'shared', 'waiting', 'ghost'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** A card as a page's script or server describes it: data only, never words of the page's own */
export interface CardInput {
    /** Unique on the board: `<type>:<id>` (`app:7f…`, `theme:brand`), the `sel` of the address */
    readonly id: string;
    /** The card it hangs from; '' for the root */
    readonly parent: string;
    readonly kind: CardKind;
    /** One of the board's types (`cardTemplate`'s `types`): its caption above the title */
    readonly type: string;
    /** A name: the app's, the theme's, the person's */
    readonly title: string;
    /** A line of data under the title (a date, an address, a count); '' for none */
    readonly note?: string;
    readonly selected?: boolean;
    /** How many apps use a shared part */
    readonly uses?: number;
    /** Whether it shares a block of leaves with its siblings (`treeDiagram`'s `wrapField`) */
    readonly wrap?: boolean;
    /** A card the agent's last turn changed (S15): marked */
    readonly changed?: boolean;
    /** A title the document words (one of the template's `titles`), in place of `title`: a branch's heading, "Your own apps" */
    readonly titleCode?: string;
    /** Words the document puts before the note (one of the template's `leads`): "Shared by" before a name, a role */
    readonly lead?: string;
    /** Up to two counts after the note, each with its unit's words from the template's `units` ("3 apps") */
    readonly facts?: readonly CardFact[];
}

/** A count on a card: how many, of which unit */
export interface CardFact {
    readonly count: number;
    readonly unit: string;
}

/** The codes a board's cards carry beside their types: the titles, leads and units its template words */
export interface CardCodes {
    readonly titles?: readonly string[];
    readonly leads?: readonly string[];
    readonly units?: readonly string[];
}

/** The codes of a template's options, for `cardRecord` */
export function cardCodes(options: Pick<CardTemplateOptions, 'titles' | 'leads' | 'units'>): CardCodes {
    return { titles: Object.keys(options.titles ?? {}), leads: Object.keys(options.leads ?? {}), units: Object.keys(options.units ?? {}) };
}

/** A card as the tree's records hold it: the input with the flags the template's links read */
export type CardRecord = CardInput & Record<string, unknown>;

/** The flags of a card for `cardTemplate`, from its input; `types` are the board's types, `codes` its other codes */
export function cardRecord(card: CardInput, types: readonly string[], codes: CardCodes = {}): CardRecord {
    const uses = card.uses ?? 0;
    const { facts = [], titleCode = '', lead = '', ...rest } = card;
    const units = (codes.units ?? []).flatMap((unit) => [`${unit}_one`, `${unit}_many`]);
    const factFlags: Record<string, unknown> = {};
    for (const index of [1, 2]) {
        const fact = facts[index - 1];
        factFlags[`f${index}`] = fact?.count ?? 0;
        factFlags[`noF${index}`] = fact === undefined;
        Object.assign(factFlags, choiceFlags(`u${index}`, fact === undefined ? '' : `${fact.unit}_${fact.count === 1 ? 'one' : 'many'}`, units));
    }
    const noNote = (card.note ?? '') === '';
    return {
        ...rest,
        note: card.note ?? '',
        noNote,
        hasTitleCode: titleCode !== '',
        ...choiceFlags('titleCode', titleCode, codes.titles ?? []),
        noLead: lead === '',
        ...choiceFlags('lead', lead, codes.leads ?? []),
        ...factFlags,
        noF2Gap: facts.length < 2,
        noFactsGap: facts.length === 0 || (noNote && lead === ''),
        noLine: noNote && lead === '' && facts.length === 0,
        selected: card.selected === true,
        wrap: card.wrap === true,
        changed: card.changed === true,
        unchanged: card.changed !== true,
        uses,
        ...countFlags('uses', uses),
        ...choiceFlags('kind', card.kind, CARD_KINDS),
        ...choiceFlags('type', card.type, types)
    };
}

/** What a board's cards show and answer, beside their data */
export interface CardTemplateOptions {
    /** Each type of card on the board, by its code, with its caption in English (`app: 'App'`) */
    readonly types: Readonly<Record<string, string>>;
    /** The words after a shared part's count: one app, several apps */
    readonly uses?: { readonly one: string; readonly many: string };
    /** The answers of a waiting card by its type (`share: { yes: 'Accept', no: 'Reject' }`), heard as `<id>Yes` / `<id>No` with the card's id */
    readonly answers?: Readonly<Record<string, { readonly yes: string; readonly no: string }>>;
    /** The words a changed card is marked with (S15) */
    readonly changed?: string;
    /** The id the answers are heard by; `card` unless given */
    readonly id?: string;
    /** Titles the document words, by code (a card's `titleCode`), in English */
    readonly titles?: Readonly<Record<string, string>>;
    /** Words before a card's note, by code (a card's `lead`), in English */
    readonly leads?: Readonly<Record<string, string>>;
    /** The units of a card's counts, by code, with their one and many words in English */
    readonly units?: Readonly<Record<string, { readonly one: string; readonly many: string }>>;
}

/** A shared part's or waiting card's look: the theme's `info` (teal) or `warning` (amber) in place of the surface and border */
const TONE = (tone: 'info' | 'warning'): Json => ({ color: { surface: { raised: `{color.${tone}.soft}` }, border: { base: `{color.${tone}.base}` } } });
/** A ghost card: no surface, a strong border, muted words */
const GHOST: Json = { color: { surface: { raised: 'transparent' }, border: { base: '{color.border.strong}' } } };

/**
 * The card template of a board (`treeDiagram`'s `card`, a row template): one card per kind, each hidden unless the
 * record is that kind, so a kind's colours come from the theme and its words from the document. Every card shows the
 * type's caption, the title and the note; a shared card adds its count of apps, a waiting card its answers, a changed
 * card its mark
 */
export function cardTemplate(options: CardTemplateOptions): Json {
    const id = options.id ?? 'card';
    const caption = choice('$row', 'type', options.types, { textRole: 'caption', tone: 'accent', caps: true });
    const titleOf = (extra: Json): Json => {
        const text = { component: 'text', textRole: 'label', '<-_text': '$row.title', ...extra };
        if (options.titles === undefined) return text;
        return { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'none', align: 'center' }, children: { data: { ...text, '<-hidden': '$row.hasTitleCode' }, words: choice('$row', 'titleCode', options.titles, { textRole: 'label', ...extra }) } };
    };
    const small = { textRole: 'caption', muted: true };
    const unitWords = Object.fromEntries(Object.entries(options.units ?? {}).flatMap(([unit, words]) => [[`${unit}_one`, words.one], [`${unit}_many`, words.many]]));
    const fact = (index: number): Json => ({
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center' },
        '<-hidden': `$row.noF${index}`,
        children: { count: { component: 'text', ...small, '<-_text': `$row.f${index}` }, unit: choice('$row', `u${index}`, unitWords, small) }
    });
    const line: Json =
        options.leads === undefined && options.units === undefined
            ? { component: 'text', ...small, '<-_text': '$row.note', '<-hidden': '$row.noNote' }
            : {
                  component: 'panel',
                  padding: 'none',
                  layout: { type: 'row', gap: 'sm', align: 'center', wrap: true },
                  '<-hidden': '$row.noLine',
                  children: {
                      ...(options.leads !== undefined && { lead: choice('$row', 'lead', options.leads, small) }),
                      note: { component: 'text', ...small, '<-_text': '$row.note', '<-hidden': '$row.noNote' },
                      ...(options.units !== undefined && {
                          gap: { component: 'text', ...small, _text: '·', '<-hidden': '$row.noFactsGap' },
                          first: fact(1),
                          dot: { component: 'text', ...small, _text: '·', '<-hidden': '$row.noF2Gap' },
                          second: fact(2)
                      })
                  }
              };
    const head = (extra: Json = {}): Json => ({
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: { type: caption, title: titleOf(extra), note: line }
    });
    const mark: Json = options.changed === undefined ? {} : { changed: { component: 'badge', tone: 'accent', _text: options.changed, '<-hidden': '$row.unchanged' } };
    // The panels inside a card are flat, so they would paint the base surface as dark boxes on the card: they take the
    // card's surface. A branch is flat itself, so its panels already match it
    const card = (kind: CardKind, children: Json, extra: Json = {}): Json => {
        const theme = (extra['theme'] as Json | undefined) ?? {};
        const color = (theme['color'] as Json | undefined) ?? {};
        const surface = (color['surface'] as Json | undefined) ?? {};
        return {
            component: 'card',
            padding: kind === 'branch' ? 'sm' : 'md',
            '<-selected': '$row.selected',
            '<-hidden': `$row.kindNot_${kind}`,
            layout: { type: 'column', gap: 'sm' },
            children: { ...children, ...mark },
            ...extra,
            ...(kind !== 'branch' && { theme: { ...theme, color: { ...color, surface: { ...surface, base: '{color.surface.raised}' } } } })
        };
    };
    const answers = Object.fromEntries(
        Object.entries(options.answers ?? {}).flatMap(([type, words]) => [
            [`${type}Yes`, { component: 'button', size: 'sm', variant: 'solid', _title: words.yes, '<-hidden': `$row.typeNot_${type}`, '@id': answerId(id, type, 'Yes') }],
            [`${type}No`, { component: 'button', size: 'sm', variant: 'ghost', _title: words.no, '<-hidden': `$row.typeNot_${type}`, '@id': answerId(id, type, 'No') }]
        ])
    );
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'column', gap: 'none' },
        children: {
            plain: card('plain', { head: head() }),
            branch: card('branch', { title: titleOf({}), note: line }, { corners: 'pill', elevation: 'flat' }),
            shared: card(
                'shared',
                {
                    head: head(),
                    uses: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            count: { component: 'text', textRole: 'caption', tone: 'info', '<-_text': '$row.uses' },
                            words: countWord('$row', 'uses', options.uses?.one ?? m2En('m2.board.app'), options.uses?.many ?? m2En('m2.board.apps'), { textRole: 'caption', tone: 'info' })
                        }
                    }
                },
                { theme: TONE('info') }
            ),
            waiting: card(
                'waiting',
                { head: head(), answers: { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'center' }, children: answers } },
                { theme: TONE('warning') }
            ),
            ghost: card('ghost', { head: head({ muted: true }) }, { elevation: 'flat', theme: GHOST })
        }
    };
}

/** The @id of a waiting card's answer: one per type, so each id is one node of the template */
const answerId = (id: string, type: string, answer: 'Yes' | 'No'): string => `${id}${type.charAt(0).toUpperCase()}${type.slice(1)}${answer}`;

/** The ids a board's card template raises, for the page's hearing: each waiting type's answers, with the card's id */
export function cardHearing(options: Pick<CardTemplateOptions, 'answers' | 'id'>): Record<string, { name: string; from: string }> {
    const id = options.id ?? 'card';
    return Object.fromEntries(
        Object.keys(options.answers ?? {}).flatMap((type) => [
            [`${answerId(id, type, 'Yes')}.press`, { name: 'answerYes', from: 'row.id' }],
            [`${answerId(id, type, 'No')}.press`, { name: 'answerNo', from: 'row.id' }]
        ])
    );
}
