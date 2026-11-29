import { createStateUiTools } from '@punyts/stateui-mcp';
import type { UiToolDefinition } from '@punyts/stateui-mcp';
import { hearingIds } from '../../http/raised.js';
import { contractGaps } from '../../pages/PageSpec.js';
import { m2TestServer } from '../testing.js';
import type { M2TestServer } from '../testing.js';
import { M2_PAGES } from '../urls.js';
import { APP_GROUP } from './index.js';

type Json = Record<string, unknown>;

async function tool(tools: readonly UiToolDefinition[], name: string, args: Json): Promise<Json> {
    const outcome = await tools.find((candidate) => candidate.name === name)?.run(args as never);
    if (outcome === undefined || outcome.isError) throw new Error(`${name} failed: ${JSON.stringify(outcome?.body)}`);
    return outcome.body as Json;
}

describe("magnetic2's app group", () => {
    let server: M2TestServer;
    let alice: string;
    let bob: string;
    let tools: readonly UiToolDefinition[];
    let appId: string;

    const revision = async (): Promise<number> => ((await tool(tools, 'ui_get', { kind: 'apps', name: 'orders' })) as { revision: number }).revision;
    const get = async (path: string, cookie = alice): Promise<{ status: number; body: Json }> => {
        const response = await server.send(path, cookie);
        return { status: response.status, body: (await response.json()) as Json };
    };
    const post = async (path: string, body: unknown, cookie = alice): Promise<{ status: number; body: Json }> => {
        const response = await server.send(path, cookie, 'POST', body);
        return { status: response.status, body: (await response.json()) as Json };
    };

    beforeAll(async () => {
        server = await m2TestServer(['alice', 'bob']);
        [alice, bob] = [await server.signIn('alice'), await server.signIn('bob')];
        const workspace = await server.magnetic.workspaces.get(await server.idOf(alice));
        tools = createStateUiTools(workspace);
        await tool(tools, 'ui_app_create', { name: 'orders', home: { component: 'panel', children: { title: { component: 'text', _text: 'Orders' } } } });
        await tool(tools, 'ui_screen_create', { app: 'orders', name: 'settings', expectedRevision: await revision(), root: { component: 'panel', children: { heading: { component: 'text', _text: 'Settings' } } } });
        await tool(tools, 'ui_nodes_write', {
            app: 'orders',
            screen: 'home',
            expectedRevision: await revision(),
            operations: [{ op: 'set', path: '$.screens.home.children.go', value: { component: 'button', _title: 'Open settings', on: { press: { command: 'navigate', target: 'settings' } } } }]
        });
        appId = ((await workspace.parts.findByName('apps', 'orders')) as { id: string }).id;
    }, 60_000);

    afterAll(async () => {
        await server.stop();
    });

    it('should define every page of the group as a StateUI document that validates, keeps its contract and is listed for /admin/pages', async () => {
        // Act
        const gaps = await Promise.all(APP_GROUP.pages.map((page) => server.check(page.spec)));
        const listed = await server.listed();

        // Assert
        expect(gaps).toEqual(APP_GROUP.pages.map(() => []));
        for (const page of APP_GROUP.pages) {
            expect(contractGaps(page.spec, page.spec.definition())).toEqual([]);
            expect(page.spec.required).toEqual(hearingIds(page.hearing));
            expect(listed).toContain(page.spec.name);
        }
        expect(APP_GROUP.pages.map((page) => page.spec.name)).toEqual([M2_PAGES.app.name, M2_PAGES.screen.name, M2_PAGES.appSettings.name, M2_PAGES.turn.name]);
    }, 180_000);

    it("should answer the app's board as its frame of screens, the start screen marked, a card to add one, the flow and its locale under it", async () => {
        // Act
        const { status, body } = await get(`/m2/api/app/${appId}/board`);
        const other = await get(`/m2/api/app/${appId}/board`, bob);

        // Assert
        expect(status).toBe(200);
        const board = body['board'] as { nodes: Json[]; list: Json[]; links: Json[] };
        const at = (id: string): Json | undefined => board.nodes.find((node) => node['id'] === id);
        expect(board.nodes.map((node) => node['id'])).toEqual([`app:${appId}`, 'screen:home', 'screen:settings', 'add:screen', 'locale:app']);
        expect(at(`app:${appId}`)).toMatchObject({ lookNot_frame: false, x: 32, y: 32, w: 752, h: 288, screens: '2' });
        expect(at('screen:home')).toMatchObject({ lookNot_start: false, x: 64, y: 96, w: 160, h: 112 });
        expect(at('screen:settings')).toMatchObject({ lookNot_screen: false, x: 288, y: 96 });
        expect(at('add:screen')).toMatchObject({ lookNot_add: false, x: 512 });
        expect(at('locale:app')).toMatchObject({ lookNot_part: false, isLocale: true, x: 32, y: 32 + 288 + 72, w: 176, h: 64 });
        expect(board.links).toEqual(expect.arrayContaining([{ from: 'screen:home', to: 'screen:settings', kind: 'tree' }, { from: 'locale:app', to: `app:${appId}`, kind: 'shared' }]));
        // The phone's list keeps the branches
        expect(board.list.map((node) => node['id'])).toEqual(expect.arrayContaining(['branch:screens', 'branch:parts']));
        expect(board.list.find((node) => node['id'] === 'screen:home')).toMatchObject({ notStart: false, kind: 'plain' });
        expect(body['record']).toMatchObject({ title: 'Orders', screenCount: '2', screensMany: true, notPersonal: false, noEdit: false });
        expect((body['board'] as { details: Record<string, { href: string }> }).details['screen:home']?.href).toBe(`/m2/orgs/me/apps/${appId}/screens/home`);
        expect(other.status).toBe(404);
    }, 60_000);

    it('should answer a screen with its strip, where it goes and the selected node with its fields and the presses it may choose', async () => {
        // Act
        const { status, body } = await get(`/m2/api/app/${appId}/screen?name=home&node=${encodeURIComponent('$.screens.home.children.go')}&device=phone&mode=dark`);

        // Assert
        expect(status).toBe(200);
        const record = body['record'] as Json;
        expect((record['strip'] as Json[]).map((each) => [each['id'], each['selected']])).toEqual([['home', true], ['settings', false]]);
        expect(record['goes']).toEqual([{ id: 'settings', title: 'Settings', note: '' }]);
        expect(record).toMatchObject({ device: 'phone', mode: 'dark', phone: true, desktop: false, noNode: false, label: 'Open settings', press: 'go_settings', pressEditable: true, pressOptions: { none: { _label: '' }, go_settings: { _label: 'Settings' } }, noRemove: false, node: { key: 'go', component: 'Button', pressTarget: 'Settings', pressNot_navigate: false } });
        expect(body['labelProp']).toBe('_title');
        expect((record['nodes'] as Json[]).map((node) => node['label'])).toEqual(['Panel', 'Text: Orders', 'Button: Open settings']);
    }, 60_000);

    it("should save a node's label through the editor's checked write at the screen's revision, and refuse a stale one", async () => {
        // Arrange
        const { body } = await get(`/m2/api/app/${appId}/screen?name=home`);
        const at = body['revision'] as number;
        const operations = [{ op: 'set', path: '$.screens.home.children.go._title', value: 'Settings' }];

        // Act
        const saved = await post(`/edit/${appId}/nodes`, { operations, revision: at });
        const stale = await post(`/edit/${appId}/nodes`, { operations, revision: at });
        const after = await get(`/m2/api/app/${appId}/screen?name=home&node=${encodeURIComponent('$.screens.home.children.go')}`);

        // Assert
        expect(saved.status).toBe(200);
        expect(stale.status).toBe(409);
        expect((after.body['record'] as Json)['label']).toBe('Settings');
    }, 60_000);

    it('should answer the preview of a screen with that screen first', async () => {
        // Act
        const { status, body } = await get(`/m2/api/app/${appId}/preview?screen=settings&mode=dark&lang=en`);
        const missing = await get(`/m2/api/app/${appId}/preview?screen=nowhere`);

        // Assert
        expect(status).toBe(200);
        expect((body['document'] as Json)['start']).toBe('settings');
        expect(missing.status).toBe(404);
    }, 60_000);

    it('should answer the settings and rename the app at its revision, refusing a stale revision and a share by email of a personal app', async () => {
        // Arrange
        const { body } = await get(`/m2/api/app/${appId}/settings`);
        const at = body['revision'] as number;

        // Act
        const renamed = await post(`/m2/api/app/${appId}/rename`, { title: 'Orders desk', revision: at });
        const stale = await post(`/m2/api/app/${appId}/rename`, { title: 'Orders', revision: at });
        const member = await post(`/m2/api/app/${appId}/member`, { email: 'someone@example.com' });
        const after = await get(`/m2/api/app/${appId}/settings`);

        // Assert
        expect(body['record']).toMatchObject({ name: 'Orders', personal: true, noOrgAccess: true, noManage: false, languages: [{ id: 'l_en' }] });
        expect(renamed.status).toBe(200);
        expect(stale.status).toBe(409);
        expect(member.status).toBe(400);
        expect((after.body['record'] as Json)['title']).toBe('Orders desk');
    }, 60_000);

    it("should list a turn's changes as the app's, and undo them through the checked writes", async () => {
        // Arrange
        const begun = await post(`/m2/api/app/${appId}/turn/begin`, {});
        await tool(tools, 'ui_screen_create', { app: 'orders', name: 'reports', expectedRevision: await revision(), root: { component: 'text', _text: 'Reports' } });

        // Act
        const ended = await post(`/m2/api/app/${appId}/turn/end`, { cost: 0.12 });
        const marked = await get(`/m2/api/app/${appId}/board?turn=1`);
        const turnId = (ended.body['record'] as Json)['turnId'] as string;
        const undone = await post(`/m2/api/app/${appId}/turn/undo`, { turn: turnId });
        const again = await post(`/m2/api/app/${appId}/turn/keep`, { turn: turnId });
        const screens = await get(`/m2/api/app/${appId}/screen?name=reports`);

        // Assert
        expect(begun.status).toBe(200);
        expect(ended.body['record']).toMatchObject({ hasTurn: true, changeCount: '1', cost: 0.12, noShared: true, own: [{ id: 'screen:reports', name: 'reports', typeNot_screen: false, changeNot_added: false }] });
        expect(((marked.body['board'] as { nodes: Json[] }).nodes.find((node) => node['id'] === 'screen:reports') as Json)['changed']).toBe(true);
        expect(undone.status).toBe(200);
        expect(undone.body['record']).toMatchObject({ turnClosed: true, stateNot_undone: false });
        expect(again.status).toBe(409);
        expect(screens.status).toBe(404);
    }, 60_000);

    it("should write a node's text in another language at the screen's revision, and refuse a path outside the screen's nodes", async () => {
        // Arrange
        const { body } = await get(`/m2/api/app/${appId}/screen?name=home`);
        const at = body['revision'] as number;

        // Act
        const saved = await post(`/m2/api/app/${appId}/text`, { screen: 'home', path: 'root.children.go._title', language: 'de', text: 'Einstellungen', revision: at });
        const outside = await post(`/m2/api/app/${appId}/text`, { screen: 'home', path: '$.data.secret', language: 'de', text: 'x', revision: saved.body['revision'] });
        const after = await get(`/m2/api/app/${appId}/screen?name=home&node=${encodeURIComponent('$.screens.home.children.go')}`);

        // Assert
        expect(saved.status).toBe(200);
        expect(outside.status).toBe(400);
        expect((after.body['record'] as Json)['texts']).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'de', text: 'Einstellungen' })]));
    }, 60_000);

    it('should refuse to delete the app without its name typed, and delete it with the name', async () => {
        // Arrange
        const at = (await get(`/m2/api/app/${appId}/settings`)).body['revision'] as number;

        // Act
        const unnamed = await post(`/m2/api/app/${appId}/delete`, { confirm: 'something', revision: at });
        const byBob = await post(`/m2/api/app/${appId}/delete`, { confirm: 'Orders desk', revision: at }, bob);
        const deleted = await post(`/m2/api/app/${appId}/delete`, { confirm: 'Orders desk', revision: at });
        const board = await get(`/m2/api/app/${appId}/board`);

        // Assert
        expect(unnamed.status).toBe(400);
        expect(byBob.status).toBe(404);
        expect(deleted.status).toBe(200);
        expect(deleted.body).toEqual({ deleted: true, next: '/m2/orgs/me' });
        expect(board.status).toBe(404);
    }, 60_000);
});
