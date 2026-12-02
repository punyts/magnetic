import { fileURLToPath } from 'node:url';
import { STATEUI_PG_MIGRATIONS } from '@punyts/stateui-pg';
import { STATENET_EDGE_MIGRATIONS, STATENET_PG_MIGRATIONS } from '@punyts/statenet-pg';
import type { MigrationSet } from '@punyts/statenet-pg';

/**
 * Magnetic's own tables: published pages, editor views, preview errors, app moves, dataset settings and the names of the
 * system and seed owners
 */
export const MAGNETIC_MIGRATIONS: MigrationSet = { owner: 'magnetic', dir: fileURLToPath(new URL('../../migrations', import.meta.url)) };

/** Every migration set a Magnetic database needs, in the order they apply */
export const ALL_MIGRATIONS: readonly MigrationSet[] = [STATENET_PG_MIGRATIONS, STATENET_EDGE_MIGRATIONS, STATEUI_PG_MIGRATIONS, MAGNETIC_MIGRATIONS];

/**
 * The tables the aggregate's role reads besides people's state: which workspace an address is in, the grant keys it
 * gives the relays, and the migrations it checks at start
 */
export const AGGREGATE_READS: readonly string[] = ['statenet_namespace', 'owner_key', 'schema_migration'];
