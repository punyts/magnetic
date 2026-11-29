import type { LogicTransition } from '@punyts/stateui-app/core';
import { choiceFlags } from '../board/words.js';
import { nameWords } from '../board/words.js';
import { isRecord } from './shared.js';
import type { JsonRecord } from './shared.js';

/**
 * The Logic board's drawing (S6, docs/design/boards/S6-Logic.dc.html), in the board's pixels: a machine's states as
 * pills 144 by 56, the chain a walk of first steps makes from the initial state in a row 192 apart, a state off the
 * chain under the states that go to it, and an arrow for each step with its label; the rules and tables as rows
 */

/** How a pill is drawn: on the chain, the selected step's target, the chain's end (a double line), off the chain (dashed) */
export const PILL_KINDS = ['plain', 'picked', 'end', 'off'] as const;
type PillKind = (typeof PILL_KINDS)[number];

const PILL_W = 144;
const PILL_H = 56;
const CHAIN_X = 32;
const CHAIN_Y = 144;
const CHAIN_STEP = 192;
const OFF_Y = 304;
/** Inter's ascent at 14 px from the top of a 14 px line box of `normal` height, centred in the pill */
const PILL_BASELINE = (PILL_H - 14 * 1.21) / 2 + 14 * 0.96875;
/** A 12 px label's baseline in a 16 px line */
const LABEL_BASELINE = (16 - 12 * 1.21) / 2 + 12 * 0.96875;

const round = (value: number): number => Math.round(value * 100) / 100;
const points = (list: readonly (readonly [number, number])[]): number[][] => list.map(([x, y]) => [round(x), round(y)]);

/** A pill of the drawing: where its rects go for its kind, and its words */
export interface Pill {
    readonly id: string;
    readonly words: string;
    /** The top left of the rect of a 1 px line (inset 0.5), of a 1.5 px line (0.75) and of a double line's inner (2.5) */
    readonly ox: number;
    readonly oy: number;
    readonly px: number;
    readonly py: number;
    readonly ix: number;
    readonly iy: number;
    /** The centre of its words and their baseline */
    readonly cx: number;
    readonly by: number;
    readonly [flag: string]: unknown;
}

/** An arrow of the drawing: its line, its head, its label's place and words */
export interface Arrow {
    readonly id: string;
    readonly line: number[][];
    readonly head: number[][];
    readonly lx: number;
    readonly ly: number;
    readonly label: string;
    /** What it is called for a person: From → To: label */
    readonly name: string;
    readonly picked: boolean;
    readonly notPicked: boolean;
}

/** The drawing of one machine with the step selected (`step:<machine>:<index>`, or none) */
export interface MachineBoard {
    readonly machine: string;
    readonly machineWords: string;
    readonly startsWords: string;
    readonly pills: Record<string, Pill>;
    readonly arrows: Record<string, Arrow>;
}

const transitionsOf = (machine: unknown): LogicTransition[] => (isRecord(machine) && Array.isArray(machine['transitions']) ? (machine['transitions'] as LogicTransition[]) : []);

/** A horizontal arrow from the right of one pill to the left of the next, its head's tip 4 past the line's end */
function across(fromX: number, toX: number, y: number): { line: number[][]; head: number[][] } {
    const start = fromX + PILL_W;
    const end = toX - 1;
    return { line: points([[start, y], [end, y]]), head: points([[end - 4, y - 4], [end + 4, y], [end - 4, y + 4]]) };
}

/** An arrow down from the middle of a pill's foot and across to the side of a pill below */
function down(fromX: number, to: { x: number; y: number }): { line: number[][]; head: number[][]; left: boolean } {
    const x = fromX + PILL_W / 2;
    const y = to.y + PILL_H / 2;
    const left = x < to.x + PILL_W / 2;
    const end = left ? to.x - 1 : to.x + PILL_W + 1;
    const back = left ? -4 : 4;
    return { line: points([[x, CHAIN_Y + PILL_H], [x, y], [end, y]]), head: points([[end + back, y - 4], [end - back, y], [end + back, y + 4]]), left };
}

/**
 * The drawing of a machine: the chain of first steps from the initial state, the states off it under the chain states
 * that go to them (side by side when two would sit in one place), an arrow for each step between chain states that are
 * next to each other and for each step from a chain state to an off state; the selected step's arrow, label and target
 * are picked
 */
export function machineBoard(name: string, machine: unknown, labelOf: (transition: LogicTransition) => string, selected: string): MachineBoard {
    const transitions = transitionsOf(machine);
    const initial = isRecord(machine) && typeof machine['initial'] === 'string' ? machine['initial'] : '';
    const chain: string[] = initial === '' ? [] : [initial];
    for (;;) {
        const last = chain[chain.length - 1];
        const next = transitions.find((each) => each.from === last && typeof each.to === 'string' && each.to !== '' && !chain.includes(each.to));
        if (next === undefined || last === undefined) break;
        chain.push(next.to as string);
    }
    const places = new Map<string, { x: number; y: number; off: boolean }>(chain.map((state, index) => [state, { x: CHAIN_X + CHAIN_STEP * index, y: CHAIN_Y, off: false }]));
    const states = [...new Set(transitions.flatMap((each) => [each.from ?? '', each.to ?? '']))].filter((state) => state !== '' && !places.has(state));
    for (const state of states) {
        const sources = transitions.filter((each) => each.to === state && each.from !== undefined && places.has(each.from) && !places.get(each.from)!.off).map((each) => places.get(each.from as string)!.x);
        let x = sources.length > 0 ? sources.reduce((sum, each) => sum + each, 0) / sources.length : CHAIN_X;
        while ([...places.values()].some((place) => place.off && Math.abs(place.x - x) < PILL_W)) x += CHAIN_STEP;
        places.set(state, { x, y: OFF_Y, off: true });
    }
    const [, selMachine, selIndex] = selected.split(':');
    const pickedIndex = selected.startsWith('step:') && selMachine === name ? Number(selIndex) : -1;
    const pickedTarget = transitions[pickedIndex]?.to ?? '';
    const pills: Record<string, Pill> = {};
    for (const [state, place] of places) {
        const kind: PillKind = state === pickedTarget ? 'picked' : place.off ? 'off' : state === chain[chain.length - 1] && chain.length > 1 ? 'end' : 'plain';
        pills[`state:${name}:${state}`] = {
            id: `state:${name}:${state}`,
            words: nameWords(state),
            ox: place.x + 0.5,
            oy: place.y + 0.5,
            px: place.x + 0.75,
            py: place.y + 0.75,
            ix: place.x + 2.5,
            iy: place.y + 2.5,
            cx: place.x + PILL_W / 2,
            by: round(place.y + PILL_BASELINE),
            off: kind === 'off',
            ...choiceFlags('kind', kind, PILL_KINDS)
        };
    }
    const arrows: Record<string, Arrow> = {};
    transitions.forEach((transition, index) => {
        const from = places.get(transition.from ?? '');
        const to = places.get(transition.to ?? '');
        if (from === undefined || to === undefined || from.off) return;
        const label = labelOf(transition);
        const picked = index === pickedIndex;
        const id = `step:${name}:${index}`;
        const named = `${nameWords(transition.from ?? '')} → ${nameWords(transition.to ?? '')}: ${label}`;
        if (!to.off && to.x === from.x + CHAIN_STEP) {
            const { line, head } = across(from.x, to.x, from.y + PILL_H / 2);
            arrows[id] = { id, line, head, lx: from.x + PILL_W + 4, ly: round(from.y + 4 + LABEL_BASELINE), label, name: named, picked, notPicked: !picked };
        } else if (to.off) {
            const { line, head, left } = down(from.x, to);
            const x = from.x + PILL_W / 2;
            arrows[id] = { id, line, head, lx: left ? x - 44 : x + 8, ly: round(CHAIN_Y + PILL_H + 44 + LABEL_BASELINE), label, name: named, picked, notPicked: !picked };
        }
    });
    return { machine: name, machineWords: nameWords(name), startsWords: nameWords(initial), pills, arrows };
}

/** The last plain step of a state path: `$.data.order.packedAt` → packedAt */
export const lastStep = (path: unknown): string => (typeof path === 'string' ? (path.split('.').filter((step) => step !== '' && step !== '$' && !/^\{.*\}$/.test(step) && step !== '*').pop() ?? path) : '');

const shown = (value: unknown): string => (value === undefined || value === null ? '' : typeof value === 'string' ? value : JSON.stringify(value));

/** What a list of commands does, in short: each command's name and the last step of what it writes (`Set late`) */
export function commandWords(commands: unknown): { id: string; what: string; value: string }[] {
    const list: unknown[] = Array.isArray(commands) ? commands : commands ? [commands] : [];
    return list.map((command, index) => {
        const record = isRecord(command) ? command : {};
        return { id: `c${index}`, what: `${nameWords(shown(record['command']))} ${lastStep(record['target'] ?? record['path'] ?? record['name'] ?? '')}`.trim(), value: shown(record['value']) };
    });
}

/** A row of the Rules card: a rule as when and what it does, or a lookup table as its name, inputs and outputs */
export interface RuleRow {
    readonly id: string;
    readonly subject: string;
    readonly is: string;
    readonly noIs: boolean;
    readonly hasIs: boolean;
    readonly does: string;
    readonly title: string;
    readonly inputsHead: string;
    readonly inputsLast: string;
    readonly oneInput: boolean;
    readonly outputs: string;
    readonly [flag: string]: unknown;
}

/** How a rule's row says its condition: the value it is, or a number it is over or under */
export const RULE_COMPARES = ['is', 'over', 'under'] as const;
/** A condition comparing a path with a number: the path, the comparison and the number */
const COMPARED = /^\s*([A-Za-z_$][\w.$]*)\s*(>=|<=|>|<)\s*(-?\d+(?:\.\d+)?)\s*$/;

/** The rows of the Rules card: each rule, then each lookup table */
export function ruleRows(rules: JsonRecord, tables: JsonRecord): RuleRow[] {
    const empty = { subject: '', is: '', noIs: true, hasIs: false, ...choiceFlags('compare', '', RULE_COMPARES), does: '', title: '', inputsHead: '', inputsLast: '', oneInput: true, outputs: '' };
    const rows: RuleRow[] = [];
    for (const [name, rule] of Object.entries(rules)) {
        const when = isRecord(rule) && isRecord(rule['when']) ? rule['when'] : {};
        // A condition that compares a value with a number ("order.total > 500") says what the rule waits for better than the path it hears
        const compared = typeof when['if'] === 'string' ? COMPARED.exec(when['if']) : null;
        const is = compared !== null ? (compared[3] as string) : when['is'] === undefined ? '' : shown(when['is']);
        const compare = compared !== null ? (compared[2]?.startsWith('>') ? 'over' : 'under') : 'is';
        const subject = nameWords(lastStep(compared?.[1] ?? when['path'] ?? when['result'] ?? name)).toLowerCase();
        rows.push({ ...empty, id: `rule:${name}`, subject, is, noIs: is === '', hasIs: is !== '', ...choiceFlags('compare', is === '' ? '' : compare, RULE_COMPARES), does: commandWords(isRecord(rule) ? rule['do'] : []).map((each) => each.what).join(', '), ...choiceFlags('kind', 'rule', ['rule', 'table']) });
    }
    for (const [name, table] of Object.entries(tables)) {
        const inputs = isRecord(table) && isRecord(table['inputs']) ? Object.keys(table['inputs']).map((each) => nameWords(each).toLowerCase()) : [];
        const outputs = isRecord(table) && isRecord(table['outputs']) ? Object.keys(table['outputs']).map((each) => nameWords(each).toLowerCase()) : [];
        rows.push({
            ...empty,
            id: `table:${name}`,
            title: nameWords(name),
            inputsHead: inputs.slice(0, -1).join(', '),
            inputsLast: inputs[inputs.length - 1] ?? '',
            oneInput: inputs.length < 2,
            outputs: outputs.join(', '),
            ...choiceFlags('kind', 'table', ['rule', 'table'])
        });
    }
    return rows;
}
