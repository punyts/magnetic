import type { IncomingMessage, ServerResponse } from 'node:http';
import { PgStateStore } from '@punyts/stateui-pg';
import type { User } from '../../accounts/Accounts.js';
import { EDITOR_APP } from '../../editor/EditorApp.js';
import { HOME_APP } from '../../home/HomeApp.js';
import { OrgDomains } from '../../orgs/Domains.js';
import { ORG_ROLES, OrgError } from '../../orgs/Orgs.js';
import type { Membership, OrgRole } from '../../orgs/Orgs.js';
import { OrgSaml } from '../../orgs/Saml.js';
import { OrgScim } from '../../orgs/Scim.js';
import { ShareAnswers } from '../../sharing/ShareAnswers.js';
import type { Language } from '../../prefs/Preferences.js';
import type { CardCodes, CardInput, CardRecord } from '../board/cards.js';
import { boardList, branchTree } from '../board/layout.js';
import type { Branch } from '../board/layout.js';
import { choiceFlags, codeFlags, countFlags } from '../board/words.js';
import type { M2Context, M2RouteHandler } from '../types.js';
import { DATA_CODES, NAME_CODES, PEOPLE_METER, PERSON_BAR, PLAN_METER, SAML_STATES, SCIM_STATES, STACK_KINDS, TONE_CODES, STACK_TITLE_CODES, TITLE_CODES, WAIT_KINDS, WHEN_CODES, YOU_CODES } from './cards.js';
import { date, day, dayMonth, usd } from './format.js';
import { titleOf } from '../../inspector/editInfo.js';

type Json = Record<string, unknown>;

const STATE = new PgStateStore();
const UUID = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
/** Magnetic's own apps in a person's workspace (the editor, Your apps): not theirs to see as apps */
const OWN_PAGES = new Set([EDITOR_APP, HOME_APP]);

/** The card types of You (S1, S13); their captions are the page's (src/magnetic2/person/you.ts) */
export const YOU_TYPES = ['person', 'group', 'org', 'data', 'signIn', 'share', 'invite'] as const;
/** The card types of Your data (S10) */
export const DATA_TYPES = ['root', 'group', 'app', 'instance', 'persona'] as const;
/** What a grant lets someone do with an app shared with them */
export const RIGHTS = ['use', 'view', 'remix'] as const;
/** The languages and modes an instance may keep */
export const LANGUAGES: readonly string[] = ['en', 'de', 'fr', 'es'];
export const MODES: readonly string[] = ['light', 'dark', 'system'];
/** A payment's kind, as `agent_credit` keeps it */
export const CREDIT_KINDS = ['payment', 'refund', 'gift'] as const;

const ROUTES = {
    you: /^\/m2\/api\/person\/you$/,
    data: /^\/m2\/api\/person\/data$/,
    people: new RegExp(`^/m2/api/person/orgs/${UUID}/people$`),
    plan: new RegExp(`^/m2/api/person/orgs/${UUID}/plan$`),
    signIn: new RegExp(`^/m2/api/person/orgs/${UUID}/sign-in$`),
    scim: new RegExp(`^/m2/api/person/orgs/${UUID}/scim$`)
};

/** One of an org's apps, or one of the person's own */
interface AppRow {
    readonly id: string;
    /** Its slug */
    readonly name: string;
    /** Its words: the app's title, or its slug when it has none */
    readonly title: string;
}

/** A panel's flags: every panel hidden but `open` */
function panels(names: readonly string[], open: string): Record<string, boolean> {
    return Object.fromEntries(names.map((name) => [`no${name[0]?.toUpperCase()}${name.slice(1)}`, name !== open]));
}

/** The query of a request as a plain record */
function queryOf(request: IncomingMessage): Record<string, string> {
    return Object.fromEntries(new URL(request.url ?? '/', 'http://localhost').searchParams);
}

/** A board's records from its tree, with the phone's list */
function board(root: Omit<CardInput, 'parent'>, branches: readonly Branch[], types: readonly string[], selected: string, codes: CardCodes): { nodes: CardRecord[]; links: never[]; list: CardRecord[]; selected: string } {
    const tree = branchTree(root, branches, types, selected, codes);
    return { nodes: [...tree.nodes], links: [], list: boardList(tree.nodes), selected };
}

/** The person group's endpoints under `/m2/api/person/`: the records its pages show, and SCIM's token */
export function personRoutes(context: M2Context): M2RouteHandler {
    const { db, orgs, access, budgets, grants, policies } = context;
    const answers = new ShareAnswers(db);
    const domains = new OrgDomains(db, orgs);
    const saml = new OrgSaml(db, orgs);
    const scim = new OrgScim(db, orgs);

    /** The apps of a workspace, without Magnetic's own pages */
    async function appsOf(workspaceId: string): Promise<AppRow[]> {
        const rows = await db.transaction(
            async (tx) => (await tx.query<{ id: string; name: string; title: string }>("SELECT id::text AS id, name, COALESCE(NULLIF(trim(body->>'title'), ''), name) AS title FROM part WHERE workspace_id = $1 AND kind = 'apps' ORDER BY created_at, id", [workspaceId])).rows,
            { workspaceIds: [workspaceId] }
        );
        return rows.filter((row) => !OWN_PAGES.has(row.name));
    }

    /** The apps of an org the person may open */
    async function visibleOf(userId: string, workspaceId: string): Promise<AppRow[]> {
        const visible = await access.visibleApps(userId, workspaceId);
        return (await appsOf(workspaceId)).filter((app) => visible.has(app.id));
    }

    async function you(user: User, language: Language, query: Readonly<Record<string, string>>): Promise<Json> {
        const sel = query['sel'] ?? '';
        // The orgs as the rail lists them: by role, owner first, then by name
        const memberships = (await orgs.of(user.id)).sort((a, b) => ORG_ROLES.indexOf(a.role) - ORG_ROLES.indexOf(b.role) || a.name.localeCompare(b.name));
        const orgApps = new Map<string, AppRow[]>(await Promise.all(memberships.map(async (org) => [org.id, await visibleOf(user.id, org.workspaceId)] as const)));
        const ownApps = await appsOf(user.id);
        const titleOfApp = new Map<string, string>([...ownApps, ...[...orgApps.values()].flat()].map((app) => [app.id, app.title]));
        // Waiting for them: apps shared by link they have not answered, and invites to orgs
        const answered = await answers.of(user.id);
        const shares: Array<{ appId: string; name: string; by: string; right: string; at: Date }> = [];
        for (const grant of await grants.sharedWith(user.id)) {
            if (answered.has(grant.appId) || shares.some((share) => share.appId === grant.appId)) continue;
            const owner = (await db.query<{ name: string }>('SELECT name FROM app_user WHERE id::text = $1', [grant.ownerId])).rows[0]?.name ?? '';
            const title = await db.transaction(
                async (tx) => (await tx.query<{ title: string }>("SELECT COALESCE(NULLIF(trim(body->>'title'), ''), name) AS title FROM part WHERE workspace_id::text = $1 AND kind = 'apps' AND id::text = $2", [grant.ownerId, grant.appId])).rows[0]?.title,
                { workspaceIds: [grant.ownerId] }
            );
            shares.push({ appId: grant.appId, name: title ?? grant.appName, by: owner, right: grant.right, at: new Date(grant.createdAt) });
        }
        const invites = await orgs.pendingFor(user.id);
        const waits = shares.length + invites.length;
        // Agent use: theirs, by day for 14 days; their orgs' this month, by org and by app
        const spent = await budgets.spent(user.id);
        const allowance = await budgets.allowanceOf(user.id);
        const limit = allowance === undefined ? undefined : allowance + spent.bought;
        const now = new Date();
        const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 13));
        const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
        const daily = new Map(
            (await db.query<{ day: string; dollars: number }>("SELECT to_char(date_trunc('day', at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, sum(dollars) AS dollars FROM agent_request WHERE user_id = $1 AND at >= $2 GROUP BY 1", [user.id, first])).rows.map((row) => [row.day, Number(row.dollars)])
        );
        const days = Array.from({ length: 14 }, (_, index) => {
            const at = new Date(first.getTime() + index * 86_400_000);
            return { at, dollars: daily.get(at.toISOString().slice(0, 10)) ?? 0 };
        });
        const most = Math.max(...days.map((each) => each.dollars));
        const fortnight = days.reduce((sum, each) => sum + each.dollars, 0);
        const average = fortnight / 14;
        const spentMonth = Number((await db.query<{ dollars: number | null }>('SELECT sum(dollars) AS dollars FROM agent_request WHERE user_id = $1 AND at >= $2', [user.id, month])).rows[0]?.dollars ?? 0);
        // The pace: this month's spend and the rest of the month at the last 14 days' average
        const daysLeft = Math.max(0, Math.round((nextMonth.getTime() - now.getTime()) / 86_400_000));
        const projected = spentMonth + average * daysLeft;
        const passIn = limit === undefined || average <= 0 ? undefined : (limit - spent.total) / average;
        const passAt = passIn === undefined || passIn < 0 ? undefined : new Date(now.getTime() + passIn * 86_400_000);
        // Their orgs' spend this month: an org they run by app, any other org's apps as one row
        const byOrg: Json[] = [];
        const byApp: Array<Json & { dollars: number }> = [];
        for (const org of memberships) {
            const rows = (await db.query<{ app_id: string | null; dollars: number }>('SELECT app_id, sum(dollars) AS dollars FROM agent_request WHERE workspace_id = $1 AND at >= $2 GROUP BY 1', [org.workspaceId, month])).rows;
            const total = rows.reduce((sum, row) => sum + Number(row.dollars), 0);
            if (total <= 0) continue;
            const key = org.id.replaceAll('-', '');
            byOrg.push({ id: `o${key}`, name: org.name, ...codeFlags('nameCode', '', NAME_CODES), notGrouped: true, amount: usd(language, total), dollars: total });
            if (org.role === 'owner' || org.role === 'admin')
                for (const row of rows) {
                    const title = titleOfApp.get(row.app_id ?? '');
                    byApp.push({ id: `a${(row.app_id ?? key).replaceAll('-', '')}`, name: title ?? '', ...codeFlags('nameCode', title === undefined ? 'otherApp' : '', NAME_CODES), notGrouped: true, amount: usd(language, Number(row.dollars)), dollars: Number(row.dollars) });
                }
            else byApp.push({ id: `g${key}`, name: org.name, ...codeFlags('nameCode', '', NAME_CODES), notGrouped: false, amount: usd(language, total), dollars: total });
        }
        byOrg.sort((a, b) => Number(b['dollars']) - Number(a['dollars']));
        byApp.sort((a, b) => b.dollars - a.dollars);
        // Sign-in: the providers they sign in with, and their sessions now
        const providers = (await db.query<{ provider: string }>('SELECT DISTINCT provider FROM identity WHERE user_id = $1 ORDER BY provider', [user.id])).rows.map((row) => providerName(row.provider, memberships));
        const sessions = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM session WHERE user_id = $1 AND expires_at > now()', [user.id])).rows[0]?.n ?? 0;
        const found = await instancesOf(user, memberships);
        const instances = found.length;
        const personas = personasOf(found).size;
        const appCount = ownApps.length + [...orgApps.values()].reduce((sum, apps) => sum + apps.length, 0);

        // The phone's list form of the board
        const branches: Branch[] = [
            {
                head: { id: 'group:orgs', kind: 'branch', type: 'group', title: '', titleCode: 'orgs', facts: [{ count: memberships.length, unit: 'org' }] },
                cards: [
                    ...memberships.map((org) => ({ id: `org:${org.id}`, kind: 'plain' as const, type: 'org', title: org.name, lead: org.role, facts: [{ count: orgApps.get(org.id)?.length ?? 0, unit: 'app' }] })),
                    { id: 'org:me', kind: 'plain' as const, type: 'org', title: '', titleCode: 'ownApps', facts: [{ count: ownApps.length, unit: 'app' }] }
                ]
            },
            ...(waits === 0
                ? []
                : [
                      {
                          head: { id: 'group:waiting', kind: 'branch' as const, type: 'group', title: '', titleCode: 'waiting', facts: [{ count: waits, unit: 'waiting' }] },
                          cards: [
                              ...shares.map((share) => ({ id: `share:${share.appId}`, kind: 'waiting' as const, type: 'share', title: share.name, lead: 'sharedBy', note: share.by })),
                              ...invites.map((invite) => ({ id: `invite:${invite.id}`, kind: 'waiting' as const, type: 'invite', title: invite.org.name, lead: 'invitedBy', note: invite.invitedBy }))
                          ]
                      }
                  ]),
            {
                head: { id: 'group:data', kind: 'branch', type: 'group', title: '', titleCode: 'yourData' },
                cards: [{ id: 'data:all', kind: 'plain', type: 'data', title: '', titleCode: 'dataNote', facts: [{ count: instances, unit: 'instance' }] }]
            },
            {
                head: { id: 'group:signIn', kind: 'branch', type: 'group', title: '', titleCode: 'signIn' },
                cards: [{ id: 'signIn:providers', kind: 'plain', type: 'signIn', title: providers.join(', '), facts: [{ count: sessions, unit: 'device' }] }]
            }
        ];
        const tree = board({ id: 'person', kind: 'plain', type: 'person', title: user.name, note: user.email ?? '' }, branches, YOU_TYPES, sel, YOU_CODES);

        // The board: the stack beside the person (their orgs, own apps, Your data, and Sign-in unless something waits)
        type StackCard = { id: string; kind: (typeof STACK_KINDS)[number]; title?: string; titleCode?: string; role?: string; apps?: number; chips?: readonly string[] };
        const stackCards: StackCard[] = [
            ...memberships.map((org, index) => ({ id: `org:${org.id}`, kind: 'org' as const, title: org.name, role: org.role, apps: orgApps.get(org.id)?.length ?? 0, ...(index === 0 && waits === 0 && { chips: (orgApps.get(org.id) ?? []).map((app) => app.title) }) })),
            ...(ownApps.length === 0 ? [] : [{ id: 'org:me', kind: 'own' as const, titleCode: 'ownApps', apps: ownApps.length }]),
            { id: 'data:all', kind: 'data', titleCode: 'yourData' },
            ...(waits === 0 ? [{ id: 'signIn:providers', kind: 'signIn' as const, titleCode: 'signIn' }] : [])
        ];
        const stack = stackCards.map((card, index) => {
            const chips = card.chips ?? [];
            return {
                id: card.id,
                ...choiceFlags('kind', card.kind, STACK_KINDS),
                title: card.title ?? '',
                ...codeFlags('titleCode', card.titleCode ?? '', STACK_TITLE_CODES),
                ...choiceFlags('role', card.role ?? 'member', ORG_ROLES),
                apps: String(card.apps ?? 0),
                ...countFlags('apps', card.apps ?? 0),
                personas: String(personas),
                ...countFlags('personas', personas),
                instances: String(instances),
                ...countFlags('instances', instances),
                providers: providers.join(', '),
                devices: String(sessions),
                ...countFlags('devices', sessions),
                first: index === 0,
                last: index === stackCards.length - 1,
                on: card.id === sel,
                off: card.id !== sel,
                noChips: chips.length === 0,
                ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`chip${n}`, chips[n - 1] ?? ''], [`noChip${n}`, chips[n - 1] === undefined]]))
            };
        });
        const waitCards = [
            ...shares.map((share) => ({ id: `share:${share.appId}`, kind: 'share' as const, title: share.name, by: share.by, role: 'member' })),
            ...invites.map((invite) => ({ id: `invite:${invite.id}`, kind: 'invite' as const, title: invite.org.name, by: invite.invitedBy, role: invite.role }))
        ];
        const waiting = waitCards.map((card, index) => ({
            id: card.id,
            ...choiceFlags('kind', card.kind, WAIT_KINDS),
            title: card.title,
            by: card.by,
            ...choiceFlags('role', card.role, ORG_ROLES),
            first: index === 0,
            notFirst: index !== 0,
            last: index === waitCards.length - 1,
            on: card.id === sel,
            off: card.id !== sel
        }));

        // The panel the selection opens
        const [kind, id = ''] = sel.split(/:(.*)/s) as [string, string?];
        const org = kind === 'org' && id !== 'me' ? memberships.find((each) => each.id === id) : undefined;
        const share = kind === 'share' ? shares.find((each) => each.appId === id) : undefined;
        const invite = kind === 'invite' ? invites.find((each) => each.id === id) : undefined;
        const open =
            sel === 'person' ? 'profile' : org !== undefined || (kind === 'org' && id === 'me') ? 'org' : share !== undefined ? 'share' : invite !== undefined ? 'invite' : kind === 'data' || sel === 'group:data' ? 'data' : kind === 'signIn' || sel === 'group:signIn' ? 'signIn' : 'use';
        const adminOrg = memberships.find((each) => each.role === 'owner' || each.role === 'admin');
        const appsHere = org !== undefined ? (orgApps.get(org.id) ?? []) : ownApps;
        const titles: Record<string, string> = { profile: user.name, org: org?.name ?? '', share: share?.name ?? '', invite: invite?.org.name ?? '' };
        const titleCodes: Record<string, string> = { org: org === undefined ? 'ownApps' : '', data: 'yourData', signIn: 'signIn', use: 'use' };
        const shareWhen = share === undefined ? '' : whenCode(share.at, now);
        return {
            ...tree,
            title: titles[open] ?? '',
            ...codeFlags('titleCode', titleCodes[open] ?? '', TITLE_CODES),
            ...panels(['use', 'profile', 'org', 'share', 'invite', 'data', 'signIn'], open),
            // The board
            name: user.name,
            initials: initialsOf(user.name),
            orgCount: String(memberships.length),
            ...countFlags('orgs', memberships.length),
            appCount: String(appCount),
            ...countFlags('apps', appCount),
            waitCount: String(waits),
            ...countFlags('waits', waits),
            noWaiting: waits === 0,
            hasWaiting: waits > 0,
            stack,
            waiting,
            // The bars: each day's height in px of the 100 px chart, the busiest day 90
            ...Object.fromEntries(days.map((each, index) => [`barY${index}`, most <= 0 ? 100 : Math.round((100 - (each.dollars / most) * 90) * 100) / 100])),
            barFrom: day(language, first),
            // Profile
            email: user.email ?? '',
            // Use
            spent: usd(language, spent.total),
            limitText: limit === undefined ? '' : usd(language, limit),
            noLimit: limit === undefined,
            resetDate: dayMonth(language, nextMonth),
            projected: usd(language, projected),
            noPace: average <= 0,
            noPassNote: limit === undefined || projected <= limit || passAt === undefined || passAt >= nextMonth,
            passDate: passAt === undefined ? '' : dayMonth(language, passAt),
            byOrg: byOrg.map(({ dollars: _dollars, ...rest }) => rest),
            byApp: byApp.slice(0, 6).map(({ dollars: _dollars, ...rest }) => rest),
            noBuy: budgets.limits.canBuy !== true,
            limitOrg: adminOrg?.id ?? '',
            noSetLimit: adminOrg === undefined,
            // Org
            orgId: org?.id ?? (kind === 'org' ? 'me' : ''),
            ...choiceFlags('role', org?.role ?? 'member', ORG_ROLES),
            noRole: org === undefined,
            orgApps: appsHere.map((app) => ({ id: app.id, name: app.title })),
            noAdmin: org === undefined || !(org.role === 'owner' || org.role === 'admin'),
            // Share
            shareBy: share?.by ?? '',
            shareByFirst: (share?.by ?? '').split(' ')[0] ?? '',
            shareWhen: shareWhen === 'date' && share !== undefined ? date(language, share.at) : '',
            ...codeFlags('shareWhenCode', shareWhen === 'date' ? '' : shareWhen, WHEN_CODES),
            ...choiceFlags('right', share?.right ?? 'use', RIGHTS),
            // Invite
            inviteBy: invite?.invitedBy ?? '',
            inviteExpires: invite === undefined ? '' : date(language, new Date(invite.expiresAt)),
            ...choiceFlags('inviteRole', invite?.role ?? 'member', ORG_ROLES),
            // Data and sign-in
            instances: String(instances),
            providers: providers.map((name, index) => ({ id: `p${index + 1}`, name })),
            sessions: String(sessions)
        };
    }

    /** The person's instances: their state of each app, in every workspace they reach */
    async function instancesOf(user: User, memberships: readonly Membership[]): Promise<Array<{ appId: string; app: string; orgId: string; org: string; updatedAt: Date; state: Json }>> {
        const owner = (await db.query<{ owner: string }>('SELECT owner_number::text AS owner FROM app_user WHERE id = $1', [user.id])).rows[0]?.owner;
        if (owner === undefined) return [];
        const places = [{ workspaceId: user.id, orgId: 'me', org: '' }, ...memberships.map((org) => ({ workspaceId: org.workspaceId, orgId: org.id, org: org.name }))];
        const found = [];
        for (const place of places) {
            const rows = await db.transaction(
                async (tx) => {
                    const heads = (
                        await tx.query<{ address: string; updated_at: Date; name: string; title: string }>(
                            `SELECT h.address, h.updated_at, p.name, COALESCE(NULLIF(trim(p.body->>'title'), ''), p.name) AS title
                               FROM namespace_head h
                               JOIN part p ON p.workspace_id = h.workspace_id AND p.kind = 'apps' AND p.id::text = split_part(h.address, '/', 3)
                              WHERE h.workspace_id = $1 AND split_part(h.address, '/', 1) = $2 AND split_part(h.address, '/', 2) = 'apps'
                              ORDER BY h.updated_at DESC`,
                            [place.workspaceId, owner]
                        )
                    ).rows.filter((row) => !OWN_PAGES.has(row.name));
                    return Promise.all(heads.map(async (head) => ({ head, state: (await STATE.read(tx, head.address)).value ?? {} })));
                },
                { workspaceIds: [place.workspaceId] }
            );
            for (const { head, state } of rows) found.push({ appId: head.address.split('/')[2] as string, app: head.title, orgId: place.orgId, org: place.org, updatedAt: head.updated_at, state: state as Json });
        }
        return found;
    }

    async function yourData(user: User, language: Language, query: Readonly<Record<string, string>>): Promise<Json> {
        const sel = query['sel'] ?? '';
        const now = new Date();
        const memberships = await orgs.of(user.id);
        const instances = await instancesOf(user, memberships);
        // A persona is one model's bindings at one org: the apps there that hold the person's records of it
        const personas: Array<{ id: string; model: string; title: string; orgId: string; org: string; apps: Array<{ appId: string; app: string; records: number }> }> = [];
        for (const [model, uses] of personasOf(instances))
            for (const use of uses) {
                const id = `persona:${model}:${use.orgId}`;
                const found = personas.find((each) => each.id === id);
                if (found !== undefined) found.apps.push(use);
                else personas.push({ id, model, title: titleOf(model), orgId: use.orgId, org: use.org, apps: [use] });
            }

        const branches: Branch[] = [
            ...instances.map((instance) => ({
                head: { id: `app:${instance.appId}`, kind: 'plain' as const, type: 'app', title: instance.app, ...(instance.org === '' ? { lead: 'ownApps' } : { note: instance.org }) },
                cards: [{ id: `instance:${instance.appId}`, kind: 'plain' as const, type: 'instance', title: '', titleCode: 'yourInstance', note: date(language, instance.updatedAt) }]
            })),
            ...(personas.length === 0
                ? []
                : [
                      {
                          head: { id: 'group:personas', kind: 'branch' as const, type: 'group', title: '', titleCode: 'personas', facts: [{ count: personas.length, unit: 'persona' }] },
                          cards: personas.map((persona) => ({ id: persona.id, kind: 'shared' as const, type: 'persona', title: persona.title, uses: persona.apps.length }))
                      }
                  ])
        ];
        const tree = board({ id: 'data', kind: 'plain', type: 'root', title: '', titleCode: 'yourData', facts: [{ count: instances.length, unit: 'instance' }] }, branches, DATA_TYPES, sel, DATA_CODES);
        const [kind, id = ''] = sel.split(/:(.*)/s) as [string, string?];
        const instance = kind === 'app' || kind === 'instance' ? instances.find((each) => each.appId === id) : undefined;
        const persona = kind === 'persona' ? personas.find((each) => each.id === sel) : undefined;
        const open = instance !== undefined ? 'instance' : persona !== undefined ? 'persona' : 'overview';
        const state = instance?.state ?? {};
        const route = isRecord(state['route']) ? state['route'] : {};
        const filters = Object.entries(isRecord(state['filters']) ? state['filters'] : {}).filter(([, value]) => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean');
        const drafts = Object.values(isRecord(state['drafts']) ? state['drafts'] : {});
        const draftKinds = [...new Set(drafts.map((draft) => (isRecord(draft) && typeof draft['kind'] === 'string' ? draft['kind'] : '')))];
        const stateLanguage = typeof state['language'] === 'string' ? state['language'] : '';
        const stateMode = typeof state['mode'] === 'string' ? state['mode'] : '';
        // The persona the person is in this app: the one at its org that holds their records here
        const asPersona = instance === undefined ? undefined : personas.find((each) => each.orgId === instance.orgId && each.apps.some((use) => use.appId === instance.appId));
        const index = instance === undefined ? 0 : Math.max(instances.indexOf(instance), 0);
        const placeOrg = instance?.org ?? persona?.org;
        return {
            ...tree,
            title: instance?.app ?? persona?.title ?? '',
            ...codeFlags('titleCode', instance === undefined && persona === undefined ? 'yourData' : '', TITLE_CODES),
            ...panels(['overview', 'instance', 'persona'], open),
            noConfirm: !(instance !== undefined && query['panel'] === 'reset'),
            // The board
            name: user.name,
            initials: initialsOf(user.name),
            instanceCount: String(instances.length),
            ...countFlags('instances', instances.length),
            personaCount: String(personas.length),
            ...countFlags('personas', personas.length),
            dataOn: instance === undefined && persona === undefined,
            dataOff: instance !== undefined || persona !== undefined,
            instances: instances.map((each) => {
                const when = blank(each.state) ? 'empty' : whenCode(each.updatedAt, now);
                return { id: `instance:${each.appId}`, title: each.app, on: each === instance, off: each !== instance, when: when === 'date' ? date(language, each.updatedAt) : '', ...codeFlags('whenCode', when === 'date' ? '' : when, WHEN_CODES) };
            }),
            personas: personas.map((each) => ({ id: each.id, title: each.title, org: each.org, ...codeFlags('orgCode', each.org === '' ? 'ownApps' : '', NAME_CODES), apps: String(each.apps.length), ...countFlags('apps', each.apps.length), on: each === persona, off: each !== persona })),
            noPersonas: personas.length === 0,
            noDefinition: instance === undefined,
            // The selected instance's dashed line up to its definition, from its card's right edge (the board's units)
            laidLine: [[4, 76 + 80 * index], [45, 76 + 80 * index], [45, 4], [13, 4]],
            // The panel
            appId: instance?.appId ?? '',
            orgId: instance?.orgId ?? '',
            orgName: placeOrg ?? '',
            ...codeFlags('orgNameCode', placeOrg === '' ? 'ownApps' : '', NAME_CODES),
            screen: typeof route['screen'] === 'string' ? [titleOf(route['screen']), ...Object.values(isRecord(route['params']) ? route['params'] : {}).filter((value) => typeof value === 'string' || typeof value === 'number').map(String)].join(' ') : '',
            noScreen: typeof route['screen'] !== 'string',
            filterField: String(filters[0]?.[0] ?? ''),
            filterValue: String(filters[0]?.[1] ?? ''),
            noFilters: filters.length === 0,
            draftCount: String(drafts.length),
            draftKind: draftKinds.length === 1 ? (draftKinds[0] ?? '') : '',
            noDrafts: drafts.length === 0,
            noDraftKind: draftKinds.length !== 1 || draftKinds[0] === '',
            ...choiceFlags('stateLanguage', stateLanguage, LANGUAGES),
            noStateLanguage: !LANGUAGES.includes(stateLanguage),
            ...choiceFlags('stateMode', stateMode, MODES),
            noStateMode: !MODES.includes(stateMode),
            asPersona: asPersona?.title ?? '',
            asOrg: asPersona?.org ?? '',
            ...codeFlags('asOrgCode', asPersona !== undefined && asPersona.org === '' ? 'ownApps' : '', NAME_CODES),
            noAsPersona: asPersona === undefined,
            saved: instance === undefined ? '' : date(language, instance.updatedAt),
            personaApps: (persona?.apps ?? []).map((use) => ({ id: use.appId, name: use.app, amount: String(use.records) }))
        };
    }

    /** An org of the address that the person administers, or a refusal */
    async function adminOrg(user: User, orgId: string): Promise<Membership> {
        await orgs.require(orgId, user.id, 'admin');
        const org = (await orgs.of(user.id)).find((each) => each.id === orgId);
        if (org === undefined) throw new OrgError(404, 'No such org.');
        return org;
    }

    async function people(user: User, language: Language, orgId: string, query: Readonly<Record<string, string>>): Promise<Json> {
        const org = await adminOrg(user, orgId);
        const sel = query['sel'] ?? '';
        const members = await orgs.members(user.id, orgId);
        const spend = new Map<string, number>();
        for (const row of await budgets.workspaceSpend(org.workspaceId)) spend.set(row.userId, (spend.get(row.userId) ?? 0) + row.dollars);
        const all = await appsOf(org.workspaceId);
        const invites = (
            await db.query<{ id: string; email: string; role: OrgRole; expires_at: Date }>('SELECT id::text AS id, email, role, expires_at FROM org_invite WHERE org_id = $1 AND accepted_at IS NULL AND declined_at IS NULL AND expires_at > now() ORDER BY created_at DESC', [orgId])
        ).rows;
        // Members by role (owners first), then by their use this month; open invites after them
        const ordered = [...members].sort((a, b) => ORG_ROLES.indexOf(a.role) - ORG_ROLES.indexOf(b.role) || (spend.get(b.userId) ?? 0) - (spend.get(a.userId) ?? 0) || a.name.localeCompare(b.name));
        const rows = [];
        for (const member of ordered) {
            const visible = await access.visibleApps(member.userId, org.workspaceId);
            const reach = all.filter((app) => visible.has(app.id));
            rows.push({
                id: `member:${member.userId}`,
                name: member.name,
                initials: initialsOf(member.name),
                notYou: member.userId !== user.id,
                email: member.email ?? '',
                ...choiceFlags('role', member.role, ORG_ROLES),
                apps: reach.length === all.length ? '' : reach.map((app) => app.title).join(', '),
                ...codeFlags('appsCode', reach.length === all.length ? 'allApps' : reach.length === 0 ? 'noApps' : '', NAME_CODES),
                amount: usd(language, spend.get(member.userId) ?? 0),
                member: true,
                invited: false
            });
        }
        for (const invite of invites)
            rows.push({ id: `invite:${invite.id}`, name: invite.email, initials: initialsOf((invite.email.split('@')[0] ?? '').replace(/[._-]+/g, ' ')), notYou: true, email: date(language, invite.expires_at), ...choiceFlags('role', '', ORG_ROLES), apps: '', ...codeFlags('appsCode', '', NAME_CODES), amount: '', member: false, invited: true });
        const toned = rows.map((row, index) => ({ ...row, ...choiceFlags('tone', TONE_CODES[index % TONE_CODES.length] as string, TONE_CODES) }));
        const spent = await budgets.workspaceSpent(org.workspaceId);
        const budget = (await policies.get(orgId)).monthlyBudget;
        const owners = members.filter((member) => member.role === 'owner').length;
        const [kind, id = ''] = sel.split(/:(.*)/s) as [string, string?];
        const member = kind === 'member' ? members.find((each) => each.userId === id) : undefined;
        const invite = kind === 'invite' ? invites.find((each) => each.id === id) : undefined;
        const open = member !== undefined ? 'member' : invite !== undefined ? 'pending' : query['panel'] === 'invited' ? 'invited' : 'invite';
        return {
            title: org.name,
            orgId,
            selected: sel,
            rows: toned,
            peopleCount: String(rows.length),
            ...countFlags('people', rows.length),
            ownerCount: String(owners),
            ...countFlags('owners', owners),
            spentText: usd(language, spent),
            limitText: budget === undefined ? '' : usd(language, budget),
            noBudget: budget === undefined,
            hasBudget: budget !== undefined,
            useBar: budget === undefined || budget <= 0 ? 0 : Math.round(Math.min(1, spent / budget) * PEOPLE_METER * 10) / 10,
            ...panels(['invite', 'invited', 'member', 'pending'], open),
            panelTitle: member?.name ?? invite?.email ?? '',
            memberRole: member?.role ?? 'member',
            memberEmail: member?.email ?? '',
            memberJoined: member === undefined ? '' : date(language, new Date(member.joinedAt)),
            noScim: member?.scim !== true,
            isScim: member?.scim === true,
            pendingExpires: invite === undefined ? '' : date(language, invite.expires_at),
            ...choiceFlags('pendingRole', invite?.role ?? 'member', ORG_ROLES),
            inviteEmail: '',
            inviteRole: 'builder',
            ...choiceFlags('inviteRole', 'builder', ORG_ROLES),
            ...Object.fromEntries(ORG_ROLES.map((role) => [`inviteRoleIs_${role}`, role === 'builder'])),
            inviteLink: '',
            noLink: true
        };
    }

    async function plan(user: User, language: Language, orgId: string, query: Readonly<Record<string, string>>): Promise<Json> {
        const org = await adminOrg(user, orgId);
        const spent = await budgets.workspaceSpent(org.workspaceId);
        const budget = (await policies.get(orgId)).monthlyBudget;
        const names = new Map((await orgs.members(user.id, orgId)).map((member) => [member.userId, member.name]));
        const byPerson = new Map<string, number>();
        for (const row of await budgets.workspaceSpend(org.workspaceId)) byPerson.set(row.userId, (byPerson.get(row.userId) ?? 0) + row.dollars);
        const credits = (await db.query<{ id: string; kind: (typeof CREDIT_KINDS)[number]; dollars: number; at: Date }>('SELECT id::text AS id, kind, dollars, at FROM agent_credit WHERE user_id = $1 ORDER BY at DESC LIMIT 20', [user.id])).rows;
        const mine = await budgets.spent(user.id);
        const allowance = await budgets.allowanceOf(user.id);
        // A person's bar is their share of the org's limit, or of the most anyone used when there is none
        const most = Math.max(0, ...byPerson.values());
        const scale = budget !== undefined && budget > 0 ? budget : most;
        const bar = (dollars: number, width: number): number => (scale <= 0 ? 0 : Math.round(Math.min(1, dollars / scale) * width * 10) / 10);
        return {
            title: org.name,
            orgId,
            spentText: usd(language, spent),
            limitText: budget === undefined ? '' : usd(language, budget),
            leftText: budget === undefined ? '' : usd(language, Math.max(0, budget - spent)),
            noBudget: budget === undefined,
            hasBudget: budget !== undefined,
            budgetBar: budget === undefined || budget <= 0 ? 0 : Math.round(Math.min(1, spent / budget) * PLAN_METER * 10) / 10,
            budgetValue: budget ?? 0,
            byPerson: [...byPerson.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([userId, dollars]) => ({ id: `u${userId.replaceAll('-', '')}`, name: names.get(userId) ?? '', ...codeFlags('nameCode', names.has(userId) ? '' : 'formerMember', NAME_CODES), amount: usd(language, dollars), bar: bar(dollars, PERSON_BAR) })),
            payments: credits.map((credit) => ({ id: `c${credit.id.replaceAll('-', '')}`, name: day(language, credit.at), amount: usd(language, Number(credit.dollars)), ...choiceFlags('kind', credit.kind, CREDIT_KINDS) })),
            hasPayments: credits.length > 0,
            yoursText: usd(language, Math.max(0, (allowance ?? 0) + mine.bought - mine.total)),
            noYours: allowance === undefined,
            noBuy: budgets.limits.canBuy !== true,
            ...panels(['limitPanel', 'buyPanel'], query['panel'] === 'buy' ? 'buyPanel' : 'limitPanel')
        };
    }

    async function signIn(user: User, language: Language, orgId: string, query: Readonly<Record<string, string>>): Promise<Json> {
        const org = await adminOrg(user, orgId);
        const sel = query['sel'] ?? '';
        const list = await domains.list(user.id, orgId);
        const provider = await saml.get(user.id, orgId);
        const owner = org.role === 'owner';
        const scimStatus = owner ? await scim.status(user.id, orgId) : undefined;
        const domain = sel.startsWith('domain:') ? list.find((each) => each.domain === sel.slice('domain:'.length)) : undefined;
        const open = domain !== undefined ? 'domainPanel' : query['panel'] === 'saml' ? 'samlPanel' : 'addPanel';
        const verified = list.filter((each) => each.verifiedAt !== undefined).map((each) => each.domain);
        return {
            title: org.name,
            orgId,
            selected: sel,
            domains: list.map((each) => ({ id: `domain:${each.domain}`, name: each.domain, verified: each.verifiedAt !== undefined, waiting: each.verifiedAt === undefined, note: each.verifiedAt === undefined ? '' : date(language, new Date(each.verifiedAt)) })),
            noDomains: list.length === 0,
            ...panels(['addPanel', 'domainPanel', 'samlPanel'], open),
            samlPicked: open === 'samlPanel',
            samlUnpicked: open !== 'samlPanel',
            domain: domain?.domain ?? '',
            recordName: domain?.recordName ?? '',
            recordValue: domain?.recordValue ?? '',
            domainVerified: domain?.verifiedAt !== undefined,
            domainWaiting: domain !== undefined && domain.verifiedAt === undefined,
            newDomain: '',
            ...choiceFlags('samlState', provider === undefined ? 'none' : provider.enabled ? 'enabled' : 'disabled', SAML_STATES),
            ...choiceFlags('scimState', scimStatus === undefined ? 'disabled' : 'enabled', SCIM_STATES),
            samlError: provider?.fetchError ?? '',
            noSamlError: provider?.fetchError === undefined,
            samlEntityId: '',
            metadataUrl: provider?.metadataUrl ?? '',
            emailAttribute: provider?.emailAttribute ?? '',
            samlEnabled: provider?.enabled === true,
            noOwner: !owner,
            verifiedDomains: verified.join(', '),
            noVerified: verified.length === 0,
            scimToken: '',
            noToken: true,
            noScimOn: !owner || scimStatus !== undefined,
            noScimChange: !owner || scimStatus === undefined
        };
    }

    async function handle(request: IncomingMessage, response: ServerResponse, method: string, path: string, user: User): Promise<boolean> {
        const look = await context.lookOf(request, user.id);
        const query = queryOf(request);
        let match: RegExpExecArray | null;
        if (method === 'GET' && ROUTES.you.test(path)) context.sendJson(response, 200, { ...(await you(user, look.language, query)), mode: look.mode, language: look.language });
        else if (method === 'GET' && ROUTES.data.test(path)) context.sendJson(response, 200, await yourData(user, look.language, query));
        else if (method === 'GET' && (match = ROUTES.people.exec(path)) !== null) context.sendJson(response, 200, await people(user, look.language, match[1] as string, query));
        else if (method === 'GET' && (match = ROUTES.plan.exec(path)) !== null) context.sendJson(response, 200, await plan(user, look.language, match[1] as string, query));
        else if (method === 'GET' && (match = ROUTES.signIn.exec(path)) !== null) context.sendJson(response, 200, await signIn(user, look.language, match[1] as string, query));
        else if (method === 'POST' && (match = ROUTES.scim.exec(path)) !== null) {
            const orgId = match[1] as string;
            const body = await context.readJson(request);
            const action = isRecord(body) ? body['action'] : undefined;
            if (action === 'on') context.sendJson(response, 200, { token: await scim.enable(user.id, orgId) });
            else if (action === 'token') context.sendJson(response, 200, { token: await scim.replaceToken(user.id, orgId) });
            else if (action === 'off') {
                await scim.disable(user.id, orgId);
                context.sendJson(response, 200, { ok: true });
            } else context.sendJson(response, 400, { message: 'The action is on, token or off.' });
        } else return false;
        return true;
    }

    return async (request, response, method, path, who) => {
        try {
            return await handle(request, response, method, path, who.user);
        } catch (error) {
            if (error instanceof OrgError) {
                context.sendJson(response, error.status, { message: error.message });
                return true;
            }
            throw error;
        }
    };
}

const round = (dollars: number): number => Math.round(Number(dollars) * 100) / 100;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A sign-in provider by its name, as the person knows it: an org's own provider by the org's name */
function providerName(provider: string, memberships: readonly Membership[]): string {
    const org = /^org:([0-9a-f-]{36}):(saml|oidc)$/.exec(provider);
    if (org !== null) return `${memberships.find((each) => each.id === org[1])?.name ?? 'SSO'} (${org[2] === 'saml' ? 'SAML' : 'SSO'})`;
    const known: Record<string, string> = { google: 'Google', linkedin: 'LinkedIn', github: 'GitHub', microsoft: 'Microsoft', apple: 'Apple', dev: 'Dev' };
    return known[provider] ?? provider;
}


/** A person's initials as an avatar shows them: the first letters of two names, or the first two of one (AV) */
function initialsOf(name: string): string {
    const parts = name.trim().split(/\s+/).filter((part) => part !== '');
    const letters = parts.length >= 2 ? `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}` : (parts[0] ?? '').slice(0, 2);
    return letters.toUpperCase();
}

/** When something happened, as a code the document words (`WHEN_WORDS`): `date` when none fits */
function whenCode(at: Date, now: Date): string {
    const days = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate())) / 86_400_000);
    return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? 'thisWeek' : days < 14 ? 'lastWeek' : 'date';
}

/** Whether a value holds nothing: no text, number or flag anywhere inside it */
function blank(value: unknown): boolean {
    if (Array.isArray(value)) return value.every(blank);
    if (isRecord(value)) return Object.values(value).every(blank);
    return value === undefined || value === null || value === '';
}

/** The person's personas: their own records' bindings, by model, with the apps (and orgs) that hold them */
function personasOf(instances: ReadonlyArray<{ appId: string; app: string; orgId: string; org: string; state: Json }>): Map<string, Array<{ appId: string; app: string; orgId: string; org: string; records: number }>> {
    const personas = new Map<string, Array<{ appId: string; app: string; orgId: string; org: string; records: number }>>();
    for (const instance of instances) {
        const data = isRecord(instance.state['data']) ? instance.state['data'] : {};
        const models = isRecord(instance.state['models']) ? instance.state['models'] : {};
        for (const [binding, value] of Object.entries(data)) {
            const records = Array.isArray(value) ? value.length : isRecord(value) ? Object.keys(value).length : 0;
            const model = typeof models[binding] === 'string' ? (models[binding] as string) : binding;
            personas.set(model, [...(personas.get(model) ?? []), { appId: instance.appId, app: instance.app, orgId: instance.orgId, org: instance.org, records }]);
        }
    }
    return personas;
}
