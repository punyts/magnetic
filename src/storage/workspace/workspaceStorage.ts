import { isAppId, NamespaceUiInstanceRepository, userStateAddress } from '@punyts/stateui-mcp';
import type { AppFolderStore, InstanceNamespaceStore, OwnerNames, ServicesStorage } from '@punyts/stateui-mcp';
import type { BatchSave } from '@punyts/state-sync/authority';
import type { Database } from '@punyts/statenet-pg';
import { PgUiErrorLog } from './PgUiErrorLog.js';
import { PgUiFileRepository } from './PgUiFileRepository.js';
import { PgUiFileStore } from './PgUiFileStore.js';
import { lockKey, workspaceDb } from './WorkspaceDb.js';
import type { WorkspaceDb } from './WorkspaceDb.js';

/** The namespaces of a workspace as its services save them: through the aggregate, a token's batch in one */
export type WorkspaceNamespaces = InstanceNamespaceStore & { saveBatch(saves: readonly BatchSave[]): Promise<void> };

export interface PgWorkspaceStorageOptions {
    /**
     * Where the workspace's namespaces are saved: its parts, the part index, its datasets and every person's instances
     * (`StateWriter.forWorkspace`, the way to the aggregate, which keeps the `part` read model with each save)
     */
    readonly namespaces: WorkspaceNamespaces;
    /** The names owners go by in the addresses of their state (their numbers); their ids by default */
    readonly owners?: OwnerNames;
    /** The owner epoch this server holds an instance's address under */
    readonly epochOf?: (address: string) => number | undefined;
    readonly now?: () => Date;
}

/** What an app keeps beside its part: its files, their bytes and its preview errors; removed with the app */
class PgAppFolderStore implements AppFolderStore {
    constructor(private readonly db: WorkspaceDb) {}

    async remove(appId: string): Promise<void> {
        if (!isAppId(appId)) return;
        const app = appId.toLowerCase();
        await this.db.transaction(async (tx) => {
            await lockKey(tx, `errors:${this.db.workspaceId}:${app}`);
            await lockKey(tx, `files:${this.db.workspaceId}:${app}`);
            for (const table of ['app_file', 'app_file_content', 'preview_error']) {
                await tx.query(`DELETE FROM ${table} WHERE workspace_id = $1 AND app_id = $2`, [this.db.workspaceId, app]);
            }
        });
    }
}

/**
 * One workspace's storage in Postgres, for `createServices({ storage })`: its namespaces (parts, datasets, instances)
 * through the aggregate, uploaded files and their bytes, preview errors, and what goes with an app when it is deleted.
 * Every table adapter is made for this workspace and sets it on each transaction, so row-level security shows nothing
 * of any other
 */
export function pgWorkspaceStorage(db: Database, workspaceId: string, options: PgWorkspaceStorageOptions): ServicesStorage {
    const workspace = workspaceDb(db, workspaceId);
    const now = options.now ?? (() => new Date());
    const namespaces = options.namespaces;
    return {
        namespaces,
        instances: (person) => new NamespaceUiInstanceRepository(namespaces, (appId) => userStateAddress(person, appId, options.owners), options.epochOf),
        files: new PgUiFileRepository(workspace, now),
        fileStore: new PgUiFileStore(workspace),
        errorLog: new PgUiErrorLog(workspace),
        appFolders: new PgAppFolderStore(workspace),
        // Every person's instance of a deleted app and the owner's test run, each namespace whole, at its head's epoch
        removeApp: async (appId) => {
            if (!isAppId(appId)) return;
            const heads = await db.transaction(
                async (tx) =>
                    (
                        await tx.query<{ address: string; epoch: string | number }>(
                            "SELECT address, epoch FROM namespace_head WHERE workspace_id = $1 AND address IN (split_part(address, '/', 1) || '/instance/' || $2, split_part(address, '/', 1) || '/instance/' || $2 || '.test') ORDER BY address",
                            [workspaceId, appId.toLowerCase()]
                        )
                    ).rows,
                { workspaceIds: [workspaceId] }
            );
            for (const head of heads) await namespaces.remove(head.address, Number(head.epoch));
        }
    };
}
