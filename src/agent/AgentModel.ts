import Anthropic from '@anthropic-ai/sdk';
import type { BetaMessage, BetaMessageStreamParams } from '@anthropic-ai/sdk/resources/beta/messages/messages';

export type ModelRequest = BetaMessageStreamParams;
export type ModelMessage = BetaMessage;

/** What the model says while a request streams */
export interface ModelListener {
    /** A piece of the visible answer */
    text(delta: string): void;
    /** A progress note between tool calls (`thinking.display: "updates"`) */
    note(delta: string): void;
}

/** What a request that failed or was stopped had streamed: the model and the usage of its answer so far */
export interface PartialAnswer {
    readonly model: string;
    readonly usage: ModelMessage['usage'];
}

const partials = new WeakMap<object, PartialAnswer>();

/** Marks the error a request rejected with with what it had streamed, which the API bills */
export function withPartialAnswer<T>(error: T, partial: PartialAnswer): T {
    if (typeof error === 'object' && error !== null) partials.set(error, partial);
    return error;
}

/** What the request that rejected with this error had streamed, if it had started an answer */
export function partialAnswerOf(error: unknown): PartialAnswer | undefined {
    return typeof error === 'object' && error !== null ? partials.get(error) : undefined;
}

/**
 * One request to the model, streamed. The port the agent loop talks to, so tests can play recorded answers instead
 * of calling the API
 */
export interface AgentModel {
    request(params: ModelRequest, listener: ModelListener, signal: AbortSignal): Promise<ModelMessage>;
}

/**
 * The Claude API, through the official SDK. Credentials come from the environment (`ANTHROPIC_API_KEY` and the rest);
 * the client is made at the first request, so a server without them starts and only its agent turns fail
 */
export class ClaudeModel implements AgentModel {
    private client: Anthropic | undefined;

    constructor(private readonly given?: Anthropic) {}

    async request(params: ModelRequest, listener: ModelListener, signal: AbortSignal): Promise<ModelMessage> {
        this.client ??= this.given ?? new Anthropic();
        const stream = this.client.beta.messages.stream(params, { signal });
        stream.on('text', (delta) => listener.text(delta));
        stream.on('thinking', (delta) => listener.note(delta));
        try {
            return await stream.finalMessage();
        } catch (error) {
            // The usage of the answer so far: its input from the start, its output as of the last usage the stream sent
            const snapshot = stream.currentMessage;
            throw snapshot === undefined ? error : withPartialAnswer(error, { model: snapshot.model, usage: snapshot.usage });
        }
    }
}
