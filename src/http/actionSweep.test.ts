import { libraryFromCatalog, validateDocument } from '@punyts/stateui-app/core';
import type { CatalogSource } from '@punyts/stateui-app/core';
import { loadCatalogFile } from '@punyts/stateui-mcp';
import { scopeOf } from '../inspector/editInfo.js';
import type { ScopeParts, Shapes } from '../inspector/editInfo.js';
import { actionChoices, actionKind, actionWrites, commandKeys, placeValue, withName } from './pressActions.js';
import type { ActionChoices, ActionKind, NodeOperation } from './pressActions.js';

/**
 * The sweep of the When pressed sentences over the whole component library: every component with events or commands,
 * placed on a screen (inside a panel, which takes commands of its own) and in a list's row template, has every action
 * each of its events offers written as the inspector writes it (the name of a part it names in the same write), and
 * the document is validated as the server's node write validates it. An action may add no error and no warning, and
 * each is read back as the sentence it was made with. The component links its `hidden` to a switch, so on `change`
 * and `input` a set of what it links to (`SUI-ON-LINKED`) would be seen.
 */

type Json = Record<string, unknown>;
type Shape = { properties: Record<string, unknown>; events?: string[]; commands?: string[]; commandValues?: Record<string, string> };

const catalog = await loadCatalogFile();
const library = libraryFromCatalog(catalog as unknown as CatalogSource);
const shapes: Shapes = Object.fromEntries(catalog.components.flatMap((component) => (component.shape ? [[component.name, component.shape]] : [])));
const shapeOf = (component: string): Shape => shapes[component] as unknown as Shape;
const components = catalog.components
    .filter((component) => component.shape !== undefined && component.name !== 'app')
    .map((component) => component.name)
    .filter((name) => (shapeOf(name).events ?? []).length > 0 || (shapeOf(name).commands ?? []).length > 0);

const MODEL = { fields: { title: { type: 'string', required: true }, pages: { type: 'integer', default: 0 }, read: { type: 'boolean' } } };
const PARTS: ScopeParts = { uses: { books: { dataset: 'books' }, draft: { model: 'book' } }, datasets: { books: { model: 'book' } }, models: { book: MODEL } };

const HOME = '$.screens.home.children';
const PLAIN = `${HOME}.target`;
const IN_ROW = `${HOME}.rows.row`;

/**
 * The document the sweep writes actions in: a list of the books that selects one row and one that selects none, a
 * text, a number and a switch field, a form with a field and a button in its actions, a stepper and a toast region
 * (commands whose value is a key of a map), and the component under test placed plainly, linking its `hidden` to the
 * switch, and as the row of the second list
 */
function documentWith(component: string): Json {
    return {
        app: { component: 'app' },
        start: 'home',
        screens: {
            home: {
                root: {
                    component: 'panel',
                    children: {
                        list: { component: 'list', '@id': 'list', '<-items': '$.data.books', selectable: 'single' },
                        title: { component: 'textField', '@id': 'title', _label: 'Title' },
                        count: { component: 'numberField', _label: 'Count' },
                        done: { component: 'switchField', '@id': 'done', _label: 'Done' },
                        entry: { component: 'form', children: { name: { component: 'textField', _label: 'Name' } }, actions: { component: 'button', _title: 'Save' } },
                        steps: { component: 'stepper', steps: { pay: { _label: 'Pay' }, ship: { _label: 'Ship' } } },
                        toasts: { component: 'toastRegion', messages: { saved: { _text: 'Saved' } } },
                        target: { component, '<-hidden': '#done.checked' },
                        rows: { component: 'list', '<-items': '$.data.books', selectable: 'none', row: { component } }
                    }
                }
            }
        },
        data: { books: { b1: { title: 'Emma', pages: 474, read: true } }, draft: { title: '', pages: 0, read: false } }
    };
}

/** The steps of a node path in the document: a screen's root is kept as `screens.<name>.root` */
function stepsOf(path: string): string[] {
    const steps = path.slice(2).split('.');
    return steps[0] === 'screens' ? ['screens', steps[1] as string, 'root', ...steps.slice(2)] : steps;
}

/** Applies a node write's operations to a copy of the document, as the tool does */
function applied(document: Json, operations: readonly NodeOperation[]): Json {
    const copy = structuredClone(document);
    for (const operation of operations) {
        const steps = stepsOf(operation.path);
        if (operation.op === 'merge') {
            let node = copy;
            for (const step of steps) node = node[step] as Json;
            Object.assign(node, operation.value as Json);
            continue;
        }
        const last = steps.pop() as string;
        let at = copy;
        for (const step of steps) at = at[step] as Json;
        if (operation.op === 'remove') delete at[last];
        else at[last] = operation.value;
    }
    return copy;
}

/** What validation says of a document: each error and warning by its code and its path */
function findings(document: Json): string[] {
    return validateDocument(document, library).errors.map((error) => `${error.severity ?? 'error'} ${error.code} ${error.statePath}`);
}

/** The node at a path of the document */
function nodeOf(document: Json, path: string): Json {
    let at = document;
    for (const step of stepsOf(path)) at = at[step] as Json;
    return at;
}

/** What the sentences of an event of the node at path offer, as the inspector reads them */
function choicesAt(document: Json, path: string, event: string): ActionChoices {
    const scope = scopeOf(document, path, shapes, PARTS) as unknown as Record<string, unknown>;
    const node = nodeOf(document, path);
    const shape = shapeOf(String(node['component']));
    return actionChoices(scope, path, event, { component: String(node['component']), commands: shape.commands ?? [], values: commandKeys(shape.commandValues, node, shape.properties) });
}

/** Every action the sentences offer, each with the sentence it is made with and the name it gives a part */
function offered(choices: ActionChoices): { action: Json; kind: ActionKind; name?: { path: string; value: string } }[] {
    const all: { action: Json; kind: ActionKind; name?: { path: string; value: string } }[] = [];
    for (const place of choices.where) {
        all.push({ action: { command: 'set', target: place.path, value: placeValue(place) }, kind: 'set', ...(place.name && { name: place.name }) });
        for (const value of place.values ?? []) all.push({ action: { command: 'set', target: place.path, value }, kind: 'set', ...(place.name && { name: place.name }) });
        if (place.type === 'boolean') all.push({ action: { command: 'toggle', target: place.path }, kind: 'toggle', ...(place.name && { name: place.name }) });
    }
    for (const part of choices.parts) {
        for (const action of [{ command: 'set', target: part.path, value: false }, { command: 'set', target: part.path, value: true }, { command: 'toggle', target: part.path }]) all.push({ action, kind: 'show', ...(part.name && { name: part.name }) });
    }
    for (const entry of choices.tell) {
        const target = entry.target === null ? {} : { target: entry.target };
        for (const command of entry.commands) {
            all.push({ action: { command, ...target }, kind: 'tell', ...(entry.name && { name: entry.name }) });
            for (const value of entry.values[command] ?? []) all.push({ action: { command, ...target, value }, kind: 'tell', ...(entry.name && { name: entry.name }) });
        }
    }
    return all;
}

describe('The When pressed sentences over the component library', () => {
    it('should start from a document the validator takes with no error and no warning', () => {
        // Act and Assert
        expect(findings(documentWith('button'))).toEqual([]);
    });

    it.each(components)('should offer only actions the validator takes with no new error or warning, each read back as its sentence: %s', (component) => {
        // Arrange
        const base = documentWith(component);
        const before = new Set(findings(base));
        const events = shapeOf(component).events ?? [];
        const problems: string[] = [];
        let count = 0;

        for (const path of [PLAIN, IN_ROW]) {
            for (const event of events) {
                const choices = choicesAt(base, path, event);
                const actions = offered(choices);
                if (actions.length === 0) continue;
                count += actions.length;

                // Act: every action of the event in one list, each part they name named as the inspector names it
                const named = new Map(actions.flatMap((each) => (each.name ? [[each.name.path, each.name]] : [])));
                let writes = actionWrites(path, nodeOf(base, path)['on'], event, actions.map((each) => each.action));
                for (const name of named.values()) writes = withName(writes, name);
                const written = applied(base, writes.operations);
                const after = findings(written).filter((finding) => !before.has(finding));
                const read = choicesAt(written, path, event);
                const screens = ['home'];

                // Assert (gathered, so one run names every event that fails)
                if (after.length > 0) problems.push(`${path.slice(HOME.length + 1)} on ${event}: ${after.join('; ')}`);
                actions.forEach((each, index) => {
                    const kind = actionKind(each.action, screens, read);
                    if (kind !== each.kind) problems.push(`${path.slice(HOME.length + 1)} on ${event}, action ${index} ${JSON.stringify(each.action)} reads as ${kind}`);
                });
            }
        }
        expect(problems).toEqual([]);
        // A component with an event is offered at least Show or hide a part of the other parts
        if (events.length > 0) expect(count).toBeGreaterThan(0);
    });

    it('should not offer what the validator refuses or warns of: what the part links to on change, a system-named command, the connection, a Selected that selects no row', () => {
        // Arrange
        const base = documentWith('switchField');
        const before = new Set(findings(base));
        const change = choicesAt(base, PLAIN, 'change');
        const valid = choicesAt(base, PLAIN, 'valid');
        const inRow = choicesAt(base, IN_ROW, 'change');
        const write = (event: string, action: Json): string[] =>
            findings(applied(base, actionWrites(PLAIN, undefined, event, [action]).operations)).filter((finding) => !before.has(finding));

        // Act
        const linked = write('change', { command: 'toggle', target: '#done.checked' });
        const systemNamed = write('change', { command: 'toggle', target: '$parent' });

        // Assert: on change the part's own link target is left out, and writing it is refused
        expect(change.where.map((place) => place.path)).not.toContain('#done.checked');
        expect(linked.some((finding) => finding.includes('SUI-ON-LINKED'))).toBe(true);
        // On another event it is offered
        expect(valid.where.map((place) => place.path)).toContain('#done.checked');
        // The panel around it has toggle, which on reads as the system's toggle: never offered, and refused
        expect(change.tell.find((entry) => entry.kind === 'parent')?.commands).toEqual(['expand', 'collapse']);
        expect(systemNamed.length).toBeGreaterThan(0);
        // The connection and a list that selects no row are not places to set
        expect(change.where.some((place) => place.path.startsWith('$.runtime'))).toBe(false);
        expect(change.where.some((place) => place.group.kind === 'selected' && place.group.title !== undefined && place.path.startsWith('#rows'))).toBe(false);
        expect(change.where.some((place) => place.group.kind === 'selected' && place.path.startsWith('#list.'))).toBe(true);
        // A hidden is Show or hide a part's, not a place to set
        expect(change.where.some((place) => place.path.endsWith('.hidden'))).toBe(false);
        // The row it lies in is told by $row, and a row's fields are places to set
        expect(inRow.tell.map((entry) => entry.target)).toContain('$row');
        expect(inRow.where.map((place) => place.path)).toContain('$row.title');
    });
});
