import { createStateUiTools } from '@punyts/stateui-mcp';
import type { UiToolDefinition } from '@punyts/stateui-mcp';
import { contractGaps } from '../../pages/PageSpec.js';
import { m2TestServer } from '../testing.js';
import type { M2TestServer } from '../testing.js';
import { M2_PAGES } from '../urls.js';
import { LOCALE_GROUP } from './index.js';
import { LOCALE_PAGE } from './LocalePage.js';

type Json = Record<string, unknown>;
type Row = Json & { id: string; source: string; value: string; missing: boolean };
type Board = Json & { rows: Row[]; languages: { id: string; percent: number }[]; revisions: { owner: number; apps: Record<string, number> }; panel: Json };

async function tool(tools: readonly UiToolDefinition[], name: string, args: Json): Promise<Json> {
    const outcome = await tools.find((candidate) => candidate.name === name)?.run(args as never);
    if (outcome === undefined || outcome.isError) throw new Error(`${name} failed: ${JSON.stringify(outcome?.body)}`);
    return outcome.body as Json;
}

describe("magnetic2's Locale group", () => {
    let server: M2TestServer;
    let alice: string;
    let bob: string;

    const board = async (cookie: string, query = ''): Promise<{ status: number; body: Board }> => {
        const response = await server.send(`/m2/api/locale/board?org=me${query}`, cookie);
        return { status: response.status, body: (await response.json()) as Board };
    };
    const layerOf = (row: Row): string => Object.entries(row).find(([key, not]) => key.startsWith('layerNot_') && not === false)?.[0].slice('layerNot_'.length) ?? '';

    beforeAll(async () => {
        server = await m2TestServer(['alice', 'bob']);
        [alice, bob] = [await server.signIn('alice'), await server.signIn('bob')];
        const tools = createStateUiTools(await server.magnetic.workspaces.get(await server.idOf(alice)));
        await tool(tools, 'ui_app_create', { name: 'orders', home: { component: 'panel', children: { title: { component: 'text', _text: 'Orders' }, intro: { component: 'text', _text: 'Every order of the week' } } } });
    }, 60_000);

    afterAll(async () => {
        await server.stop();
    });

    it('should define the Locale page as a StateUI document that validates, keeps its contract and is listed for /admin/pages', async () => {
        // Act
        const gaps = await server.check(LOCALE_PAGE.spec);
        const listed = await server.listed();

        // Assert
        expect(gaps).toEqual([]);
        expect(contractGaps(LOCALE_PAGE.spec, LOCALE_PAGE.spec.definition())).toEqual([]);
        expect(listed).toContain(M2_PAGES.locale.name);
        expect(LOCALE_GROUP.pages.map((page) => page.spec.name)).toEqual([M2_PAGES.locale.name]);
    }, 120_000);

    it("should answer every text of the person's apps as the app's, with no languages yet", async () => {
        // Act
        const { status, body } = await board(alice);

        // Assert
        expect(status).toBe(200);
        const orders = body.rows.find((row) => row.source === 'Orders');
        expect(orders).toBeDefined();
        expect(layerOf(orders as Row)).toBe('app');
        expect(body.languages).toEqual([]);
        expect(body.revisions.owner).toBe(0);
        expect(body).toMatchObject({ noAdd: false, noLanguages: true, panel: { none: true } });
    }, 60_000);

    it("should add a language to the owner at the revision read, and refuse a stale one", async () => {
        // Act
        const added = await server.send('/m2/api/locale/owner', alice, 'POST', { org: 'me', change: { op: 'addLanguage', language: 'de' }, revision: 0 });
        const stale = await server.send('/m2/api/locale/owner', alice, 'POST', { org: 'me', change: { op: 'addLanguage', language: 'fr' }, revision: 0 });
        const { body } = await board(alice, '&lang=de&missing=true');

        // Assert
        expect(added.status).toBe(200);
        expect(await added.json()).toEqual({ ownerRevision: 1 });
        expect(stale.status).toBe(409);
        expect(body.languages.map((language) => language.id)).toEqual(['de']);
        expect(body.rows.every((row) => row.missing)).toBe(true);
        expect(body.rows.length).toBeGreaterThan(0);
    }, 60_000);

    it("should save an app's text in its app at the app's revision, and show it in the language picked", async () => {
        // Arrange
        const before = await board(alice, '&lang=de&missing=true');
        const orders = before.body.rows.find((row) => row.source === 'Orders') as Row;

        // Act
        const saved = await server.send('/m2/api/locale/save', alice, 'POST', { org: 'me', id: orders.id, values: { de: 'Bestellungen' }, to: 'here', revisions: before.body.revisions });
        const again = await server.send('/m2/api/locale/save', alice, 'POST', { org: 'me', id: orders.id, values: { de: 'Aufträge' }, to: 'here', revisions: before.body.revisions });
        const after = await board(alice, `&lang=de&sel=text:${orders.id}`);

        // Assert
        expect(saved.status).toBe(200);
        expect(again.status).toBe(409);
        const row = after.body.rows.find((each) => each.source === 'Orders') as Row;
        expect(row.value).toBe('Bestellungen');
        expect(row.missing).toBe(false);
        expect(after.body.panel).toMatchObject({ some: true, source: 'Orders', layerNot_app: false, noSaveHere: false, noShare: true });
    }, 60_000);

    it("should share an app's text with every app: the owner's text, the app's own translation removed", async () => {
        // Arrange
        const before = await board(alice, '&lang=de');
        const orders = before.body.rows.find((row) => row.source === 'Orders') as Row;

        // Act
        const shared = await server.send('/m2/api/locale/save', alice, 'POST', { org: 'me', id: orders.id, values: { de: 'Bestellungen' }, to: 'share', revisions: before.body.revisions });
        const after = await board(alice, '&lang=de&layer=owner');

        // Assert
        expect(shared.status).toBe(200);
        expect(await shared.json()).toMatchObject({ ownerRevision: 2 });
        const row = after.body.rows.find((each) => each.source === 'Orders') as Row;
        expect(layerOf(row)).toBe('owner');
        expect(row.value).toBe('Bestellungen');
        expect(after.body.rows.every((each) => layerOf(each) === 'owner')).toBe(true);
    }, 60_000);

    it('should refuse "Save to N apps" when N is no longer how many apps show the text', async () => {
        // Arrange
        const before = await board(alice, '&lang=de&layer=owner');
        const orders = before.body.rows.find((row) => row.source === 'Orders') as Row;

        // Act
        const stale = await server.send('/m2/api/locale/save', alice, 'POST', { org: 'me', id: orders.id, values: { de: 'Aufträge' }, to: 'all', uses: 7, revisions: before.body.revisions });

        // Assert
        expect(stale.status).toBe(409);
    }, 60_000);

    it('should answer nothing for an org the person is not in, and refuse a change of a locale the person cannot reach', async () => {
        // Act
        const unknown = await server.send('/m2/api/locale/board?org=00000000-0000-4000-8000-000000000000', bob);
        const bad = await server.send('/m2/api/locale/owner', bob, 'POST', { org: 'me', change: { op: 'addLanguage', language: 'not a code' }, revision: 0 });
        const own = await board(bob);

        // Assert
        expect(unknown.status).toBe(404);
        expect(bad.status).toBe(400);
        expect(own.status).toBe(200);
        expect(own.body.rows).toEqual([]);
    }, 60_000);
});
