import { readSeed } from '@punyts/statenet';
import type { Seed } from '@punyts/statenet';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { EDITOR_DATA_PATHS, EDITOR_FIELDS, EDITOR_PLACES, HOST_KEYS } from '../scripts/system/editor/editor.mjs';
import { localeOperations, SYSTEM_PAGES, SYSTEM_SEED_DIR, systemSeed } from '../scripts/buildSystemSeed.mjs';
import { EDITOR_INPUTS, EDITOR_MODELS, SCREENS, SCREENS_APP, SCREENS_KEYS, ZOOM_KEYS } from '@punyts/statenet/edge';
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
    }, 120_000);

    it("should have the editor's page write only its data, list its models and take the keys its logic hears", () => {
        // Arrange
        const paths = new Set(EDITOR_DATA_PATHS as string[]);

        // Act
        const models = [...new Set([...paths].map((path) => path.split('.')[2] as string))].map((namespace) => `magnetic-editor-${namespace.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`);

        // Assert
        expect(new Set(Object.values(EDITOR_INPUTS))).toEqual(paths);
        for (const model of models) expect(EDITOR_MODELS, model).toContain(model);
        for (const path of Object.values(EDITOR_FIELDS) as string[]) if (!paths.has(path)) expect((EDITOR_PLACES as Record<string, string>)[path], path).toMatch(/^(#|\$\.work\.)/);
        expect(ZOOM_KEYS).toEqual(HOST_KEYS);
    });

    it("should name no moved field anywhere in the editor and bind its embedded views only to its data and working values", () => {
        // Arrange
        const page = SYSTEM_PAGES().find((candidate) => candidate.name === 'magnetic-editor');
        const moved = Object.keys(EDITOR_PLACES as Record<string, string>);
        const texts: string[] = [];
        const heres: string[] = [];
        // An embedded app's bindings are a node's; a compute's inputs and outputs may name nodes (`#id.prop`)
        const walk = (value: unknown, nodes: boolean): void => {
            if (typeof value === 'string') texts.push(value);
            else if (Array.isArray(value)) value.forEach((item) => walk(item, nodes));
            else if (typeof value === 'object' && value !== null)
                for (const [inner, item] of Object.entries(value)) {
                    if (nodes && (inner === 'inputs' || inner === 'outputs') && typeof item === 'object' && item !== null) heres.push(...Object.values(item as Record<string, string>));
                    walk(item, nodes);
                }
        };

        // Act
        walk(page?.create, true);
        walk(page?.logic, false);

        // Assert
        const named = new RegExp(`(${moved.map((path) => path.replace(/[.$]/g, '\\$&')).join('|')})(?![A-Za-z0-9_])`);
        expect(texts.flatMap((text) => { const hit = named.exec(text); return hit === null ? [] : [`${hit[1]} in ${text.slice(0, 80)}`]; })).toEqual([]);
        expect(heres.length).toBeGreaterThan(0);
        for (const here of heres) expect(here, here).toMatch(/^\$\.(data|work)\./);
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

    it('should pan the screens board while Space is held: the canvas keeps Space in the page, whose logic sets its hand', () => {
        // Arrange
        const page = SYSTEM_PAGES().find((candidate) => candidate.name === SCREENS_APP);

        // Act
        const canvas = (page?.create['home'] as { children: Record<string, unknown> }).children[SCREENS_KEYS.canvas] as { component: string; hand?: boolean; on: Record<string, unknown>; '@id': string };

        // Assert
        expect(canvas).toMatchObject({ component: 'viewport', '@id': 'canvas', hand: false });
        expect(canvas.on).toMatchObject({
            'key.space': [{ command: 'set', target: '$.work.screens.space', value: true }],
            'keyup.space': [{ command: 'set', target: '$.work.screens.space', value: false }]
        });
        expect(SCREENS.keys).toContain('canvas');
    });

    it('should bind the editor\'s keys on its screen root, each naming the key its logic hears', () => {
        // Arrange
        const page = SYSTEM_PAGES().find((candidate) => candidate.name === 'magnetic-editor');

        // Act
        const on = (page?.create['home'] as { on: Record<string, unknown> }).on;
        const place = (field: string): string | undefined => (EDITOR_PLACES as Record<string, string>)[(EDITOR_FIELDS as Record<string, string>)[field] as string];

        // Assert
        expect(on).toMatchObject({
            'key.mod+z': [{ command: 'set', target: place('keyPress'), value: 'undo' }],
            'key.mod+shift+z': [{ command: 'set', target: place('keyPress'), value: 'redo' }],
            'key.delete': [{ command: 'set', target: place('keyPress'), value: 'delete' }],
            'key.v': [{ command: 'set', target: place('keyPress'), value: 'v' }],
            'key.escape': [{ command: 'set', target: place('keyEscape'), value: '$event' }]
        });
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
