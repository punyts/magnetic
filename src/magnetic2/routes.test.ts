import { contractGaps } from '../pages/PageSpec.js';
import { FRAME } from './frame/FramePage.js';
import { M2_PAGE_BY_NAME, M2_SPECS } from './registry.js';
import { m2TestServer } from './testing.js';
import type { M2TestServer } from './testing.js';
import { M2_PAGES } from './urls.js';

describe("magnetic2's frame and routes", () => {
    let server: M2TestServer;
    let alice: string;
    let bob: string;
    let carol: string;

    beforeAll(async () => {
        server = await m2TestServer();
        [alice, bob, carol] = [await server.signIn('alice'), await server.signIn('bob'), await server.signIn('carol')];
    }, 60_000);

    afterAll(async () => {
        await server.stop();
    });

    it('should send a signed-out person to sign in and back, and leave other addresses alone', async () => {
        // Act
        const page = await server.page('/m2/orgs/me?sel=app:a', undefined);
        const other = await server.send('/m2/nothing', undefined);

        // Assert
        expect(page.status).toBe(303);
        expect(page.location).toBe(`/signin?next=${encodeURIComponent('/m2/orgs/me?sel=app:a')}`);
        expect(other.status).toBe(404);
    }, 60_000);

    it("should serve the person's level in the page shell with the frame's data, the place and magnetic2's script", async () => {
        // Act
        const page = await server.page('/m2', alice);

        // Assert
        expect(page.status).toBe(200);
        expect(page.html).toContain('<script type="module" src="/m2/assets/m2.js"></script>');
        expect(page.html).toContain('/assets/host.js');
        expect(page.place).toMatchObject({ key: 'you', page: M2_PAGES.you.name, path: '/m2', orgId: '' });
        expect(page.frame).toMatchObject({ page: M2_PAGES.you.name, person: { name: 'alice' }, atPerson: true, noNewApp: false, noPreview: true, askOff: true, cYouLast: false, cYouLink: true, cOrgLink: true, noScope: true, noScopeYou: false });
        expect(contractGaps(FRAME, JSON.parse(/<script type="application\/json" id="page-app-document">(.*?)<\/script>/s.exec(page.html)?.[1] ?? '{}').document)).toEqual([]);
    }, 60_000);

    it("should link the theme's typefaces and serve them from Magnetic's own origin under a policy that allows them", async () => {
        // Act
        const page = await server.page('/m2', alice);
        const shell = await server.send('/m2', alice);
        const css = await (await server.send('/m2/assets/fonts.css', undefined)).text();
        const font = await server.send('/m2/assets/fonts/inter-latin-400-normal.woff2', undefined);
        const other = await server.send('/m2/assets/fonts/inter-cyrillic-400-normal.woff2', undefined);

        // Assert
        expect(page.html).toContain('<link rel="stylesheet" href="/m2/assets/fonts.css">');
        expect(shell.headers.get('content-security-policy')).toContain("font-src data: 'self'");
        expect(css.match(/@font-face/g)).toHaveLength(5);
        expect(css).toContain("font-family: 'Space Grotesk'; font-style: normal; font-weight: 600;");
        expect(css).not.toMatch(/https?:/);
        expect(font.status).toBe(200);
        expect(font.headers.get('content-type')).toBe('font/woff2');
        expect((await font.arrayBuffer()).byteLength).toBeGreaterThan(10_000);
        expect(other.status).toBe(404);
    }, 60_000);

    it("should show an org's members its board with their role, its admins its admin pages, and no one else", async () => {
        // Arrange
        const aliceId = await server.idOf(alice);
        const bobId = await server.idOf(bob);
        const org = await server.magnetic.orgs.create(aliceId, { name: 'Acme', slug: 'acme-m2' });
        await server.magnetic.database.query("INSERT INTO org_member (org_id, user_id, role) VALUES ($1, $2, 'member')", [org.id, bobId]);

        // Act
        const forAlice = await server.page(`/m2/orgs/${org.id}`, alice);
        const forBob = await server.page(`/m2/orgs/${org.id}`, bob);
        const forCarol = await server.page(`/m2/orgs/${org.id}`, carol);
        const peopleForAlice = await server.page(`/m2/orgs/${org.id}/people`, alice);
        const peopleForBob = await server.page(`/m2/orgs/${org.id}/people`, bob);

        // Assert
        expect(forAlice.status).toBe(200);
        expect(forAlice.frame).toMatchObject({ atPerson: false, names: { org: 'Acme' }, cOrgLast: false, cYouLink: true, scope: 'Acme', open: { id: org.id, name: 'Acme', notAdmin: false, onBoard: true, people: '2', roleNot_owner: false, roleNot_admin: true }, noOpen: false, noOrgs: true });
        expect(forBob.status).toBe(200);
        expect(forBob.frame).toMatchObject({ open: { id: org.id, notAdmin: true, roleNot_member: false } });
        expect(forCarol.status).toBe(404);
        expect(peopleForAlice.status).toBe(200);
        expect(peopleForAlice.place?.page).toBe(M2_PAGES.people.name);
        expect(peopleForBob.status).toBe(404);
    }, 60_000);

    it("should open an app where it is, with the agent box scoped to it, and move an address in the wrong org to the app's", async () => {
        // Arrange
        const made = await fetch(`${server.origin}/new`, { method: 'POST', redirect: 'manual', headers: { Cookie: carol, Origin: server.origin, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'name=Field+notes' });
        const appId = ((await made.json()) as { id: string }).id;
        const aliceId = await server.idOf(alice);
        const org = await server.magnetic.orgs.create(aliceId, { name: 'Elsewhere', slug: 'elsewhere-m2' });

        // Act
        const page = await server.page(`/m2/orgs/me/apps/${appId}?sel=screen:home`, carol);
        const moved = await server.page(`/m2/orgs/${org.id}/apps/${appId}`, carol);
        const forBob = await server.page(`/m2/orgs/me/apps/${appId}`, bob);

        // Assert
        expect(page.status).toBe(200);
        expect(page.place).toMatchObject({ key: 'app', appId, orgId: 'me', query: { sel: 'screen:home' }, permission: 'manage' });
        expect(page.frame).toMatchObject({ appId, scope: 'field-notes', names: { app: 'field-notes' }, cAppLast: false, askOff: false, noPreview: false, noPublish: false, noNewApp: true, noThreadButton: false });
        expect(moved.status).toBe(303);
        expect(moved.location).toBe(`/m2/orgs/me/apps/${appId}`);
        expect(forBob.status).toBe(404);
    }, 60_000);

    it("should answer the client's routing with the place and the frame of an address", async () => {
        // Act
        const answer = await server.send(`/m2/api/route?path=${encodeURIComponent('/m2/orgs/me/new?agent=thread')}`, alice);
        const signedOut = await server.send('/m2/api/route?path=%2Fm2', undefined);
        const missing = await server.send(`/m2/api/route?path=${encodeURIComponent('/m2/orgs/me/apps/nothing-here')}`, alice);

        // Assert
        expect(answer.status).toBe(200);
        const body = (await answer.json()) as { place: Record<string, unknown>; frame: Record<string, unknown> };
        expect(body.place).toMatchObject({ key: 'newApp', path: '/m2/orgs/me/new', query: { agent: 'thread' } });
        expect(body.frame).toMatchObject({ page: M2_PAGES.newApp.name, noThread: false, askOff: false });
        expect(signedOut.status).toBe(401);
        expect(missing.status).toBe(404);
    }, 60_000);

    it('should serve each page to a signed-in person with its locales, contract, table and record, and the script with every page', async () => {
        // Act
        const anonymous = await server.send('/m2/assets/page/m2-org.json', undefined);
        const served = await server.send('/m2/assets/page/m2-org.json', alice);
        const unknown = await server.send('/m2/assets/page/m2-nothing.json', alice);
        const script = await (await server.send('/m2/assets/m2.js', undefined)).text();

        // Assert
        expect(anonymous.status).toBe(401);
        expect(served.status).toBe(200);
        const body = (await served.json()) as { document: { screens: { home: { locales?: Record<string, unknown> } } }; hearing: Record<string, unknown>; data: string };
        expect(Object.keys(body.document.screens.home.locales ?? {}).sort()).toEqual(['de', 'es', 'fr']);
        expect(contractGaps(M2_PAGE_BY_NAME.get('m2-org')?.spec as never, body.document)).toEqual([]);
        expect(body.hearing).toHaveProperty(['tree.select']);
        expect(body.data).toBe('$.data.org');
        expect(unknown.status).toBe(404);
        for (const info of Object.values(M2_PAGES)) expect(script).toContain(`M2.page(${JSON.stringify(info.name)}`);
        expect(script.trimEnd().endsWith('M2.start();')).toBe(true);
    }, 60_000);

    it('should list the frame and every page in /admin/pages', async () => {
        // Act
        const listed = await server.listed();

        // Assert
        for (const spec of M2_SPECS) expect(listed).toContain(spec.name);
    }, 120_000);
});
