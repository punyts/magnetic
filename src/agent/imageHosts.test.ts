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
    it('should list every URL property of the component catalog that takes an https: URL', () => {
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
            unnamedImagePath('ui_data_write', { records: { a: { src: bad } } }, named)
        ];

        // Assert
        expect(paths).toEqual(['root.children.hero.src', 'root.children.team.people[0].src', 'patternParams.cover', 'tree.images.dock.src', undefined, undefined]);
    });

    it('should say the property path and why in the refusal, as a tool error', () => {
        // Arrange
        const path = 'root.children.hero.src';

        // Act
        const outcome = imageHostRefusal(path);

        // Assert
        expect(outcome.isError).toBe(true);
        expect(outcome.body).toMatchObject({ error: IMAGE_HOST_NOT_NAMED, path });
        expect((outcome.body as { message: string }).message).toContain('root.children.hero.src is an image URL on a host the person did not name');
    });
});
