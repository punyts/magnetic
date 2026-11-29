import { randomUUID } from 'node:crypto';
import { DEFAULT_LEAVES } from '@punyts/stateui-app/core';
import { createStateUiTools } from '@punyts/stateui-mcp';
import { PgStateStore } from '@punyts/stateui-pg';
import type { Database } from '@punyts/stateui-pg';
import type { RunningMagnetic } from '../dist/server/startMagnetic.js';
import { OwnerLocales } from '../dist/magnetic2/locale/ownerLocales.js';

/**
 * The sample content of magnetic2's artboards (docs/design/boards/*.dc.html), loaded into a Magnetic test database so
 * screenshots and e2e specs of /m2 show what the artboards draw: Avery owns Northwind and is an editor in Beta lab;
 * Northwind has Orders desk (5 screens), Field log (3) and Lumen site (2), the theme Harbor that all three use, the
 * logic Order rules and Visit checks, the datasets Orders, Visits and Products with their models, a connection, its
 * languages and texts, and people. Kim Okafor shared Stock count with Avery and Harbor Co invited her.
 *
 * Start Magnetic with `devProfiles: M2_SAMPLE_PROFILES`, `devUsers: M2_SAMPLE_USERS` and agent budgets
 * `M2_SAMPLE_BUDGETS`, then `await seedM2Sample(magnetic, db)` with a connection that may write people's state (the
 * test database's own, not the hosted server role). Sign in as `avery` (POST /signin/dev).
 *
 * Every part name is a slug, as the tools want: an app's words are its title ("Orders desk", name `orders-desk`); a
 * theme, logic module, model or dataset has no title, so the artboards' words for each are in `M2_SAMPLE_WORDS`.
 *
 * Agent use this month (S1, S2, S8, S11 together): Northwind $371 = Avery $212 + Jordan $64 + Kim $58 + Dana $37, by
 * app Orders desk $186, Lumen site $121, Field log $64; Beta lab $41 (Avery, on Lab notes); Avery's own workspace
 * $159. Avery's total is $412 of $500 ($450 allowance and $50 bought on 18 November), spread over the last 14 days as
 * S1's bars draw it.
 */

/** The dev users the sample signs in as, with their names and verified emails */
export const M2_SAMPLE_PROFILES = {
    avery: { name: 'Avery', email: 'avery@northwind.example' },
    jordan: { name: 'Jordan Miles', email: 'jordan@northwind.example' },
    kim: { name: 'Kim Okafor', email: 'kim@northwind.example' },
    dana: { name: 'Dana Reyes', email: 'dana@northwind.example' },
    sam: { name: 'Sam Patel', email: 'sam@northwind.example' },
    rio: { name: 'Rio Banks', email: 'rio@betalab.example' },
    hana: { name: 'Hana Ito', email: 'hana@harbor.example' }
} as const;

export const M2_SAMPLE_USERS = Object.keys(M2_SAMPLE_PROFILES);

/** The agent budgets the artboards show: $450 each, and buying more on */
export const M2_SAMPLE_BUDGETS = { perUserTotal: 450, monthly: 100_000, canBuy: true } as const;

/** Payments through a Stripe that is never called (no checkout is started), so the Buy buttons and S11's amounts show */
export const M2_SAMPLE_PAYMENTS = { stripe: { secretKey: 'sk_test_m2_sample', webhookSecret: 'whsec_m2_sample', api: 'http://127.0.0.1:9' }, topUps: [10, 25, 50] } as const;

/** The artboards' words for parts whose names are slugs */
export const M2_SAMPLE_WORDS: Readonly<Record<string, string>> = {
    'orders-desk': 'Orders desk',
    'field-log': 'Field log',
    'lumen-site': 'Lumen site',
    'lab-notes': 'Lab notes',
    'stock-count': 'Stock count',
    'order-rules': 'Order rules',
    'visit-checks': 'Visit checks',
    'stock-alerts': 'Stock alerts',
    harbor: 'Harbor',
    ledger: 'Ledger',
    order: 'Order',
    customer: 'Customer',
    visit: 'Visit',
    product: 'Product',
    orders: 'Orders',
    visits: 'Visits',
    products: 'Products',
    'shop-orders-api': 'Shop orders API'
};

/** What the sample made: ids for addresses */
export interface M2Sample {
    readonly users: Readonly<Record<keyof typeof M2_SAMPLE_PROFILES, string>>;
    readonly northwind: { readonly id: string; readonly workspaceId: string };
    readonly betaLab: { readonly id: string; readonly workspaceId: string };
    readonly harborCo: { readonly id: string; readonly workspaceId: string };
    readonly inviteId: string;
    /** What waits for Avery (S13): Kim's share she opened and Harbor Co's invite; `setM2SampleWaiting` turns them off and on */
    readonly waiting: { readonly grantId: string; readonly inviteId: string; readonly inviteExpires: Date };
    readonly apps: { readonly ordersDesk: string; readonly fieldLog: string; readonly lumenSite: string; readonly labNotes: string; readonly stockCount: string };
    readonly theme: string;
    readonly logic: string;
    /** Each artboard's /m2 address, with the selection it shows */
    readonly urls: Readonly<Record<string, string>>;
}

type Run = (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

/** The sample made in a server process, so a second call answers it again */
const made = new WeakMap<object, Promise<M2Sample>>();

/** Loads the artboards' sample content; once per server */
export function seedM2Sample(magnetic: RunningMagnetic, db: Database = magnetic.database, now: Date = new Date()): Promise<M2Sample> {
    let sample = made.get(magnetic);
    if (sample === undefined) {
        sample = seed(magnetic, db, now);
        made.set(magnetic, sample);
    }
    return sample;
}

async function seed(magnetic: RunningMagnetic, db: Database, now: Date): Promise<M2Sample> {
    const hours = (count: number): Date => new Date(now.getTime() - count * 3_600_000);
    const days = (count: number): Date => hours(count * 24);

    // People
    const users = {} as Record<keyof typeof M2_SAMPLE_PROFILES, string>;
    for (const [key, profile] of Object.entries(M2_SAMPLE_PROFILES)) {
        const user = await magnetic.accounts.signIn({ provider: 'dev', subject: key }, { name: profile.name, email: profile.email, emailVerified: true });
        users[key as keyof typeof M2_SAMPLE_PROFILES] = user.id;
    }
    await db.query("INSERT INTO identity (provider, subject, user_id) VALUES ('linkedin', $1, $2) ON CONFLICT DO NOTHING", [`li-${users.avery}`, users.avery]);
    await db.query('INSERT INTO user_preference (user_id, prefs, updated_at) VALUES ($1, $2, now()) ON CONFLICT (user_id) DO UPDATE SET prefs = EXCLUDED.prefs', [users.avery, JSON.stringify({ mode: 'dark', language: 'en' })]);
    // Two devices signed in (S1: "LinkedIn · 2 devices"): the sessions the screenshots make come on top of none
    for (const device of ['phone', 'laptop']) await db.query("INSERT INTO session (token_hash, user_id, created_at, expires_at) VALUES ($1, $2, now(), now() + interval '30 days')", [`sample-${device}-${users.avery}`, users.avery]);

    // Orgs: Northwind (Avery owns it with Jordan), Beta lab (Avery an editor), Harbor Co (invites Avery)
    const northwindOrg = await magnetic.orgs.create(users.avery, { name: 'Northwind', slug: `northwind-${users.avery.slice(0, 8)}` });
    const betaOrg = await magnetic.orgs.create(users.rio, { name: 'Beta lab', slug: `beta-lab-${users.avery.slice(0, 8)}` });
    const harborOrg = await magnetic.orgs.create(users.hana, { name: 'Harbor Co', slug: `harbor-co-${users.avery.slice(0, 8)}` });
    const workspaceOf = async (orgId: string): Promise<string> => (await db.query<{ id: string }>('SELECT id::text AS id FROM workspace WHERE org_id = $1', [orgId])).rows[0]?.id as string;
    const northwind = { id: northwindOrg.id, workspaceId: await workspaceOf(northwindOrg.id) };
    const betaLab = { id: betaOrg.id, workspaceId: await workspaceOf(betaOrg.id) };
    const harborCo = { id: harborOrg.id, workspaceId: await workspaceOf(harborOrg.id) };
    const member = (orgId: string, userId: string, role: string, joined: Date) => db.query('INSERT INTO org_member (org_id, user_id, role, joined_at) VALUES ($1, $2, $3, $4) ON CONFLICT (org_id, user_id) DO UPDATE SET role = EXCLUDED.role', [orgId, userId, role, joined]);
    await member(northwind.id, users.jordan, 'owner', days(200));
    await member(northwind.id, users.kim, 'builder', days(120));
    await member(northwind.id, users.dana, 'builder', days(90));
    await member(northwind.id, users.sam, 'member', days(30));
    await member(betaLab.id, users.avery, 'builder', days(60));
    await magnetic.orgs.invite(users.avery, northwind.id, { email: 'lee.tran@northwind.example', role: 'member' });
    const invite = await magnetic.orgs.invite(users.hana, harborCo.id, { email: M2_SAMPLE_PROFILES.avery.email, role: 'builder' });
    await magnetic.policies.set(users.avery, northwind.id, { monthlyBudget: 500 });
    await magnetic.domains.add(users.avery, northwind.id, 'northwind.example');
    await magnetic.domains.add(users.avery, northwind.id, 'nw-shop.example');
    await db.query("UPDATE org_domain SET verified_at = $2 WHERE org_id = $1 AND domain = 'northwind.example'", [northwind.id, days(40)]);

    // Northwind's parts, made with the agent's own tools as Avery would
    const run = toolsOf(createStateUiTools(await magnetic.workspaces.get(northwind.workspaceId)));
    const theme = await harbor(run);
    await models(run);
    await datasets(run);
    const logic = await orderRules(run);
    await visitChecks(run);
    await run('ui_logic_write', { module: 'stock-alerts', needs: { products: { model: 'product' } }, params: {}, operations: [{ op: 'set', unit: 'rules.low', value: { when: { path: '$.data.products.{id}.stock', is: 0 }, do: [{ command: 'set', target: '$.data.products.{id}.low', value: true }] } }] });
    await run('ui_theme_create', { name: 'ledger', preset: 'professional' });
    // Harbor is Northwind's theme for new apps (S2's defaults, S14's uses)
    await magnetic.policies.set(users.avery, northwind.id, { newAppTheme: theme });
    const ordersDesk = await ordersDeskApp(run, theme, logic);
    const fieldLog = await simpleApp(run, 'field-log', 'Field log', theme, { visits: { dataset: 'visits' }, visit: { model: 'visit', scope: 'person' }, orders: { dataset: 'orders' } }, { 'visit-checks': {} }, [
        ['home', 'Visits'],
        ['visit', 'Visit'],
        ['notes', 'Notes']
    ]);
    // S7's row of Field log: the visit's notes heading, in German only
    const fieldLogAt = async () => (await run('ui_get', { kind: 'apps', name: 'field-log', depth: 0 }))['revision'];
    await run('ui_nodes_write', { app: 'field-log', screen: 'visit', expectedRevision: await fieldLogAt(), operations: [{ op: 'set', path: 'root.children.notesHeading', value: { component: 'text', textRole: 'heading', element: 'h3', _text: 'Visit notes' } }] });
    await run('ui_locale_write', { app: 'field-log', screen: 'visit', language: 'de', expectedRevision: await fieldLogAt(), operations: [{ op: 'set', path: 'root.children.notesHeading._text', value: 'Besuchsnotizen' }] });
    const lumenSite = await simpleApp(run, 'lumen-site', 'Lumen site', theme, { products: { dataset: 'products' } }, {}, [
        ['home', 'Lumen'],
        ['shop', 'Shop']
    ]);
    for (const appId of [ordersDesk, fieldLog, lumenSite]) await magnetic.access.recordCreated(users.avery, northwind.workspaceId, appId);
    await magnetic.access.set(users.avery, northwind.workspaceId, ordersDesk, { kind: 'user', id: users.kim }, 'edit');
    await magnetic.access.set(users.avery, northwind.workspaceId, fieldLog, { kind: 'user', id: users.kim }, 'edit');
    await magnetic.access.set(users.avery, northwind.workspaceId, lumenSite, { kind: 'user', id: users.dana }, 'edit');
    await magnetic.access.set(users.avery, northwind.workspaceId, ordersDesk, { kind: 'user', id: users.sam }, 'use');
    // When each was last edited (S2: 2h ago, yesterday)
    const edited = async (appId: string, at: Date) => db.transaction(async (tx) => tx.query('UPDATE part SET updated_at = $2 WHERE id::text = $1', [appId, at]), { workspaceIds: [northwind.workspaceId] });
    await edited(lumenSite, days(3));
    await edited(fieldLog, days(1));
    await edited(ordersDesk, hours(2));
    await ownerLocale(magnetic, northwind.workspaceId, users.avery);
    await magnetic.connections.create(northwind.workspaceId, users.avery, { name: 'shop-orders-api', baseUrl: 'https://shop.northwind.example/api', auth: { kind: 'none' } });

    // Beta lab's app, and Kim's own Stock count shared with Avery
    const labRun = toolsOf(createStateUiTools(await magnetic.workspaces.get(betaLab.workspaceId)));
    const labNotes = await simpleApp(labRun, 'lab-notes', 'Lab notes', undefined, {}, {}, [['home', 'Lab notes']]);
    await magnetic.access.recordCreated(users.rio, betaLab.workspaceId, labNotes);
    // Avery edits it, so Beta lab shows one app (S1)
    await magnetic.access.set(users.rio, betaLab.workspaceId, labNotes, { kind: 'user', id: users.avery }, 'edit');
    const kimRun = toolsOf(createStateUiTools(await magnetic.workspaces.get(users.kim)));
    const stockCount = await simpleApp(kimRun, 'stock-count', 'Stock count', undefined, {}, {}, [['home', 'Stock count']]);
    const grant = await magnetic.grants.create(users.kim, { id: stockCount, name: 'stock-count' }, 'use', users.kim);
    await magnetic.grants.join(grant.id, users.avery);
    await db.query('UPDATE permission SET created_at = $2 WHERE id::text = $1', [grant.id, days(1)]).catch(() => undefined);

    // Avery's instances of Northwind's apps (S10: three) and her persona records
    await instance(db, users.avery, northwind.workspaceId, ordersDesk, { route: { screen: 'order-detail', params: { order: '#1042' } }, filters: { status: 'open' }, drafts: { d1: { kind: 'order' } }, language: 'de', mode: 'dark', data: { clerk: { me: { name: 'Avery', role: 'Clerk' } } } }, hours(1));
    await instance(db, users.avery, northwind.workspaceId, fieldLog, { route: { screen: 'home' }, data: { clerk: { me: { name: 'Avery', role: 'Clerk' } } } }, days(7));
    await instance(db, users.avery, northwind.workspaceId, lumenSite, {}, days(10));

    // Agent use this month and the $50 Avery bought
    await spend(db, now, users, { northwind: northwind.workspaceId, betaLab: betaLab.workspaceId }, { ordersDesk, fieldLog, lumenSite, labNotes });
    await db.query("INSERT INTO agent_credit (id, user_id, kind, dollars, provider, provider_ref, at) VALUES ($1, $2, 'payment', 50, 'stripe', $3, $4)", [randomUUID(), users.avery, `cs_sample_${users.avery}`, dayOfMonth(now, 18)]);

    const org = `/m2/orgs/${northwind.id}`;
    const app = `${org}/apps/${ordersDesk}`;
    const urls: Record<string, string> = {
        S1: '/m2',
        S2: `${org}?sel=org`,
        S3: `${app}?sel=app`,
        S4: `${app}/screens/home?node=stats.open`,
        S5: `${org}/themes/${theme}`,
        S6: `${org}/logic/${logic}?sel=step:orderStatus:1`,
        S7: `${org}/locale?sel=text:No%20orders%20yet`,
        S8: `${org}/people`,
        S9: `${org}/data?sel=dataset:orders`,
        S10: `/m2/data?sel=instance:${ordersDesk}`,
        S11: `${org}/plan?panel=buy`,
        S12: `${org}/sign-in?panel=saml`,
        S13: `/m2?sel=share:${stockCount}`,
        S14: `${org}/new`,
        S15: `${app}/turn?agent=thread`,
        S16: `${app}/settings?panel=share`,
        Phone: `${org}`,
        Phone2: `${app}/screens/home?node=stats.open`
    };
    const inviteExpires = (await db.query<{ expires_at: Date }>('SELECT expires_at FROM org_invite WHERE id::text = $1', [invite.id])).rows[0]?.expires_at ?? days(-7);
    return { users, northwind, betaLab, harborCo, inviteId: invite.id, waiting: { grantId: grant.id, inviteId: invite.id, inviteExpires }, apps: { ordersDesk, fieldLog, lumenSite, labNotes, stockCount }, theme, logic, urls };
}

/**
 * Turns what waits for Avery on or off: Kim's share she opened (its `opened` permission revoked or not) and Harbor Co's
 * invite (expired or not). S13 shows them; S1 and the other screens show Avery with nothing waiting
 */
export async function setM2SampleWaiting(db: Database, sample: M2Sample, on: boolean): Promise<void> {
    await db.query(`UPDATE permission SET revoked_at = ${on ? 'NULL' : 'now()'} WHERE parent::text = $1 AND kind = 'opened'`, [sample.waiting.grantId]);
    await db.query('UPDATE org_invite SET expires_at = $2 WHERE id::text = $1', [sample.waiting.inviteId, on ? sample.waiting.inviteExpires : new Date(Date.now() - 86_400_000)]);
}

/** Runs a workspace's tools: answers a tool's body, or throws its error */
function toolsOf(tools: ReturnType<typeof createStateUiTools>): Run {
    return async (name, args) => {
        const tool = tools.find((candidate) => candidate.name === name);
        if (tool === undefined) throw new Error(`No tool ${name}`);
        const outcome = await tool.run(args as never);
        if (outcome.isError) throw new Error(`${name}: ${JSON.stringify(outcome.body)}`);
        return outcome.body as Record<string, unknown>;
    };
}

/** Harbor (S5): base #1d4e89, accent #4cc2b5, notice #f2c14e, surface #f4f1ea, text #1b2733; Space Grotesk and Inter; corners 10 */
async function harbor(run: Run): Promise<string> {
    const name = 'harbor';
    await run('ui_theme_create', { name, preset: 'clean' });
    const read = await run('ui_get', { kind: 'themes', name });
    const light: Record<string, string> = {
        'color.neutral.base': '#1d4e89',
        'color.accent.base': '#4cc2b5',
        'color.warning.base': '#f2c14e',
        'color.surface.base': '#f4f1ea',
        'color.surface.raised': '#ffffff',
        'color.text.base': '#1b2733',
        'color.text.muted': '#5b6673',
        'color.border.base': '#e3ded2',
        'color.border.strong': '#c9d3df',
        'density.factor': '1',
        'text.heading.family': "'Space Grotesk', sans-serif",
        'text.title.family': "'Space Grotesk', sans-serif",
        'text.body.family': 'Inter, sans-serif',
        'radius.md': '10px'
    };
    // S5's dark preview (Lumen site): surface, header, cards, their edges and the third bar
    const dark: Record<string, string> = { 'color.neutral.base': '#0a1828', 'color.surface.base': '#0f2238', 'color.surface.raised': '#183453', 'color.border.base': '#24486e', 'color.border.strong': '#4a6a8e', 'color.text.base': '#eef2f6', 'color.accent.base': '#4cc2b5' };
    const operations = [
        ...Object.entries(light).map(([path, value]) => ({ op: 'set', path, value })),
        // The preset's own light mode sets accent, surface and text, and a mode's own value wins over the base
        ...Object.entries(light).filter(([path]) => /^color\.(accent|surface|text)\./.test(path)).map(([path, value]) => ({ op: 'set', path, value, overlay: 'light' })),
        ...Object.entries(dark).map(([path, value]) => ({ op: 'set', path, value, overlay: 'dark' }))
    ];
    await writeTheme(run, name, read['revision'], operations);
    return name;
}

/** Writes theme tokens, leaving out those the preset does not name */
async function writeTheme(run: Run, theme: string, revision: unknown, operations: Array<Record<string, unknown>>): Promise<void> {
    const known = new Set(DEFAULT_LEAVES.map((leaf: { path: string }) => leaf.path));
    const kept = operations.filter((operation) => operation['path'] === undefined || known.has(operation['path'] as string));
    await run('ui_theme_write', { theme, ...(typeof revision === 'number' && { expectedRevision: revision }), operations: kept });
}

/** The models (S9): Order 9 fields, Customer 6, Visit 7, Product 5 */
async function models(run: Run): Promise<void> {
    const shape = (fields: Array<[string, string, boolean?]>) => fields.map(([field, type, required]) => ({ op: 'set', field, type, ...(required === true && { required: true }) }));
    await run('ui_model_write', { model: 'customer', operations: shape([['name', 'string', true], ['email', 'string'], ['phone', 'string'], ['address', 'string'], ['region', 'string'], ['since', 'string']]) });
    await run('ui_model_write', {
        model: 'order',
        operations: shape([['number', 'string', true], ['customer', 'string'], ['status', 'string'], ['total', 'number'], ['items', 'array'], ['address', 'string'], ['paidAt', 'string'], ['packedAt', 'string'], ['held', 'boolean']])
    });
    await run('ui_model_write', { model: 'visit', operations: shape([['place', 'string', true], ['customer', 'string'], ['date', 'string'], ['by', 'string'], ['notes', 'string'], ['photos', 'array'], ['checked', 'boolean']]) });
    await run('ui_model_write', { model: 'product', operations: shape([['name', 'string', true], ['price', 'number'], ['stock', 'integer'], ['weight', 'number'], ['image', 'url']]) });
}

const CUSTOMERS = ['Harbor Café', 'Kim Okafor', 'Lighthouse B&B', 'Dana Reyes', 'North Pier Ltd', 'Saltwater Deli', 'Quay Books', 'Tidewater Inn'];
const STATUSES = ['paid', 'packed', 'late', 'shipped'];

/** The datasets (S9): Orders 1,204 records, Visits 318, Products 96; the latest orders are S4's */
async function datasets(run: Run): Promise<void> {
    const write = async (dataset: string, model: string, records: Array<[string, Record<string, unknown>]>) => {
        for (let start = 0; start < records.length; start += 50)
            await run('ui_data_write', { dataset, model, operations: records.slice(start, start + 50).map(([path, value]) => ({ op: 'set', path, value })) });
    };
    const latest: Array<[string, string]> = [
        ['Harbor Café', 'paid'],
        ['Kim Okafor', 'packed'],
        ['Lighthouse B&B', 'late'],
        ['Dana Reyes', 'shipped'],
        ['North Pier Ltd', 'paid']
    ];
    const orders: Array<[string, Record<string, unknown>]> = [];
    for (let index = 0; index < 1204; index++) {
        const number = 1042 - 1203 + index;
        const pinned = latest[1042 - number];
        const customer = pinned?.[0] ?? (CUSTOMERS[index % CUSTOMERS.length] as string);
        const status = pinned?.[1] ?? (index >= 1204 - 42 ? 'paid' : (STATUSES[index % 4] as string));
        orders.push([`o${String(number).padStart(4, '0')}`, { number: `#${String(number).padStart(4, '0')}`, customer, status, total: 40 + ((index * 37) % 900), items: [], address: '', paidAt: '', packedAt: '', held: false }]);
    }
    orders.reverse();
    await write('orders', 'order', orders);
    await write('visits', 'visit', Array.from({ length: 318 }, (_, index) => [`v${index + 1}`, { place: CUSTOMERS[index % CUSTOMERS.length], customer: '', date: '', by: '', notes: '', photos: [], checked: index % 3 === 0 }]));
    await write('products', 'product', Array.from({ length: 96 }, (_, index) => [`p${index + 1}`, { name: `Lumen ${index + 1}`, price: 20 + index, stock: index % 7, weight: 1, image: '' }]));
}

/** Order rules (S6): the machine Order status (New, Paid, Packed, Shipped, Cancelled), four rules and the Shipping rates table */
async function orderRules(run: Run): Promise<string> {
    const module = 'order-rules';
    const on = (name: string) => ({ path: `$.data.order.${name}`, is: true });
    const machine = {
        state: '$.data.order.status',
        initial: 'new',
        transitions: [
            { from: 'new', when: on('pay'), to: 'paid' },
            { from: 'paid', when: { ...on('pack'), if: 'order.items.length > 0 && !order.held' }, do: [{ command: 'set', target: '$.data.order.packedAt', value: 'now' }], to: 'packed' },
            { from: 'packed', when: on('ship'), to: 'shipped' },
            { from: 'new', when: on('cancel'), to: 'cancelled' },
            { from: 'paid', when: on('cancel'), to: 'cancelled' }
        ]
    };
    const rules: Record<string, unknown> = {
        late: { when: { path: '$.data.order.status', is: 'paid' }, do: [{ command: 'set', target: '$.data.order.late', value: true }] },
        manager: { when: { path: '$.data.order.total', if: 'order.total > 500' }, do: [{ command: 'set', target: '$.data.order.needsManager', value: true }] },
        freight: { when: { path: '$.data.order.address' }, do: [{ command: 'set', target: '$.data.order.rate', value: 'freight' }] }
    };
    const table = {
        inputs: { region: { path: '$.data.order.region', values: ['north', 'south', '*'] }, weight: { path: '$.data.order.weight', breaks: [5, 20] } },
        outputs: { price: '$.data.order.shipping' },
        rows: [
            { region: 'north', price: 6 },
            { region: 'south', price: 9 },
            { region: '*', price: 14 }
        ]
    };
    await run('ui_logic_write', {
        module,
        needs: { order: { model: 'order' } },
        params: {},
        operations: [
            { op: 'set', unit: 'machines.orderStatus', value: machine },
            ...Object.entries(rules).map(([name, value]) => ({ op: 'set', unit: `rules.${name}`, value })),
            { op: 'set', unit: 'tables.shippingRates', value: table }
        ]
    });
    return module;
}

/** Visit checks: two rules */
async function visitChecks(run: Run): Promise<void> {
    await run('ui_logic_write', {
        module: 'visit-checks',
        needs: { visit: { model: 'visit' } },
        params: {},
        operations: [
            { op: 'set', unit: 'rules.photo', value: { when: { path: '$.data.visit.photos' }, do: [{ command: 'set', target: '$.data.visit.checked', value: true }] } },
            { op: 'set', unit: 'rules.notes', value: { when: { path: '$.data.visit.notes' }, do: [{ command: 'set', target: '$.data.visit.checked', value: true }] } }
        ]
    });
}

/** The header every Orders desk screen places: the app's name and its menu */
const menu = (current: string) => ({ component: 'nav', orientation: 'horizontal', active: current, children: { home: { component: 'menuItem', _label: 'Home', screen: 'home' }, orders: { component: 'menuItem', _label: 'Orders', screen: 'orders' }, reports: { component: 'menuItem', _label: 'Reports', screen: 'reports' } } });
/** A screen's header; its menu is written once every screen it names exists */
const header = (_current: string) => ({
    component: 'panel',
    padding: 'sm',
    layout: { type: 'row', gap: 'lg', align: 'center' },
    children: {
        name: { component: 'text', textRole: 'heading', element: 'h1', _text: 'Orders desk' }
    }
});

/** Orders desk (S3, S4): Home, Orders, Order detail, Settings and Reports, on Harbor with Order rules and Orders */
async function ordersDeskApp(run: Run, theme: string, logic: string): Promise<string> {
    const stat = (label: string, value: string) => ({ component: 'stat', _label: label, value });
    const row = (number: string, customer: string, status: string) => ({ component: 'panel', layout: { type: 'row', gap: 'md', align: 'center' }, children: { number: { component: 'text', _text: number }, customer: { component: 'text', _text: customer, placement: { grow: 1 } }, status: { component: 'badge', _text: status } } });
    const home = {
        component: 'panel',
        layout: { type: 'column', gap: 'md' },
        children: {
            header: header('home'),
            top: { component: 'panel', layout: { type: 'row', gap: 'md', align: 'center' }, children: { greeting: { component: 'text', textRole: 'heading', element: 'h2', _text: 'Good morning', placement: { grow: 1 } }, newOrder: { component: 'button', _title: 'New order' } } },
            stats: { component: 'panel', layout: { type: 'row', gap: 'md' }, children: { open: stat('Open orders', '42'), ship: stat('To ship today', '9'), late: stat('Late', '3') } },
            latest: {
                component: 'card',
                layout: { type: 'column', gap: 'sm' },
                children: {
                    title: { component: 'text', textRole: 'label', _text: 'Latest orders' },
                    r1042: row('#1042', 'Harbor Café', 'Paid'),
                    r1041: row('#1041', 'Kim Okafor', 'Packed'),
                    r1040: row('#1040', 'Lighthouse B&B', 'Late'),
                    r1039: row('#1039', 'Dana Reyes', 'Shipped'),
                    r1038: row('#1038', 'North Pier Ltd', 'Paid')
                }
            }
        }
    };
    const created = await run('ui_app_create', { name: 'orders-desk', title: 'Orders desk', themes: [theme], data: { orders: { dataset: 'orders' }, order: { model: 'order', scope: 'person' } }, logic: { [logic]: {} }, home });
    const id = created['id'] as string;
    const screens: Array<[string, string]> = [
        ['orders', 'Orders'],
        ['order-detail', 'Order detail'],
        ['settings', 'Settings'],
        ['reports', 'Reports']
    ];
    for (const [name, title] of screens) {
        const revision = (await run('ui_get', { kind: 'apps', name: 'orders-desk', depth: 0 }))['revision'];
        await run('ui_screen_create', { app: 'orders-desk', name, title, expectedRevision: revision, root: { component: 'panel', layout: { type: 'column', gap: 'md' }, children: { header: header(name), heading: { component: 'text', textRole: 'heading', element: 'h2', _text: title } } } });
    }
    // Which screen goes to which (S3): Home to Orders, Settings and Reports; Orders to Order detail
    const link = async (screen: string, path: string, to: string, words: string) => {
        const revision = (await run('ui_get', { kind: 'apps', name: 'orders-desk', depth: 0 }))['revision'];
        await run('ui_nodes_write', { app: 'orders-desk', screen, expectedRevision: revision, operations: [{ op: 'set', path, value: { component: 'button', variant: 'ghost', _title: words, on: { press: { command: 'navigate', target: to } } } }] });
    };
    for (const name of ['home', 'orders', 'order-detail', 'settings', 'reports']) {
        const revision = (await run('ui_get', { kind: 'apps', name: 'orders-desk', depth: 0 }))['revision'];
        await run('ui_nodes_write', { app: 'orders-desk', screen: name, expectedRevision: revision, operations: [{ op: 'set', path: 'root.children.header.children.menu', value: menu(name) }] });
    }
    await link('home', 'root.children.toSettings', 'settings', 'Settings');
    await link('home', 'root.children.toReports', 'reports', 'Reports');
    await link('home', 'root.children.toOrders', 'orders', 'Orders');
    await link('orders', 'root.children.toDetail', 'order-detail', 'Open order');
    // S4's selected stat: accent and large, its label in German and French missing
    const at = async () => (await run('ui_get', { kind: 'apps', name: 'orders-desk', depth: 0 }))['revision'];
    await run('ui_nodes_write', { app: 'orders-desk', screen: 'home', expectedRevision: await at(), operations: [{ op: 'set', path: 'root.children.stats.children.open', value: { ...stat('Open orders', '42'), tone: 'accent', size: 'lg' } }] });
    await run('ui_locale_write', { app: 'orders-desk', screen: 'home', language: 'de', expectedRevision: await at(), operations: [{ op: 'set', path: 'root.children.stats.children.open._label', value: 'Offene Bestellungen' }] });
    await run('ui_locale_write', { app: 'orders-desk', screen: 'home', language: 'fr', expectedRevision: await at(), operations: [{ op: 'set', path: 'root.children.top.children.greeting._text', value: 'Bonjour' }] });
    // S7's rows of Orders desk: the orders list's empty text and order detail's Mark as packed, both in German only
    await run('ui_nodes_write', { app: 'orders-desk', screen: 'orders', expectedRevision: await at(), operations: [{ op: 'set', path: 'root.children.list', value: { component: 'list', '<-items': '$.data.orders', _empty: 'No orders yet' } }] });
    await run('ui_locale_write', { app: 'orders-desk', screen: 'orders', language: 'de', expectedRevision: await at(), operations: [{ op: 'set', path: 'root.children.list._empty', value: 'Noch keine Bestellungen' }] });
    await run('ui_nodes_write', { app: 'orders-desk', screen: 'order-detail', expectedRevision: await at(), operations: [{ op: 'set', path: 'root.children.pack', value: { component: 'button', _title: 'Mark as packed', on: { press: { command: 'set', target: '$.data.order.pack', value: true } } } }] });
    await run('ui_locale_write', { app: 'orders-desk', screen: 'order-detail', language: 'de', expectedRevision: await at(), operations: [{ op: 'set', path: 'root.children.pack._title', value: 'Als verpackt markieren' }] });
    return id;
}

/** An app with plain screens, each a heading */
async function simpleApp(run: Run, name: string, title: string, theme: string | undefined, data: Record<string, unknown>, logic: Record<string, unknown>, screens: Array<[string, string]>): Promise<string> {
    const screen = (words: string) => ({ component: 'panel', layout: { type: 'column', gap: 'md' }, children: { heading: { component: 'text', textRole: 'heading', element: 'h2', _text: words } } });
    const [first, ...rest] = screens;
    const created = await run('ui_app_create', { name, title, ...(theme !== undefined && { themes: [theme] }), data, logic, home: screen(first?.[1] ?? title) });
    for (const [screenName, words] of rest) {
        const revision = (await run('ui_get', { kind: 'apps', name, depth: 0 }))['revision'];
        await run('ui_screen_create', { app: name, name: screenName, title: words, expectedRevision: revision, root: screen(words) });
    }
    return created['id'] as string;
}

/** Northwind's locale (S2, S7): English, Deutsch 98%, Français 91%, and the owner's texts */
async function ownerLocale(magnetic: RunningMagnetic, workspaceId: string, by: string): Promise<void> {
    const locales = new OwnerLocales(magnetic.database);
    const texts: Array<[string, Record<string, string>]> = [
        ['Customer', { de: 'Kunde', fr: 'Client' }],
        ['Save', { de: 'Speichern', fr: 'Enregistrer' }],
        ['This order is late', { de: 'Diese Bestellung ist überfällig' }],
        ['Nothing here', { de: 'Hier ist nichts', fr: 'Rien ici' }]
    ];
    await locales.write(workspaceId, [{ op: 'addLanguage', language: 'de' }, { op: 'addLanguage', language: 'fr' }, ...texts.map(([source, values]) => ({ op: 'setText' as const, source, values }))], 0, by);
}

/** A person's instance of an app: their state laid over its definition, last saved at `at` */
async function instance(db: Database, userId: string, workspaceId: string, appId: string, state: Record<string, unknown>, at: Date): Promise<void> {
    const owner = (await db.query<{ owner: string }>('SELECT owner_number::text AS owner FROM app_user WHERE id = $1', [userId])).rows[0]?.owner as string;
    const address = `${owner}/apps/${appId}`;
    await db.transaction(
        async (tx) => {
            await new PgStateStore().write(tx, { workspaceId, address }, '', { route: {}, ...state } as never);
            await tx.query('UPDATE namespace_head SET updated_at = $2 WHERE address = $1', [address, at]);
        },
        { workspaceIds: [workspaceId] }
    );
}

/** The first moment of a day of this month, or now when that day is still to come */
function dayOfMonth(now: Date, day: number): Date {
    const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day, 12));
    return at > now ? now : at;
}

/** S1's fourteen bars, oldest first, in px of 100 */
const BARS = [22, 30, 18, 44, 52, 38, 12, 8, 60, 72, 48, 66, 90, 54];

/** Agent use this month (see the module's comment) */
async function spend(db: Database, now: Date, users: Readonly<Record<string, string>>, workspaces: { northwind: string; betaLab: string }, apps: { ordersDesk: string; fieldLog: string; lumenSite: string; labNotes: string }): Promise<void> {
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const rows: Array<[string, string | null, string | null, number, Date]> = [];
    // Avery's $412, spread over the last 14 days as the bars, each day split over her places in proportion
    const avery: Array<[string | null, string | null, number]> = [
        [workspaces.northwind, apps.ordersDesk, 100],
        [workspaces.northwind, apps.lumenSite, 76],
        [workspaces.northwind, apps.fieldLog, 36],
        [workspaces.betaLab, apps.labNotes, 41],
        [users['avery'] as string, null, 159]
    ];
    const total = BARS.reduce((sum, bar) => sum + bar, 0);
    for (const [workspace, app, dollars] of avery) {
        let left = dollars;
        BARS.forEach((bar, index) => {
            const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 13 + index, 10));
            const share = index === BARS.length - 1 ? left : Math.round((dollars * bar * 100) / total) / 100;
            left = Math.round((left - share) * 100) / 100;
            rows.push([users['avery'] as string, workspace, app, share, at < month ? month : at > now ? now : at]);
        });
    }
    // The others in Northwind, early in the month
    const others: Array<[string, string, number]> = [
        ['jordan', apps.ordersDesk, 40],
        ['jordan', apps.lumenSite, 24],
        ['kim', apps.ordersDesk, 46],
        ['kim', apps.fieldLog, 12],
        ['dana', apps.lumenSite, 21],
        ['dana', apps.fieldLog, 16]
    ];
    for (const [who, app, dollars] of others) rows.push([users[who] as string, workspaces.northwind, app, dollars, dayOfMonth(now, 3)]);
    for (const [userId, workspace, app, dollars, at] of rows) await db.query("INSERT INTO agent_request (user_id, workspace_id, app_id, model, dollars, at) VALUES ($1, $2, $3, 'claude-opus-5-5', $4, $5)", [userId, workspace, app, dollars, at]);
}
