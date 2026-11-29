/**
 * Words chosen by a code, kept in the document. A record carries a code (a card's type, an org role); the page cannot
 * map a code to words in a script, so the document holds one text per code, each hidden unless the record has that
 * code. The record says which with flags: `<field>Not_<code>`, true for every code it is not. The flags are flat:
 * a list row links `$row.<field>Not_<code>`, and a link through a missing object (`$row.<field>Not.<code>` while a slot
 * shows no record) is refused by the store.
 * `choice` writes the texts; `choiceFlags` makes the flags for a record
 */

type Json = Record<string, unknown>;

/** The flags of a record for `choice`: for each code, whether the record's code is another */
export function choiceFlags(field: string, code: string, codes: readonly string[]): Record<string, boolean> {
    return Object.fromEntries(codes.map((each) => [`${field}Not_${each}`, each !== code]));
}

/**
 * One text per code, in a row with no gap (only one shows): `words` maps each code to its English words, and each text
 * is hidden by `<base>.<field>Not_<code>`. `text` is what each text node takes beside its words (`textRole`, `muted`, ...)
 */
export function choice(base: string, field: string, words: Readonly<Record<string, string>>, text: Json = {}): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'none', align: 'center' },
        children: Object.fromEntries(
            Object.entries(words).map(([code, word]) => [`${field}_${code}`, { component: 'text', ...text, _text: word, '<-hidden': `${base}.${field}Not_${code}` }])
        )
    };
}

/** One word of two by a count: `one` when the record's `<field>One` is true, else `many` (`app` / `apps`) */
export function countWord(base: string, field: string, one: string, many: string, text: Json = {}): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'none', align: 'center' },
        children: {
            [`${field}_one`]: { component: 'text', ...text, _text: one, '<-hidden': `${base}.${field}Many` },
            [`${field}_many`]: { component: 'text', ...text, _text: many, '<-hidden': `${base}.${field}One` }
        }
    };
}

/** The flags of a count for `countWord` */
export function countFlags(field: string, count: number): Record<string, boolean> {
    return { [`${field}One`]: count === 1, [`${field}Many`]: count !== 1 };
}

/** The flags of a code for `coded`: whether the record's `<field>` has one (`<field>Coded`), and which */
export function codeFlags(field: string, code: string, codes: readonly string[]): Record<string, unknown> {
    return { [`${field}Coded`]: code !== '', ...choiceFlags(field, code, codes) };
}

/**
 * A text of data at `path`, or in its place the document's words for the record's code (`codeFlags(field, …)` at
 * `base`): a name the server knows, or fixed words such as "Your own apps" that an admin edits and translates
 */
export function coded(base: string, path: string, field: string, words: Readonly<Record<string, string>>, text: Json = {}): Json {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'none', align: 'center' },
        children: { data: { component: 'text', ...text, '<-_text': path, '<-hidden': `${base}.${field}Coded` }, words: choice(base, field, words, text) }
    };
}

/** The words of a part's name: harbor is Harbor, order-rules Order rules, orderStatus Order status */
export function nameWords(name: string): string {
    const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim().toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
}
