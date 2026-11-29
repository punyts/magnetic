import { HttpError } from '@punyts/stateui-mcp';
import type { Services } from '@punyts/stateui-mcp';
import type { User } from '../../accounts/Accounts.js';
import { atLeast } from '../../orgs/Orgs.js';
import type { M2Context } from '../types.js';

/**
 * Shared parts (docs/design/magnetic-boards.md, R4): a theme, a logic module or a dataset more than one app uses. Before
 * it is saved the panel names every app the save changes ("Save to N apps") and offers Copy for one app, which copies
 * the part into that app's own and relinks it. The server keeps both honest: a save names how many apps the person was
 * shown (`uses`), refused with 409 when more or fewer use it now, and a copy relinks the one app at its revision.
 *
 * Other groups may use these helpers for their own shared parts (an owner's locale part, say).
 */

export type JsonRecord = Record<string, unknown>;

export const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The kinds of shared part, as the app's `uses` names them, with the part kind each is stored as */
export const SHARED_KINDS = {
    themes: { part: 'themes', uses: 'themes' },
    logic: { part: 'logic', uses: 'logic' },
    data: { part: 'data', uses: 'data' }
} as const;
export type SharedKind = keyof typeof SHARED_KINDS;

/** An org (or the person's own space, `me`) as a parts endpoint reaches it, checked */
export interface PartsPlace {
    readonly services: Services;
    readonly workspaceId: string;
    /** The org's id, or `me` */
    readonly orgId: string;
    /** Whether the person may change the workspace's parts: their own, or an org's as a builder or above */
    readonly canEdit: boolean;
    readonly user: User;
}

/** The workspace of an org id (`me` or a UUID) the person belongs to; 404 when they do not */
export async function partsPlace(context: M2Context, user: User, orgId: string): Promise<PartsPlace> {
    if (orgId === 'me') return { services: await context.workspaces.get(user.id), workspaceId: user.id, orgId, canEdit: true, user };
    const membership = (await context.orgs.of(user.id)).find((each) => each.id === orgId);
    if (membership === undefined) throw new HttpError(404, 'There is nothing here', 'not_found');
    return { services: await context.workspaces.get(membership.workspaceId), workspaceId: membership.workspaceId, orgId, canEdit: atLeast(membership.role, 'builder'), user };
}

/** Refuses a change by a person who may only look */
export function mayEdit(place: PartsPlace): void {
    if (!place.canEdit) throw new HttpError(403, 'Builders, admins and owners change the parts of this org.', 'forbidden');
}

/** Runs one of the workspace's tools; a refusal is a 400 with the tool's message (paths and names, never values), a conflict a 409 */
export async function call(context: M2Context, services: Services, name: string, args: JsonRecord): Promise<JsonRecord> {
    const tool = context.toolsOf(services).find((candidate) => candidate.name === name);
    if (tool === undefined) throw new HttpError(500, `No tool ${name}`, 'internal');
    const outcome = await tool.run(args as never);
    const body = (outcome.body ?? {}) as JsonRecord;
    if (outcome.isError) {
        const first = Array.isArray(body['errors']) && typeof (body['errors'][0] as JsonRecord | undefined)?.['message'] === 'string' ? ` ${String((body['errors'][0] as JsonRecord)['message'])}` : '';
        const message = (typeof body['message'] === 'string' ? body['message'] : 'The change was refused.') + first;
        throw new HttpError(body['error'] === 'conflict' ? 409 : 400, message, body['error'] === 'conflict' ? 'conflict' : 'refused');
    }
    return body;
}

/** One app of the workspace that uses a part */
export interface PartUser {
    readonly id: string;
    /** The app's part name */
    readonly name: string;
    /** What people call it: its title, else its name */
    readonly title: string;
    readonly revision: number;
    readonly uses: JsonRecord;
    /** How many screens it has: a board shows the larger apps first */
    readonly screens: number;
}

function usesOf(body: JsonRecord): JsonRecord {
    return isRecord(body['uses']) ? body['uses'] : {};
}

/** Whether an app's `uses` names the part */
export function usesPart(uses: JsonRecord, kind: SharedKind, name: string): boolean {
    if (kind === 'themes') return Array.isArray(uses['themes']) && uses['themes'].includes(name);
    if (kind === 'logic') return isRecord(uses['logic']) && Object.hasOwn(uses['logic'], name);
    const data = isRecord(uses['data']) ? uses['data'] : {};
    return Object.values(data).some((binding) => isRecord(binding) && binding['dataset'] === name);
}

/** Every app of the workspace with its `uses`, title first by name */
export async function appsOf(services: Services): Promise<PartUser[]> {
    const apps: PartUser[] = [];
    for (const summary of await services.parts.list('apps')) {
        const part = await services.parts.findById('apps', summary.id);
        if (part === undefined) continue;
        const body = part.body as unknown as JsonRecord;
        apps.push({ id: part.id, name: part.name, title: typeof body['title'] === 'string' && body['title'] !== '' ? body['title'] : part.name, revision: part.revision, uses: usesOf(body), screens: isRecord(body['screens']) ? Object.keys(body['screens']).length : 0 });
    }
    return apps.sort((a, b) => a.title.localeCompare(b.title));
}

/** The apps of the workspace that use a part: the apps a save of it changes */
export async function partUsers(services: Services, kind: SharedKind, name: string): Promise<PartUser[]> {
    return (await appsOf(services)).filter((app) => usesPart(app.uses, kind, name));
}

/**
 * Refuses a save of a shared part whose panel named another number of apps than use it now: the person saves only
 * what they were shown. `uses` is the count the page read
 */
export function sameUsers(users: readonly PartUser[], uses: unknown): void {
    if (typeof uses !== 'number' || !Number.isInteger(uses)) throw new HttpError(400, 'Send "uses": how many apps the panel said the save changes.', 'bad_request');
    if (uses !== users.length) throw new HttpError(409, `${users.length} apps use this part now, not ${uses}. Look again before saving.`, 'conflict');
}

/** A part name made from a stem: lower case letters, digits and dashes, starting with a letter */
export function slug(text: string): string {
    const made = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return /^[a-z]/.test(made) ? made : `p-${made}`.replace(/-+$/, '');
}

/** A name for a copy of a part for one app that no part of the kind has yet */
export async function freeName(services: Services, kind: SharedKind, stem: string): Promise<string> {
    const taken = new Set((await services.parts.list(SHARED_KINDS[kind].part)).map((summary) => summary.name));
    let name = stem;
    for (let count = 2; taken.has(name); count++) name = `${stem}-${count}`;
    return name;
}

/**
 * The app a copy is for, checked: one of the part's users, which the person may edit (their own app, or an org's they
 * manage or edit). 404 when it does not use the part, 403 when they may not change it
 */
export async function copyTarget(context: M2Context, place: PartsPlace, users: readonly PartUser[], appId: unknown): Promise<PartUser> {
    const app = users.find((each) => each.id === appId);
    if (app === undefined) throw new HttpError(404, 'That app does not use this part.', 'not_found');
    if (place.orgId !== 'me') {
        const reached = await context.reach(place.user.id, app.id).catch(() => undefined);
        if (reached === undefined || !['manage', 'edit'].includes(reached.permission)) throw new HttpError(403, 'You may not change that app.', 'forbidden');
    }
    return app;
}

/** The app's `uses` with one part replaced by its copy */
export function relinked(uses: JsonRecord, kind: SharedKind, from: string, to: string): JsonRecord {
    if (kind === 'themes') return { ...uses, themes: (Array.isArray(uses['themes']) ? uses['themes'] : []).map((each) => (each === from ? to : each)) };
    if (kind === 'logic') {
        const logic = isRecord(uses['logic']) ? uses['logic'] : {};
        return { ...uses, logic: Object.fromEntries(Object.entries(logic).map(([name, use]) => [name === from ? to : name, use])) };
    }
    const data = isRecord(uses['data']) ? uses['data'] : {};
    return { ...uses, data: Object.fromEntries(Object.entries(data).map(([binding, use]) => [binding, isRecord(use) && use['dataset'] === from ? { ...use, dataset: to } : use])) };
}

/** Relinks one app from a part to its copy, at the revision the app was read at; answers the app's new revision */
export async function relink(context: M2Context, place: PartsPlace, app: PartUser, kind: SharedKind, from: string, to: string): Promise<number> {
    const written = await call(context, place.services, 'ui_app_configure', { name: app.name, expectedRevision: app.revision, uses: relinked(app.uses, kind, from, to) });
    return typeof written['revision'] === 'number' ? written['revision'] : app.revision + 1;
}

/** The save bar's record (src/magnetic2/board/saveBar.ts) for a part these apps use, hidden when one app or none does or the person may only look */
export function saveRecord(users: readonly PartUser[], canEdit: boolean): JsonRecord {
    const uses = users.length;
    return {
        uses,
        usesOne: uses === 1,
        usesMany: uses !== 1,
        apps: Object.fromEntries(users.map((app, index) => [`a${index}`, { id: app.id, name: app.title }])),
        copyFor: users[0]?.id ?? '',
        noSave: uses < 2 || !canEdit
    };
}

/** The words of a part's name: harbor is Harbor, order-rules Order rules, orderStatus Order status */
export function nameWords(name: string): string {
    const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim().toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
}
