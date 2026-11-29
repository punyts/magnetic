import { randomUUID } from 'node:crypto';
import { PEOPLE_PAGE, PLAN_PAGE, SIGN_IN_PAGE } from './admin.js';
import { YOU_PAGE } from './you.js';
import { YOUR_DATA_PAGE } from './yourData.js';
import { m2TestServer } from '../testing.js';
import type { M2TestServer } from '../testing.js';

type Json = Record<string, unknown>;

const PAGES = [YOU_PAGE, YOUR_DATA_PAGE, PEOPLE_PAGE, PLAN_PAGE, SIGN_IN_PAGE];

describe("magnetic2's person pages", () => {
    let server: M2TestServer;
    let alice: string;
    let bob: string;
    let orgId: string;

    beforeAll(async () => {
        server = await m2TestServer(['alice', 'bob']);
        alice = await server.signIn('alice');
        bob = await server.signIn('bob');
        const org = await server.magnetic.orgs.create(await server.idOf(alice), { name: 'Acme', slug: 'acme-person' });
        orgId = org.id;
        await server.magnetic.database.query("INSERT INTO org_member (org_id, user_id, role) VALUES ($1, $2, 'member')", [orgId, await server.idOf(bob)]);
    }, 60_000);

    afterAll(async () => {
        await server.stop();
    });

    const json = async (path: string, cookie: string, method = 'GET', body?: unknown): Promise<{ status: number; body: Json }> => {
        const response = await server.send(path, cookie, method, body);
        return { status: response.status, body: (await response.json()) as Json };
    };

    it.each(PAGES.map((page) => [page.spec.name, page] as const))('should make %s so that it validates, keeps its contract and requires what its script hears', async (_, page) => {
        // Act
        const gaps = await server.check(page.spec);

        // Assert
        expect(gaps).toEqual([]);
        expect(page.script).toContain(`M2.page(${JSON.stringify(page.spec.name)}`);
    }, 120_000);

    it('should list every person page in /admin/pages', async () => {
        // Act
        const listed = await server.listed();

        // Assert
        expect(listed).toEqual(expect.arrayContaining(PAGES.map((page) => page.spec.name)));
    }, 60_000);

    it("should answer You with the person's board and agent use, and their profile when they are selected", async () => {
        // Act
        const board = await json('/m2/api/person/you', alice);
        const profile = await json('/m2/api/person/you?sel=person', alice);
        const org = await json(`/m2/api/person/you?sel=org:${orgId}`, alice);

        // Assert
        expect(board.status).toBe(200);
        expect((board.body['nodes'] as Json[]).map((node) => node['id'])).toEqual(expect.arrayContaining(['person', 'group:orgs', `org:${orgId}`, 'org:me', 'group:data', 'data:all', 'group:signIn']));
        expect(board.body).toMatchObject({ noUse: false, noProfile: true, mode: 'system', language: 'en', barY0: 100, barY13: 100 });
        expect(profile.body).toMatchObject({ noUse: true, noProfile: false, selected: 'person', title: 'alice' });
        expect(org.body).toMatchObject({ noOrg: false, title: 'Acme', orgId, noAdmin: false, roleNot_owner: false });
    }, 60_000);

    it('should show an app shared with the person as waiting until they answer it', async () => {
        // Arrange
        const appId = randomUUID();
        const grant = await server.magnetic.grants.create(await server.idOf(alice), { id: appId, name: 'Field notes' }, 'use');
        await server.magnetic.grants.join(grant.id, await server.idOf(bob));

        // Act
        const before = await json('/m2/api/person/you', bob);
        const panel = await json(`/m2/api/person/you?sel=share:${appId}`, bob);
        const answered = await server.send(`/shares/${appId}/accept`, bob, 'POST', {});
        const after = await json('/m2/api/person/you', bob);

        // Assert
        expect((before.body['nodes'] as Json[]).find((node) => node['id'] === `share:${appId}`)).toMatchObject({ kind: 'waiting', title: 'Field notes', note: 'alice', noLead: false, leadNot_sharedBy: false, leadNot_invitedBy: true });
        expect(panel.body).toMatchObject({ noShare: false, title: 'Field notes', shareBy: 'alice', rightNot_use: false });
        expect(answered.status).toBe(200);
        expect((after.body['nodes'] as Json[]).some((node) => node['id'] === `share:${appId}`)).toBe(false);
    }, 60_000);

    it("should answer Your data with the person's instances, none yet", async () => {
        // Act
        const data = await json('/m2/api/person/data', alice);

        // Assert
        expect(data.status).toBe(200);
        expect(data.body).toMatchObject({ noOverview: false, instanceCount: '0', selected: '' });
        expect((data.body['nodes'] as Json[])[0]).toMatchObject({ id: 'data', title: '', hasTitleCode: true, titleCodeNot_yourData: false, f1: 0, noF1: false });
    }, 60_000);

    it("should refuse to start over in an app the person has no instance of", async () => {
        // Act
        const response = await server.send(`/apps/${randomUUID()}/mine/reset`, alice, 'POST', {});

        // Assert
        expect(response.status).toBe(404);
    }, 60_000);

    it("should answer an org's admin pages to its admins and refuse its members", async () => {
        // Act
        const people = await json(`/m2/api/person/orgs/${orgId}/people?sel=member:${await server.idOf(bob)}`, alice);
        const plan = await json(`/m2/api/person/orgs/${orgId}/plan`, alice);
        const signIn = await json(`/m2/api/person/orgs/${orgId}/sign-in`, alice);
        const forBob = await server.send(`/m2/api/person/orgs/${orgId}/people`, bob);

        // Assert
        expect(people.status).toBe(200);
        expect(people.body).toMatchObject({ title: 'Acme', peopleCount: '2', peopleMany: true, noMember: false, panelTitle: 'bob', memberRole: 'member', inviteRoleIs_builder: true });
        expect((people.body['rows'] as Json[]).map((row) => row['name'])).toEqual(expect.arrayContaining(['alice', 'bob']));
        expect(plan.body).toMatchObject({ title: 'Acme', spentText: '$0', noBudget: true, noLimitPanel: false, budgetBar: 0 });
        expect(signIn.body).toMatchObject({ title: 'Acme', noDomains: true, noAddPanel: false, noOwner: false, samlStateNot_none: false, scimStateNot_disabled: false, noScimOn: false });
        expect(forBob.status).toBe(403);
    }, 60_000);

    it("should set the org's monthly limit through its policy and show it on Plan and billing", async () => {
        // Act
        const set = await server.send(`/orgs/${orgId}/policy`, alice, 'POST', { monthlyBudget: 40 });
        const plan = await json(`/m2/api/person/orgs/${orgId}/plan`, alice);

        // Assert
        expect(set.status).toBe(200);
        expect(plan.body).toMatchObject({ limitText: '$40', leftText: '$40', noBudget: false, budgetValue: 40 });
    }, 60_000);

    it('should turn SCIM on for an owner, answer its token once, and refuse an unknown action', async () => {
        // Arrange
        await server.magnetic.database.query("INSERT INTO org_domain (org_id, domain, txt_token, verified_at) VALUES ($1, 'acme-person.test', 'token', now())", [orgId]);

        // Act
        const on = await json(`/m2/api/person/orgs/${orgId}/scim`, alice, 'POST', { action: 'on' });
        const status = await json(`/m2/api/person/orgs/${orgId}/sign-in`, alice);
        const wrong = await server.send(`/m2/api/person/orgs/${orgId}/scim`, alice, 'POST', { action: 'sideways' });
        const off = await json(`/m2/api/person/orgs/${orgId}/scim`, alice, 'POST', { action: 'off' });

        // Assert
        expect(on.status).toBe(200);
        expect(typeof on.body['token']).toBe('string');
        expect(status.body).toMatchObject({ scimStateNot_enabled: false, noScimChange: false, scimToken: '' });
        expect(wrong.status).toBe(400);
        expect(off.status).toBe(200);
    }, 60_000);
});
