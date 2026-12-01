import { report } from '@punyts/core';
import type { Services, UiToolDefinition } from '@punyts/stateui-mcp';
import { msSince } from '../server/reporting.js';
import { SYSTEM_USER_ID } from '../inspector/constants.js';
import { run } from '../stateui/run.js';
import type { Stamps } from '../storage/Stamps.js';
import { alone, SYSTEM_APPS_LOCK } from '../storage/exclusive.js';
import type { Exclusive } from '../storage/exclusive.js';
import { makePage, pageStamp } from './PageSpec.js';
import type { PageSpec } from './PageSpec.js';

/** A page app as a page mounts it: its assembled document and icons */
export interface PageAppDocument {
    readonly document: Record<string, unknown>;
    readonly icons: Record<string, string>;
}

/**
 * Magnetic's own version of a page, as its code defines it: an app in the system workspace made with the tools the
 * agent uses, made again when Magnetic ships a new definition. It is served while no admin has published another
 * (`SitePages`), always at `?page=default`, and it is what a page falls back to when a published one does not load
 */
export class PageApps {
    private readonly built = new Map<string, Promise<PageAppDocument & { readonly id: string }>>();

    constructor(
        private readonly workspace: () => Promise<{ readonly services: Services; readonly release: () => void }>,
        private readonly toolsOf: (services: Services) => readonly UiToolDefinition[],
        /** Where the version of each page app made in the system workspace is kept */
        private readonly stamps: Stamps,
        /** Keeps two servers from making the same page app at once */
        private readonly exclusive: Exclusive = alone
    ) {}

    document(spec: PageSpec): Promise<PageAppDocument & { readonly id: string }> {
        let built = this.built.get(spec.name);
        if (built === undefined) {
            built = this.build(spec);
            built.catch(() => this.built.delete(spec.name));
            this.built.set(spec.name, built);
        }
        return built;
    }

    private async build(spec: PageSpec): Promise<PageAppDocument & { readonly id: string }> {
        const { services, release } = await this.workspace();
        try {
            const tools = this.toolsOf(services);
            const stamp = pageStamp(spec);
            const current = async () => ({
                kept: (await this.stamps.get<{ stamp?: string }>(SYSTEM_USER_ID, `page:${spec.name}`))?.stamp,
                listed: (await services.instanceViews.list()).find((app) => app.name === spec.name)
            });
            let { kept, listed } = await current();
            if (listed === undefined || kept !== stamp) {
                // Another server may be making it, or made it a moment ago: wait for it, and look again past this
                // server's index of the parts, which may not have heard of its change yet
                listed = await this.exclusive(SYSTEM_APPS_LOCK, async () => {
                    services.resyncParts();
                    ({ kept, listed } = await current());
                    if (listed !== undefined && kept === stamp) return listed;
                    const started = performance.now();
                    if (listed !== undefined) await run(tools, 'ui_delete', { kind: 'apps', name: spec.name, expectedRevision: listed.revision });
                    await makePage(tools, spec);
                    await this.stamps.set(SYSTEM_USER_ID, `page:${spec.name}`, { stamp });
                    report('magnetic.pages', 'Page version remade', { page: spec.name, replaced: listed !== undefined, ms: msSince(started) });
                    return (await services.instanceViews.list()).find((app) => app.name === spec.name);
                });
            }
            const app = listed === undefined ? undefined : await services.instanceViews.find(listed.id);
            if (app === undefined) throw new Error(`The page app ${spec.name} could not be made`);
            const message = await services.instanceViews.message(app, 'attach');
            return { id: app.id, document: message.document as Record<string, unknown>, icons: { ...message.icons } };
        } finally {
            release();
        }
    }
}
