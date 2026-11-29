import { HttpError } from '@punyts/stateui-mcp';
import type { Services } from '@punyts/stateui-mcp';
import { createLogicEngine, instantiateModule, readModule } from '@punyts/stateui-app/core';
import type { JsonObject, JsonValue, LogicDocument, LogicModule, LogicTransition, LogicWrite } from '@punyts/stateui-app/core';
import { commandsText } from '../../http/pressActions.js';
import { boardList } from '../board/layout.js';
import type { CardRecord } from '../board/cards.js';
import { choiceFlags, countFlags } from '../board/words.js';
import type { M2Context } from '../types.js';
import { m2Url } from '../urls.js';
import { commandWords, machineBoard, ruleRows } from './logicBoard.js';
import { call, copyTarget, freeName, isRecord, mayEdit, partUsers, relink, sameUsers, saveRecord, slug } from './shared.js';
import { nameWords } from '../board/words.js';
import type { JsonRecord, PartsPlace, PartUser } from './shared.js';

/**
 * The Logic board's data (S6): a logic module's machines drawn as states with the transitions between them as pills,
 * its rules, lookup tables, computes and effects as cards of sentences; the panel of the selected card: a transition's
 * form (from, to, on, only when, then) with the nodes of the apps that start it and a try on a record, any other unit's
 * definition, a state's steps in and out, the module's needs. Saves write the one unit through `ui_logic_write`
 */

/** The card kinds of the Logic board, as its card template (src/magnetic2/parts/LogicPage.ts) draws them */
export const LOGIC_CARD_KINDS = ['module', 'machine', 'state', 'step', 'rules', 'rule', 'table', 'unit'] as const;
/** What the panel shows, by the kind of the selected card */
export const LOGIC_SELECTIONS = ['module', 'machine', 'state', 'step', 'rules', 'rule', 'table', 'unit'] as const;
/** The try outcomes */
export const TRY_OUTCOMES = ['none', 'moved', 'stayed', 'failed', 'cannot'] as const;

const UNIT_KINDS = ['machines', 'rules', 'tables', 'computes', 'effects'] as const;
type UnitKind = (typeof UNIT_KINDS)[number];

/** The longest definition the panel sends (JSON text) */
const MAX_CODE = 20_000;
/** How many records a try offers */
const TRY_RECORDS = 50;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const text = (value: unknown): string => (value === undefined || value === null ? '' : typeof value === 'string' ? value : JSON.stringify(value));

/** The module's body as the workspace holds it, with its revision; 404 when there is none of that name */
async function moduleOf(services: Services, name: string): Promise<{ body: JsonRecord; revision: number }> {
    const found = await services.parts.findByName('logic', name);
    if (found === undefined) throw new HttpError(404, 'There is no logic module of that name here.', 'not_found');
    return { body: found.body as unknown as JsonRecord, revision: found.revision };
}

const unitsOf = (body: JsonRecord, kind: UnitKind): JsonRecord => (isRecord(body[kind]) ? (body[kind] as JsonRecord) : {});
const transitionsOf = (machine: unknown): LogicTransition[] => (isRecord(machine) && Array.isArray(machine['transitions']) ? (machine['transitions'] as LogicTransition[]) : []);

/**
 * What a transition's pill says: the node's name of a node reference (`#pay.pressed` → pay), the last plain step of a
 * path (`$.data.orders.{id}.paid` → paid), the result's name, or the wait of an `after`
 */
export function stepLabel(transition: LogicTransition): string {
    const when = transition.when ?? {};
    if (typeof when.after === 'number') return `${Math.round(when.after / 1000)}s`;
    if (typeof when.result === 'string') return when.result;
    const path = typeof when.path === 'string' ? when.path : '';
    if (path.startsWith('#')) return path.slice(1).split('.')[0] ?? path;
    const plain = path.split('.').filter((step) => step !== '$' && step !== '*' && !/^\{.*\}$/.test(step) && !['data', 'screens', 'app', 'raised', 'runtime', 'root', 'children', 'pressed', 'press', 'value'].includes(step));
    return plain[plain.length - 1] ?? path;
}

/** A selection's parts: `step:<machine>:<index>` → ['step', machine, index] */
const partsOfSel = (sel: string): string[] => sel.split(':');

/**
 * The tree of a module: its card, each machine's card with its states in the order a walk from the initial state
 * reaches them and each transition as a pill between its states (a line to a state placed already), then Rules with
 * its rules and tables, and the computes and effects
 */
export function logicTree(name: string, body: JsonRecord, uses: number, selected: string): { nodes: CardRecord[]; links: { from: string; to: string; kind: string; label?: string }[] } {
    const nodes: CardRecord[] = [];
    const links: { from: string; to: string; kind: string }[] = [];
    const add = (card: { id: string; parent: string; type: string; title: string; note?: string; wrap?: boolean } & JsonRecord): void => {
        nodes.push({ kind: 'plain', ...card, note: card.note ?? '', noNote: (card.note ?? '') === '', selected: card.id === selected, wrap: card.wrap === true, ...choiceFlags('kind', card.type, LOGIC_CARD_KINDS) } as CardRecord);
    };
    const rootId = `module:${name}`;
    add({ id: rootId, parent: '', type: 'module', title: name, uses, ...countFlags('uses', uses), notShared: uses < 2 });
    for (const [machineName, machine] of Object.entries(unitsOf(body, 'machines'))) {
        const transitions = transitionsOf(machine);
        const initial = isRecord(machine) && typeof machine['initial'] === 'string' ? machine['initial'] : '';
        const head = `machine:${machineName}`;
        add({ id: head, parent: rootId, type: 'machine', title: machineName, note: initial });
        const states = new Set<string>([initial, ...transitions.flatMap((each) => [each.from, each.to]).filter((each): each is string => typeof each === 'string' && each !== '')]);
        const placed = new Map<string, string>();
        const stateId = (state: string): string => `state:${machineName}:${state}`;
        const place = (state: string, parent: string): void => {
            placed.set(state, stateId(state));
            add({ id: stateId(state), parent, type: 'state', title: state, notInitial: state !== initial });
        };
        if (initial !== '') place(initial, head);
        // Breadth first from the initial state; a transition from a placed state hangs from it, its target from the pill
        const queue = initial === '' ? [] : [initial];
        const drawn = new Set<number>();
        const walk = (): void => {
            while (queue.length > 0) {
                const state = queue.shift() as string;
                transitions.forEach((transition, index) => {
                    if (drawn.has(index) || transition.from !== state) return;
                    drawn.add(index);
                    const pill = `step:${machineName}:${index}`;
                    add({ id: pill, parent: stateId(state), type: 'step', title: stepLabel(transition), notAny: true });
                    const to = transition.to;
                    if (to === undefined || to === '') return;
                    if (placed.has(to)) links.push({ from: pill, to: stateId(to), kind: 'step' });
                    else {
                        place(to, pill);
                        queue.push(to);
                    }
                });
            }
        };
        walk();
        // States no walk reaches hang from the machine, and their transitions are walked from them
        for (const state of states) {
            if (state === '' || placed.has(state)) continue;
            place(state, head);
            queue.push(state);
            walk();
        }
        // A transition from any state hangs from the machine
        transitions.forEach((transition, index) => {
            if (drawn.has(index)) return;
            drawn.add(index);
            const pill = `step:${machineName}:${index}`;
            add({ id: pill, parent: head, type: 'step', title: stepLabel(transition), notAny: false });
            if (transition.to !== undefined && placed.has(transition.to)) links.push({ from: pill, to: stateId(transition.to), kind: 'step' });
        });
    }
    const rules = Object.entries(unitsOf(body, 'rules'));
    const tables = Object.entries(unitsOf(body, 'tables'));
    if (rules.length + tables.length > 0) {
        add({ id: 'rules', parent: rootId, type: 'rules', title: '', rules: rules.length, tables: tables.length, ...countFlags('rules', rules.length), ...countFlags('tables', tables.length), noTables: tables.length === 0 });
        for (const [ruleName, rule] of rules) {
            const when = isRecord(rule) && isRecord(rule['when']) ? rule['when'] : {};
            add({ id: `rule:${ruleName}`, parent: 'rules', type: 'rule', title: ruleName, when: text(when['path'] ?? when['result'] ?? ''), only: text(when['if']), noOnly: when['if'] === undefined, does: commandsText(isRecord(rule) ? rule['do'] : []) });
        }
        for (const [tableName, table] of tables) {
            const inputs = isRecord(table) && isRecord(table['inputs']) ? Object.keys(table['inputs']).join(', ') : '';
            const outputs = isRecord(table) && isRecord(table['outputs']) ? Object.keys(table['outputs']).join(', ') : '';
            add({ id: `table:${tableName}`, parent: 'rules', type: 'table', title: tableName, inputs, outputs });
        }
    }
    for (const kind of ['computes', 'effects'] as const) {
        for (const unitName of Object.keys(unitsOf(body, kind))) add({ id: `${kind}:${unitName}`, parent: rootId, type: 'unit', title: unitName, ...choiceFlags('unit', kind, ['computes', 'effects']) });
    }
    return { nodes, links };
}

/** One node of an app that starts a transition: the app, the screen and the node's words */
export interface StartedFrom {
    readonly id: string;
    readonly appId: string;
    readonly app: string;
    readonly screen: string;
    readonly node: string;
    /** The node's key in words and its component: Pack button */
    readonly what: string;
    readonly kind: string;
    readonly href: string;
}

/** A trigger path as a pattern: `{name}` and `*` match one step */
const patternOf = (path: string): RegExp => new RegExp(`^${path.split('.').map((step) => (step === '*' || /^\{.*\}$/.test(step) ? '[^.]+' : step.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('\\.')}(\\..*)?$`);

/** The targets an `on` of a node writes: each command's `target`, `into` and `from` */
function onTargets(on: unknown): string[] {
    const found: string[] = [];
    const visit = (value: unknown, key: string): void => {
        if (typeof value === 'string' && ['target', 'into'].includes(key)) found.push(value);
        else if (Array.isArray(value)) value.forEach((item) => visit(item, key));
        else if (isRecord(value)) for (const [name, item] of Object.entries(value)) visit(item, name);
    };
    visit(on, '');
    return found;
}

/** A node's words for a person: its title, its text, its label, else its key */
const nodeWords = (node: JsonRecord, key: string): string => [node['_title'], node['_text'], node['_label']].find((each): each is string => typeof each === 'string' && each !== '') ?? key;

/**
 * The nodes of an assembled app document that start a trigger: the node a `#name` reference names, the nodes under a
 * `$.screens` path, and the nodes whose `on` writes a path the trigger matches
 */
export function startersIn(document: JsonRecord, trigger: string): { screen: string; screenTitle: string; node: string; key: string; component: string; path: string }[] {
    if (trigger === '') return [];
    const screens = isRecord(document['screens']) ? document['screens'] : {};
    const reference = trigger.startsWith('#') ? trigger.slice(1).split('.')[0] : undefined;
    const pattern = reference === undefined ? patternOf(trigger) : undefined;
    const found: { screen: string; screenTitle: string; node: string; key: string; component: string; path: string }[] = [];
    for (const [screenName, screen] of Object.entries(screens)) {
        if (!isRecord(screen)) continue;
        const screenTitle = typeof screen['title'] === 'string' ? screen['title'] : screenName;
        const visit = (node: unknown, key: string, path: string): void => {
            if (!isRecord(node) || found.length >= 20) return;
            const matches = reference !== undefined ? key === reference || node['key'] === reference : pattern!.test(path) || onTargets(node['on']).some((target) => pattern!.test(target));
            if (matches && typeof node['component'] === 'string') found.push({ screen: screenName, screenTitle, node: nodeWords(node, key), key, component: node['component'] as string, path });
            if (isRecord(node['children'])) for (const [child, value] of Object.entries(node['children'])) visit(value, child, `${path}.children.${child}`);
        };
        visit(screen['root'], 'root', `$.screens.${screenName}.root`);
    }
    return found;
}

/** The nodes of every app using the module that start a transition's trigger */
async function startedFrom(context: M2Context, place: PartsPlace, users: readonly PartUser[], trigger: string): Promise<StartedFrom[]> {
    const rows: StartedFrom[] = [];
    for (const app of users) {
        const part = await place.services.instanceViews.find(app.id);
        if (part === undefined) continue;
        const { document } = await place.services.instanceViews.message(part, 'attach');
        for (const starter of startersIn(document as unknown as JsonRecord, trigger)) {
            rows.push({ id: `s${rows.length}`, appId: app.id, app: app.title, screen: starter.screenTitle, node: starter.node, what: nameWords(starter.key), kind: starter.component, href: m2Url.screen(place.orgId, app.id, starter.screen) });
        }
    }
    void context;
    return rows;
}

/** The binding of the module a machine's state is kept in: the step after `$.data` */
const bindingOf = (statePath: string): string => statePath.split('.')[2] ?? '';

/**
 * The records a try may run on: the records of every dataset of the model the machine's need names
 * (`needs.<binding>`), each by `<dataset>:<key>`. A machine's state is one path, so its binding holds one record (the
 * app's bound record); the try lays the record picked there
 */
async function tryRecordsOf(place: PartsPlace, body: JsonRecord, binding: string): Promise<Map<string, { name: string; record: JsonValue }>> {
    const need = isRecord(body['needs']) ? body['needs'][binding] : undefined;
    const model = isRecord(need) ? need['model'] : undefined;
    const found = new Map<string, { name: string; record: JsonValue }>();
    if (typeof model !== 'string') return found;
    for (const summary of await place.services.parts.list('data')) {
        const data = await place.services.parts.findById('data', summary.id);
        const dataBody = (data?.body ?? {}) as unknown as JsonRecord;
        if (data === undefined || dataBody['model'] !== model || !isRecord(dataBody['records'])) continue;
        for (const [key, record] of Object.entries(dataBody['records'])) {
            if (found.size >= TRY_RECORDS) return found;
            found.set(`${data.name}:${key}`, { name: recordName(key, record), record: record as JsonValue });
        }
    }
    return found;
}

/** The params the first app using the module gives it */
function paramsOf(users: readonly PartUser[], name: string): JsonObject {
    const logic = users[0] !== undefined && isRecord(users[0].uses['logic']) ? users[0].uses['logic'] : {};
    const use = logic[name];
    return isRecord(use) && isRecord(use['params']) ? (use['params'] as JsonObject) : {};
}

/** What a record is called in a list: its title, name or label field, else its key */
const recordName = (key: string, record: unknown): string => {
    if (!isRecord(record)) return key;
    const named = ['title', 'name', 'label', 'number'].map((field) => record[field]).find((value) => typeof value === 'string' || typeof value === 'number');
    return named === undefined ? key : `${String(named)} · ${key}`;
};

/** The form of a transition as the panel edits it */
export interface StepForm {
    readonly from: string;
    readonly to: string;
    readonly on: string;
    readonly onlyWhen: string;
    readonly then: string;
}

export const formOf = (transition: LogicTransition): StepForm => ({
    from: transition.from ?? '',
    to: transition.to ?? '',
    on: typeof transition.when?.path === 'string' ? transition.when.path : '',
    onlyWhen: transition.when?.if ?? '',
    then: JSON.stringify(transition.do ?? [], null, 2)
});

/** A transition from the panel's form over the one it replaces: the other parts of its trigger are kept */
export function transitionFrom(before: LogicTransition, form: unknown): LogicTransition {
    if (!isRecord(form)) throw new HttpError(400, 'Send "form": { from, to, on, onlyWhen, then }.', 'bad_request');
    const field = (name: string): string => (typeof form[name] === 'string' ? (form[name] as string).trim() : '');
    let commands: unknown = [];
    const then = field('then');
    if (then !== '') {
        try {
            commands = JSON.parse(then);
        } catch {
            throw new HttpError(400, 'Then is a list of commands in JSON.', 'bad_request');
        }
    }
    if (!Array.isArray(commands)) throw new HttpError(400, 'Then is a list of commands in JSON.', 'bad_request');
    const when: JsonRecord = { ...(before.when as unknown as JsonRecord) };
    if (field('on') !== '') {
        when['path'] = field('on');
        delete when['result'];
        delete when['after'];
    }
    if (field('onlyWhen') === '') delete when['if'];
    else when['if'] = field('onlyWhen');
    return {
        ...(field('from') !== '' && { from: field('from') }),
        when: when as never,
        ...(commands.length > 0 && { do: commands as never }),
        ...(field('to') !== '' && { to: field('to') })
    };
}

/** The unit a selection names, as `<kind>.<name>` of `ui_logic_write`, and its kind */
function unitOfSel(sel: string): { kind: UnitKind; name: string } | undefined {
    const [kind, name] = partsOfSel(sel);
    if (name === undefined) return undefined;
    if (kind === 'machine' || kind === 'state' || kind === 'step') return { kind: 'machines', name };
    if (kind === 'rule') return { kind: 'rules', name };
    if (kind === 'table') return { kind: 'tables', name };
    if (kind === 'computes' || kind === 'effects') return { kind, name };
    return undefined;
}

/** The unit's new value from a save's body: a transition's form laid into its machine, or a unit's definition */
export function editedUnit(body: JsonRecord, sel: string, edit: JsonRecord): { kind: UnitKind; name: string; value: JsonRecord } {
    const unit = unitOfSel(sel);
    if (unit === undefined) throw new HttpError(400, 'Select a machine, a transition, a rule, a table, a compute or an effect to save.', 'bad_request');
    const before = unitsOf(body, unit.kind)[unit.name];
    if (!isRecord(before)) throw new HttpError(404, 'The module has no such unit.', 'not_found');
    if (edit['form'] !== undefined) {
        const [kind, , index] = partsOfSel(sel);
        const transitions = transitionsOf(before);
        const at = Number(index);
        if (kind !== 'step' || !Number.isInteger(at) || transitions[at] === undefined) throw new HttpError(400, 'A form saves a transition.', 'bad_request');
        const next = transitions.slice();
        next[at] = transitionFrom(transitions[at] as LogicTransition, edit['form']);
        return { ...unit, value: { ...before, transitions: next } };
    }
    if (typeof edit['code'] !== 'string' || edit['code'].length > MAX_CODE) throw new HttpError(400, 'Send "code": the unit in JSON.', 'bad_request');
    let value: unknown;
    try {
        value = JSON.parse(edit['code']);
    } catch {
        throw new HttpError(400, 'The definition is not JSON.', 'bad_request');
    }
    if (!isRecord(value)) throw new HttpError(400, 'A unit is a JSON object.', 'bad_request');
    return { ...unit, value };
}

/** What a try did, for the panel */
export interface Tried {
    readonly outcome: (typeof TRY_OUTCOMES)[number];
    readonly record: string;
    readonly from: string;
    readonly to: string;
    readonly writes: string;
    readonly reason: string;
}

const NOT_TRIED: Tried = { outcome: 'none', record: '', from: '', to: '', writes: '', reason: '' };

function getIn(tree: JsonValue | undefined, path: string): JsonValue | undefined {
    let at: JsonValue | undefined = tree;
    for (const step of path.split('.').slice(1)) {
        if (at === null || typeof at !== 'object' || Array.isArray(at)) return undefined;
        at = (at as JsonObject)[step];
    }
    return at;
}

function writeIn(tree: JsonObject, path: string, value: JsonValue | undefined): void {
    const steps = path.split('.').slice(1);
    let at = tree;
    for (const step of steps.slice(0, -1)) {
        if (at[step] === null || typeof at[step] !== 'object' || Array.isArray(at[step])) at[step] = {};
        at = at[step] as JsonObject;
    }
    const last = steps[steps.length - 1] as string;
    if (value === undefined) delete at[last];
    else at[last] = value;
}

/**
 * A try of one transition on a copy of a record: the module's machine alone, with the app's params, over a store that
 * holds the record; the machine put in the transition's `from` state and its trigger changed as a person would. Nothing
 * is written anywhere: the answer says whether the machine moved, the paths it wrote, or why it did not
 */
export function tryTransition(moduleName: string, module: LogicModule, params: JsonObject, machineName: string, index: number, binding: string, key: string, record: JsonValue): Tried {
    const machine = module.machines?.[machineName];
    const transition = machine?.transitions[index];
    if (machine === undefined || transition === undefined) return { ...NOT_TRIED, outcome: 'cannot', record: key, reason: 'no such transition' };
    if (typeof transition.when.path !== 'string') return { ...NOT_TRIED, outcome: 'cannot', record: key, reason: 'its trigger is a timer or a result' };
    const one: LogicModule = { ...module, machines: { [machineName]: machine }, rules: {}, tables: {}, computes: {}, effects: {} } as LogicModule;
    const made = instantiateModule(one, params, { name: moduleName });
    const filled = made.logic.machines?.[`${moduleName}:${machineName}`];
    if (made.errors.length > 0 || filled === undefined) return { ...NOT_TRIED, outcome: 'cannot', record: key, reason: made.errors[0]?.code ?? 'params' };
    // A trigger's capture (a record of a list under the bound record) stands for one made-up key
    const fillKey = (path: string): string => path.split('.').map((step) => (step === '*' || /^\{.*\}$/.test(step) ? 'k1' : step)).join('.');
    const store: JsonObject = { data: { [binding]: clone(record) }, runtime: {} };
    const statePath = filled.state;
    const from = transition.from ?? text(getIn(store, statePath) ?? machine.initial);
    writeIn(store, statePath, from);
    const writes: string[] = [];
    let failure = '';
    const resolve = (reference: string): string => `$.runtime.nodes.${reference.slice(1).replace(/[^A-Za-z0-9_.-]/g, '_')}`;
    const engine = createLogicEngine(made.logic as LogicDocument, {
        get: (path) => getIn(store, path),
        commit: (list: readonly LogicWrite[]) => {
            for (const write of list) {
                writeIn(store, write.path, write.value);
                writes.push(write.path);
            }
        },
        resolve,
        notify: () => undefined,
        failed: (failed) => {
            failure = failed.reason;
        },
        newKey: () => `k${writes.length}`
    });
    try {
        engine.start({ derive: false });
        writes.length = 0;
        const when = (filled.transitions[index] ?? transition).when;
        const triggerPath = when.path!.startsWith('#') ? resolve(when.path!) : fillKey(when.path!);
        const value: JsonValue = when.is === undefined ? true : Array.isArray(when.is) ? (when.is[0] ?? true) : when.is;
        const previous = getIn(store, triggerPath);
        writeIn(store, triggerPath, value);
        engine.changes([{ path: triggerPath, value, ...(previous !== undefined && { previous }), explicit: true }]);
        const to = text(getIn(store, statePath));
        const event = engine
            .trace()
            .flatMap((run) => run.events)
            .find((each) => each.kind === 'machine');
        const shownWrites = [...new Set(writes.filter((path) => path !== statePath))].join(', ');
        if (failure !== '' || event?.outcome === 'failed') return { outcome: 'failed', record: key, from, to, writes: shownWrites, reason: failure || event?.reason || 'failed' };
        if (to !== from) return { outcome: 'moved', record: key, from, to, writes: shownWrites, reason: '' };
        return { outcome: 'stayed', record: key, from, to, writes: shownWrites, reason: event?.outcome ?? 'no transition matched' };
    } catch (error) {
        return { ...NOT_TRIED, outcome: 'failed', record: key, from, reason: error instanceof Error ? error.name : 'failed' };
    } finally {
        engine.stop();
    }
}

/** What the Logic board is asked for: the selection, the record a try runs on and the try's answer */
export interface LogicAsk {
    readonly sel: string;
    readonly record: string;
    readonly tried?: Tried;
}

/** The Logic page's record (`$.data.logic`) */
export async function logicRecord(context: M2Context, place: PartsPlace, name: string, ask: LogicAsk): Promise<JsonRecord> {
    const { body, revision } = await moduleOf(place.services, name);
    const users = await partUsers(place.services, 'logic', name);
    const uses = users.length;
    const tree = logicTree(name, body, uses, '');
    const ids = new Set(tree.nodes.map((node) => node.id));
    const selected = ids.has(ask.sel) ? ask.sel : `module:${name}`;
    const nodes = tree.nodes.map((node) => ({ ...node, selected: node.id === selected }));
    const [kind, machineName = '', third = ''] = partsOfSel(selected);
    const selKind = kind === 'computes' || kind === 'effects' ? 'unit' : (kind as string);
    const machine = unitsOf(body, 'machines')[machineName];
    const transitions = transitionsOf(machine);
    const states = [...new Set([isRecord(machine) ? text(machine['initial']) : '', ...transitions.flatMap((each) => [each.from ?? '', each.to ?? ''])])].filter((each) => each !== '');
    const stateOptions = [{ id: '', name: '·' }, ...states.map((state) => ({ id: state, name: state }))];
    let heading = selected === `module:${name}` ? name : (partsOfSel(selected)[1] ?? '');
    let form: StepForm = { from: '', to: '', on: '', onlyWhen: '', then: '' };
    let does: { id: string; text: string }[] = [];
    let started: StartedFrom[] = [];
    let stepsIn: { id: string; text: string }[] = [];
    let stepsOut: { id: string; text: string }[] = [];
    let tryRecords: { id: string; name: string }[] = [];
    let code = '';
    if (selKind === 'step') {
        const transition = transitions[Number(third)] as LogicTransition;
        form = formOf(transition);
        heading = machineName;
        does = (transition.do ?? []).map((command, index) => ({ id: `d${index}`, text: commandsText([command]) }));
        started = typeof transition.when.path === 'string' ? await startedFrom(context, place, users, transition.when.path) : [];
        const binding = isRecord(machine) ? bindingOf(text(machine['state'])) : '';
        tryRecords = [...(await tryRecordsOf(place, body, binding)).entries()].map(([id, each]) => ({ id, name: each.name }));
    } else if (selKind === 'state') {
        const state = third;
        heading = state;
        stepsIn = transitions.flatMap((each, index) => (each.to === state ? [{ id: `i${index}`, text: `${each.from ?? '*'} → ${state} · ${stepLabel(each)}` }] : []));
        stepsOut = transitions.flatMap((each, index) => (each.from === state ? [{ id: `o${index}`, text: `${state} → ${each.to ?? state} · ${stepLabel(each)}` }] : []));
    }
    const unit = unitOfSel(selected);
    if (unit !== undefined && selKind !== 'step' && selKind !== 'state') code = JSON.stringify(unitsOf(body, unit.kind)[unit.name] ?? {}, null, 2);
    const machineNames = Object.keys(unitsOf(body, 'machines'));
    const drawn = machineNames.includes(machineName) ? machineName : (machineNames[0] ?? '');
    const board = machineBoard(drawn, unitsOf(body, 'machines')[drawn], stepLabel, selected);
    const rows = ruleRows(unitsOf(body, 'rules'), unitsOf(body, 'tables'));
    const ruleCount = Object.keys(unitsOf(body, 'rules')).length;
    const tableCount = Object.keys(unitsOf(body, 'tables')).length;
    const step = selKind === 'step' ? (transitions[Number(third)] as LogicTransition | undefined) : undefined;
    const need = isRecord(body['needs']) ? Object.values(body['needs']).find(isRecord) : undefined;
    const model = need !== undefined && typeof need['model'] === 'string' ? need['model'] : '';
    const needs = isRecord(body['needs']) ? Object.entries(body['needs']).map(([binding, need]) => ({ id: binding, text: `${binding} · ${isRecord(need) ? text(need['model']) : ''}` })) : [];
    const tried = ask.tried ?? NOT_TRIED;
    const triedName = tryRecords.find((each) => each.id === tried.record)?.name ?? tried.record;
    const editable = place.canEdit && (selKind === 'step' || unit !== undefined) && selKind !== 'state';
    return {
        name,
        revision,
        title: name,
        nodes,
        links: tree.links,
        list: boardList(nodes),
        selected,
        uses,
        ...countFlags('uses', uses),
        notShared: uses < 2,
        canEdit: place.canEdit,
        noEdit: !place.canEdit,
        ...choiceFlags('sel', selKind, LOGIC_SELECTIONS),
        heading,
        words: nameWords(name),
        headingWords: step !== undefined ? '' : selected === `module:${name}` ? nameWords(name) : nameWords(heading),
        fromWords: nameWords(step?.from ?? ''),
        toWords: nameWords(step?.to ?? ''),
        triggerWord: step !== undefined ? stepLabel(step) : '',
        notStep: step === undefined,
        notOther: selKind === 'module' || selKind === 'step',
        machineWords: board.machineWords,
        startsWords: board.startsWords,
        noMachine: drawn === '',
        pills: board.pills,
        arrows: board.arrows,
        ruleRows: rows,
        noRules: rows.length === 0,
        rules: ruleCount,
        ...countFlags('rules', ruleCount),
        tables: tableCount,
        ...countFlags('tables', tableCount),
        noTables: tableCount === 0,
        thenRows: commandWords(step?.do ?? []),
        noThen: (step?.do ?? []).length === 0,
        modelWords: nameWords(model).toLowerCase(),
        ...choiceFlags('article', /^[aeiou]/i.test(model) ? 'an' : 'a', ['a', 'an']),
        form,
        states: stateOptions,
        does,
        noDoes: does.length === 0,
        code,
        noCode: code === '',
        stepsIn,
        stepsOut,
        needs,
        noNeeds: needs.length === 0,
        started,
        noStarted: started.length === 0,
        hasStarted: started.length > 0,
        tryRecords,
        tryRecord: tryRecords.some((each) => each.id === ask.record) ? ask.record : (tryRecords[0]?.id ?? ''),
        noTry: tryRecords.length === 0,
        hasTry: tryRecords.length > 0,
        tried: { ...tried, name: triedName, fromWords: nameWords(tried.from), toWords: nameWords(tried.to), ...choiceFlags('outcome', tried.outcome, TRY_OUTCOMES) },
        notTried: tried.outcome === 'none',
        noSingle: !editable || uses >= 2,
        noSaveAll: !editable,
        save: { ...saveRecord(users, place.canEdit), noSave: !editable || uses < 2 }
    };
}

const sel = (value: unknown): string => (typeof value === 'string' ? value.slice(0, 256) : '');

/** Reads the board for a selection */
export async function readLogic(context: M2Context, place: PartsPlace, name: string, ask: JsonRecord): Promise<JsonRecord> {
    return logicRecord(context, place, name, { sel: sel(ask['sel']), record: sel(ask['record']) });
}

/**
 * Saves one unit of the module for every app that uses it, at the revision the page read and naming the count of apps
 * the panel showed; answers the board after the save
 */
export async function saveLogic(context: M2Context, place: PartsPlace, name: string, edit: JsonRecord): Promise<JsonRecord> {
    mayEdit(place);
    const { body } = await moduleOf(place.services, name);
    const users = await partUsers(place.services, 'logic', name);
    sameUsers(users, edit['uses']);
    if (typeof edit['revision'] !== 'number') throw new HttpError(400, 'Send "revision": the revision of the module the edit was made at.', 'bad_request');
    const selection = sel(edit['sel']);
    const unit = editedUnit(body, selection, edit);
    await call(context, place.services, 'ui_logic_write', { module: name, expectedRevision: edit['revision'], operations: [{ op: 'set', unit: `${unit.kind}.${unit.name}`, value: unit.value }] });
    return logicRecord(context, place, name, { sel: selection, record: '' });
}

/**
 * Copy for one app: a new module with the module's needs, params and units, the edit laid in, under a free name made
 * from the module's and the app's; the app relinked to it with the same params. The other apps keep the module
 */
export async function copyLogic(context: M2Context, place: PartsPlace, name: string, edit: JsonRecord): Promise<JsonRecord> {
    mayEdit(place);
    const { body } = await moduleOf(place.services, name);
    const users = await partUsers(place.services, 'logic', name);
    const app = await copyTarget(context, place, users, edit['app']);
    const selection = sel(edit['sel']);
    const units: Record<UnitKind, JsonRecord> = Object.fromEntries(UNIT_KINDS.map((kind) => [kind, { ...unitsOf(body, kind) }])) as Record<UnitKind, JsonRecord>;
    if (edit['form'] !== undefined || edit['code'] !== undefined) {
        const unit = editedUnit(body, selection, edit);
        units[unit.kind][unit.name] = unit.value;
    }
    const to = await freeName(place.services, 'logic', slug(`${name}-${app.name}`));
    const operations = UNIT_KINDS.flatMap((kind) => Object.entries(units[kind]).map(([unit, value]) => ({ op: 'set', unit: `${kind}.${unit}`, value })));
    await call(context, place.services, 'ui_logic_write', { module: to, needs: isRecord(body['needs']) ? body['needs'] : {}, params: isRecord(body['params']) ? body['params'] : {}, operations });
    const appRevision = await relink(context, place, app, 'logic', name, to);
    return { module: to, app: app.id, appRevision };
}

/** Tries the selected transition on one record of the need's model; answers the board with the try's answer */
export async function tryLogic(context: M2Context, place: PartsPlace, name: string, ask: JsonRecord): Promise<JsonRecord> {
    const { body } = await moduleOf(place.services, name);
    const selection = sel(ask['sel']);
    const [kind, machineName = '', index = ''] = partsOfSel(selection);
    if (kind !== 'step') throw new HttpError(400, 'Select a transition to try.', 'bad_request');
    const read = readModule(body as unknown as JsonValue);
    if (read.module === undefined) throw new HttpError(400, 'The module has problems; fix them before trying it.', 'refused');
    const machine = unitsOf(body, 'machines')[machineName];
    const binding = isRecord(machine) ? bindingOf(text(machine['state'])) : '';
    const users = await partUsers(place.services, 'logic', name);
    const key = sel(ask['record']);
    const picked = (await tryRecordsOf(place, body, binding)).get(key);
    if (picked === undefined) throw new HttpError(404, 'There is no such record to try on.', 'not_found');
    const tried = tryTransition(name, read.module, paramsOf(users, name), machineName, Number(index), binding, key, picked.record);
    return logicRecord(context, place, name, { sel: selection, record: key, tried });
}

