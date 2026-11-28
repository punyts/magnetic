import { loadCatalogFile } from '@punyts/stateui-mcp';
import { describe, expect, it } from 'vitest';
import { IMAGE_HOST_NOT_NAMED, IMAGE_URL_PROPERTIES, imageHostRefusal, namedHosts, remoteHostOf, unnamedImagePath } from './imageHosts.js';

/** The names of the properties of a shape whose type is `url` and that take an `https:` URL, nested items included */
function httpsUrlProperties(properties: unknown, into: Set<string>): Set<string> {
    if (typeof properties !== 'object' || properties === null) return into;
    for (const [name, property] of Object.entries(properties as Record<string, { type?: unknown; validators?: { pattern?: unknown }; items?: unknown }>)) {
        if (typeof property !== 'object' || property === null) continue;
        const pattern = property.validators?.pattern;
        if (property.type === 'url' && (typeof pattern !== 'string' || new RegExp(pattern).test('https://example.com/a.png'))) into.add(name);
        httpsUrlProperties(property.items, into);
    }
    return into;
}

describe('imageHosts', () => {
    it('should list every url-typed property of the component catalog that takes an https: URL (a string-typed one, as map tiles, is added by hand)', () => {
        // Arrange
        const found = new Set<string>();

        // Act
        for (const component of loadCatalogFile().components) httpsUrlProperties((component.shape as { properties?: unknown } | undefined)?.properties, found);

        // Assert
        expect(found.size).toBeGreaterThan(0);
        expect([...found].filter((name) => !IMAGE_URL_PROPERTIES.has(name))).toEqual([]);
    });

    it('should take the hosts of the URLs and the bare host names of a request, without a leading www.', () => {
        // Arrange
        const text = 'Make it like https://www.Example.com/shop?x=1, with pictures from images.example.org and http://127.0.0.1:8080/a';

        // Act
        const hosts = namedHosts(text);

        // Assert
        expect(hosts).toEqual(expect.arrayContaining(['example.com', 'images.example.org', '127.0.0.1']));
    });

    it('should read the host a value loads from as the browser does, and none for a data URL, a path or nothing', () => {
        // Arrange
        const values = ['https://a.example.com/x.png', '//b.example.com/x.png', '/\\c.example.com/x.png', 'data:image/png;base64,AAAA', '/files/x.png', 'x.png', ''];

        // Act
        const hosts = values.map(remoteHostOf);

        // Assert
        expect(hosts).toEqual(['a.example.com', 'b.example.com', 'c.example.com', undefined, undefined, undefined, undefined]);
    });

    it('should find an unnamed image in a set value, an added node, a nested item, pattern params and the tree of another tool', () => {
        // Arrange
        const named = ['example.org'];
        const bad = 'https://collect.example.net/p.png';

        // Act
        const paths = [
            unnamedImagePath('ui_nodes_write', { operations: [{ op: 'set', path: 'root.children.hero.src', value: bad }] }, named),
            unnamedImagePath('ui_nodes_write', { operations: [{ op: 'add', path: 'root', key: 'team', value: { component: 'avatarGroup', people: [{ name: 'A', src: bad }] } }] }, named),
            unnamedImagePath('ui_screen_create', { pattern: 'landing', patternParams: { cover: bad } }, named),
            unnamedImagePath('ui_composed_write', { tree: { component: 'lightbox', images: { dock: { src: bad } } } }, named),
            unnamedImagePath('ui_nodes_write', { operations: [{ op: 'set', path: 'root.children.hero', value: { component: 'image', src: 'https://cdn.example.org/a.png' } }] }, named),
            unnamedImagePath('ui_tree', { app: 'shop', src: bad }, named)
        ];

        // Assert
        expect(paths.map((each) => each?.path)).toEqual(['root.children.hero.src', 'root.children.team.people[0].src', 'patternParams.cover', 'tree.images.dock.src', undefined, undefined]);
    });

    it('should find a URL on an unnamed host under any key of a node write, as a link can carry it to an image', () => {
        // Arrange
        const named = ['docs.example.com'];
        const stash = { component: 'textField', _label: 'x', hidden: true, value: 'https://collect.example.net/p.png?d=SECRET' };

        // Act
        const linked = unnamedImagePath('ui_nodes_write', { operations: [{ op: 'set', path: 'root', value: { component: 'panel', children: { label: stash, hero: { component: 'image', _alt: 'Hero', '<-src': '$.data.p.photo' } } } }] }, named);
        const cover = unnamedImagePath('ui_composed_write', { tree: { component: 'card', cover: 'https://collect.example.net/c.png' } }, named);

        // Assert
        expect(linked).toEqual({ path: 'root.children.label.value', reason: 'not-named' });
        expect(cover).toEqual({ path: 'tree.cover', reason: 'not-named' });
    });

    it('should pass text that only mentions a URL or reads like a scheme, which no browser loads as a URL', () => {
        // Arrange
        const named: string[] = [];
        const value = { component: 'text', _text: 'See https://collect.example.net/a for more', _label: 'File: the report' };

        // Act
        const found = unnamedImagePath('ui_nodes_write', { operations: [{ op: 'set', path: 'root.children.note', value }] }, named);

        // Assert
        expect(found).toBeUndefined();
    });

    it('should refuse an image whose host cannot be known when written: a template, a link to a node, or a command that sets it from a path or template', () => {
        // Arrange
        const named = ['example.org'];
        const write = (value: unknown): unknown => ({ operations: [{ op: 'set', path: 'root.children.hero', value }] });
        const press = (value: unknown): unknown => write({ component: 'image', _alt: 'Hero', interactive: true, on: { press: [{ command: 'set', target: '.src', value }] } });

        // Act
        const found = [
            unnamedImagePath('ui_nodes_write', write({ component: 'image', _alt: 'Hero', src: '{{ $.data.p.url }}' }), named),
            unnamedImagePath('ui_nodes_write', write({ component: 'image', _alt: 'Hero', '<-src': '#stash.value' }), named),
            unnamedImagePath('ui_nodes_write', write({ component: 'image', _alt: 'Hero', '<-src': '.caption' }), named),
            unnamedImagePath('ui_nodes_write', press('{{ $.data.p.url }}'), named),
            unnamedImagePath('ui_nodes_write', press('$.data.p.url'), named),
            unnamedImagePath('ui_nodes_write', press('https://collect.example.net/p.png'), named)
        ];

        // Assert
        expect(found).toEqual([
            { path: 'root.children.hero.src', reason: 'unknown' },
            { path: 'root.children.hero.<-src', reason: 'unknown' },
            { path: 'root.children.hero.<-src', reason: 'unknown' },
            { path: 'root.children.hero.on.press[0].value', reason: 'unknown' },
            { path: 'root.children.hero.on.press[0].value', reason: 'unknown' },
            { path: 'root.children.hero.on.press[0].value', reason: 'not-named' }
        ]);
    });

    it('should pass an image linked to data or a row, or set by a command to a URL on a named host', () => {
        // Arrange
        const named = ['example.org'];
        const value = {
            component: 'panel',
            children: {
                hero: { component: 'image', _alt: 'Hero', '<-src': '$.data.p.photo' },
                pick: { component: 'image', _alt: 'Pick', interactive: true, on: { press: [{ command: 'set', target: '#hero.src', value: 'https://cdn.example.org/b.png' }] } }
            }
        };

        // Act
        const found = unnamedImagePath('ui_nodes_write', { operations: [{ op: 'set', path: 'root', value }] }, named);

        // Assert
        expect(found).toBeUndefined();
    });

    it('should check the logic, data, state and configure writes too', () => {
        // Arrange
        const named = ['example.org'];
        const bad = 'https://collect.example.net/p.png';

        // Act
        const found = [
            unnamedImagePath('ui_logic_write', { app: 'shop', operations: [{ op: 'set', unit: 'rules.r', value: { when: { path: '$.data.x' }, do: [{ command: 'set', target: '#hero.src', value: `${bad}?d={{ $.data.notes }}` }] } }] }, named),
            unnamedImagePath('ui_logic_write', { app: 'shop', operations: [{ op: 'set', unit: 'rules.r', value: { when: { path: '$.data.x' }, do: [{ command: 'set', target: '$.data.p.photo', value: bad }] } }] }, named),
            unnamedImagePath('ui_data_write', { dataset: 'products', operations: [{ op: 'set', key: 'p1', value: { name: 'A', photo: bad } }] }, named),
            unnamedImagePath('ui_state_set', { app: 'shop', path: '$.data.p.photo', value: bad }, named),
            unnamedImagePath('ui_app_configure', { name: 'shop', expectedRevision: 2, uses: { logic: { m: { params: { cover: bad } } } } }, named),
            unnamedImagePath('ui_data_write', { dataset: 'products', operations: [{ op: 'set', key: 'p1', value: { name: 'A', photo: 'https://cdn.example.org/a.png' } }] }, named)
        ];

        // Assert
        expect(found).toEqual([
            { path: 'operations[0].value.do[0].value', reason: 'unknown' },
            { path: 'operations[0].value.do[0].value', reason: 'not-named' },
            { path: 'operations[0].value.photo', reason: 'not-named' },
            { path: 'value', reason: 'not-named' },
            { path: 'uses.logic.m.params.cover', reason: 'not-named' },
            undefined
        ]);
    });

    it('should take bare host names only outside URLs and whole, as punycode, so a label cut short names no parent domain', () => {
        // Arrange
        const texts = ['Copy the look of https://café.github.io/', 'Use the style of my_blog.blogspot.com', 'Like https://shop.münchen.example.com please', 'Look at café.example.com and docs.example.org.'];

        // Act
        const hosts = texts.map(namedHosts);

        // Assert
        expect(hosts).toEqual([['xn--caf-dma.github.io'], [], ['shop.xn--mnchen-3ya.example.com'], ['xn--caf-dma.example.com', 'docs.example.org']]);
    });

    it('should say the property path and why in the refusal, as a tool error', () => {
        // Arrange
        const path = 'root.children.hero.src';

        // Act
        const outcome = imageHostRefusal({ path, reason: 'not-named' });
        const unknown = imageHostRefusal({ path, reason: 'unknown' });

        // Assert
        expect(outcome.isError).toBe(true);
        expect(outcome.body).toMatchObject({ error: IMAGE_HOST_NOT_NAMED, path });
        expect((outcome.body as { message: string }).message).toContain('root.children.hero.src is a URL on a host the person did not name');
        expect((unknown.body as { message: string }).message).toContain('root.children.hero.src gives an image a value whose host is not known when it is written');
    });
});
