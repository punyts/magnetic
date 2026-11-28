import type { ToolOutcome, UiToolDefinition } from '@punyts/stateui-mcp';
import { describe, expect, it } from 'vitest';
import type { AgentModel, ModelListener, ModelMessage, ModelRequest } from './AgentModel.js';
import { AgentTurns, changesApp, CHECK_FAILED_NOTE } from './AgentTurns.js';
import type { AgentEvent, TurnLimits } from './AgentTurns.js';
import type { Budgets, ChargeDetail } from './Budgets.js';
import type { ChatEntry, Chats } from './Chats.js';

type Hints = UiToolDefinition['annotations'];
const READ: Hints = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WRITE: Hints = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const SHOW: Hints = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const USAGE = { input_tokens: 1000, output_tokens: 200, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };

type Step = (params: ModelRequest, listener: ModelListener, signal: AbortSignal) => Promise<ModelMessage> | ModelMessage;

/** Plays recorded answers of the Claude API, one per request, and keeps a copy of each request */
class ScriptedModel implements AgentModel {
    readonly requests: ModelRequest[] = [];
    constructor(private readonly steps: Step[]) {}

    async request(params: ModelRequest, listener: ModelListener, signal: AbortSignal): Promise<ModelMessage> {
        this.requests.push(JSON.parse(JSON.stringify(params)) as ModelRequest);
        const step = this.steps.shift();
        if (step === undefined) throw new Error('The script has no more answers');
        return step(params, listener, signal);
    }
}

/** An answer as the API returns it */
function answer(content: unknown[], stopReason: string, usage: unknown = USAGE): ModelMessage {
    return { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content, stop_reason: stopReason, stop_sequence: null, usage } as unknown as ModelMessage;
}

const call = (id: string, name: string): Step => () => answer([{ type: 'tool_use', id, name, input: { app: 'shop' } }], 'tool_use');
const say = (text: string): Step => () => answer([{ type: 'text', text }], 'end_turn');

function tool(name: string, annotations: Hints, run: () => ToolOutcome = () => ({ isError: false, body: { revision: 2 } })): UiToolDefinition {
    return { name, description: name, inputSchema: { type: 'object', properties: {} } as unknown as UiToolDefinition['inputSchema'], annotations, run };
}

interface Harness {
    readonly model: ScriptedModel;
    readonly events: AgentEvent[];
    readonly entries: ChatEntry[];
    readonly charges: { dollars: number; detail: ChargeDetail }[];
    /** How often the server's `ui_validate` ran */
    readonly validations: () => number;
    turn(text?: string): Promise<Extract<AgentEvent, { type: 'done' }>>;
}

/** A turn runner over fake tools, chats and budgets; `validity` gives each `ui_validate` its answer in turn */
function harness(steps: Step[], options: { validity?: boolean[]; limits?: TurnLimits; history?: ChatEntry[] } = {}): Harness {
    const model = new ScriptedModel(steps);
    const events: AgentEvent[] = [];
    const entries: ChatEntry[] = [...(options.history ?? [])];
    const charges: { dollars: number; detail: ChargeDetail }[] = [];
    const validity = [...(options.validity ?? [])];
    let validations = 0;
    const tools = [
        tool('ui_tree', READ, () => ({ isError: false, body: { text: 'home (panel)' } })),
        tool('ui_nodes_write', WRITE),
        tool('ui_screenshot', SHOW),
        tool('ui_validate', READ, () => {
            validations++;
            const valid = validity.shift() ?? true;
            return { isError: false, body: { app: 'shop', revision: 2, valid, errors: valid ? [] : [{ code: 'SUI-USES-MISSING', path: '$.uses.themes' }], warnings: [] } };
        })
    ];
    const chats = {
        read: async () => [...entries],
        append: async (_userId: string, _appId: string, entry: ChatEntry) => {
            entries.push(entry);
        }
    } as unknown as Chats;
    const budgets = {
        check: async () => undefined,
        charge: async (_userId: string, dollars: number, detail: ChargeDetail) => {
            charges.push({ dollars, detail });
        }
    } as unknown as Budgets;
    const turns = new AgentTurns({
        model,
        modelName: 'claude-opus-5-5',
        effort: 'high',
        workspace: async () => ({ tools, system: 'system', release: () => undefined }),
        budgets,
        chats,
        report: { info: () => undefined },
        ...(options.limits !== undefined && { limits: options.limits })
    });
    return {
        model,
        events,
        entries,
        charges,
        validations: () => validations,
        async turn(text = 'Build a shop') {
            const stop = await turns.subscribe('u1', 'a1', (event) => events.push(event));
            const started = await turns.start('u1', { id: 'a1', name: 'shop' }, text, []);
            if ('refused' in started) throw new Error(started.refused);
            await started.finished;
            stop();
            return events.at(-1) as Extract<AgentEvent, { type: 'done' }>;
        }
    };
}

const lastAgent = (entries: readonly ChatEntry[]): Extract<ChatEntry, { role: 'agent' }> => entries.findLast((entry) => entry.role === 'agent') as Extract<ChatEntry, { role: 'agent' }>;
const userTexts = (request: ModelRequest | undefined): string[] =>
    (request?.messages ?? []).flatMap((message) => (message.role === 'user' && typeof message.content !== 'string' ? message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])) : []));

describe('AgentTurns', () => {
    describe('the server check at the end of a turn', () => {
        it('should take a tool for one that changes the app unless it is read-only or only shows the app', () => {
            // Arrange
            const tools = [tool('ui_tree', READ), tool('ui_nodes_write', WRITE), tool('ui_screenshot', SHOW)];

            // Act
            const changes = tools.map(changesApp);

            // Assert
            expect(changes).toEqual([false, true, false]);
        });

        it('should validate an app the model changed and did not check, and end the turn with no more requests when it is valid', async () => {
            // Arrange
            const run = harness([call('toolu_1', 'ui_nodes_write'), say('Done.')], { validity: [true] });

            // Act
            const done = await run.turn();

            // Assert
            expect(done.outcome).toBe('finished');
            expect(run.model.requests).toHaveLength(2);
            expect(run.validations()).toBe(1);
            expect(run.events.filter((event) => event.type === 'tool')).toEqual([
                { type: 'tool', id: 'toolu_1', name: 'ui_nodes_write', summary: 'app shop' },
                { type: 'tool', id: 'server_validate_1', name: 'ui_validate', summary: 'app shop' }
            ]);
            expect(lastAgent(run.entries).tools.map((line) => [line.name, line.ok])).toEqual([
                ['ui_nodes_write', true],
                ['ui_validate', true]
            ]);
        });

        it('should send the errors back for the model to fix, at most twice a turn', async () => {
            // Arrange
            const run = harness([call('toolu_1', 'ui_nodes_write'), say('Done.'), call('toolu_2', 'ui_nodes_write'), say('Fixed.'), call('toolu_3', 'ui_nodes_write'), say('Fixed now.')], { validity: [false, false, false] });

            // Act
            const done = await run.turn();

            // Assert
            expect(done.outcome).toBe('finished');
            expect(run.validations()).toBe(2);
            expect(run.model.requests).toHaveLength(6);
            const third = run.model.requests[2] as ModelRequest;
            expect(third.messages.at(-2)).toEqual({ role: 'assistant', content: [{ type: 'text', text: 'Done.' }] });
            const note = userTexts(third).at(-1) as string;
            expect(note.startsWith(`${CHECK_FAILED_NOTE}\n`)).toBe(true);
            expect(note).toContain('SUI-USES-MISSING');
            expect(lastAgent(run.entries).tools.filter((line) => line.name === 'ui_validate')).toEqual([
                { name: 'ui_validate', summary: 'app shop', ok: true, result: '1 errors' },
                { name: 'ui_validate', summary: 'app shop', ok: true, result: '1 errors' }
            ]);
        });

        it('should not check an app the model validated after its last change, only read, or only looked at', async () => {
            // Arrange
            const validated = harness([call('toolu_1', 'ui_nodes_write'), call('toolu_2', 'ui_validate'), say('Done.')]);
            const read = harness([call('toolu_1', 'ui_tree'), say('It has a home screen.')]);
            const looked = harness([call('toolu_1', 'ui_screenshot'), say('It looks fine.')]);

            // Act
            await validated.turn();
            await read.turn();
            await looked.turn();

            // Assert
            expect(validated.validations()).toBe(1);
            expect(read.validations()).toBe(0);
            expect(looked.validations()).toBe(0);
        });

        it('should not count its check as one of the tool calls of the turn', async () => {
            // Arrange
            // Counted, the check and the two writes would reach the limit of three
            const run = harness([call('toolu_1', 'ui_nodes_write'), say('Done.'), call('toolu_2', 'ui_nodes_write'), say('Fixed.')], { validity: [false, true], limits: { toolCalls: 3, ms: 60_000, maxTokens: 1000 } });

            // Act
            const done = await run.turn();

            // Assert
            expect(done.outcome).toBe('finished');
            expect(run.validations()).toBe(2);
        });
    });
});
