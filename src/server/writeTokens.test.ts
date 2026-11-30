import { createDeviceKey, createTokenDevice, TokenRefusedError } from '@punyts/state-sync';
import type { TokenDevice, TokenNodeMessage } from '@punyts/state-sync';
import type { PreviewBrowser, UiPart } from '@punyts/stateui-mcp';
import type { TestDatabase } from '@punyts/statenet-pg/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { magneticTestDatabase } from '../testing/testDb.js';
import { startMagnetic } from './startMagnetic.js';
import type { RunningMagnetic } from './startMagnetic.js';

const silent = { info: () => undefined };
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

async function signIn(origin: string, user: string): Promise<string> {
    const response = await fetch(`${origin}/signin/dev`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ user }).toString(), redirect: 'manual' });
    return (response.headers.get('set-cookie') ?? '').split(';')[0] as string;
}

/**
 * Write tokens at a Magnetic server's statenet node (docs/design/statenet-write-token.md): a signed-in person's device
 * takes the authority of their namespaces over the token socket, orders changes there, and gives them back
 */
describe('write tokens at a Magnetic node', () => {
    let test: TestDatabase;
    let magnetic: RunningMagnetic;
    let alice: { cookie: string; id: string; owner: string };
    let bob: { cookie: string; owner: string };
    const devices: Array<{ device: TokenDevice; ws: WebSocket }> = [];

    beforeAll(async () => {
        test = await magneticTestDatabase();
        magnetic = await startMagnetic({
            database: test.db,
            host: '127.0.0.1',
            port: 0,
            report: silent,
            devUsers: ['alice', 'bob'],
            starter: 'none',
            browser: noBrowser,
            secretKey: 'write-token-test-secret-key-0123456789',
            statenet: { meshPort: 0, heartbeatMs: 150, leaseMs: 1_500 }
        });
        const person = async (name: string) => {
            const cookie = await signIn(magnetic.origin, name);
            const id = ((await magnetic.sessions.find(cookie.split('=')[1] as string)) as { userId: string }).userId;
            await magnetic.owners.ensure(id);
            return { cookie, id, owner: magnetic.owners.of(id) };
        };
        alice = await person('alice');
        bob = await person('bob');
    });

    afterAll(async () => {
        for (const { device, ws } of devices) {
            device.close();
            ws.close();
        }
        await magnetic?.stop();
        await test?.drop();
    });

    /** A new app of alice's with its test run started at the node, and the run's address */
    async function runningApp(name: string): Promise<{ app: UiPart<'apps'>; address: string; authority: Awaited<ReturnType<Awaited<ReturnType<RunningMagnetic['workspaces']['get']>>['instanceViews']['authority']>> }> {
        const services = await magnetic.workspaces.get(alice.id);
        const created = await services.useCases.createPartApp.execute({ name });
        if (created.kind !== 'created') throw new Error(created.kind);
        const app = (await services.parts.findById('apps', created.id)) as UiPart<'apps'>;
        const authority = await services.instanceViews.authority(app);
        return { app, address: `${alice.owner}/instance/${app.id}.test`, authority };
    }

    /** A device signed in with `cookie` as `subject`, over the token socket */
    async function deviceOf(cookie: string, subject: string): Promise<TokenDevice> {
        const ws = new WebSocket(magnetic.writeTokens?.url as string, { headers: { Origin: magnetic.origin, Cookie: cookie } });
        await new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject));
        const device = createTokenDevice({ key: await createDeviceKey(), subject, heartbeatMs: 1_000 });
        ws.on('message', (data) => device.receive(JSON.parse(data.toString()) as TokenNodeMessage));
        device.connect((message) => ws.send(JSON.stringify(message)));
        devices.push({ device, ws });
        return device;
    }

    it('should hand a device two of its person\'s namespaces, take back what it ordered as one batch, and order them again at the node', async () => {
        // Arrange
        const notes = await runningApp('notes');
        const tasks = await runningApp('tasks');
        notes.authority.write({ op: 'set', path: '$.app.before', value: 'at the node' });
        const device = await deviceOf(alice.cookie, alice.owner);

        // Act
        const held = await device.take({ scope: [{ address: notes.address, pattern: '$' }, { address: tasks.address, pattern: '$' }] });
        const whileHeld = notes.authority.held();
        held.order(notes.address, { id: 'phone-1', path: '$.app.fromPhone', op: 'set', value: 'notes' });
        held.order(tasks.address, { id: 'phone-2', path: '$.app.fromPhone', op: 'set', value: 'tasks' });
        const end = await held.return();
        notes.authority.write({ op: 'set', path: '$.app.after', value: 'at the node again' });
        const saved = (
            await test.db.query<{ address: string; revision: number }>('SELECT address, revision FROM namespace_head WHERE address = ANY ($1) ORDER BY address', [[notes.address, tasks.address]])
        ).rows;

        // Assert
        expect(whileHeld).toBe(true);
        expect(end).toEqual({ result: 'returned' });
        expect(notes.authority.get('$.app')).toMatchObject({ before: 'at the node', fromPhone: 'notes', after: 'at the node again' });
        expect(tasks.authority.get('$.app.fromPhone')).toBe('tasks');
        expect(saved.find((row) => row.address === tasks.address)?.revision).toBe(tasks.authority.revision());
        expect(magnetic.writeTokens?.tokens.held()).toEqual([]);
    });

    it('should refuse a take by a person who may not write the namespace', async () => {
        // Arrange
        const notes = await runningApp('diary');
        const device = await deviceOf(bob.cookie, bob.owner);

        // Act
        const taken = device.take({ scope: [{ address: notes.address, pattern: '$' }] });

        // Assert
        await expect(taken).rejects.toBeInstanceOf(TokenRefusedError);
        await expect(taken).rejects.toMatchObject({ code: 'access' });
        expect(notes.authority.held()).toBe(false);
    });

    it('should refuse a token socket without a session, or from another origin', async () => {
        // Arrange
        const status = (headers: Record<string, string>) =>
            new Promise<number | undefined>((resolve) => {
                const ws = new WebSocket(magnetic.writeTokens?.url as string, { headers });
                ws.once('unexpected-response', (_request, response) => resolve(response.statusCode));
                ws.once('open', () => {
                    ws.close();
                    resolve(101);
                });
                ws.once('error', () => resolve(undefined));
            });

        // Act
        const anonymous = await status({ Origin: magnetic.origin });
        const elsewhere = await status({ Origin: 'http://elsewhere.test', Cookie: alice.cookie });

        // Assert
        expect(anonymous).toBe(401);
        expect(elsewhere).toBe(403);
    });

    it("should refuse a device's take when the owner's org keeps devices from taking tokens", async () => {
        // Arrange: an org of alice's whose policy turns device tokens off, and the test run of an app in it (the policy is
        // read before the person's access)
        const org = await magnetic.orgs.create(alice.id, { name: 'No devices', slug: 'no-devices' });
        await magnetic.policies.set(alice.id, org.id, { deviceTokens: false });
        const workspaceId = org.workspaceId;
        await magnetic.owners.ensure(workspaceId);
        const services = await magnetic.workspaces.get(workspaceId);
        const created = await services.useCases.createPartApp.execute({ name: 'ledger' });
        if (created.kind !== 'created') throw new Error(created.kind);
        const app = (await services.parts.findById('apps', created.id)) as UiPart<'apps'>;
        await services.instanceViews.authority(app);
        const address = `${magnetic.owners.of(workspaceId)}/instance/${app.id}.test`;
        const device = await deviceOf(alice.cookie, alice.owner);

        // Act
        const taken = device.take({ scope: [{ address, pattern: '$' }] });

        // Assert
        await expect(taken).rejects.toMatchObject({ code: 'policy' });
    });
});
