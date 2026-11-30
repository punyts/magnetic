import type { TokenDevice } from '@punyts/state-sync';
import type { OwnerNode } from '@punyts/state-sync/authority';
import type { ServicesNode } from '@punyts/stateui-mcp';
import type { NamespaceWorkspaces } from './StateNamespaces.js';

/**
 * The server's owner node as one workspace's services order their parts and datasets with: each address is recorded
 * in the workspace before the node claims it or writes it, so the node's host starts it there and the aggregate saves
 * it there
 */
export function workspaceNode(node: Pick<OwnerNode, 'claim' | 'authorityOf' | 'write'>, device: (subject: string) => Promise<TokenDevice>, namespaces: NamespaceWorkspaces, workspaceId: string): ServicesNode {
    return {
        node: {
            claim: async (address) => {
                await namespaces.record(address, workspaceId);
                return node.claim(address);
            },
            authorityOf: (address) => node.authorityOf(address),
            write: async (address, change, via, access) => {
                await namespaces.record(address, workspaceId);
                return node.write(address, change, via, access);
            }
        },
        device
    };
}
