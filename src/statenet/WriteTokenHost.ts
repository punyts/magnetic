import type { IncomingMessage } from 'node:http';
import type { GrantContext } from '@punyts/state-sync/authority';
import { createWriteTokens, startTokenServer } from '@punyts/statenet';
import type { AggregateLink, WriteTokenPolicy, WriteTokens } from '@punyts/statenet';
import type { StatenetNode } from './StatenetNode.js';

/** How long a token taken online lasts, renewed by the device's heartbeat */
export const ONLINE_LEASE_MS = 5 * 60 * 1000;
/** How long a token taken for offline use lasts, unless the owner's policy says less */
export const OFFLINE_LEASE_MS = 24 * 60 * 60 * 1000;

export interface WriteTokenHostOptions {
    /** Where a token's changes are saved, as one batch over its namespaces: the server's way to the aggregate */
    readonly aggregate: Pick<AggregateLink, 'persistBatch'>;
    /** The grant keys and revoked entries; without it only an owner takes a token over their own state */
    readonly context?: () => GrantContext;
    /** The owner's policy: whether its people's devices may take tokens, and the longest offline lease */
    readonly policy: (owner: string) => Promise<WriteTokenPolicy | undefined>;
    /** The owner number of the person a device's request signs in as; undefined refuses it */
    readonly subjectOf: (request: IncomingMessage) => Promise<string | undefined>;
    /** Whether a socket from this origin is let in: the server's own pages */
    readonly origin: (origin: string | undefined) => boolean;
    readonly host?: string;
    /** 0 for any free port */
    readonly port: number;
}

export interface WriteTokenHost {
    /** The `ws://` URL devices take, renew and return tokens over */
    readonly url: string;
    readonly tokens: WriteTokens;
    close(): Promise<void>;
}

/**
 * The write tokens of a Magnetic server's statenet node (docs/design/statenet-write-token.md): signed with the node's
 * key over the namespaces it orders, saved through the server's way to the aggregate (one batch over the token's
 * namespaces), under each owner's policy. Devices reach them on a socket of their own, signed in with the session
 * cookie of the server's pages
 */
export async function startWriteTokenHost(node: StatenetNode, options: WriteTokenHostOptions): Promise<WriteTokenHost> {
    const tokens = createWriteTokens({
        nodeId: node.nodeId,
        keys: node.keys,
        node: node.mesh.node,
        aggregate: options.aggregate,
        ...(options.context !== undefined && { context: options.context }),
        policy: options.policy,
        onlineMs: ONLINE_LEASE_MS,
        offlineMs: OFFLINE_LEASE_MS
    });
    const server = await startTokenServer({ tokens, subjectOf: options.subjectOf, origin: options.origin, ...(options.host !== undefined && { host: options.host }), port: options.port }).catch((error: unknown) => {
        tokens.close();
        throw error;
    });
    return {
        url: server.url,
        tokens,
        close: async () => {
            await server.close();
            tokens.close();
        }
    };
}
