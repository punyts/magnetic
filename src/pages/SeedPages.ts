import { createHash, randomUUID } from 'node:crypto';
import { copyAppParts } from '@punyts/stateui-mcp';
import { starterId } from '@punyts/statenet/stateui';
import type { Services, UiToolDefinition } from '@punyts/stateui-mcp';
import type { CreateUiPartInput, UiPart } from '@punyts/statenet/stateui';
import type { Database } from '@punyts/statenet-pg';
import { run } from '../stateui/run.js';
import type { Stamps } from '@punyts/statenet-pg/edge';
import { alone } from '@punyts/statenet-pg/edge';
import type { Exclusive } from '@punyts/statenet-pg/edge';
import { contractGaps } from './contracts.js';
import type { PageContract } from './contracts.js';
import type { PageSource } from './PersonPages.js';

/** Keeps two servers from making, publishing or resetting a draft of a seeded page at once */
const SEED_PAGES_LOCK = 'seed-pages';

/** A page app as a page mounts it: its assembled document and icons */
export interface PageAppDocument {
    readonly document: Record<string, unknown>;
    readonly icons: Record<string, string>;
}

/** A page of the system seed that admins edit, by its app name */
export interface SeededPage {
    readonly name: string;
    /** What the admin's Pages list calls it */
    readonly title: string;
    /** What its page script needs of it (the editor and its views): an edit that drops part of it is not published */
    readonly contract?: PageContract;
}

/** A page as the admin's Pages list shows it */
export interface PageStatus {
    readonly name: string;
    readonly title: string;
    /** The draft's id, once an admin opened it */
    readonly draftId?: string;
    /** Whether the draft differs from what is served */
    readonly unpublished: boolean;
    readonly published?: { readonly by: string; readonly at: Date };
    /** The seed's page changed since the published edit's draft was copied from it */
    readonly newer: boolean;
}

/** A part as a publish keeps it: what `copyAppParts` needs to make it again */
interface KeptPart {
    readonly id: string;
    readonly kind: UiPart['kind'];
    readonly name: string;
    readonly body: unknown;
}

/** The English of each content text of an assembled document's screens, by `<screen> <path from root>` */
export function englishOf(document: Record<string, unknown>): Record<string, string> {
    const texts: Record<string, string> = {};
    const visit = (value: unknown, at: string): void => {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) return;
        for (const [key, inner] of Object.entries(value)) {
            if (key.startsWith('_') && typeof inner === 'string') texts[`${at}.${key}`] = inner;
            else if (!key.startsWith('<-') && key !== 'on') visit(inner, `${at}.${key}`);
        }
    };
    for (const [screen, body] of Object.entries((document['screens'] as Record<string, { root?: unknown }> | undefined) ?? {})) visit(body.root, `${screen} root`);
    return texts;
}

/** A store of parts in memory, over a publish's parts, which `copyAppParts` reads from or writes to */
function memoryParts(parts: KeptPart[] = []) {
    return {
        parts,
        findById: async <K extends UiPart['kind']>(kind: K, id: string) => parts.find((part) => part.kind === kind && part.id === id) as UiPart<K> | undefined,
        findByName: async <K extends UiPart['kind']>(kind: K, name: string) => parts.find((part) => part.kind === kind && part.name === name) as UiPart<K> | undefined,
        createAll: async (inputs: readonly CreateUiPartInput<UiPart['kind']>[]) => {
            const made = inputs.map((input) => ({ id: input.id ?? randomUUID(), kind: input.kind, name: input.name, body: input.body, revision: 1, createdAt: new Date(), updatedAt: new Date() }));
            // The app comes last from a copy: keep it first, where a person's copy starts from
            for (const part of made) {
                if (part.kind === 'apps') parts.unshift(part as KeptPart);
                else parts.push(part as KeptPart);
            }
            return { kind: 'created' as const, parts: made as unknown as UiPart[] };
        }
    };
}

type Workspace = () => Promise<{ readonly services: Services; readonly release: () => void }>;

/** What is kept of a draft: the hash of the blueprint it was copied from, its revision then, and the English */
interface DraftStamp {
    readonly base: string;
    readonly revision: number;
    readonly english: Record<string, string>;
    readonly publishedRevision?: number;
}

/** An admin's published edit of a seeded page (`magnetic_page`): the whole page, and the parts a person's copy is made from */
interface PublishedEdit {
    readonly stamp: string;
    readonly base: string;
    readonly document: Record<string, unknown>;
    readonly icons: Record<string, string>;
    /** The app (first) and every part it reaches */
    readonly parts: readonly KeptPart[];
    readonly by: string;
    readonly at: Date;
}

/** The hash of a blueprint's document: a seed update that changes the page changes it */
const hashOf = (document: Record<string, unknown>): string => createHash('sha256').update(JSON.stringify(document)).digest('hex').slice(0, 32);

/**
 * The pages of the system seed (docs/design/statenet-seed.md, stage 4): Magnetic's pages as apps of owner 1, built by
 * stateui-mcp's `scripts/buildSystemSeed.mjs` and installed at each start, each the **blueprint** of its page. Admins
 * edit them as before (docs/design/magnetic-editable.md, owner 2026-12-01): Edit copies the blueprint into a draft in
 * the pages workspace, opened in the editor like any app; Publish keeps the draft's page in `magnetic_page`, which the
 * page serves from then on. A seed update does not change a published edit; the Pages list says the seed is newer, and
 * edits are lost when the database is reset (owner, 2026-12-01). `?page=default` serves the blueprint; Reset drops the
 * edit and the draft. A page with a contract (the editor and its views) is published only while the edit keeps it.
 *
 * It is the `PageSource` of the people's own editors: copied from the published edit, else from the seed
 */
export class SeedPages implements PageSource {
    private readonly read = new Map<string, Promise<PageAppDocument & { readonly hash: string }>>();
    private readonly cache = new Map<string, PublishedEdit>();

    constructor(
        /** The system workspace (owner 1), which holds the blueprints */
        private readonly system: Workspace,
        private readonly db: Database,
        /** The id of the pages workspace, where the drafts are */
        readonly workspaceId: string,
        private readonly pagesWorkspace: Workspace,
        private readonly toolsOf: (services: Services) => readonly UiToolDefinition[],
        private readonly stamps: Stamps,
        readonly pages: readonly SeededPage[],
        private readonly exclusive: Exclusive = alone
    ) {}

    /** A seeded page by its app name */
    page(name: string): SeededPage | undefined {
        return this.pages.find((page) => page.name === name);
    }

    /** The blueprint of the seeded app `name` (`magnetic-signin`), as the seed has it; read once per server */
    blueprint(name: string): Promise<PageAppDocument & { readonly hash: string }> {
        let read = this.read.get(name);
        if (read === undefined) {
            read = this.load(name);
            read.catch(() => this.read.delete(name));
            this.read.set(name, read);
        }
        return read;
    }

    /** What a page serves: an admin's published edit, else (and with `blueprint`, `?page=default`) the blueprint */
    async document(name: string, options: { readonly blueprint?: boolean } = {}): Promise<PageAppDocument> {
        const blueprint = await this.blueprint(name);
        const edit = options.blueprint === true ? undefined : await this.published(name);
        if (edit === undefined) return { document: blueprint.document, icons: blueprint.icons };
        return { document: edit.document, icons: edit.icons };
    }

    /** The draft of a page: copied from its blueprint the first time, and again when the seed changed and the draft did not */
    async draft(page: SeededPage): Promise<string> {
        const blueprint = await this.blueprint(page.name);
        return this.inPages(async (services, tools) => {
            const found = await this.findDraft(services, page);
            const kept = await this.stamps.get<DraftStamp>(this.workspaceId, `seed-draft:${page.name}`);
            if (found !== undefined && kept !== undefined && (kept.base === blueprint.hash || kept.revision !== found.revision)) return found.id;
            return this.exclusive(SEED_PAGES_LOCK, async () => {
                services.resyncParts();
                const again = await this.findDraft(services, page);
                if (again !== undefined) await run(tools, 'ui_delete', { kind: 'apps', name: page.name, expectedRevision: again.revision });
                return this.makeDraft(services, page, blueprint);
            });
        });
    }

    /**
     * Publishes a page's draft: refused, with the reasons, when it does not validate. The translations of texts whose English the draft changed are dropped, so other languages show the
     * new English
     */
    async publish(page: SeededPage, userId: string): Promise<{ readonly published: true } | { readonly refused: readonly string[] }> {
        return this.inPages((services, tools) =>
            this.exclusive(SEED_PAGES_LOCK, async () => {
                services.resyncParts();
                const draft = await this.findDraft(services, page);
                const kept = await this.stamps.get<DraftStamp>(this.workspaceId, `seed-draft:${page.name}`);
                if (draft === undefined || kept === undefined) return { refused: ['There is no draft to publish: open it in the editor first'] };
                const validation = await run(tools, 'ui_validate', { app: page.name }).catch((error: unknown) => ({ valid: false, errors: [error instanceof Error ? error.message : String(error)] }));
                if (validation['valid'] === false) return { refused: ((validation['errors'] as unknown[] | undefined) ?? ['It does not validate']).map((error) => (typeof error === 'string' ? error : String((error as { message?: unknown }).message ?? JSON.stringify(error)))) };
                const drafted = await this.assembled(services, draft.id);
                const gaps = page.contract === undefined ? [] : contractGaps(page.contract, drafted.document);
                if (gaps.length > 0) return { refused: gaps };
                const english = englishOf(drafted.document);
                dropChangedTranslations(drafted.document, kept.english, english);
                // The parts, kept to copy each person's own editor from
                const bundle = memoryParts();
                const copied = await copyAppParts(services.parts, bundle, draft.id, { name: page.name, keepId: true, functions: services.functions });
                if (copied.kind !== 'copied') return { refused: [copied.kind === 'failed' ? copied.reason : 'The draft is gone'] };
                if (copied.missingFunctions !== undefined && copied.missingFunctions.length > 0) return { refused: copied.missingFunctions.map((path) => `It names ${path}, a function this server does not run`) };
                await this.db.query(
                    `INSERT INTO magnetic_page (name, stamp, base, document, icons, parts, english, published_by, published_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
                     ON CONFLICT (name) DO UPDATE SET stamp = EXCLUDED.stamp, base = EXCLUDED.base, document = EXCLUDED.document, icons = EXCLUDED.icons, parts = EXCLUDED.parts, english = EXCLUDED.english, published_by = EXCLUDED.published_by, published_at = EXCLUDED.published_at`,
                    [page.name, randomUUID(), kept.base, JSON.stringify(drafted.document), JSON.stringify(drafted.icons), JSON.stringify(bundle.parts), JSON.stringify(english), userId]
                );
                await this.stamps.set(this.workspaceId, `seed-draft:${page.name}`, { ...kept, publishedRevision: draft.revision });
                this.cache.delete(page.name);
                return { published: true as const };
            })
        );
    }

    /** Puts a page back to the seed's: the published edit and the draft go */
    async reset(page: SeededPage): Promise<void> {
        await this.inPages((services, tools) =>
            this.exclusive(SEED_PAGES_LOCK, async () => {
                services.resyncParts();
                await this.db.query('DELETE FROM magnetic_page WHERE name = $1', [page.name]);
                this.cache.delete(page.name);
                const draft = await this.findDraft(services, page);
                if (draft !== undefined) await run(tools, 'ui_delete', { kind: 'apps', name: page.name, expectedRevision: draft.revision });
            })
        );
    }

    /** Every seeded page as the admin's Pages list shows it */
    async status(): Promise<PageStatus[]> {
        const statuses: PageStatus[] = [];
        for (const page of this.pages) {
            const blueprint = await this.blueprint(page.name);
            const published = await this.published(page.name);
            const status = await this.inPages(async (services) => {
                const draft = await this.findDraft(services, page);
                const kept = await this.stamps.get<DraftStamp>(this.workspaceId, `seed-draft:${page.name}`);
                const changed = draft !== undefined && kept !== undefined && kept.revision !== draft.revision;
                return {
                    ...(draft !== undefined && { draftId: draft.id }),
                    unpublished: draft !== undefined && (published === undefined ? changed : kept?.publishedRevision !== draft.revision)
                };
            });
            statuses.push({
                name: page.name,
                title: page.title,
                ...status,
                ...(published !== undefined && { published: { by: published.by, at: published.at } }),
                newer: published !== undefined && published.base !== blueprint.hash
            });
        }
        return statuses;
    }

    /** Changes whenever Magnetic's version of a page does: a publish, or a seed update while none is published */
    async stamp(name: string): Promise<string> {
        return (await this.published(name))?.stamp ?? (await this.blueprint(name)).hash;
    }

    /** Copies Magnetic's version of a page into a workspace (a person's own editor): the published edit, else the seed's */
    async make(name: string, services: Services): Promise<{ id: string; revision: number }> {
        const published = await this.published(name);
        const copy = async (from: Parameters<typeof copyAppParts>[0], id: string): Promise<{ id: string; revision: number }> => {
            const copied = await copyAppParts(from, services.parts, id, { name });
            if (copied.kind !== 'copied') throw new Error(`The page ${name} could not be copied: ${copied.kind === 'failed' ? copied.reason : 'not found'}`);
            return { id: copied.app.id, revision: copied.app.revision };
        };
        let made: { id: string; revision: number };
        if (published !== undefined && published.parts.length > 0) made = await copy(memoryParts([...published.parts]), (published.parts[0] as KeptPart).id);
        else {
            const { services: system, release } = await this.system();
            try {
                made = await copy(system.parts, starterId(`apps/${name}`));
            } finally {
                release();
            }
        }
        services.resyncParts();
        return made;
    }

    private async published(name: string): Promise<PublishedEdit | undefined> {
        const stamp = (await this.db.query<{ stamp: string }>('SELECT stamp FROM magnetic_page WHERE name = $1', [name])).rows[0]?.stamp;
        if (stamp === undefined) {
            this.cache.delete(name);
            return undefined;
        }
        const cached = this.cache.get(name);
        if (cached?.stamp === stamp) return cached;
        const row = (
            await this.db.query<{ stamp: string; base: string; document: Record<string, unknown>; icons: Record<string, string>; parts: KeptPart[]; published_by: string; published_at: Date }>(
                'SELECT stamp, base, document, icons, parts, published_by, published_at FROM magnetic_page WHERE name = $1',
                [name]
            )
        ).rows[0];
        if (row === undefined) return undefined;
        const edit: PublishedEdit = { stamp: row.stamp, base: row.base, document: row.document, icons: row.icons, parts: row.parts, by: row.published_by, at: row.published_at };
        this.cache.set(name, edit);
        return edit;
    }

    private async load(name: string): Promise<PageAppDocument & { readonly hash: string }> {
        const { services, release } = await this.system();
        try {
            const app = await services.instanceViews.find(starterId(`apps/${name}`));
            if (app === undefined) throw new Error(`The system seed has no page ${name}`);
            const message = await services.instanceViews.message(app, 'attach');
            const document = message.document as Record<string, unknown>;
            return { document, icons: { ...message.icons }, hash: hashOf(document) };
        } finally {
            release();
        }
    }

    private async makeDraft(services: Services, page: SeededPage, blueprint: PageAppDocument & { readonly hash: string }): Promise<string> {
        const { services: system, release } = await this.system();
        let made: { readonly id: string; readonly revision: number };
        try {
            const copied = await copyAppParts(system.parts, services.parts, starterId(`apps/${page.name}`), { name: page.name });
            if (copied.kind !== 'copied') throw new Error(`The seeded page ${page.name} could not be copied: ${copied.kind === 'failed' ? copied.reason : 'not found'}`);
            made = { id: copied.app.id, revision: copied.app.revision };
        } finally {
            release();
        }
        services.resyncParts();
        await this.stamps.set(this.workspaceId, `seed-draft:${page.name}`, { base: blueprint.hash, revision: made.revision, english: englishOf(blueprint.document) } satisfies DraftStamp);
        return made.id;
    }

    private async inPages<T>(work: (services: Services, tools: readonly UiToolDefinition[]) => Promise<T>): Promise<T> {
        const { services, release } = await this.pagesWorkspace();
        try {
            return await work(services, this.toolsOf(services));
        } finally {
            release();
        }
    }

    private async findDraft(services: Services, page: SeededPage): Promise<{ readonly id: string; readonly revision: number } | undefined> {
        return (await services.instanceViews.list()).find((app) => app.name === page.name);
    }

    private async assembled(services: Services, id: string): Promise<PageAppDocument> {
        const app = await services.instanceViews.find(id);
        if (app === undefined) throw new Error('The draft is gone');
        const message = await services.instanceViews.message(app, 'attach');
        return { document: message.document as Record<string, unknown>, icons: { ...message.icons } };
    }
}

/** Removes, from each screen's locales, the translation of every text whose English changed from `before` to `now` */
function dropChangedTranslations(edited: Record<string, unknown>, before: Record<string, string>, now: Record<string, string>): void {
    const screens = (edited['screens'] ?? {}) as Record<string, { locales?: Record<string, unknown> }>;
    for (const [key, text] of Object.entries(now)) {
        if (before[key] === undefined || before[key] === text) continue;
        const space = key.indexOf(' ');
        const steps = key.slice(space + 1).split('.').slice(1);
        for (const overlay of Object.values(screens[key.slice(0, space)]?.locales ?? {})) {
            let at: unknown = overlay;
            for (const step of steps.slice(0, -1)) at = typeof at === 'object' && at !== null ? (at as Record<string, unknown>)[step] : undefined;
            if (typeof at === 'object' && at !== null) delete (at as Record<string, unknown>)[steps[steps.length - 1] as string];
        }
    }
}
