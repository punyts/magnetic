import { randomUUID } from 'node:crypto';
import { HttpError } from '@punyts/stateui-mcp';
import type { Services } from '@punyts/stateui-mcp';
import { choiceFlags } from '../board/words.js';

type JsonRecord = Record<string, unknown>;
const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The kinds of the owner's parts a turn may change */
export const TURN_KINDS = ['apps', 'themes', 'logic', 'models', 'data', 'components', 'patterns'] as const;
type TurnKind = (typeof TURN_KINDS)[number];

/** The card type of each kind, as the boards name them */
const TYPE_OF: Record<TurnKind, string> = { apps: 'app', themes: 'theme', logic: 'logic', models: 'model', data: 'data', components: 'component', patterns: 'pattern' };

export const CHANGE_CODES = ['added', 'changed', 'removed'] as const;
export type ChangeCode = (typeof CHANGE_CODES)[number];
export const CHANGE_TYPES = ['screen', 'locale', 'app', 'theme', 'logic', 'model', 'data', 'component', 'pattern'] as const;
export const TURN_STATES = ['open', 'kept', 'undone'] as const;

/** One part as a turn saw it */
interface Held {
    readonly id: string;
    readonly revision: number;
    readonly body: unknown;
}

/** The owner's parts at a moment, by `<kind>:<name>` */
type Snapshot = Map<string, Held>;

/** One change a turn made, as the turn's panel lists it */
export interface TurnChange {
    readonly id: string;
    /** A card type (`CHANGE_TYPES`) */
    readonly type: string;
    readonly name: string;
    readonly change: ChangeCode;
    /** The card on the app's board it marks */
    readonly card: string;
    /** Whether the part is shared with other apps */
    readonly shared: boolean;
    /** The other apps that use it, by title */
    readonly usedBy: readonly string[];
}

/** A finished turn: what it changed, the parts before and after it, and whether it was kept or undone */
export interface Turn {
    readonly id: string;
    readonly at: string;
    readonly cost: number;
    state: (typeof TURN_STATES)[number];
    readonly changes: readonly TurnChange[];
    /** Each changed part before the turn (undefined: the turn made it) and its revision after (undefined: the turn removed it) */
    readonly parts: readonly { readonly kind: TurnKind; readonly name: string; readonly before?: Held; readonly after?: number }[];
}

/** One person's turns of one app */
interface Ledger {
    open?: { readonly at: string; readonly snapshot: Snapshot };
    turns: Turn[];
}

/** The earlier turns kept, beside the current one */
export const EARLIER_TURNS = 10;

/**
 * The owner's parts now, but not datasets: their records are people's data, which a turn's ledger does not hold in
 * memory, so a turn's changes to records are not listed or undone
 */
async function snapshotOf(services: Services): Promise<Snapshot> {
    const snapshot: Snapshot = new Map();
    for (const kind of TURN_KINDS.filter((each) => each !== 'data')) {
        for (const summary of await services.parts.list(kind)) {
            const part = await services.parts.findByName(kind, summary.name);
            if (part !== undefined) snapshot.set(`${kind}:${part.name}`, { id: part.id, revision: part.revision, body: part.body });
        }
    }
    return snapshot;
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The screens of an app body, by name */
const screensOf = (body: unknown): JsonRecord => (isRecord(body) && isRecord(body['screens']) ? body['screens'] : {});

/** A screen without its translations, which count as the locale's change */
const withoutLocales = (screen: unknown): unknown => (isRecord(screen) ? { ...screen, locales: undefined } : screen);
const localesOf = (screen: unknown): unknown => (isRecord(screen) ? (screen['locales'] ?? null) : null);

/**
 * The changes between two snapshots, as one app's turn panel lists them: the app's own screens added, changed or
 * removed, its translations, and every other part of the owner the turn touched, shared when another app uses it
 */
export function changesBetween(before: Snapshot, after: Snapshot, appName: string, usage: ReadonlyMap<string, readonly { readonly id: string; readonly title: string }[]>, appId: string): TurnChange[] {
    const changes: TurnChange[] = [];
    const keys = [...new Set([...before.keys(), ...after.keys()])];
    for (const key of keys) {
        const was = before.get(key);
        const now = after.get(key);
        if (was !== undefined && now !== undefined && was.revision === now.revision && same(was.body, now.body)) continue;
        const kind = key.slice(0, key.indexOf(':')) as TurnKind;
        const name = key.slice(key.indexOf(':') + 1);
        const change: ChangeCode = was === undefined ? 'added' : now === undefined ? 'removed' : 'changed';
        if (kind === 'apps' && name === appName && was !== undefined && now !== undefined) {
            const a = screensOf(was.body);
            const b = screensOf(now.body);
            for (const screen of [...new Set([...Object.keys(a), ...Object.keys(b)])]) {
                if (!same(withoutLocales(a[screen]), withoutLocales(b[screen]))) {
                    const code: ChangeCode = a[screen] === undefined ? 'added' : b[screen] === undefined ? 'removed' : 'changed';
                    changes.push({ id: `screen:${screen}`, type: 'screen', name: screen, change: code, card: `screen:${screen}`, shared: false, usedBy: [] });
                }
            }
            const localesChanged = Object.keys({ ...a, ...b }).some((screen) => !same(localesOf(a[screen]), localesOf(b[screen]))) || !same((was.body as JsonRecord)['locales'], (now.body as JsonRecord)['locales']);
            if (localesChanged) changes.push({ id: 'locale:app', type: 'locale', name: appName, change: 'changed', card: 'locale:app', shared: false, usedBy: [] });
            const rest = (body: unknown): unknown => (isRecord(body) ? { ...body, screens: undefined, locales: undefined } : body);
            if (!same(rest(was.body), rest(now.body))) changes.push({ id: `app:${name}`, type: 'app', name, change: 'changed', card: `app:${appId}`, shared: false, usedBy: [] });
            continue;
        }
        const type = TYPE_OF[kind];
        const usageKind = kind === 'apps' ? '' : kind;
        const users = usage.get(`${usageKind}:${name}`) ?? [];
        const others = users.filter((user) => user.id !== appId).map((user) => user.title);
        changes.push({ id: `${type}:${name}`, type, name, change, card: `${type}:${name}`, shared: others.length > 0, usedBy: others });
    }
    return changes;
}

/**
 * The agent's turns of each person in each app (S15), kept in this server's memory: a turn begins with a snapshot of the
 * owner's parts, and ends with what changed since. Keep forgets the parts; Undo writes each changed part back as it was,
 * at the revision the turn left it at, so a part changed since is refused (409) and nothing of the turn is undone
 */
export class TurnLedger {
    private readonly ledgers = new Map<string, Ledger>();

    private ledger(userId: string, appId: string): Ledger {
        const key = `${userId}:${appId}`;
        let ledger = this.ledgers.get(key);
        if (ledger === undefined) {
            ledger = { turns: [] };
            this.ledgers.set(key, ledger);
        }
        return ledger;
    }

    /** A turn begins: the owner's parts as they are */
    async begin(userId: string, appId: string, services: Services): Promise<void> {
        this.ledger(userId, appId).open = { at: new Date().toISOString(), snapshot: await snapshotOf(services) };
    }

    /** Whether a turn has begun and not ended */
    running(userId: string, appId: string): boolean {
        return this.ledger(userId, appId).open !== undefined;
    }

    /** The turn ends: what changed since it began, as the current turn. Undefined when none had begun */
    async end(userId: string, appId: string, appName: string, services: Services, cost: number, usage: ReadonlyMap<string, readonly { readonly id: string; readonly title: string }[]>): Promise<Turn | undefined> {
        const ledger = this.ledger(userId, appId);
        const open = ledger.open;
        if (open === undefined) return undefined;
        ledger.open = undefined;
        const after = await snapshotOf(services);
        const changes = changesBetween(open.snapshot, after, appName, usage, appId);
        const parts: Turn['parts'][number][] = [];
        for (const key of new Set([...open.snapshot.keys(), ...after.keys()])) {
            const was = open.snapshot.get(key);
            const now = after.get(key);
            if (was !== undefined && now !== undefined && was.revision === now.revision) continue;
            const kind = key.slice(0, key.indexOf(':')) as TurnKind;
            parts.push({ kind, name: key.slice(key.indexOf(':') + 1), ...(was !== undefined && { before: was }), ...(now !== undefined && { after: now.revision }) });
        }
        const turn: Turn = { id: randomUUID(), at: new Date().toISOString(), cost: Number.isFinite(cost) && cost > 0 ? cost : 0, state: 'open', changes, parts };
        for (const earlier of ledger.turns) if (earlier.state === 'open') earlier.state = 'kept';
        ledger.turns = [turn, ...ledger.turns].slice(0, EARLIER_TURNS + 1);
        return turn;
    }

    /** The person's turns of the app, the latest first */
    turns(userId: string, appId: string): readonly Turn[] {
        return this.ledger(userId, appId).turns;
    }

    private find(userId: string, appId: string, turnId: string): Turn {
        const turn = this.ledger(userId, appId).turns.find((each) => each.id === turnId);
        if (turn === undefined) throw new HttpError(404, 'There is no such turn', 'not_found');
        if (turn.state !== 'open') throw new HttpError(409, 'The turn was already kept or undone.', 'conflict');
        return turn;
    }

    /** Keeps a turn: its changes stay */
    keep(userId: string, appId: string, turnId: string): void {
        this.find(userId, appId, turnId).state = 'kept';
    }

    /**
     * Undoes a turn: every part it changed goes back, through the owner's checked writes at the revision the turn left
     * it at. A part changed since refuses the whole undo before anything is written
     */
    async undo(userId: string, appId: string, turnId: string, services: Services): Promise<void> {
        const turn = this.find(userId, appId, turnId);
        for (const part of turn.parts) {
            const now = await services.parts.findByName(part.kind, part.name);
            if ((now?.revision ?? undefined) !== part.after) throw new HttpError(409, 'A part this turn changed has changed since; it was not undone.', 'conflict');
        }
        for (const part of turn.parts) {
            const now = await services.parts.findByName(part.kind, part.name);
            let outcome: { kind: string };
            if (part.before === undefined) outcome = now === undefined ? { kind: 'deleted' } : await services.parts.delete(part.kind, part.name, now.revision);
            else if (now === undefined) outcome = await services.parts.create({ kind: part.kind, name: part.name, body: part.before.body as never, id: part.before.id });
            else outcome = await services.parts.write(part.kind, part.name, part.before.body as never, now.revision);
            if (!['written', 'deleted', 'created'].includes(outcome.kind)) throw new HttpError(409, 'A part of this turn could not be written back.', 'conflict');
        }
        turn.state = 'undone';
    }
}

/** The turn page's record of a turn: its changes split into the app's and the shared parts', and the earlier turns */
export function turnRecord(turns: readonly Turn[], running: boolean): JsonRecord {
    const current = turns[0];
    const row = (change: TurnChange): JsonRecord => ({ id: change.id, name: change.name, usedBy: change.usedBy.join(', '), noUsedBy: change.usedBy.length === 0, ...choiceFlags('type', change.type, CHANGE_TYPES), ...choiceFlags('change', change.change, CHANGE_CODES) });
    const changes = current?.changes ?? [];
    const own = changes.filter((change) => !change.shared);
    const shared = changes.filter((change) => change.shared);
    return {
        turnId: current?.id ?? '',
        noTurn: current === undefined,
        hasTurn: current !== undefined,
        running,
        notRunning: !running,
        changeCount: String(changes.length),
        changesOne: changes.length === 1,
        changesMany: changes.length !== 1,
        cost: current === undefined ? 0 : current.cost,
        own: own.map(row),
        noOwn: own.length === 0,
        shared: shared.map(row),
        noShared: shared.length === 0,
        turnClosed: current?.state !== 'open',
        noCost: current === undefined,
        ...choiceFlags('state', current?.state ?? '', TURN_STATES),
        earlier: turns.slice(1).map((turn) => ({ id: turn.id, at: turn.at.slice(0, 16).replace('T', ' '), count: String(turn.changes.length), ...choiceFlags('state', turn.state, TURN_STATES) })),
        noEarlier: turns.length < 2
    };
}
