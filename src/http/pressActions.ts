/**
 * What an event of a part does, as the inspector's "When …" sections read and write it: a node's `on` maps an event to
 * one command or a list of them.
 *
 * These functions are also the page scripts' own: `COMMANDS_TEXT_JS` and `PRESS_ACTIONS_JS` are their text. So each
 * must stay self-contained, using only its arguments, the language and the others of this file by name
 */

/** An operation of a node write (`POST /edit/<id>/nodes`) */
export interface NodeOperation {
    readonly op: 'set' | 'merge' | 'remove';
    readonly path: string;
    readonly value?: unknown;
}

/** The sentence of the inspector an action is shown as; `other` is one the sentences do not cover, shown read-only */
export type ActionKind = 'navigate' | 'undo' | 'redo' | 'other';

/** Commands in a line, each as its name and what it acts on: the Logic view's wording, and a read-only action's */
export function commandsText(commands: unknown): string {
    const shown = (value: unknown): string => (value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value));
    const list: unknown[] = Array.isArray(commands) ? commands : commands ? [commands] : [];
    return (
        list
            .map((command) => {
                if (command === null || typeof command !== 'object') return shown(command);
                const record = command as Record<string, unknown>;
                return [record['command'], record['target'] || record['path'] || record['name']].filter(Boolean).join(' ');
            })
            .join(', ') || '—'
    );
}

/** The actions of an event in order: its one command as a list of one, none when the `on` does not hold the event */
export function actionsOf(on: unknown, event: string): unknown[] {
    if (on === null || typeof on !== 'object' || Array.isArray(on) || !Object.prototype.hasOwnProperty.call(on, event)) return [];
    const entry = (on as Record<string, unknown>)[event];
    if (Array.isArray(entry)) return entry.slice();
    return entry === undefined || entry === null ? [] : [entry];
}

/**
 * The sentence an action is: `navigate` to one of the app's screens with nothing else, `undo` or `redo` alone. Any
 * other (a `from`, route params, a screen that is not there, a command of a component) is `other`
 */
export function actionKind(command: unknown, screens: readonly string[]): ActionKind {
    if (command === null || typeof command !== 'object' || Array.isArray(command)) return 'other';
    const record = command as Record<string, unknown>;
    const keys = Object.keys(record);
    if (record['command'] === 'navigate' && keys.length === 2 && typeof record['target'] === 'string' && screens.includes(record['target'])) return 'navigate';
    if ((record['command'] === 'undo' || record['command'] === 'redo') && keys.length === 1) return record['command'];
    return 'other';
}

/**
 * The node write that makes `next` the actions of an event of the node at `path`, whose `on` is `on` now, and the
 * write that takes it back. One action is written as the command itself, several as a list. A node without `on` gets
 * it by a `merge`; the last action removed takes the event away, and the `on` with it when no event is left. A
 * `remove` is sent only for a key the `on` holds, so there is nothing to write when nothing would change
 */
export function actionWrites(path: string, on: unknown, event: string, next: readonly unknown[]): { operations: NodeOperation[]; back: NodeOperation[] } {
    const held = on !== null && typeof on === 'object' && !Array.isArray(on) ? (on as Record<string, unknown>) : undefined;
    const had = held !== undefined && Object.prototype.hasOwnProperty.call(held, event);
    const at = path + '.on.' + event;
    if (next.length === 0) {
        if (held === undefined || !had) return { operations: [], back: [] };
        if (Object.keys(held).length === 1) return { operations: [{ op: 'remove', path: path + '.on' }], back: [{ op: 'merge', path, value: { on: held } }] };
        return { operations: [{ op: 'remove', path: at }], back: [{ op: 'set', path: at, value: held[event] }] };
    }
    const value = next.length === 1 ? next[0] : next.slice();
    if (held === undefined) return { operations: [{ op: 'merge', path, value: { on: { [event]: value } } }], back: [{ op: 'remove', path: path + '.on' }] };
    if (had && JSON.stringify(held[event]) === JSON.stringify(value)) return { operations: [], back: [] };
    return { operations: [{ op: 'set', path: at, value }], back: [had ? { op: 'set', path: at, value: held[event] } : { op: 'remove', path: at }] };
}

/**
 * Whether a screen of `GET /scope` can be gone to with route params of these names, as stateui-app's checkNavigate
 * holds: each param the screen needs (required, with no default) given, and each one given declared. `given` is null
 * for params known only when the command runs, which are not checked by name here. A Go to a screen gives none
 */
export function screenFits(screen: { readonly params?: readonly string[]; readonly needs?: readonly string[] }, given: readonly string[] | null): boolean {
    if (given === null) return true;
    const params = screen.params || [];
    return (screen.needs || []).every((name) => given.includes(name)) && given.every((name) => params.includes(name));
}

/** `commandsText(commands)` in a page script: the text of the function itself */
export const COMMANDS_TEXT_JS = `${commandsText.toString()}\n`;

/** The functions of this file in the inspector script, each by its own name */
export const PRESS_ACTIONS_JS = `${[commandsText, actionsOf, actionKind, actionWrites, screenFits].map((each) => each.toString()).join('\n')}\n`;
