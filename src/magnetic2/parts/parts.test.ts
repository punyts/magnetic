import { createStateUiTools } from '@punyts/stateui-mcp';
import type { UiToolDefinition } from '@punyts/stateui-mcp';
import { readModule } from '@punyts/stateui-app/core';
import type { JsonValue } from '@punyts/stateui-app/core';
import { contractGaps } from '../../pages/PageSpec.js';
import { m2TestServer } from '../testing.js';
import type { M2TestServer } from '../testing.js';
import { M2_PAGES } from '../urls.js';
import { PARTS_GROUP } from './index.js';
import { logicTree, startersIn, stepLabel, transitionFrom, tryTransition } from './logicData.js';
import { contrastWarnings, editOperations, themeOperations, themeWires } from './themeData.js';
import { ruleRows } from './logicBoard.js';
import { themeTokensOf } from '../../inspector/viewInfo.js';

type Json = Record<string, unknown>;

async function tool(tools: readonly UiToolDefinition[], name: string, args: Json): Promise<Json> {
    const outcome = await tools.find((candidate) => candidate.name === name)?.run(args as never);
    if (outcome === undefined || outcome.isError) throw new Error(`${name} failed: ${JSON.stringify(outcome?.body)}`);
    return outcome.body as Json;
}

const MODULE = {
    needs: { order: { model: 'order' } },
    params: {},
    machines: {
        status: {
            state: '$.data.order.status',
            initial: 'new',
            transitions: [
                { from: 'new', when: { path: '$.data.order.paid', is: true }, to: 'paid' },
                { from: 'paid', when: { path: '$.data.order.packing', is: true }, do: [{ command: 'set', target: '$.data.order.packedAt', value: 'now' }], to: 'packed' },
                { from: 'packed', when: { path: '$.data.order.shipped', is: true }, to: 'shipped' },
                { when: { path: '$.data.order.cancelled', is: true }, to: 'cancelled' }
            ]
        }
    },
    rules: { stamp: { when: { path: '$.data.order.note' }, do: [{ command: 'set', target: '$.data.order.noted', value: true }] } }
};

describe('magnetic2 parts: pure pieces', () => {
    it('should write the base and take the token out of mode overlays when a value is for all modes', () => {
        // Arrange
        const body = { tokens: { color: { accent: { base: '#111111' } } }, overlays: { dark: { kind: 'mode', tokens: { color: { accent: { base: '#222222' } } } } } };

        // Act
        const operations = editOperations(body, { token: 'color.accent.base', mode: 'all', value: '#333333' });

        // Assert
        expect(operations).toEqual([
            { op: 'set', path: 'color.accent.base', value: '#333333' },
            { op: 'remove', path: 'color.accent.base', overlay: 'dark' }
        ]);
    });

    it("should keep the other modes' value when one mode gets its own, and let that mode's value win", () => {
        // Arrange
        const body = { tokens: { color: { accent: { base: '#111111' } } } };

        // Act
        const { operations, body: after } = themeOperations(body, [{ token: 'color.accent.base', mode: 'dark', value: '#444444' }]);
        const tokens = themeTokensOf(after).tokens.find((token) => token.path === 'color.accent.base');

        // Assert
        expect(operations[0]).toEqual({ op: 'remove', path: 'color.accent.base' });
        expect(tokens?.values['dark']).toBe('#444444');
        expect(tokens?.values['light']).toBe('#111111');
    });

    it('should warn of text under 4.5 to 1 on its surface in a mode', () => {
        // Arrange
        const tokens = themeTokensOf({ tokens: { color: { text: { base: '#777777' }, surface: { base: '#888888' } } } }).tokens;

        // Act
        const warnings = contrastWarnings(tokens, ['light']);

        // Assert
        expect(warnings.some((warning) => warning.text === 'text.base' && warning.surface === 'surface.base' && Number(warning.ratio) < 4.5)).toBe(true);
    });

    it('should draw a machine as states reached from the initial one with its steps between them, and the rules as cards', () => {
        // Act
        const tree = logicTree('flow', MODULE, 2, 'state:status:paid');
        const ids = tree.nodes.map((node) => node.id);

        // Assert
        expect(ids).toEqual(['module:flow', 'machine:status', 'state:status:new', 'step:status:0', 'state:status:paid', 'step:status:1', 'state:status:packed', 'step:status:2', 'state:status:shipped', 'state:status:cancelled', 'step:status:3', 'rules', 'rule:stamp']);
        expect(tree.nodes.find((node) => node.id === 'step:status:0')?.parent).toBe('state:status:new');
        expect(tree.nodes.find((node) => node.id === 'state:status:paid')).toMatchObject({ parent: 'step:status:0', selected: true, kindNot_state: false });
        expect(tree.nodes.find((node) => node.id === 'step:status:3')).toMatchObject({ parent: 'machine:status', notAny: false });
        expect(tree.links).toEqual(expect.arrayContaining([{ from: 'step:status:3', to: 'state:status:cancelled', kind: 'step' }]));
        expect(stepLabel({ when: { path: '#pack.pressed' } })).toBe('pack');
    });

    it('should keep the parts of a trigger the form does not show when it lays the form over a step', () => {
        // Act
        const step = transitionFrom({ from: 'paid', when: { path: '$.data.order.packing', is: true }, to: 'packed' }, { from: 'paid', to: 'shipped', on: '', onlyWhen: 'true', then: '[]' });

        // Assert
        expect(step).toEqual({ from: 'paid', when: { path: '$.data.order.packing', is: true, if: 'true' }, to: 'shipped' });
    });

    it('should find the nodes of an app that write what a step listens to', () => {
        // Arrange
        const document = { screens: { detail: { title: 'Order detail', root: { component: 'panel', children: { pack: { component: 'button', _title: 'Pack', on: { press: [{ command: 'set', target: '$.data.order.packing', value: true }] } } } } } } };

        // Act
        const found = startersIn(document, '$.data.order.packing');

        // Assert
        expect(found).toEqual([{ screen: 'detail', screenTitle: 'Order detail', node: 'Pack', key: 'pack', component: 'button', path: '$.screens.detail.root.children.pack' }]);
    });

    it('should try a step on a copy of a record and say where the machine went and what it wrote', () => {
        // Arrange
        const module = readModule(MODULE as unknown as JsonValue).module!;

        // Act
        const moved = tryTransition('flow', module, {}, 'status', 1, 'order', 'orders:o1', { title: 'One', status: 'paid' });

        // Assert
        expect(moved).toMatchObject({ outcome: 'moved', record: 'orders:o1', from: 'paid', to: 'packed' });
        expect(moved.writes).toContain('$.data.order.packedAt');
    });

    it('should word a rule whose condition compares a value with a number as over or under that number', () => {
        // Arrange
        const rules = {
            manager: { when: { path: '$.data.order.total', if: 'order.total > 500' }, do: [{ command: 'set', target: '$.data.order.needsManager', value: true }] },
            late: { when: { path: '$.data.order.status', is: 'paid' }, do: [{ command: 'set', target: '$.data.order.late', value: true }] },
            freight: { when: { path: '$.data.order.address' }, do: [] }
        };

        // Act
        const [manager, late, freight] = ruleRows(rules, {});

        // Assert
        expect(manager).toMatchObject({ subject: 'total', is: '500', compareNot_over: false, compareNot_is: true, compareNot_under: true });
        expect(late).toMatchObject({ subject: 'status', is: 'paid', compareNot_is: false, compareNot_over: true });
        expect(freight).toMatchObject({ noIs: true, compareNot_is: true, compareNot_over: true, compareNot_under: true });
    });

    it("should place each app card's line at the middle of its card, 208px apart", () => {
        // Arrange
        const count = 3;

        // Act
        const { wires } = themeWires(count);

        // Assert
        expect(wires.slice(2).map((wire) => (wire['points'] as number[][])[0]?.[1])).toEqual([120, 328, 536]);
    });
});

describe('magnetic2 parts: pages and endpoints', () => {
    let server: M2TestServer;
    let alice: string;
    let bob: string;
    let orgId: string;
    let tools: readonly UiToolDefinition[];
    const ids: Record<string, string> = {};

    beforeAll(async () => {
        server = await m2TestServer(['alice', 'bob']);
        [alice, bob] = [await server.signIn('alice'), await server.signIn('bob')];
        const org = await server.magnetic.orgs.create(await server.idOf(alice), { name: 'Northwind', slug: 'northwind-m2parts' });
        orgId = org.id;
        await server.magnetic.database.query("INSERT INTO org_member (org_id, user_id, role) VALUES ($1, $2, 'member')", [org.id, await server.idOf(bob)]);
        tools = createStateUiTools(await server.magnetic.workspaces.get(org.workspaceId));
        await tool(tools, 'ui_theme_create', { name: 'harbor', preset: 'clean' });
        await tool(tools, 'ui_model_write', { model: 'order', operations: [{ op: 'set', field: 'title', type: 'string' }, { op: 'set', field: 'status', type: 'string' }] });
        await tool(tools, 'ui_data_write', { dataset: 'orders', model: 'order', operations: [{ op: 'set', path: 'o1', value: { title: 'Order 1042', status: 'paid' } }] });
        await tool(tools, 'ui_logic_write', { module: 'flow', needs: MODULE.needs, params: {}, operations: [{ op: 'set', unit: 'machines.status', value: MODULE.machines.status }, { op: 'set', unit: 'rules.stamp', value: MODULE.rules.stamp }] });
        const home = { component: 'panel', children: { pack: { component: 'button', _title: 'Pack', on: { press: [{ command: 'set', target: '$.data.order.packing', value: true }] } } } };
        for (const [name, title] of [['desk', 'Orders desk'], ['field', 'Field log']]) {
            const made = await tool(tools, 'ui_app_create', { name, title, themes: ['harbor'], data: { orders: { dataset: 'orders' }, order: { model: 'order', scope: 'person' } }, logic: { flow: {} }, home });
            ids[name as string] = made['id'] as string;
        }
    }, 120_000);

    afterAll(async () => {
        await server.stop();
    });

    const themeUrl = (): string => `/m2/api/parts/${orgId}/themes/harbor`;
    const logicUrl = (): string => `/m2/api/parts/${orgId}/logic/flow`;

    it('should define the Theme and Logic pages as StateUI documents that validate, keep their contract and are listed', async () => {
        // Arrange
        const pages = PARTS_GROUP.pages.slice(0, 2);

        // Act
        const gaps = await Promise.all(pages.map((page) => server.check(page.spec)));
        const listed = await server.listed();

        // Assert
        expect(gaps).toEqual([[], []]);
        for (const page of pages) expect(contractGaps(page.spec, page.spec.definition())).toEqual([]);
        expect(listed).toEqual(expect.arrayContaining([M2_PAGES.theme.name, M2_PAGES.logic.name]));
        expect(PARTS_GROUP.pages.map((page) => page.spec.name)).toEqual([M2_PAGES.theme.name, M2_PAGES.logic.name, M2_PAGES.data.name]);
    }, 120_000);

    it('should answer the Theme board with the theme, a preview of each app that uses it and the save bar of a shared part', async () => {
        // Act
        const response = await server.send(`${themeUrl()}?show=dark`, bob);
        const body = (await response.json()) as { record: Json & { nodes: Json[]; save: Json } };

        // Assert
        expect(response.status).toBe(200);
        expect(body.record.nodes.map((node) => node['id'])).toEqual(['theme:harbor', `app:${ids['field']}`, `app:${ids['desk']}`]);
        expect(body.record).toMatchObject({ show: 'dark', uses: 2, notShared: false, canEdit: false, noEdit: true, noSingle: true });
        expect(body.record.save).toMatchObject({ uses: 2, noSave: true });
        expect((body.record['colors'] as Json[]).length).toBeGreaterThan(0);
    }, 60_000);

    it('should lay edits over the theme without saving them, refuse a member, refuse a save naming another count of apps, and save for every app', async () => {
        // Arrange
        const before = (await (await server.send(themeUrl(), alice)).json()) as { record: Json };
        const edits = [{ token: 'color.accent.base', mode: 'dark', value: '#4cc2b5' }];

        // Act
        const viewed = (await (await server.send(`${themeUrl()}/view`, alice, 'POST', { show: 'dark', edit: 'dark', edits })).json()) as { record: Json & { colors: Json[] } };
        const member = await server.send(themeUrl(), bob, 'POST', { revision: before.record['revision'], uses: 2, edits });
        const stale = await server.send(themeUrl(), alice, 'POST', { revision: before.record['revision'], uses: 1, edits });
        const saved = await server.send(themeUrl(), alice, 'POST', { revision: before.record['revision'], uses: 2, edits, show: 'dark', edit: 'dark' });
        const savedBody = (await saved.json()) as Json & { record: Json & { colors: Json[] } };

        // Assert
        expect(viewed.record.colors.find((row) => row['id'] === 'color.accent.base')).toMatchObject({ value: '#4cc2b5', set: true });
        expect(viewed.record).toMatchObject({ pending: 1, noPending: false });
        expect(member.status).toBe(403);
        expect(stale.status).toBe(409);
        expect(saved.status).toBe(200);
        expect(savedBody['revision']).toBe((before.record['revision'] as number) + 1);
        expect(savedBody.record.colors.find((row) => row['id'] === 'color.accent.base')).toMatchObject({ value: '#4cc2b5', set: true });
        expect(savedBody.record).toMatchObject({ pending: 0 });
    }, 60_000);

    it('should copy the theme for one app and relink that app alone', async () => {
        // Act
        const response = await server.send(`${themeUrl()}/copy`, alice, 'POST', { app: ids['field'], edits: [{ token: 'color.accent.base', mode: 'all', value: '#17302d' }] });
        const body = (await response.json()) as Json;
        const after = (await (await server.send(themeUrl(), alice)).json()) as { record: Json };
        const copy = (await (await server.send(`/m2/api/parts/${orgId}/themes/${String(body['theme'])}`, alice)).json()) as { record: Json & { colors: Json[] } };

        // Assert
        expect(response.status).toBe(200);
        expect(body['theme']).toBe('harbor-field');
        expect(after.record).toMatchObject({ uses: 1, notShared: true, noSingle: false });
        expect(copy.record).toMatchObject({ uses: 1 });
        expect(copy.record.colors.find((row) => row['id'] === 'color.accent.base')).toMatchObject({ value: '#17302d' });
    }, 60_000);

    it('should answer the Logic board with a selected step, the node that starts it and the records to try it on', async () => {
        // Act
        const response = await server.send(`${logicUrl()}?sel=${encodeURIComponent('step:status:1')}`, alice);
        const body = (await response.json()) as { record: Json & { started: Json[]; tryRecords: Json[]; form: Json } };

        // Assert
        expect(response.status).toBe(200);
        expect(body.record).toMatchObject({ selected: 'step:status:1', selNot_step: false, heading: 'status', uses: 2, noSingle: true, save: { noSave: false } });
        expect(body.record.form).toMatchObject({ from: 'paid', to: 'packed', on: '$.data.order.packing' });
        expect(body.record.started).toEqual(expect.arrayContaining([expect.objectContaining({ app: 'Field log', node: 'Pack', href: `/m2/orgs/${orgId}/apps/${ids['field']}/screens/home` })]));
        expect(body.record.tryRecords).toEqual([{ id: 'orders:o1', name: 'Order 1042 · o1' }]);
    }, 60_000);

    it('should try the step on a copy of the record and leave the record as it was', async () => {
        // Act
        const response = await server.send(`${logicUrl()}/try`, bob, 'POST', { sel: 'step:status:1', record: 'orders:o1' });
        const body = (await response.json()) as { record: Json };
        const services = await server.magnetic.workspaces.get((await server.magnetic.orgs.of(await server.idOf(alice))).find((org) => org.id === orgId)!.workspaceId);
        const records = ((await services.parts.findByName('data', 'orders'))?.body as unknown as Json)['records'] as Json;

        // Assert
        expect(response.status).toBe(200);
        expect(body.record['tried']).toMatchObject({ outcome: 'moved', from: 'paid', to: 'packed', outcomeNot_moved: false });
        expect(records['o1']).toEqual({ title: 'Order 1042', status: 'paid' });
    }, 60_000);

    it('should save a step for every app at the count shown, and copy the module for one app with the edit', async () => {
        // Arrange
        const before = (await (await server.send(`${logicUrl()}?sel=step:status:1`, alice)).json()) as { record: Json };
        const form = { from: 'paid', to: 'packed', on: '$.data.order.packing', onlyWhen: '', then: '[]' };

        // Act
        const stale = await server.send(logicUrl(), alice, 'POST', { revision: before.record['revision'], uses: 3, sel: 'step:status:1', form });
        const saved = await server.send(logicUrl(), alice, 'POST', { revision: before.record['revision'], uses: 2, sel: 'step:status:1', form });
        const savedBody = (await saved.json()) as { record: Json };
        const copied = await server.send(`${logicUrl()}/copy`, alice, 'POST', { app: ids['desk'], sel: 'rule:stamp', code: JSON.stringify({ when: { path: '$.data.order.note' }, do: [{ command: 'set', target: '$.data.order.noted', value: false }] }) });
        const copiedBody = (await copied.json()) as Json;
        const after = (await (await server.send(logicUrl(), alice)).json()) as { record: Json };

        // Assert
        expect(stale.status).toBe(409);
        expect(saved.status).toBe(200);
        expect(savedBody.record).toMatchObject({ revision: (before.record['revision'] as number) + 1, does: [] });
        expect(copied.status).toBe(200);
        expect(copiedBody['module']).toBe('flow-desk');
        expect(after.record).toMatchObject({ uses: 1 });
    }, 60_000);
});
