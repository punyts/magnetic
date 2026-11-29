import { contractGaps } from '../../pages/PageSpec.js';
import { m2TestServer } from '../testing.js';
import type { M2TestServer } from '../testing.js';
import { M2_PAGES } from '../urls.js';
import { DATA_BOARD } from './DataBoard.js';
import { ORG_GROUP } from './index.js';
import { NEW_APP } from './NewApp.js';
import { ORG_BOARD } from './OrgBoard.js';

type Json = Record<string, unknown>;
type Board = { board: { nodes: Json[]; links: Json[]; list: Json[]; details: Record<string, Json> }; record: Json; links?: Json };

describe("magnetic2's org group", () => {
    let server: M2TestServer;
    let alice: string;
    let bob: string;
    let orgId: string;

    beforeAll(async () => {
        server = await m2TestServer(['alice', 'bob']);
        [alice, bob] = [await server.signIn('alice'), await server.signIn('bob')];
        const org = await server.magnetic.orgs.create(await server.idOf(alice), { name: 'Northwind', slug: 'northwind-m2org' });
        orgId = org.id;
        await server.magnetic.database.query("INSERT INTO org_member (org_id, user_id, role) VALUES ($1, $2, 'member')", [org.id, await server.idOf(bob)]);
    }, 60_000);

    afterAll(async () => {
        await server.stop();
    });

    it('should define each page as a StateUI document that validates, keeps its contract and is listed for /admin/pages', async () => {
        // Arrange
        const pages = [ORG_BOARD, NEW_APP, DATA_BOARD];

        // Act
        const gaps = await Promise.all(pages.map((page) => server.check(page.spec)));
        const listed = await server.listed();

        // Assert
        expect(gaps).toEqual([[], [], []]);
        for (const page of pages) expect(contractGaps(page.spec, page.spec.definition())).toEqual([]);
        expect(listed).toEqual(expect.arrayContaining([M2_PAGES.org.name, M2_PAGES.newApp.name, M2_PAGES.data.name]));
        expect(ORG_GROUP.pages.map((page) => page.spec.name)).toEqual([M2_PAGES.org.name, M2_PAGES.newApp.name, M2_PAGES.people.name, M2_PAGES.plan.name, M2_PAGES.signIn.name]);
    }, 60_000);

    it("should answer the person's own board with the four branches and no org actions", async () => {
        // Act
        const response = await server.send('/m2/api/org/me/board', alice);
        const body = (await response.json()) as Board;

        // Assert
        expect(response.status).toBe(200);
        expect(body.board.nodes.map((node) => node['id'])).toEqual(expect.arrayContaining(['org:root', 'branch:apps', 'branch:parts', 'branch:locale', 'branch:data']));
        expect(body.record).toMatchObject({ roleNot_own: false, noEditDefaults: true, noOrgActions: true });
        expect(body.links).toEqual({});
    }, 60_000);

    it("should answer an org's board for its members, with defaults and actions for its owner, and nothing for others", async () => {
        // Act
        const forAlice = await server.send(`/m2/api/org/${orgId}/board`, alice);
        const forBob = await server.send(`/m2/api/org/${orgId}/board`, bob);
        const unknown = await server.send('/m2/api/org/00000000-0000-4000-8000-000000000000/board', alice);
        const aliceBody = (await forAlice.json()) as Board;
        const bobBody = (await forBob.json()) as Board;

        // Assert
        expect(forAlice.status).toBe(200);
        expect(aliceBody.record).toMatchObject({ orgName: 'Northwind', roleNot_owner: false, editDefaults: true, noOrgActions: false, noMonth: false });
        expect(aliceBody.links).toEqual({ invite: `/m2/orgs/${orgId}/people?panel=invite`, settings: `/settings/orgs/${orgId}` });
        expect(forBob.status).toBe(200);
        expect(bobBody.record).toMatchObject({ roleNot_member: false, noEditDefaults: true, noOrgActions: true, noMonth: true });
        expect(unknown.status).toBe(404);
    }, 60_000);

    it("should make an app from a starter where the address is and show it on the org's board", async () => {
        // Act
        const made = await server.send(`/m2/api/org/${orgId}/apps`, alice, 'POST', { name: 'Field visits', pattern: 'side-navigation' });
        const body = (await made.json()) as Json;
        const board = (await (await server.send(`/m2/api/org/${orgId}/board`, alice)).json()) as Board;
        const refused = await server.send(`/m2/api/org/${orgId}/apps`, bob, 'POST', { name: 'Not mine' });
        const badStarter = await server.send(`/m2/api/org/${orgId}/apps`, alice, 'POST', { name: 'Other', pattern: 'nothing' });

        // Assert
        expect(made.status).toBe(201);
        expect(body['href']).toBe(`/m2/orgs/${orgId}/apps/${String(body['id'])}`);
        expect(board.board.details[`app:${String(body['id'])}`]).toMatchObject({ title: body['name'], href: body['href'] });
        expect(refused.status).toBe(403);
        expect(badStarter.status).toBe(400);
    }, 60_000);

    it('should save the theme for new apps for an admin, and refuse a member and the person’s own space', async () => {
        // Act
        const cleared = await server.send(`/m2/api/org/${orgId}/defaults`, alice, 'POST', { theme: '' });
        const unknownTheme = await server.send(`/m2/api/org/${orgId}/defaults`, alice, 'POST', { theme: 'nothere' });
        const byBob = await server.send(`/m2/api/org/${orgId}/defaults`, bob, 'POST', { theme: '' });
        const own = await server.send('/m2/api/org/me/defaults', alice, 'POST', { theme: '' });

        // Assert
        expect(cleared.status).toBe(200);
        expect(await cleared.json()).toEqual({ theme: '' });
        expect(unknownTheme.status).toBe(400);
        expect(byBob.status).toBe(403);
        expect(own.status).toBe(404);
    }, 60_000);

    it('should answer New app with the dashed new card on Apps and what it uses from the org', async () => {
        // Act
        const forAlice = (await (await server.send(`/m2/api/org/${orgId}/new`, alice)).json()) as Board;
        const forBob = (await (await server.send(`/m2/api/org/${orgId}/new`, bob)).json()) as Board;

        // Assert
        expect(forAlice.board.details['new:app']).toMatchObject({ typeNot_newApp: false });
        expect(forAlice.board.nodes.find((node) => node['id'] === 'new:app')).toMatchObject({ parent: 'branch:apps', kindNot_ghost: false });
        expect(forAlice.record).toMatchObject({ orgName: 'Northwind', builds: true, noBuild: false });
        expect(forBob.record).toMatchObject({ builds: false, noBuild: true });
    }, 60_000);

    it("should answer Data with its models, datasets and connections branches, and a dataset's panel details", async () => {
        // Act
        const response = await server.send(`/m2/api/org/${orgId}/data`, alice);
        const body = (await response.json()) as Board;
        const unknown = await server.send('/m2/api/org/00000000-0000-4000-8000-000000000000/data', alice);

        // Assert
        expect(response.status).toBe(200);
        expect(body.board.nodes.map((node) => node['id'])).toEqual(expect.arrayContaining(['branch:models', 'branch:datasets', 'branch:connections']));
        expect(body.record).toMatchObject({ orgName: 'Northwind', manages: true, connectionsHref: '/settings/connections' });
        for (const detail of Object.values(body.board.details)) expect(Object.keys(detail).some((key) => key.startsWith('kindNot_'))).toBe(true);
        expect(unknown.status).toBe(404);
    }, 60_000);

    it('should serve the three addresses as their pages', async () => {
        // Act
        const board = await server.page(`/m2/orgs/${orgId}`, alice);
        const made = await server.page(`/m2/orgs/${orgId}/new`, alice);
        const data = await server.page(`/m2/orgs/${orgId}/data`, alice);

        // Assert
        expect([board.status, made.status, data.status]).toEqual([200, 200, 200]);
        expect(board.place?.page).toBe(M2_PAGES.org.name);
        expect(made.place?.page).toBe(M2_PAGES.newApp.name);
        expect(data.place?.page).toBe(M2_PAGES.data.name);
    }, 60_000);
});
