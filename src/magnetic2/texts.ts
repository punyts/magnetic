import type { Language } from '../prefs/Preferences.js';
import { APP_TEXTS } from './app/texts.js';
import { FRAME_TEXTS } from './frame/texts.js';
import { LOCALE_TEXTS } from './locale/texts.js';
import { ORG_TEXTS } from './org/texts.js';
import { PARTS_TEXTS } from './parts/texts.js';
import { PERSON_TEXTS } from './person/texts.js';
import type { M2Texts } from './types.js';

/**
 * Every text of magnetic2: the frame's and each group's (`src/magnetic2/<group>/texts.ts`). This file imports only the
 * text files, never a page, so the localize step (src/stateui/localize.ts) can read it without a cycle. A group adds
 * texts in its own texts.ts; this list does not change
 */
const ALL: readonly M2Texts[] = [FRAME_TEXTS, PERSON_TEXTS, ORG_TEXTS, APP_TEXTS, PARTS_TEXTS, LOCALE_TEXTS];

/** Every text of magnetic2 in a language, by key */
export function m2TextsOf(language: Language): Readonly<Record<string, string>> {
    return Object.assign({}, ...ALL.map((texts) => texts[language])) as Record<string, string>;
}

/** One text of magnetic2 in English, by key: what a page's definition writes (its other languages become locales) */
export function m2En(key: string): string {
    for (const texts of ALL) {
        const text = texts.en[key];
        if (text !== undefined) return text;
    }
    throw new Error(`magnetic2 has no text ${key}`);
}
