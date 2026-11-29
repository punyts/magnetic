import { HttpError } from '@punyts/stateui-mcp';
import { isLanguageCode } from '@punyts/stateui-app/core';
import type { OwnerLocale, OwnerText } from '@punyts/stateui-app/core';
import type { Database } from '@punyts/stateui-pg';

/** The most texts an owner's locale holds, the longest source words and translation, and the most languages */
export const OWNER_TEXTS_MAX = 2000;
export const OWNER_SOURCE_MAX = 500;
export const OWNER_VALUE_MAX = 2000;
export const OWNER_LANGUAGES_MAX = 40;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** An owner's locale as it is stored, with the revision a write is checked at (0 before the first) */
export interface StoredOwnerLocale extends OwnerLocale {
    readonly revision: number;
}

/**
 * One change of an owner's locale: a language added or removed (every app of the owner has the owner's languages), a
 * text's translations set (each language given; an empty value removes that language's translation), or a text
 * removed. A text is named by its source words
 */
export type OwnerLocaleChange =
    | { readonly op: 'addLanguage'; readonly language: string }
    | { readonly op: 'removeLanguage'; readonly language: string }
    | { readonly op: 'setText'; readonly source: string; readonly values: Readonly<Record<string, string>> }
    | { readonly op: 'removeText'; readonly source: string };

const EMPTY: StoredOwnerLocale = { languages: [], texts: [], revision: 0 };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The change a request names, checked; throws a 400 for anything else */
export function ownerLocaleChange(value: unknown): OwnerLocaleChange {
    if (!isRecord(value)) throw new HttpError(400, 'Send a change: { op, ... }.', 'bad_request');
    const op = value['op'];
    if (op === 'addLanguage' || op === 'removeLanguage') {
        if (!isLanguageCode(value['language'])) throw new HttpError(400, 'Name the language by a code such as "de" or "pt-BR".', 'bad_request');
        return { op, language: value['language'] };
    }
    const source = value['source'];
    if (typeof source !== 'string' || source.trim() === '' || source.length > OWNER_SOURCE_MAX) throw new HttpError(400, `Name the text by its words, 1 to ${OWNER_SOURCE_MAX} characters.`, 'bad_request');
    if (op === 'removeText') return { op, source };
    if (op !== 'setText') throw new HttpError(400, 'A change is addLanguage, removeLanguage, setText or removeText.', 'bad_request');
    const values = value['values'];
    if (!isRecord(values)) throw new HttpError(400, 'Send "values": the translations by language code.', 'bad_request');
    const checked: Record<string, string> = {};
    for (const [code, text] of Object.entries(values)) {
        if (!isLanguageCode(code)) throw new HttpError(400, 'Name each language by a code such as "de" or "pt-BR".', 'bad_request');
        if (typeof text !== 'string' || text.length > OWNER_VALUE_MAX) throw new HttpError(400, `A translation is a text of at most ${OWNER_VALUE_MAX} characters.`, 'bad_request');
        checked[code] = text;
    }
    return { op, source, values: checked };
}

/** The locale with one change made; pure */
export function changedLocale(locale: OwnerLocale, change: OwnerLocaleChange): OwnerLocale {
    switch (change.op) {
        case 'addLanguage': {
            if (locale.languages.includes(change.language)) return locale;
            if (locale.languages.length >= OWNER_LANGUAGES_MAX) throw new HttpError(400, `An owner has at most ${OWNER_LANGUAGES_MAX} languages.`, 'bad_request');
            return { ...locale, languages: [...locale.languages, change.language] };
        }
        case 'removeLanguage':
            return {
                languages: locale.languages.filter((code) => code !== change.language),
                texts: locale.texts.map((text) => ({ source: text.source, values: Object.fromEntries(Object.entries(text.values).filter(([code]) => code !== change.language)) }))
            };
        case 'removeText':
            return { ...locale, texts: locale.texts.filter((text) => text.source !== change.source) };
        case 'setText': {
            const found = locale.texts.find((text) => text.source === change.source);
            const merged = { ...(found?.values ?? {}), ...change.values };
            const values = Object.fromEntries(Object.entries(merged).filter(([, text]) => text !== ''));
            const next: OwnerText = { source: change.source, values };
            if (found === undefined && locale.texts.length >= OWNER_TEXTS_MAX) throw new HttpError(400, `An owner has at most ${OWNER_TEXTS_MAX} texts.`, 'bad_request');
            // A language a text is translated into is one of the owner's
            const languages = [...locale.languages, ...Object.keys(values).filter((code) => !locale.languages.includes(code))];
            return { languages, texts: found === undefined ? [...locale.texts, next] : locale.texts.map((text) => (text === found ? next : text)) };
        }
    }
}

const textsOf = (value: unknown): OwnerText[] =>
    Array.isArray(value)
        ? value.filter(isRecord).flatMap((text) => (typeof text['source'] === 'string' && isRecord(text['values']) ? [{ source: text['source'], values: Object.fromEntries(Object.entries(text['values']).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) }] : []))
        : [];

/**
 * Owners' locales (`owner_locale`, row-level security by workspace): the middle layer of an app's texts, between the
 * components' and the app's own. Read by each instance start (stateui-mcp's `ownerLocale` option) and by the Locale
 * board; written at the revision the writer read
 */
export class OwnerLocales {
    constructor(
        private readonly db: Database,
        private readonly report: (message: string, fields?: Record<string, unknown>) => void = () => undefined
    ) {}

    /** A workspace's locale; an empty one at revision 0 before the first write */
    async read(workspaceId: string): Promise<StoredOwnerLocale> {
        const rows = await this.db.transaction(
            async (tx) => (await tx.query<{ languages: unknown; texts: unknown; revision: number }>('SELECT languages, texts, revision FROM owner_locale WHERE workspace_id = $1', [workspaceId])).rows,
            { workspaceIds: [workspaceId] }
        );
        const row = rows[0];
        if (row === undefined) return EMPTY;
        return { languages: Array.isArray(row.languages) ? row.languages.filter(isLanguageCode) : [], texts: textsOf(row.texts), revision: row.revision };
    }

    /**
     * What an instance start lays under the app's translations: undefined for a workspace with no locale, and when the
     * read fails (reported), so an owner's locale never stops an app from starting
     */
    async layer(workspaceId: string): Promise<OwnerLocale | undefined> {
        let locale: StoredOwnerLocale;
        try {
            locale = await this.read(workspaceId);
        } catch (error) {
            this.report('An owner locale did not load', { workspaceId, error: error instanceof Error ? error.message : String(error) });
            return undefined;
        }
        return locale.revision === 0 ? undefined : { languages: locale.languages, texts: locale.texts };
    }

    /** Makes changes at `revision` (409 when the locale moved on since); answers the locale written */
    async write(workspaceId: string, changes: readonly OwnerLocaleChange[], revision: number, by: string, now: Date = new Date()): Promise<StoredOwnerLocale> {
        return this.db.transaction(
            async (tx) => {
                const rows = (await tx.query<{ languages: unknown; texts: unknown; revision: number }>('SELECT languages, texts, revision FROM owner_locale WHERE workspace_id = $1 FOR UPDATE', [workspaceId])).rows;
                const row = rows[0];
                const current: StoredOwnerLocale = row === undefined ? EMPTY : { languages: Array.isArray(row.languages) ? row.languages.filter(isLanguageCode) : [], texts: textsOf(row.texts), revision: row.revision };
                if (current.revision !== revision) throw new HttpError(409, "The owner's locale changed since it was read.", 'conflict');
                let next: OwnerLocale = current;
                for (const change of changes) next = changedLocale(next, change);
                const written = { languages: next.languages, texts: next.texts, revision: current.revision + 1 };
                await tx.query(
                    `INSERT INTO owner_locale (workspace_id, languages, texts, revision, updated_at, updated_by) VALUES ($1, $2, $3, $4, $5, $6)
                     ON CONFLICT (workspace_id) DO UPDATE SET languages = $2, texts = $3, revision = $4, updated_at = $5, updated_by = $6`,
                    [workspaceId, JSON.stringify(written.languages), JSON.stringify(written.texts), written.revision, now, UUID.test(by) ? by : null]
                );
                return written;
            },
            { workspaceIds: [workspaceId] }
        );
    }
}
