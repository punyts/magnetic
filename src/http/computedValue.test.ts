import { libraryFromCatalog, validateDocument } from '@punyts/stateui-app/core';
import type { CatalogSource } from '@punyts/stateui-app/core';
import { loadCatalogFile } from '@punyts/stateui-mcp';
import { scopeOf } from '../inspector/editInfo.js';
import type { ScopeParts, Shapes } from '../inspector/editInfo.js';
import { computedChoices, computedOf, computedRule, computedTakes, expressionProblem, expressionTrigger } from './computedValue.js';
import type { ComputedChoice } from './computedValue.js';

type Json = Record<string, unknown>;

const catalog = await loadCatalogFile();
const library = libraryFromCatalog(catalog as unknown as CatalogSource);
const shapes: Shapes = Object.fromEntries(catalog.components.flatMap((component) => (component.shape ? [[component.name, component.shape]] : [])));
/** The components whose Text takes a computed value */
const texts = catalog.components
    .filter((component) => component.name !== 'app' && component.shape !== undefined)
    .filter((component) => {
        const property = (component.shape as { properties?: Record<string, { type?: unknown }> }).properties?.['_text'];
        return property !== undefined && computedTakes('_text', property);
    })
    .map((component) => component.name);

const MODEL = { fields: { title: { type: 'string', required: true }, pages: { type: 'integer', default: 0 }, rating: { type: 'number' }, read: { type: 'boolean' } } };
const PARTS: ScopeParts = { uses: { books: { dataset: 'books' }, draft: { model: 'book' } }, datasets: { books: { model: 'book' } }, models: { book: MODEL } };
const PATH = '$.screens.home.children.count';

/** A screen with the component under test named `count`, the books, and the given rules */
function documentWith(component: string, rules: Json = {}): Json {
    return {
        app: { component: 'app' },
        start: 'home',
        screens: { home: { root: { component: 'panel', children: { count: { component, '@id': 'count' } } } } },
        data: { books: { b1: { title: 'Emma', pages: 474, rating: 4.5, read: true } }, draft: { title: '', pages: 0 } },
        logic: { rules }
    };
}

function findings(document: Json): string[] {
    return validateDocument(document, library).errors.map((error) => `${error.severity ?? 'error'} ${error.code} ${error.statePath}`);
}

describe('Shows a computed value', () => {
    it("should offer a dataset's count, then the sum, smallest and largest of each number field, and an expression last; none without a dataset", () => {
        // Arrange
        const scope = scopeOf(documentWith('text'), PATH, shapes, PARTS);

        // Act
        const choices = computedChoices(scope);
        const none = computedChoices({ datasets: [{ path: '$.data.draft', kind: 'model', fields: [] }] });

        // Assert
        expect(choices).toEqual([
            { kind: 'count', into: '$.data.books', dataset: 'books' },
            { kind: 'sum', into: '$.data.books', dataset: 'books', field: 'pages' },
            { kind: 'min', into: '$.data.books', dataset: 'books', field: 'pages' },
            { kind: 'max', into: '$.data.books', dataset: 'books', field: 'pages' },
            { kind: 'sum', into: '$.data.books', dataset: 'books', field: 'rating' },
            { kind: 'min', into: '$.data.books', dataset: 'books', field: 'rating' },
            { kind: 'max', into: '$.data.books', dataset: 'books', field: 'rating' },
            { kind: 'expression' }
        ]);
        expect(none).toEqual([]);
    });

    it('should write the rule of the design: the dataset as its trigger and the value wrapped in string()', () => {
        // Act
        const count = computedRule('count', '_text', { kind: 'count', into: '$.data.books' });
        const sum = computedRule('total', '_text', { kind: 'sum', into: '$.data.books', field: 'pages' });

        // Assert
        expect(count).toEqual({ when: { path: '$.data.books' }, do: [{ command: 'set', target: '#count._text', value: '{{ string(size($.data.books)) }}' }] });
        expect(sum?.do[0]?.['value']).toBe("{{ string(sum($.data.books, 'pages')) }}");
    });

    it('should listen to the path an expression reads, the steps its paths share, and refuse one with no path, two roots or braces', () => {
        // Act and Assert
        expect(expressionTrigger("size($.data.books) * 2")).toBe('$.data.books');
        expect(expressionTrigger("sum($.data.books, 'pages') + size($.data.notes)")).toBe('$.data');
        expect(expressionTrigger("concat('$.data.x', $.route.screen)")).toBe('$.route.screen');
        expect(expressionTrigger('1 + 2')).toBeNull();
        expect(expressionTrigger('size($.data.books) + size($.route.params)')).toBeNull();
        expect(expressionTrigger('$.server.secret')).toBeNull();
        expect(expressionProblem('  ')).toBe('empty');
        expect(expressionProblem('{{ size($.data.books) }}')).toBe('braces');
        expect(expressionProblem('2')).toBe('reads');
        expect(computedRule('count', '_text', { kind: 'expression' }, '2')).toBeNull();
        expect(computedRule('count', '_text', { kind: 'expression' }, ' size($.data.books) * 2 ')?.do[0]?.['value']).toBe('{{ string(size($.data.books) * 2) }}');
    });

    it('should read back each rule it writes, and a rule of another shape that sets the part with no choice', () => {
        // Arrange
        const choices: [ComputedChoice, string | undefined][] = [
            [{ kind: 'count', into: '$.data.books' }, undefined],
            [{ kind: 'max', into: '$.data.books', field: 'pages' }, undefined],
            [{ kind: 'expression' }, 'size($.data.books) * 2']
        ];
        const other = { when: { path: '$.data.books', is: 3 }, do: [{ command: 'set', target: '#count._text', value: 'three' }] };

        // Act
        const read = choices.map(([choice, expression]) => computedOf(computedRule('count', '_text', choice, expression), 'count')?.choice);

        // Assert
        expect(read).toEqual([{ kind: 'count', into: '$.data.books' }, { kind: 'max', into: '$.data.books', field: 'pages' }, { kind: 'expression' }]);
        expect(computedOf(other, 'count')).toEqual({ property: '_text', choice: null, expression: null });
        expect(computedOf(other, 'title')).toBeUndefined();
    });

    it("should answer the rules that set the node in its scope", () => {
        // Arrange
        const rule = computedRule('count', '_text', { kind: 'count', into: '$.data.books' });
        const document = documentWith('text', { countText: rule, other: { when: { path: '$.data.books' }, do: [{ command: 'set', target: '$.data.draft.title', value: 'x' }] } });

        // Act
        const scope = scopeOf(document, PATH, shapes, PARTS);

        // Assert
        expect(scope?.computed).toEqual([{ unit: 'rules.countText', property: '_text', choice: { kind: 'count', into: '$.data.books' }, expression: 'size($.data.books)' }]);
    });

    it.each(texts)("should offer only computed values the validator takes with no error or warning: %s", (component) => {
        // Arrange
        const base = documentWith(component);
        const before = new Set(findings(base));
        const scope = scopeOf(base, PATH, shapes, PARTS);
        const choices = computedChoices(scope);
        const added: string[] = [];

        for (const choice of choices) {
            // Act
            const rule = computedRule('count', '_text', choice, choice.kind === 'expression' ? 'size($.data.books) * 2' : undefined);
            const after = findings(documentWith(component, { countText: rule })).filter((finding) => !before.has(finding));

            // Assert (gathered)
            if (after.length > 0) added.push(`${JSON.stringify(choice)}: ${after.join('; ')}`);
        }
        expect(added).toEqual([]);
        expect(choices.length).toBeGreaterThan(0);
    });
});
