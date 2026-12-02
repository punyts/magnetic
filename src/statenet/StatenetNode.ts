import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { ClaimPolicy, generateGrantKey } from '@punyts/state-sync/authority';
import type { Authority, NamespaceHost } from '@punyts/state-sync/authority';
import { issueNodeCertificate, MESH_PROTOCOL, renewNodeCertificate, startOwnerMesh } from '@punyts/statenet';
import type { DirectoryView, KeyPair, NodeRole, OwnerMesh } from '@punyts/statenet';
import type { InstancePlacement, PartKind, Services } from '@punyts/stateui-mcp';
import { listenToPartChanges } from '@punyts/stateui-pg';
import { PgDirectory, PgOwnershipStore } from '@punyts/statenet-pg';
import type { PartChanges } from '@punyts/stateui-pg';
import type { Database } from '@punyts/statenet-pg';
import type { SecretBox } from '@punyts/statenet/edge';
import { databaseExclusive } from '@punyts/statenet-pg/edge';
import type { Exclusive } from '@punyts/statenet-pg/edge';
import { readDirectoryView, STATENET_AUTHORITY } from './directoryView.js';
import type { NamespaceWorkspaces } from './StateNamespaces.js';

/** How long a node certificate lasts: a node gets its next one while it runs, a server from itself, a relay over its link */
const CERTIFICATE_MS = 7 * 24 * 3_600_000;

/** How a Magnetic server takes part in the statenet with the others on its database */
export interface StatenetOptions {
    /** This server's node id; default its host name and a random suffix */
    readonly nodeId?: string;
    /** The address the mesh listens on; default the server's own host */
    readonly meshHost?: string;
    /** The port of the mesh; 0 for any free one */
    readonly meshPort: number;
    /** The URL the other servers and relays link to, as they reach this one (`ws://magnetic-2:4310`); default the one it listens on */
    readonly meshUrl?: string;
    readonly region?: string;
    /** The servers that run together and link to each other directly (docs/design/statenet-network.md, "Groups"); default the host's name */
    readonly group?: string;
    /** The relays this server links up to, in order; through them it reaches the aggregate and the other groups */
    readonly relays?: readonly string[];
    /** How long a server's ownership of a namespace lasts without renewal; 10 seconds by default */
    readonly leaseMs?: number;
    /** How often the server heartbeats and reads the directory again; 2 seconds by default */
    readonly heartbeatMs?: number;
}

/** The lock that making the authority's key is under */
const AUTHORITY_LOCK = 'statenet-authority';

/**
 * The certificate authority of Magnetic's statenet (docs/design/statenet-relays.md, "The mesh protocol"): an Ed25519
 * key pair kept as an owner_key row of `statenet`, sealed with the server's key. Every server on the database signs its
 * own certificate with it at start, and `magnetic relay-certificate` signs the relays'
 */
export class StatenetAuthority {
    /** One maker of the authority's key at a time, across every process on the database */
    private readonly exclusive: Exclusive;

    constructor(
        private readonly db: Database,
        private readonly box: SecretBox
    ) {
        this.exclusive = databaseExclusive(db);
    }

    /**
     * The authority's key pair, made by the first that needs it. Servers and `relay-certificate` that start at once on
     * an empty database agree on one: the look and the insert run under an advisory lock of the database
     * (`AUTHORITY_LOCK`), so only the first to hold it finds no key and makes one, and the others read that one
     */
    async keys(): Promise<KeyPair> {
        const oldest = async (): Promise<KeyPair | undefined> => {
            const row = (await this.db.query<{ public_key: string; private_key: string }>('SELECT public_key, private_key FROM owner_key WHERE owner_id = $1 AND retired_at IS NULL ORDER BY created_at, kid LIMIT 1', [STATENET_AUTHORITY])).rows[0];
            return row === undefined ? undefined : { publicKey: row.public_key, privateKey: this.box.open(row.private_key) };
        };
        const found = await oldest();
        if (found !== undefined) return found;
        return this.exclusive(AUTHORITY_LOCK, async () => {
            const madeMeanwhile = await oldest();
            if (madeMeanwhile !== undefined) return madeMeanwhile;
            const pair = generateGrantKey();
            await this.db.query('INSERT INTO owner_key (kid, owner_id, public_key, private_key) VALUES ($1, $2, $3, $4)', [randomUUID(), STATENET_AUTHORITY, pair.publicKey, this.box.seal(pair.privateKey)]);
            return pair;
        });
    }

    /** A node certificate signed by the authority, and the authority's public key that checks it */
    async issue(nodeId: string, role: NodeRole, publicKey: string, region = '', group?: string, endpoint?: string): Promise<{ certificate: string; authorityPublicKey: string }> {
        const authority = await this.keys();
        return { certificate: issueNodeCertificate({ nodeId, role, region, publicKey, expires: Date.now() + CERTIFICATE_MS, ...(group === undefined ? {} : { group }), ...(endpoint === undefined ? {} : { endpoint }) }, authority.privateKey), authorityPublicKey: authority.publicKey };
    }

    /** The next certificate of one the authority signed and that has not ended: the same node, role and key, a later end */
    async renew(certificate: string): Promise<string | undefined> {
        return renewNodeCertificate(certificate, await this.keys(), Date.now() + CERTIFICATE_MS, Date.now());
    }
}

/** What the node needs of the server: its workspaces, opened on first use */
export interface StatenetWorkspaces {
    get(workspaceId: string): Promise<Services>;
    /** The workspace's services if it is open now; undefined otherwise */
    peek(workspaceId: string): Promise<Services> | undefined;
    /** Every workspace open now */
    open(): Array<Promise<Services>>;
}

/**
 * The namespaces a server's owner node orders, started in the workspace `statenet_namespace` names for each address:
 * an instance, a part, the part index or a dataset, under the epoch the node took it under
 */
export function namespaceHost(workspaces: StatenetWorkspaces, namespaces: NamespaceWorkspaces, owners?: { learn(name: string): Promise<void> }, taken?: (address: string, workspaceId: string) => void): NamespaceHost {
    return {
        authority: async (address, epoch): Promise<Authority> => {
            const workspaceId = await namespaces.of(address);
            if (workspaceId === undefined) throw new Error(`No workspace is known for ${address}`);
            taken?.(address, workspaceId);
            // the address names its owner by number, which this server may not have met yet
            await owners?.learn(address.split('/')[0] ?? '');
            const authority = await (await workspaces.get(workspaceId)).hostInstance(address, epoch);
            if (authority === undefined) throw new Error(`No namespace at ${address}`);
            return authority;
        },
        release: async (address) => {
            const workspaceId = await namespaces.of(address);
            const services = workspaceId === undefined ? undefined : await workspaces.peek(workspaceId)?.catch(() => undefined);
            await services?.releaseInstance(address);
        }
    };
}

export interface StatenetNode {
    readonly nodeId: string;
    /** The node's own keys: its certificate's, and the write tokens' it signs */
    readonly keys: KeyPair;
    readonly mesh: OwnerMesh;
    /** What each workspace's services place their instances with */
    readonly placement: InstancePlacement;
    /** The name the server's part changes are announced under (`announceAs`) */
    readonly announceAs: string;
    /** Reads the directory again now */
    refresh(): Promise<void>;
    stop(): Promise<void>;
}

/**
 * Starts a Magnetic server's node of the statenet (docs/design/statenet-relays.md, "Topology, in steps", 2 and 3): it
 * registers in the directory and heartbeats, signs its own node certificate, runs an owner node of its instances with
 * the mesh the other servers and relays link to, and hears the part changes the other servers make. The instance of a
 * namespace this server takes over is started in the workspace `statenet_namespace` names
 */
export async function startStatenetNode(db: Database, box: SecretBox, workspaces: StatenetWorkspaces, namespaces: NamespaceWorkspaces, options: StatenetOptions, report: (message: string, fields?: Record<string, unknown>) => void, owners?: { learn(name: string): Promise<void> }): Promise<StatenetNode> {
    const nodeId = options.nodeId ?? `${hostname().toLowerCase().replace(/[^a-z0-9-]+/g, '-')}-${randomUUID().slice(0, 8)}`;
    const region = options.region ?? '';
    const group = options.group ?? hostname().toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
    const heartbeatMs = options.heartbeatMs ?? 2_000;
    const keys: KeyPair = generateGrantKey();
    const authority = new StatenetAuthority(db, box);
    const issued = await authority.issue(nodeId, 'owner', keys.publicKey, region, group);
    const authorityPublicKey = issued.authorityPublicKey;
    let certificate = issued.certificate;
    let certifiedAt = Date.now();
    const directory = new PgDirectory(db);
    let view: DirectoryView = { nodes: [], owners: {}, keys: {} };
    const record = (address: string, workspaceId: string): Promise<void> => namespaces.record(address, workspaceId);
    /** The workspaces of the namespaces this server took over, so it keeps them open */
    const recorded = new Map<string, string>();
    const host = namespaceHost(workspaces, namespaces, owners, (address, workspaceId) => recorded.set(address, workspaceId));

    const readDirectory = async (): Promise<void> => {
        const before = JSON.stringify(view.nodes);
        view = await readDirectoryView(db);
        if (JSON.stringify(view.nodes) !== before) mesh?.directoryChanged();
    };

    let mesh: OwnerMesh | undefined;
    /** The relay this server's uplink is linked to, once it has linked */
    let parent: string | undefined;
    const register = (): Promise<void> =>
        directory.register({ id: nodeId, role: 'owner', region, group, endpoint: options.meshUrl ?? (mesh as OwnerMesh).url, publicKey: keys.publicKey, protocol: MESH_PROTOCOL, ...(parent === undefined ? {} : { parent }) });
    mesh = await startOwnerMesh({
        nodeId,
        region,
        group,
        ...(options.relays === undefined || options.relays.length === 0 ? {} : { relays: options.relays }),
        keys,
        certificate: () => certificate,
        authorityPublicKey,
        // another server links only while the directory lists it with the key it shows; a relay that dials a server
        // (the relays of statenet-relays.md) is let in by its certificate
        requireListed: ['owner'],
        reread: () => readDirectory(),
        certify: async (presented, claims) => {
            if (claims.role === 'owner' && !view.nodes.some((node) => node.id === claims.nodeId && node.publicKey === claims.publicKey)) return undefined;
            return authority.renew(presented);
        },
        ownership: new PgOwnershipStore(db),
        host,
        directory: () => view,
        policy: new ClaimPolicy(),
        ...(options.leaseMs === undefined ? {} : { leaseMs: options.leaseMs }),
        ...(options.meshHost === undefined ? {} : { listenHost: options.meshHost }),
        port: options.meshPort,
        // the relay the uplink reached is this server's parent in the directory, the way to it from other groups
        onUplinked: (relayId) => {
            parent = relayId;
            if (mesh !== undefined) void register().then(readDirectory).catch((error: unknown) => report('The statenet node could not list its relay', { node: nodeId, error: error instanceof Error ? error.name : 'error' }));
        }
    });
    const running = mesh;
    await register();
    await readDirectory();

    const beat = setInterval(() => {
        void (async () => {
            if (!(await directory.heartbeat(nodeId))) await register();
            await directory.sweep(heartbeatMs * 5);
            await readDirectory();
            // the server's own certificate, signed again well before it ends
            if (Date.now() - certifiedAt > CERTIFICATE_MS / 2) {
                certificate = (await authority.issue(nodeId, 'owner', keys.publicKey, region, group)).certificate;
                certifiedAt = Date.now();
            }
            // a workspace whose instances this server owns stays open while they are owned, though their views are at other servers
            for (const address of running.node.owned()) {
                const workspaceId = recorded.get(address);
                if (workspaceId !== undefined && workspaces.peek(workspaceId) !== undefined) void workspaces.get(workspaceId).catch(() => undefined);
            }
        })().catch((error: unknown) => report('The statenet heartbeat failed', { node: nodeId, error: error instanceof Error ? error.message : String(error) }));
    }, heartbeatMs);
    beat.unref();

    /** Where a namespace is: placed again after the directory is read once more, when its owner was not known yet */
    const placed = async <T>(work: () => Promise<T>): Promise<T> => {
        try {
            return await work();
        } catch (error) {
            await readDirectory();
            return work().catch(() => {
                throw error;
            });
        }
    };

    /**
     * Takes a namespace, waiting while it is refused: just after the servers restart, its owner of record may not be
     * linked yet, or no longer host it, and its lease holds it until it runs out. So the claim is tried again, with the
     * directory read afresh, until a little past one lease
     */
    const claimWaiting = async (address: string): Promise<boolean> => {
        const until = Date.now() + (options.leaseMs ?? 10_000) + 2_000;
        for (let wait = 200; ; wait = Math.min(wait * 2, 1_000)) {
            if (await placed(() => running.node.claim(address))) return true;
            if (Date.now() + wait > until) return false;
            await new Promise((resolve) => setTimeout(resolve, wait));
            await readDirectory();
        }
    };

    const placement: InstancePlacement = {
        claim: async (address, workspaceId) => {
            await record(address, workspaceId);
            return claimWaiting(address);
        },
        epochOf: (address) => running.node.epochOf(address),
        connect: async (address, workspaceId, connection, access, here) => {
            await record(address, workspaceId);
            return placed(() => running.connect(address, connection, access, here));
        },
        upstream: running.relay
    };

    const changes: PartChanges = await listenToPartChanges(
        db,
        nodeId,
        (notice) => {
            void workspaces
                .peek(notice.workspaceId)
                ?.then((services) => services.partChangedElsewhere(notice.kind as PartKind, notice.name))
                .catch((error: unknown) => report('A part change from another server was not taken', { node: nodeId, error: error instanceof Error ? error.message : String(error) }));
        },
        {
            onResync: () => {
                for (const open of workspaces.open()) void open.then((services) => services.resyncParts()).catch(() => undefined);
            }
        }
    );

    report('Statenet node started', { node: nodeId, mesh: options.meshUrl ?? running.url });
    let stopped = false;
    return {
        nodeId,
        keys,
        mesh: running,
        placement,
        announceAs: nodeId,
        refresh: readDirectory,
        stop: async () => {
            if (stopped) return;
            stopped = true;
            clearInterval(beat);
            await changes.close();
            await running.close();
            // what this server owned is free at once for the others, rather than when its leases run out
            await db.query('UPDATE namespace_owner SET lease_until = now() WHERE node = $1', [nodeId]).catch(() => undefined);
            await db.query('DELETE FROM statenet_node WHERE id = $1', [nodeId]).catch(() => undefined);
        }
    };
}
