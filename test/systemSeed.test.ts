import { readSeed } from '@punyts/statenet';
import type { Seed } from '@punyts/statenet';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { EDITOR_FIELDS, EDITOR_HEARING } from '../scripts/system/editor/editor.mjs';
import { EDITOR_OWN, localeOperations, SYSTEM_PAGES, SYSTEM_SEED_DIR, systemSeed } from '../scripts/buildSystemSeed.mjs';
import { contractOf, EDITOR_FIELDS as SHELL_FIELDS, EDITOR_HEARING as SHELL_HEARING, SCREENS, SCREENS_APP, SCREENS_HEARING, SCREENS_KEYS } from '@punyts/statenet/edge';
import { starterId } from '@punyts/statenet/stateui';

describe('the system seed', () => {
    it('should match the pages the system sources build (run npm run system:build after changing them)', async () => {
        // Arrange
        const built = (await systemSeed()) as Seed;

        // Act
        const committed = await readSeed(SYSTEM_SEED_DIR);

        // Assert
        expect(committed.map((namespace) => namespace.path)).toEqual(built.map((namespace) => namespace.path).sort());
        for (const namespace of built) expect(committed.find((candidate) => candidate.path === namespace.path)?.state, namespace.path).toEqual(namespace.state);
    }, 60_000);

    it("should give the editor's page script the own map the seed's editor was built with", () => {
        // Act
        const contract = contractOf('magnetic-editor', 'Editor', []);

        // Assert
        expect(contract.own).toEqual(EDITOR_OWN);
    });

    it("should give the editor's page script the fields and hearing the seed's editor was built with", () => {
        // Arrange
        const fields = { ...EDITOR_FIELDS };

        // Act
        const hearing = { ...EDITOR_HEARING };

        // Assert
        expect(SHELL_FIELDS).toEqual(fields);
        expect(SHELL_HEARING).toEqual(hearing);
    });

    it('should give every part of the system seed the starter id of its kind and name', async () => {
        // Act
        const seed = await readSeed(SYSTEM_SEED_DIR);

        // Assert
        expect(seed.length).toBeGreaterThan(0);
        for (const namespace of seed) {
            const header = namespace.state['@part'] as { id: string; kind: string };
            expect(header.id, namespace.path).toBe(starterId(`${header.kind}/${namespace.path.split('/')[1]}`));
        }
    });

    it('should translate every content text of each page into German, French and Spanish, but for the English-only admin page', () => {
        // Arrange
        const texts = (tree: unknown, path = 'root'): string[] => {
            if (typeof tree !== 'object' || tree === null) return [];
            return Object.entries(tree).flatMap(([key, value]) =>
                key.startsWith('_') && typeof value === 'string' ? [`${path}.${key}`] : key.startsWith('<-') || key === 'on' ? [] : texts(value, `${path}.${key}`)
            );
        };

        // Act
        const pages = SYSTEM_PAGES()
            .filter((page) => page.languages === undefined)
            .map((page) => ({ name: page.name, all: texts(page.create['home']), languages: ['de', 'fr', 'es'].map((language) => localeOperations(page.create['home'], language).map((operation) => operation.path)) }));

        // Assert
        for (const page of pages) for (const translated of page.languages) expect(translated, page.name).toEqual(page.all);
    });

    it('should pan the screens board while Space is held: the canvas sets its own hand on key.space and keyup.space, and the page script hears both', () => {
        // Arrange
        const page = SYSTEM_PAGES().find((candidate) => candidate.name === SCREENS_APP);

        // Act
        const canvas = (page?.create['home'] as { children: Record<string, unknown> }).children[SCREENS_KEYS.canvas] as { component: string; hand: boolean; '<-hand'?: string; on: Record<string, unknown>; '@id': string };

        // Assert
        expect(canvas).toMatchObject({ component: 'viewport', hand: false, '@id': 'canvas' });
        expect(canvas['<-hand']).toBeUndefined();
        expect(canvas.on).toMatchObject({
            'key.space': { command: 'set', target: '$.screens.home.children.canvas.hand', value: true },
            'keyup.space': { command: 'set', target: '$.screens.home.children.canvas.hand', value: false }
        });
        expect(SCREENS_HEARING).toMatchObject({ 'canvas.key.space': { name: 'hand', send: 'on' }, 'canvas.keyup.space': { name: 'hand', send: 'off' } });
        expect(SCREENS.required).toContain('canvas');
        expect(SCREENS.required).not.toContain('canvas.key');
    });

    it('should need only the core runtime package for sign-in and the share link page', () => {
        // Arrange
        const manifest = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('@punyts/stateui-app/runtime-bundle/manifest.json'), 'utf8')) as { packages: { core: { components: string[] } } };
        const components = (tree: unknown): string[] =>
            typeof tree !== 'object' || tree === null ? [] : Object.entries(tree).flatMap(([key, value]) => (key === 'component' && typeof value === 'string' ? [value] : components(value)));

        // Act
        const outside = SYSTEM_PAGES()
            .filter((page) => page.name === 'magnetic-signin' || page.name === 'magnetic-link')
            .map((page) => ({ name: page.name, outside: [...new Set(components(page.create))].filter((name) => !manifest.packages.core.components.includes(name)) }));

        // Assert
        expect(outside).toEqual([
            { name: 'magnetic-signin', outside: [] },
            { name: 'magnetic-link', outside: [] }
        ]);
    });
});
