import { starterId } from '@punyts/stateui-mcp';
import type { PreviewBrowser } from '@punyts/stateui-mcp';
import type { TestDatabase } from '@punyts/statenet-pg/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EDITOR } from '../editor/EditorApp.js';
import { SYSTEM_USER_ID } from '../inspector/constants.js';
import { contractGaps } from '../pages/PageSpec.js';
import { magneticTestDatabase } from '../testing/testDb.js';
import { startMagnetic } from './startMagnetic.js';
import type { RunningMagnetic } from './startMagnetic.js';

/** No headless browser: these tests never preview */
const noBrowser: PreviewBrowser = {
    open: async () => ({ rendered: false }),
    screenshot: async () => {
        throw new Error('no browser in this test');
    },
    interact: async () => {
        throw new Error('no browser in this test');
    },
    rendered: async () => {
        throw new Error('no browser in this test');
    },
    closePage: async () => undefined,
    close: async () => undefined
};

const TAGLINE = 'Describe an app, and watch it being built.';

describe("A page's contract", () => {
    it('should name each node id and key a copy no longer has', () => {
        // Arrange
        const [kept, ...lost] = EDITOR.required;
        const document = { screens: { home: { root: { component: 'panel', children: { a: { component: 'button', '@id': kept } } } } } };

        // Act
        const gaps = contractGaps({ ...EDITOR, keys: ['a', 'b'] }, document);

        // Assert
        expect(gaps).toEqual([...lost.map((id) => `No part has the id "${id}"`), 'No part is called "b"']);
    });
});

describe("Magnetic's own pages, edited", () => {
    let test: TestDatabase;
    let magnetic: RunningMagnetic;
    let admin: string;
    let bob: string;
    let bobId: string;
    const signIn = async (user: string): Promise<{ cookie: string; id: string }> => {
        const response = await fetch(`${magnetic.origin}/signin/dev`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ user }).toString(), redirect: 'manual' });
        const cookie = (response.headers.get('set-cookie') ?? '').split(';')[0] as string;
        return { cookie, id: (await magnetic.sessions.find(cookie.split('=')[1] as string))?.userId as string };
    };
    const get = (path: string, cookie?: string): Promise<Response> => fetch(`${magnetic.origin}${path}`, { redirect: 'manual', headers: cookie === undefined ? {} : { Cookie: cookie } });
    const post = (path: string, cookie: string): Promise<Response> =>
        fetch(`${magnetic.origin}${path}`, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, Origin: magnetic.origin, 'Content-Type': 'application/x-www-form-urlencoded' }, body: '' });
    /** A node write at the revision the app is at, read as a page reads it (the screens answer it) */
    const write = async (appId: string, cookie: string, operations: unknown[]): Promise<Response> => {
        const read = await get(`/edit/${appId}/screens`, cookie);
        const revision = read.ok ? ((await read.json()) as { revision: number }).revision : 0;
        return fetch(`${magnetic.origin}/edit/${appId}/nodes`, { method: 'POST', headers: { Cookie: cookie, Origin: magnetic.origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ operations, revision }) });
    };
    /** A JSON block a seeded page's HTML carries: its app's document (`page-app-document`) or its data */
    const block = async (path: string, id: string): Promise<Record<string, unknown>> => {
        const html = await (await get(path)).text();
        const json = new RegExp(`<script type="application/json" id="${id}">(.*?)</script>`, 's').exec(html)?.[1];
        return JSON.parse(json as string) as Record<string, unknown>;
    };
    /** A post as a seeded page's request effect makes it: JSON, asking for JSON */
    const effect = (path: string, body: unknown): Promise<Response> =>
        fetch(`${magnetic.origin}${path}`, { method: 'POST', redirect: 'error', headers: { Origin: magnetic.origin, Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

    /** The texts of one of Bob's apps, as its document has them */
    const words = async (appId: string): Promise<string> => {
        const services = await magnetic.workspaces.get(bobId);
        const app = await services.instanceViews.find(appId);
        return app === undefined ? '' : JSON.stringify((await services.instanceViews.message(app, 'attach')).document);
    };

    beforeAll(async () => {
        test = await magneticTestDatabase();
        magnetic = await startMagnetic({ database: test.db, host: '127.0.0.1', port: 0, report: { info: () => undefined }, devUsers: ['alice', 'bob'], starter: 'none', browser: noBrowser, admins: ['ops@example.com'] });
        const alice = await signIn('alice');
        admin = alice.cookie;
        await magnetic.database.query("UPDATE app_user SET email = 'ops@example.com', email_verified = true WHERE id = $1", [alice.id]);
        ({ cookie: bob, id: bobId } = await signIn('bob'));
    }, 60_000);

    afterAll(async () => {
        await magnetic.stop();
        await test.drop();
    });

    it('should list the pages to an admin and to no one else, without the pages of the system seed', async () => {
        // Act
        const list = await get('/admin/pages', admin);
        const refused = await get('/admin/pages', bob);

        // Assert
        expect(list.status).toBe(200);
        const html = await list.text();
        for (const name of ['magnetic-editor']) expect(html).toContain(`data-page="${name}"`);
        for (const name of ['magnetic-home', 'your-apps', 'magnetic-signin', 'magnetic-link']) expect(html).not.toContain(`data-page="${name}"`);
        expect(refused.status).toBe(404);
    });

    it("should serve sign-in as the system seed's page, with its other languages and the server's data", async () => {
        // Act
        const { document } = await block('/signin?next=%2Fnew', 'page-app-document');
        const data = await block('/signin?next=%2Fnew', 'page-app-data');
        const services = await magnetic.workspaces.get(SYSTEM_USER_ID);
        const seeded = await services.instanceViews.find(starterId('apps/magnetic-signin'));

        // Assert
        expect(seeded?.name).toBe('magnetic-signin');
        expect(JSON.stringify(document)).toContain(TAGLINE);
        expect(JSON.stringify(document)).toContain('Entwicklungskonten');
        expect(data['$.data.signin']).toMatchObject({ error: '', next: '/new', peopleKind: 'dev', work: true, people: { u0: { id: 'alice' }, u1: { id: 'bob' } } });
    });

    it("should answer a seeded page's request with the page to go to and the session, and say why it was refused", async () => {
        // Act
        const signedIn = await effect('/signin/dev', { user: 'bob', next: '/new', at: '2026-11-30T00:00:00.000Z' });
        const used = await effect('/signin/link', { token: 'x'.repeat(43), next: '/' });

        // Assert
        expect(signedIn.status).toBe(200);
        expect(await signedIn.json()).toEqual({ next: '/new' });
        expect(signedIn.headers.get('set-cookie')).toMatch(/^[^=]+=[^;]+;/);
        expect(used.status).toBe(400);
        expect(((await used.json()) as { message: string }).message.length).toBeGreaterThan(0);
    });
});
