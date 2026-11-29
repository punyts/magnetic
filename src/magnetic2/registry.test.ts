import { hearingIds } from '../http/raised.js';
import { LANGUAGES } from '../prefs/Preferences.js';
import { localeOperations } from '../stateui/localize.js';
import { FRAME, FRAME_HEARING } from './frame/FramePage.js';
import { M2_GROUPS, M2_SPECS, registryGaps } from './registry.js';
import { M2_THEME } from './theme.js';

describe("magnetic2's registry", () => {
    it('should have every page of M2_PAGES in its own group, once', () => {
        // Act
        const gaps = registryGaps();

        // Assert
        expect(gaps).toEqual([]);
    });

    it('should make each page require the ids its script hears, and name the boards theme', () => {
        // Act
        const pages = M2_GROUPS.flatMap((group) => group.pages);

        // Assert
        for (const page of pages) expect([...page.spec.required].sort()).toEqual(hearingIds(page.hearing).sort());
        expect([...FRAME.required].sort()).toEqual(hearingIds(FRAME_HEARING).sort());
        expect(M2_SPECS.every((spec) => spec.theme?.name === M2_THEME && !spec.themed)).toBe(true);
    });

    it('should give every group the same text keys in every language, each under its own prefix', () => {
        // Act
        const groups = M2_GROUPS.map((group) => ({ name: group.name, texts: group.texts }));

        // Assert
        for (const { name, texts } of groups) {
            const keys = Object.keys(texts.en).sort();
            expect(keys.every((key) => key.startsWith(`m2.${name}.`))).toBe(true);
            for (const language of ['de', 'fr', 'es'] as const) expect(Object.keys(texts[language]).sort()).toEqual(keys);
        }
    });

    it("should translate the frame's words into every other language", () => {
        // Arrange
        const root = (FRAME.definition()['home'] as unknown);

        // Act
        const translated = LANGUAGES.filter((language) => language !== 'en').map((language) => localeOperations(root, language).length);

        // Assert
        expect(translated.every((count) => count > 10)).toBe(true);
    });
});
