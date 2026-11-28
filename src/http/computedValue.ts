/**
 * "Shows a computed value" in the inspector's Link chooser: a part's Text shows a count, a sum, the smallest or the
 * largest value of a dataset's field, or an expression. A computed value is not a link, because its path would not
 * exist in the definition: the part gets a name and a rule sets its property (docs/design/magnetic-editor-links-and-
 * presses.md, case 3). The rule's trigger is the dataset, or for an expression the state path all its paths share,
 * and its value is one whole template wrapped in `string()`, since `_text` is a text and a whole template keeps its
 * type.
 *
 * These functions are also the page script's own: `COMPUTED_VALUE_JS` is their text. So each must stay
 * self-contained, using only its arguments and the others of this file by name
 */

/** A field of a model, as `/scope` gives it */
export interface ComputedField {
    readonly name: string;
    readonly type: string;
}

/** A binding of the app's data, as `/scope` gives it */
export interface ComputedDataset {
    readonly path: string;
    readonly name?: string;
    readonly kind: string;
    readonly fields: readonly ComputedField[];
}

/** What a computed value is: a count of a dataset, a sum, the smallest or the largest of a number field of it, or an expression */
export type ComputedKind = 'count' | 'sum' | 'min' | 'max' | 'expression';

/** One choice of the chooser, or a computed value read back: the dataset's binding path and name, and the field it sums */
export interface ComputedChoice {
    readonly kind: ComputedKind;
    readonly into?: string;
    readonly dataset?: string;
    readonly field?: string;
}

/** A rule that sets a property of a node by its name, read back: the property, and what it computes when the editor wrote it (null for a rule of another shape) */
export interface ComputedReadBack {
    readonly property: string;
    readonly choice: ComputedChoice | null;
    readonly expression: string | null;
}

/** Whether a property may show a computed value: a part's Text (`_text`), the text a person reads */
export function computedTakes(name: string, property: { readonly type?: unknown }): boolean {
    return name === '_text' && property.type === 'string';
}

/**
 * The choices for a property that takes a computed value, in the order the chooser lists them: for each dataset of the
 * app (not a binding to a model), its count, then the sum, the smallest and the largest of each number field; last an
 * expression. None when the app has no dataset
 */
export function computedChoices(scope: { readonly datasets?: readonly ComputedDataset[] } | null | undefined): ComputedChoice[] {
    const datasets = ((scope && scope.datasets) || []).filter((each) => each.kind === 'dataset' && /^\$\.data\.[A-Za-z_][\w-]*$/.test(each.path));
    if (datasets.length === 0) return [];
    const choices: ComputedChoice[] = [];
    for (const dataset of datasets) {
        const name = dataset.name || dataset.path.slice('$.data.'.length);
        choices.push({ kind: 'count', into: dataset.path, dataset: name });
        for (const field of dataset.fields) {
            if ((field.type !== 'number' && field.type !== 'integer') || !/^[A-Za-z_][\w-]*$/.test(field.name)) continue;
            for (const kind of ['sum', 'min', 'max'] as const) choices.push({ kind, into: dataset.path, dataset: name, field: field.name });
        }
    }
    choices.push({ kind: 'expression' });
    return choices;
}

/**
 * The state path a rule on an expression listens to: the steps every `$.` path the expression reads shares, at least
 * the root, under `$.data`, `$.app`, `$.screens` or `$.route`. Quoted texts are not read. Null when it reads no path or
 * paths under two roots (no one rule hears both)
 */
export function expressionTrigger(expression: string): string | null {
    const bare = expression.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, "''");
    const paths = bare.match(/\$\.[A-Za-z_][\w-]*(?:\.[A-Za-z_][\w-]*)*/g) || [];
    if (paths.length === 0) return null;
    let common = (paths[0] as string).split('.');
    for (const path of paths) {
        const steps = path.split('.');
        let index = 0;
        while (index < common.length && index < steps.length && common[index] === steps[index]) index += 1;
        common = common.slice(0, index);
    }
    if (common.length < 2 || !['data', 'app', 'screens', 'route'].includes(common[1] as string)) return null;
    return common.join('.');
}

/** What a typed expression lacks, null when a rule can be made of it: `empty`, `braces` (it may not hold `{{` or `}}`) or `reads` (no trigger, see expressionTrigger) */
export function expressionProblem(expression: string): 'empty' | 'braces' | 'reads' | null {
    const typed = expression.trim();
    if (typed === '') return 'empty';
    if (typed.includes('{{') || typed.includes('}}')) return 'braces';
    return expressionTrigger(typed) === null ? 'reads' : null;
}

/** The expression a choice computes, inside `string()`; null for an expression with a problem */
export function computedFormula(choice: ComputedChoice, expression?: string): string | null {
    if (choice.kind === 'expression') return expression !== undefined && expressionProblem(expression) === null ? expression.trim() : null;
    if (!choice.into) return null;
    if (choice.kind === 'count') return 'size(' + choice.into + ')';
    return choice.field ? choice.kind + '(' + choice.into + ", '" + choice.field + "')" : null;
}

/**
 * The rule that shows a choice in a property of the part named `name`: on a change of the dataset (or of the path an
 * expression reads), a `set` of `#<name>.<property>` to the value as text. Null when the choice cannot be made
 */
export function computedRule(name: string, property: string, choice: ComputedChoice, expression?: string): { when: { path: string }; do: Record<string, unknown>[] } | null {
    const formula = computedFormula(choice, expression);
    if (formula === null) return null;
    const trigger = choice.kind === 'expression' ? expressionTrigger(formula) : (choice.into as string);
    if (trigger === null) return null;
    return { when: { path: trigger }, do: [{ command: 'set', target: '#' + name + '.' + property, value: '{{ string(' + formula + ') }}' }] };
}

/**
 * The property a rule sets of the part named `name`, and what it computes when it has the shape computedRule writes;
 * undefined when the rule sets no property of the part by its name. A rule of any other shape is read back with a
 * null choice: the editor does not rewrite it
 */
export function computedOf(rule: unknown, name: string): ComputedReadBack | undefined {
    const plain = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
    if (!plain(rule) || !Array.isArray(rule['do'])) return undefined;
    const prefix = '#' + name + '.';
    const sets = rule['do'].filter((command): command is Record<string, unknown> => plain(command) && command['command'] === 'set' && typeof command['target'] === 'string' && command['target'].startsWith(prefix) && /^[A-Za-z_][\w-]*$/.test(command['target'].slice(prefix.length)));
    const first = sets[0];
    if (first === undefined) return undefined;
    const property = String(first['target']).slice(prefix.length);
    const other: ComputedReadBack = { property, choice: null, expression: null };
    const keys = (value: Record<string, unknown>, ...wanted: string[]): boolean => Object.keys(value).length === wanted.length && wanted.every((key) => key in value);
    const when = rule['when'];
    if (!keys(rule, 'when', 'do') || rule['do'].length !== 1 || !plain(when) || !keys(when, 'path') || typeof when['path'] !== 'string' || !keys(first, 'command', 'target', 'value') || typeof first['value'] !== 'string') return other;
    const inner = /^\{\{ string\((.*)\) \}\}$/s.exec(first['value']);
    if (!inner) return other;
    const formula = inner[1] as string;
    const trigger = when['path'];
    if (formula === 'size(' + trigger + ')' && /^\$\.data\.[A-Za-z_][\w-]*$/.test(trigger)) return { property, choice: { kind: 'count', into: trigger }, expression: formula };
    const folded = /^(sum|min|max)\((\$\.data\.[A-Za-z_][\w-]*), '([A-Za-z_][\w-]*)'\)$/.exec(formula);
    if (folded && folded[2] === trigger) return { property, choice: { kind: folded[1] as ComputedKind, into: trigger, field: folded[3] as string }, expression: formula };
    if (expressionProblem(formula) === null && expressionTrigger(formula) === trigger) return { property, choice: { kind: 'expression' }, expression: formula };
    return other;
}

/** The functions of this file in the inspector script, each by its own name */
export const COMPUTED_VALUE_JS = `${[computedTakes, computedChoices, expressionTrigger, expressionProblem, computedFormula, computedRule, computedOf].map((each) => each.toString()).join('\n')}\n`;
