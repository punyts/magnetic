import { starterId } from '@punyts/stateui-mcp';
import type { Services } from '@punyts/stateui-mcp';
import type { PageAppDocument } from './PageApps.js';

/**
 * The pages of the system seed (docs/design/statenet-seed.md, stage 4): Magnetic's pages as apps of owner 1, built by
 * stateui-mcp's `scripts/buildSystemSeed.mjs` and installed at each start. Each is served as its seed has it, by the
 * starter id of its name; the seed changes only with a new release, so a page's document is read once per server
 */
export class SeedPages {
    private readonly read = new Map<string, Promise<PageAppDocument>>();

    constructor(private readonly workspace: () => Promise<{ readonly services: Services; readonly release: () => void }>) {}

    /** The assembled document and icons of the seeded app `name` (`magnetic-signin`) */
    document(name: string): Promise<PageAppDocument> {
        let read = this.read.get(name);
        if (read === undefined) {
            read = this.load(name);
            read.catch(() => this.read.delete(name));
            this.read.set(name, read);
        }
        return read;
    }

    private async load(name: string): Promise<PageAppDocument> {
        const { services, release } = await this.workspace();
        try {
            const app = await services.instanceViews.find(starterId(`apps/${name}`));
            if (app === undefined) throw new Error(`The system seed has no page ${name}`);
            const message = await services.instanceViews.message(app, 'attach');
            return { document: message.document as Record<string, unknown>, icons: { ...message.icons } };
        } finally {
            release();
        }
    }
}
