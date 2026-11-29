import type { PreviewBrowser } from '@punyts/stateui-mcp';
import type { TestDatabase } from '@punyts/stateui-pg/testing';
import type { PageSpec } from '../pages/PageSpec.js';
import { startMagnetic } from '../server/startMagnetic.js';
import type { RunningMagnetic } from '../server/startMagnetic.js';
import { magneticTestDatabase } from '../testing/testDb.js';
import type { M2Where } from './frame/frameData.js';

const silent = { info: () => undefined, warn: () => undefined, error: () => undefined, debug: () => undefined } as never;
const noBrowser = { open: async () => ({ rendered: false }), rendered: async () => [], screenshot: async () => ({}), interact: async () => ({}), closePage: async () => undefined, close: async () => undefined } as unknown as PreviewBrowser;

/** An /m2 page as a test reads it: its status, where it redirects, and the blocks the client reads */
export interface M2Served {
    readonly status: number;
    readonly location: string | null;
    readonly html: string;
    /** The place (`m2-place`), undefined when the page was not served */
    readonly place?: M2Where;
    /** The frame's record (`$.data.frame` of `page-app-data`) */
    readonly frame?: Record<string, unknown>;
}

/** Magnetic on the test database with dev users, for magnetic2's route and page tests */
export interface M2TestServer {
    readonly magnetic: RunningMagnetic;
    readonly origin: string;
    /** Signs a dev user in; answers the session cookie (`name=value`) */
    signIn(user: string): Promise<string>;
    /** The user id of a session cookie */
    idOf(cookie: string): Promise<string>;
    /** A request with the cookie (or none), JSON body, redirects not followed */
    send(path: string, cookie: string | undefined, method?: string, body?: unknown): Promise<Response>;
    /** An /m2 page, with its blocks read */
    page(path: string, cookie: string | undefined): Promise<M2Served>;
    /** What keeps a page from validating (`ui_validate`) or keeping its contract, as its draft is made from the code */
    check(spec: PageSpec): Promise<string[]>;
    /** The names SitePages lists for /admin/pages */
    listed(): Promise<string[]>;
    stop(): Promise<void>;
}

/** A JSON block of a page shell, by its id */
export function blockOf<T>(html: string, id: string): T | undefined {
    const match = new RegExp(`<script type="application/json" id="${id}">(.*?)</script>`, 's').exec(html);
    return match === null ? undefined : (JSON.parse(match[1] as string) as T);
}

/**
 * Starts Magnetic on a fresh test schema (as src/apps/AppsPage.test.ts does) with dev users, no starter apps and no
 * browser. Call it in `beforeAll` (allow a minute) and `stop` in `afterAll`
 */
export async function m2TestServer(devUsers: readonly string[] = ['alice', 'bob', 'carol']): Promise<M2TestServer> {
    const test: TestDatabase = await magneticTestDatabase();
    const magnetic = await startMagnetic({ database: test.db, host: '127.0.0.1', port: 0, report: silent, devUsers: [...devUsers], starter: 'none', browser: noBrowser });
    const origin = magnetic.origin;
    const send = (path: string, cookie: string | undefined, method = 'GET', body?: unknown): Promise<Response> =>
        fetch(`${origin}${path}`, { method, redirect: 'manual', headers: { ...(cookie !== undefined && { Cookie: cookie }), Origin: origin, 'Content-Type': 'application/json' }, ...(body !== undefined && { body: JSON.stringify(body) }) });
    return {
        magnetic,
        origin,
        send,
        async signIn(user) {
            const response = await fetch(`${origin}/signin/dev`, { method: 'POST', redirect: 'manual', headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ user }).toString() });
            return (response.headers.get('set-cookie') ?? '').split(';')[0] as string;
        },
        async idOf(cookie) {
            return (await magnetic.sessions.find(cookie.split('=')[1]))?.userId as string;
        },
        async page(path, cookie) {
            const response = await send(path, cookie);
            const html = await response.text();
            const place = blockOf<M2Where>(html, 'm2-place');
            const frame = blockOf<Record<string, Record<string, unknown>>>(html, 'page-app-data')?.['$.data.frame'];
            return { status: response.status, location: response.headers.get('location'), html, ...(place !== undefined && { place }), ...(frame !== undefined && { frame }) };
        },
        check: (spec) => magnetic.sitePages.check(spec),
        listed: async () => (await magnetic.sitePages.status()).map((page) => page.name),
        async stop() {
            await magnetic.stop();
            await test.drop();
        }
    };
}
