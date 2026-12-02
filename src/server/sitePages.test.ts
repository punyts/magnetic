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

    const signIn = async (user: string): Promise<{ cookie: string; id: string }> => {
        const response = await fetch(`${magnetic.origin}/signin/dev`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ user }).toString(), redirect: 'manual' });
        const cookie = (response.headers.get('set-cookie') ?? '').split(';')[0] as string;
        return { cookie, id: (await magnetic.sessions.find(cookie.split('=')[1] as string))?.userId as string };
    };
    const get = (path: string, cookie?: string): Promise<Response> => fetch(`${magnetic.origin}${path}`, { redirect: 'manual', headers: cookie === undefined ? {} : { Cookie: cookie } });
    /** A node write at the revision the app is at, read as a page reads it (the screens answer it) */
    const write = async (appId: string, cookie: string, operations: unknown[]): Promise<Response> => {
        const read = await get(`/edit/${appId}/screens`, cookie);
        const revision = read.ok ? ((await read.json()) as { revision: number }).revision : 0;
        return fetch(`${magnetic.origin}/edit/${appId}/nodes`, { method: 'POST', headers: { Cookie: cookie, Origin: magnetic.origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ operations, revision }) });
    };
    /** A JSON block a seeded page's HTML carries: its app's document (`page-app-document`) or its data */
    const block = async (path: string, id: string, cookie?: string): Promise<Record<string, unknown>> => {
        const html = await (await get(path, cookie)).text();
        const json = new RegExp(`<script type="application/json" id="${id}">(.*?)</script>`, 's').exec(html)?.[1];
        return JSON.parse(json as string) as Record<string, unknown>;
    };
    /** A post as a seeded page's request effect makes it: JSON, asking for JSON */
    const effect = (path: string, body: unknown, cookie?: string): Promise<Response> =>
        fetch(`${magnetic.origin}${path}`, { method: 'POST', redirect: 'error', headers: { Origin: magnetic.origin, Accept: 'application/json', 'Content-Type': 'application/json', ...(cookie !== undefined && { Cookie: cookie }) }, body: JSON.stringify(body) });

    beforeAll(async () => {
        test = await magneticTestDatabase();
        magnetic = await startMagnetic({ database: test.db, host: '127.0.0.1', port: 0, report: { info: () => undefined }, devUsers: ['alice', 'bob'], starter: 'none', browser: noBrowser, admins: ['ops@example.com'] });
        const alice = await signIn('alice');
        admin = alice.cookie;
        await magnetic.database.query("UPDATE app_user SET email = 'ops@example.com', email_verified = true WHERE id = $1", [alice.id]);
        bob = (await signIn('bob')).cookie;
    }, 60_000);

    afterAll(async () => {
        await magnetic.stop();
        await test.drop();
    });

    it('should list the pages to an admin, the pages of the system seed among them, and to no one else', async () => {
        // Act
        const data = await block('/admin/pages', 'page-app-data', admin);
        const refused = await get('/admin/pages', bob);

        // Assert
        expect(data['$.data.admin']).toMatchObject({ section: 'pages' });
        expect(Object.keys(data['$.data.pages'] as object)).toEqual(expect.arrayContaining(['magnetic-signin', 'magnetic-link', 'magnetic-home', 'magnetic-admin', 'magnetic-editor']));
        expect((data['$.data.pages'] as Record<string, { served: string }>)['magnetic-signin']?.served).toBe("Magnetic's own");
        expect(refused.status).toBe(404);
    });

    it('should let an admin edit sign-in, publish it for every visitor over the seed, keep the seed at ?page=default, and put it back', async () => {
        // Arrange: Edit opens a draft copied from the seed's sign-in
        const edit = await effect('/admin/pages/magnetic-signin/edit', { at: '1' }, admin);
        const draft = ((await edit.json()) as { next: string }).next.split('/').pop() as string;
        const PAGE = '$.screens.home.children.page.children';

        // Act
        const written = await write(draft, admin, [{ op: 'set', path: `${PAGE}.tagline._text`, value: 'Apps, built while you watch.' }]);
        const listed = (await block('/admin/pages', 'page-app-data', admin))['$.data.pages'] as Record<string, { notes: string; noDraft: boolean }>;
        const published = await effect('/admin/pages/magnetic-signin/publish', { at: '2' }, admin);
        const served = JSON.stringify(await block('/signin', 'page-app-document'));
        const seed = JSON.stringify(await block('/signin?page=default', 'page-app-document'));
        const stranger = await get(`/edit/${draft}`, bob);

        // Assert
        expect(written.status).toBe(200);
        expect(listed['magnetic-signin']).toMatchObject({ notes: 'The draft has changes not published.', noDraft: false });
        expect(await published.json()).toEqual({ next: '/admin/pages?done=published' });
        expect(served).toContain('Apps, built while you watch.');
        expect(served).not.toContain(TAGLINE);
        expect(served).toContain('Entwicklungskonten');
        expect(seed).toContain(TAGLINE);
        expect(stranger.status).not.toBe(200);

        // Act: Reset puts the seed's page back
        const reset = await effect('/admin/pages/magnetic-signin/reset', { at: '3' }, admin);

        // Assert
        expect(await reset.json()).toEqual({ next: '/admin/pages?done=reset' });
        expect(JSON.stringify(await block('/signin', 'page-app-document'))).toContain(TAGLINE);
    }, 60_000);

    it('should refuse to publish a seeded page an admin never opened, and say why', async () => {
        // Act
        const refused = await effect('/admin/pages/magnetic-link/publish', { at: '4' }, admin);

        // Assert
        expect(refused.status).toBe(400);
        expect(((await refused.json()) as { message: string }).message).toBe('The share link page was not published: There is no draft to publish: open it in the editor first');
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
