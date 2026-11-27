import { bindingsOf, linkWrites, nameFrom, nodeAt, scopeOf, slotsOf, treeOf } from './editInfo.js';

/** The shapes of the components the app places, as the catalog holds them */
const SHAPES = {
    panel: { properties: { hidden: { type: 'boolean' } }, commands: [] },
    text: { properties: { _text: { type: 'string', kind: 'content' }, hidden: { type: 'boolean' } }, commands: [] },
    button: { properties: { _title: { type: 'string', kind: 'content' }, pressed: { type: 'object' }, disabled: { type: 'boolean' } }, commands: ['focus'] },
    textField: {
        properties: { value: { type: 'string' }, _label: { type: 'string', kind: 'content' }, touched: { type: 'boolean', runtime: true }, error: { type: 'string', runtime: true, exposed: true } },
        commands: ['validate', 'reset', 'focus', 'clear']
    },
    form: { properties: { actions: { type: 'node' }, status: { type: 'string', runtime: true } }, commands: ['submit', 'reset'] },
    list: { properties: { items: { type: ['array', 'object'] }, row: { type: 'node', row: true }, empty: { type: 'node' }, current: { type: 'object', runtime: true, exposed: true } }, commands: [] },
    table: { properties: { items: { type: ['array', 'object'] }, columns: { type: 'map' } }, commands: [] }
};

/**
 * An app with a header on its app node, a home screen with a form (two fields and a button in its actions slot), a
 * list with a row, a table with a cell and two texts, an about screen, and logic that names two of the parts
 */
const DOCUMENT = {
    app: { component: 'app', children: { banner: { component: 'text', '@id': 'banner', _text: 'Reading list' } } },
    start: 'home',
    screens: {
        home: {
            title: 'Home',
            root: {
                component: 'panel',
                children: {
                    entry: {
                        component: 'form',
                        '@id': 'entry',
                        children: {
                            textField: { component: 'textField', _label: 'Title' },
                            pages: { component: 'textField', _label: 'Number of pages', '<-value': '$.data.draft.pages' },
                            note: { component: 'text', _text: 'All fields are needed' }
                        },
                        actions: { component: 'button', '@id': 'addBook', _title: 'Add book', on: { press: { command: 'submit', target: '$parent' } } }
                    },
                    list: { component: 'list', '<-items': '$.data.books', row: { component: 'text', '<-_text': '$row.title' } },
                    table: { component: 'table', '<-items': '$.data.books', columns: { title: { _title: 'Title', field: 'title', cell: { component: 'text', '<-_text': '$row.title' } } } },
                    heading: { component: 'text', '@id': 'shown', _text: 'Title', '<-hidden': '#entry.hidden' },
                    again: { component: 'text', _text: 'Title' },
                    second: { component: 'text', _text: 'Again' },
                    reset: { component: 'button', _title: 'Start over', on: { press: [{ command: 'reset', target: '#entry' }, { command: 'set', target: '#shown.hidden', value: true }] } },
                    plain: { component: 'panel' }
                }
            }
        },
        about: { root: { component: 'panel', children: { textField: { component: 'textField', _label: 'Your name' }, list: { component: 'text', '<-_text': '#textField.value' } } } }
    },
    logic: {
        rules: {
            addBookPressed: { when: { path: '#addBook.pressed' }, do: [{ command: 'save-data', into: '$.data.books', value: { title: '{{ #textField.value }}' } }] },
            tidy: { when: { path: '$.data.books' }, do: [{ command: 'set', target: '$.server.count', value: 1 }] }
        }
    },
    data: { books: {}, draft: { pages: 0 } },
    server: { secret: 'never shown' }
};

const HOME = '$.screens.home.children';

describe('What the inspector writes and what a node may name', () => {
    it('should give the tree of a node path that ends in a link key or @id, and none for a link key or @id elsewhere', () => {
        // Act and Assert
        expect(treeOf(`${HOME}.entry.<-value`)).toBe('home');
        expect(treeOf(`${HOME}.entry.@id`)).toBe('home');
        expect(treeOf('$.app.children.banner.<-_text')).toBe('app');
        expect(treeOf('$.app.@id')).toBe('app');
        expect(treeOf(`${HOME}.entry`)).toBe('home');
        // Refused: the prefix alone, either in the middle of a path, two of them, and any other marked key
        expect(treeOf(`${HOME}.entry.<-`)).toBeUndefined();
        expect(treeOf(`${HOME}.<-value.entry`)).toBeUndefined();
        expect(treeOf(`${HOME}.@id.entry`)).toBeUndefined();
        expect(treeOf(`${HOME}.entry.<-value.@id`)).toBeUndefined();
        expect(treeOf(`${HOME}.entry.<->value`)).toBeUndefined();
        expect(treeOf(`${HOME}.entry.@name`)).toBeUndefined();
        expect(treeOf('$.data.books.<-value')).toBeUndefined();
    });

    it('should find a node only at a plain node path, a slot and a cell included', () => {
        // Act and Assert
        expect(nodeAt(DOCUMENT, `${HOME}.list.row`)).toMatchObject({ component: 'text' });
        expect(nodeAt(DOCUMENT, `${HOME}.table.columns.title.cell`)).toMatchObject({ component: 'text' });
        expect(nodeAt(DOCUMENT, `${HOME}.entry.@id`)).toBeUndefined();
        expect(nodeAt(DOCUMENT, `${HOME}.pages.<-value`)).toBeUndefined();
    });

    it("should list the links to $.data with whether the component may write each, and no two-way flag", () => {
        // Act
        const bindings = bindingsOf(DOCUMENT, SHAPES);

        // Assert
        expect(bindings).toContainEqual({ path: '$.data.draft.pages', node: `${HOME}.entry.children.pages`, property: 'value', writes: true });
        expect(bindings).toContainEqual({ path: '$.data.books', node: `${HOME}.list`, property: 'items', writes: true });
        expect(bindings.every((binding) => !('twoWay' in binding))).toBe(true);
        // A link to a part or to a row is not a link to $.data
        expect(bindings.map((binding) => binding.path).every((path) => path.startsWith('$.data'))).toBe(true);
        expect(linkWrites(SHAPES, 'text', '_text')).toBe(false);
        expect(linkWrites(SHAPES, 'textField', 'touched')).toBe(false);
        expect(linkWrites(SHAPES, 'textField', 'value')).toBe(true);
    });

    it('should make a name from a label: camel case, letters and digits, a letter first, at most 24 characters', () => {
        // Act and Assert
        expect(nameFrom('Add book')).toBe('addBook');
        expect(nameFrom('Title')).toBe('title');
        expect(nameFrom('2 more — books!')).toBe('moreBooks');
        expect(nameFrom('The number of pages this book has in all')).toBe('theNumberOfPagesThisBook');
        expect(nameFrom('…')).toBe('');
    });

    it("should give the app's screens, and the other parts of the node's tree and of the app node's, each with what a link and a command may name", () => {
        // Act
        const scope = scopeOf(DOCUMENT, `${HOME}.reset`, SHAPES);
        const parts = Object.fromEntries((scope?.parts ?? []).map((part) => [part.path, part]));

        // Assert
        expect(scope?.screens).toEqual([{ name: 'home', title: 'Home' }, { name: 'about', title: 'About' }]);
        expect(Object.keys(parts)).toContain('$.app.children.banner');
        expect(Object.keys(parts)).toContain(`${HOME}.list.row`);
        expect(Object.keys(parts)).toContain(`${HOME}.table.columns.title.cell`);
        // Not itself, and no part of another screen
        expect(Object.keys(parts)).not.toContain(`${HOME}.reset`);
        expect(Object.keys(parts).some((path) => path.startsWith('$.screens.about'))).toBe(false);
        expect(parts[`${HOME}.entry.children.textField`]).toEqual({
            name: 'textField',
            named: false,
            suggested: 'textField',
            path: `${HOME}.entry.children.textField`,
            component: 'textField',
            label: 'Title',
            field: true,
            // Stored properties and the runtime one the shape exposes; never content or what only the component keeps
            properties: [{ name: 'value', type: 'string' }, { name: 'error', type: 'string' }],
            commands: ['validate', 'reset', 'focus', 'clear']
        });
        expect(parts[`${HOME}.entry.actions`]).toMatchObject({ name: 'addBook', named: true, suggested: 'addBook', field: false, commands: ['focus'] });
    });

    it('should suggest a name from the label, the key when something names the part by it, and a number after a name that is taken', () => {
        // Act
        const parts = Object.fromEntries((scopeOf(DOCUMENT, `${HOME}.plain`, SHAPES)?.parts ?? []).map((part) => [part.path, part.suggested]));

        // Assert: from a label
        expect(parts[`${HOME}.entry.children.pages`]).toBe('numberOfPages');
        expect(parts[`${HOME}.reset`]).toBe('startOver');
        // Logic names the Title field by its key, so the key stays its name
        expect(parts[`${HOME}.entry.children.textField`]).toBe('textField');
        // A column's key is no part's name, so Title is free; "again" is another part's key, so it gets a number
        expect(parts[`${HOME}.again`]).toBe('title');
        expect(parts[`${HOME}.second`]).toBe('again2');
        // A part with a name keeps it
        expect(parts[`${HOME}.heading`]).toBe('shown');
        // No label: the key, which is the part's own and so not taken by it; the list of home is not the list of about
        expect(parts[`${HOME}.list`]).toBe('list2');
        expect(parts[`${HOME}.table`]).toBe('table');
    });

    it('should give the node around it that takes $parent commands, with the keys of its field children', () => {
        // Act
        const button = scopeOf(DOCUMENT, `${HOME}.entry.actions`, SHAPES);
        const field = scopeOf(DOCUMENT, `${HOME}.entry.children.pages`, SHAPES);
        const outside = scopeOf(DOCUMENT, `${HOME}.heading`, SHAPES);

        // Assert
        expect(button?.parent).toEqual({ path: `${HOME}.entry`, component: 'form', commands: ['submit', 'reset'], fields: ['textField', 'pages'] });
        expect(field?.parent?.path).toBe(`${HOME}.entry`);
        expect(outside?.parent).toBeNull();
    });

    it("should list the names taken by the app's other nodes, on any screen, and not the node's own key and name", () => {
        // Act
        const taken = scopeOf(DOCUMENT, `${HOME}.heading`, SHAPES)?.takenNames ?? [];
        const sharedKey = scopeOf(DOCUMENT, `${HOME}.list`, SHAPES)?.takenNames ?? [];

        // Assert: ids and keys of the app node's tree and of every screen, slots and cells included
        expect(taken).toEqual(expect.arrayContaining(['app', 'banner', 'home', 'about', 'entry', 'addBook', 'actions', 'textField', 'pages', 'list', 'row', 'table', 'cell', 'again', 'reset']));
        expect(taken).not.toContain('heading');
        expect(taken).not.toContain('shown');
        expect(new Set(taken).size).toBe(taken.length);
        // The about screen has a part with the key list too, so the name stays taken for the list of home
        expect(sharedKey).toContain('list');
    });

    it('should list what names a node: the links and on entries of its own tree with what a rename rewrites, and the logic units', () => {
        // Act
        const form = scopeOf(DOCUMENT, `${HOME}.entry`, SHAPES)?.namedBy;
        const heading = scopeOf(DOCUMENT, `${HOME}.heading`, SHAPES)?.namedBy;
        const button = scopeOf(DOCUMENT, `${HOME}.entry.actions`, SHAPES)?.namedBy;
        const field = scopeOf(DOCUMENT, `${HOME}.entry.children.textField`, SHAPES)?.namedBy;
        const aboutField = scopeOf(DOCUMENT, '$.screens.about.children.textField', SHAPES)?.namedBy;
        const plain = scopeOf(DOCUMENT, `${HOME}.plain`, SHAPES)?.namedBy;

        // Assert
        expect(form).toEqual([
            { kind: 'link', path: `${HOME}.heading.<-hidden`, node: `${HOME}.heading`, tree: 'home', value: '#entry.hidden' },
            { kind: 'on', path: `${HOME}.reset.on`, node: `${HOME}.reset`, tree: 'home', value: DOCUMENT.screens.home.root.children.reset.on }
        ]);
        expect(heading).toEqual([{ kind: 'on', path: `${HOME}.reset.on`, node: `${HOME}.reset`, tree: 'home', value: expect.any(Object) }]);
        expect(button).toEqual([{ kind: 'logic', unit: 'rules.addBookPressed' }]);
        // A link of another screen names that screen's own part; logic finds the name on any screen
        expect(field).toEqual([{ kind: 'logic', unit: 'rules.addBookPressed' }]);
        expect(aboutField).toEqual([{ kind: 'link', path: '$.screens.about.children.list.<-_text', node: '$.screens.about.children.list', tree: 'about', value: '#textField.value' }, { kind: 'logic', unit: 'rules.addBookPressed' }]);
        expect(plain).toEqual([]);
    });

    it('should answer nothing for a path that is no node, and never anything of $.server', () => {
        // Act
        const scope = scopeOf(DOCUMENT, `${HOME}.entry`, SHAPES);

        // Assert
        expect(scopeOf(DOCUMENT, `${HOME}.nothing`, SHAPES)).toBeUndefined();
        expect(scopeOf(DOCUMENT, '$.data.books', SHAPES)).toBeUndefined();
        expect(scopeOf(DOCUMENT, `${HOME}.entry.@id`, SHAPES)).toBeUndefined();
        expect(JSON.stringify(scope)).not.toContain('never shown');
        expect(JSON.stringify(scope)).not.toContain('$.server');
    });

    it("should give the nodes of a node's slots by the shape: each one's component, or null while it is empty", () => {
        // Act and Assert
        expect(slotsOf(DOCUMENT.screens.home.root.children.list, SHAPES)).toEqual({ row: { component: 'text' }, empty: null });
        expect(slotsOf(DOCUMENT.screens.home.root.children.entry, SHAPES)).toEqual({ actions: { component: 'button' } });
        expect(slotsOf(DOCUMENT.screens.home.root.children.plain, SHAPES)).toEqual({});
    });
});
