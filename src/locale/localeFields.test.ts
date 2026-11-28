import { describe, expect, it } from 'vitest';
import { textsOf } from '../http/text.js';
import { LOCALE_PAGE_ROWS } from './LocalePage.js';
import { localeFields } from './localeFields.js';
import type { LocaleAnswer, LocaleAnswerRow, LocaleChoice } from './localeFields.js';

const EN = textsOf('en') as unknown as Record<string, string>;
const names: Record<string, string> = { en: 'English', de: 'German', fr: 'French' };
const nameOf = (code: string): string => names[code] ?? code;
const first: LocaleChoice = { language: '', where: 'all', onlyMissing: false, shown: LOCALE_PAGE_ROWS };

function row(tree: string, part: string, values: Record<string, string> = {}, library: Record<string, string> = {}): LocaleAnswerRow {
    return { tree, path: `root.children.${part}._text`, part, base: part.toUpperCase(), values, library };
}

function answer(rows: LocaleAnswerRow[], languages: string[] = ['de', 'fr']): LocaleAnswer {
    return { locale: 'en', languages, trees: [{ tree: 'app', title: '' }, { tree: 'home', title: 'Home' }, { tree: 'cart', title: 'Cart' }], rows, linked: 2, stale: [] };
}

describe("The Locale view's fields", () => {
    it('should list the default first as Default and count each language, a component translation counting as translated', () => {
        // Arrange
        const read = answer([row('home', 'title', { de: 'Titel' }), row('home', 'close', {}, { de: 'Schließen' }), row('cart', 'pay')]);

        // Act
        const fields = localeFields(read, first, EN, nameOf);

        // Assert
        expect(fields['languages']).toEqual([
            { id: 'en', code: 'en', name: 'English · en', count: 'Default', isDefault: true, notDefault: false, saved: true },
            { id: 'de', code: 'de', name: 'German · de', count: '2 of 3 translated', isDefault: false, notDefault: true, saved: true },
            { id: 'fr', code: 'fr', name: 'French · fr', count: '0 of 3 translated', isDefault: false, notDefault: true, saved: true }
        ]);
        expect(fields.language).toBe('de');
        expect(fields['linked']).toBe('2 linked texts follow their data and are not translated here');
        expect(fields['noStale']).toBe(true);
    });

    it('should leave the default out of the languages to translate into, even when the read names it', () => {
        // Act
        const fields = localeFields(answer([row('home', 'title')], ['en', 'de']), { ...first, language: 'en' }, EN, nameOf);

        // Assert
        expect(fields['languageOptions']).toEqual({ de: { _label: 'German' } });
        expect(fields.language).toBe('de');
    });

    it('should show a row per text with where it is, its translation and the component translation as placeholder, filtered by where and to the missing ones', () => {
        // Arrange
        const read = answer([row('app', 'toast'), row('home', 'title', { de: 'Titel' }), row('home', 'close', {}, { de: 'Schließen' }), row('cart', 'pay')]);

        // Act
        const all = localeFields(read, first, EN, nameOf);
        const home = localeFields(read, { ...first, where: 'screen-home' }, EN, nameOf);
        const missing = localeFields(read, { ...first, onlyMissing: true }, EN, nameOf);

        // Assert
        expect(all['whereOptions']).toEqual({ all: { _label: 'All' }, app: { _label: 'Every screen (the app)' }, 'screen-home': { _label: 'Home' }, 'screen-cart': { _label: 'Cart' } });
        expect((all['rows'] as unknown[])[1]).toEqual({ id: 'home:root.children.title._text', where: 'Home', part: 'title', base: 'TITLE', value: 'Titel', label: 'title in German', placeholder: '', shown: 'Home · title' });
        expect((all['rows'] as unknown[])[2]).toMatchObject({ value: '', placeholder: 'Schließen' });
        expect((all['rows'] as Array<{ shown: string }>)[0]?.shown).toBe('Every screen (the app) · toast');
        expect((home['rows'] as Array<{ part: string }>).map((each) => each.part)).toEqual(['title', 'close']);
        expect((missing['rows'] as Array<{ part: string }>).map((each) => each.part)).toEqual(['toast', 'pay']);
    });

    it('should show a hundred rows at a time, with Show more while more are left', () => {
        // Arrange
        const read = answer(Array.from({ length: 150 }, (_, index) => row('home', `t${index}`)));

        // Act
        const shown = localeFields(read, first, EN, nameOf);
        const more = localeFields(read, { ...first, shown: LOCALE_PAGE_ROWS * 2 }, EN, nameOf);

        // Assert
        expect((shown['rows'] as unknown[]).length).toBe(100);
        expect(shown['noMore']).toBe(false);
        expect((more['rows'] as unknown[]).length).toBe(150);
        expect(more['noMore']).toBe(true);
    });

    it('should say why no row shows: the app has no texts, no language besides the default exists, or every text is translated', () => {
        // Act
        const noTexts = localeFields(answer([]), first, EN, nameOf);
        const noLanguages = localeFields(answer([row('home', 'title')], []), first, EN, nameOf);
        const allDone = localeFields(answer([row('home', 'title', { de: 'Titel' })], ['de']), { ...first, onlyMissing: true }, EN, nameOf);
        const some = localeFields(answer([row('home', 'title')], ['de']), first, EN, nameOf);

        // Assert
        expect(noTexts).toMatchObject({ empty: 'This app has no texts to translate yet', hasRows: false, noRows: true });
        expect(noLanguages).toMatchObject({ empty: 'Add a language to translate the app’s texts', hasRows: false, languageOptions: {}, language: '' });
        expect(allDone).toMatchObject({ empty: 'Every text is translated', hasRows: false });
        expect(some).toMatchObject({ empty: '', hasRows: true, noRows: false });
    });
});
