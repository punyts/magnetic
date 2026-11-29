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
import { DATA_CODES, NAME_CODES, TITLE_CODES, YOU_CODES } from './cards.js';
import { date, day, usd } from './format.js';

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
    readonly name: string;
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
            async (tx) => (await tx.query<{ id: string; name: string }>("SELECT id::text AS id, name FROM part WHERE workspace_id = $1 AND kind = 'apps' ORDER BY updated_at DESC", [workspaceId])).rows,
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
        const memberships = await orgs.of(user.id);
        const orgApps = new Map<string, AppRow[]>(await Promise.all(memberships.map(async (org) => [org.id, await visibleOf(user.id, org.workspaceId)] as const)));
        const ownApps = await appsOf(user.id);
        const nameOfApp = new Map<string, string>([...ownApps, ...[...orgApps.values()].flat()].map((app) => [app.id, app.name]));
        // Waiting for them: apps shared by link they have not answered, and invites to orgs
        const answered = await answers.of(user.id);
        const shares: Array<{ appId: string; name: string; by: string; right: string }> = [];
        for (const grant of await grants.sharedWith(user.id)) {
            if (answered.has(grant.appId) || shares.some((share) => share.appId === grant.appId)) continue;
            const owner = (await db.query<{ name: string }>('SELECT name FROM app_user WHERE id::text = $1', [grant.ownerId])).rows[0]?.name ?? '';
            shares.push({ appId: grant.appId, name: grant.appName, by: owner, right: grant.right });
        }
        const invites = await orgs.pendingFor(user.id);
        // Agent use: theirs, by day for 14 days, by org and by app this month
        const spent = await budgets.spent(user.id);
        const allowance = await budgets.allowanceOf(user.id);
        const limit = allowance === undefined ? undefined : allowance + spent.bought;
        const now = new Date();
        const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 13));
        const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const daily = new Map(
            (await db.query<{ day: string; dollars: number }>("SELECT to_char(date_trunc('day', at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, sum(dollars) AS dollars FROM agent_request WHERE user_id = $1 AND at >= $2 GROUP BY 1", [user.id, first])).rows.map((row) => [row.day, Number(row.dollars)])
        );
        const days = Array.from({ length: 14 }, (_, index) => {
            const at = new Date(first.getTime() + index * 86_400_000);
            const key = at.toISOString().slice(0, 10);
            return { id: `d${key.replaceAll('-', '')}`, day: day(language, at), dollars: Math.round((daily.get(key) ?? 0) * 100) / 100 };
        });
        const fortnight = days.reduce((sum, each) => sum + each.dollars, 0);
        const spentMonth = (await db.query<{ dollars: number | null }>('SELECT sum(dollars) AS dollars FROM agent_request WHERE user_id = $1 AND at >= $2', [user.id, month])).rows[0]?.dollars ?? 0;
        const orgOfWorkspace = new Map(memberships.map((org) => [org.workspaceId, org.name]));
        const byWorkspace = (await db.query<{ workspace_id: string | null; dollars: number }>('SELECT workspace_id::text AS workspace_id, sum(dollars) AS dollars FROM agent_request WHERE user_id = $1 AND at >= $2 GROUP BY 1 ORDER BY 2 DESC', [user.id, month])).rows;
        const byApp = (await db.query<{ app_id: string | null; dollars: number }>('SELECT app_id, sum(dollars) AS dollars FROM agent_request WHERE user_id = $1 AND at >= $2 AND app_id IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 8', [user.id, month])).rows;
        const average = fortnight / 14;
        const left = limit === undefined ? undefined : Math.max(0, limit - spent.total);
        // Sign-in: the providers they sign in with, and their sessions now
        const providers = (await db.query<{ provider: string }>('SELECT DISTINCT provider FROM identity WHERE user_id = $1 ORDER BY provider', [user.id])).rows.map((row) => providerName(row.provider, memberships));
        const sessions = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM session WHERE user_id = $1 AND expires_at > now()', [user.id])).rows[0]?.n ?? 0;
        const instances = (await instancesOf(user, memberships)).length;

        // The board
        const branches: Branch[] = [
            {
                head: { id: 'group:orgs', kind: 'branch', type: 'group', title: '', titleCode: 'orgs', facts: [{ count: memberships.length, unit: 'org' }] },
                cards: [
                    ...memberships.map((org) => ({ id: `org:${org.id}`, kind: 'plain' as const, type: 'org', title: org.name, lead: org.role, facts: [{ count: orgApps.get(org.id)?.length ?? 0, unit: 'app' }] })),
                    { id: 'org:me', kind: 'plain' as const, type: 'org', title: '', titleCode: 'ownApps', facts: [{ count: ownApps.length, unit: 'app' }] }
                ]
            },
            ...(shares.length + invites.length === 0
                ? []
                : [
                      {
                          head: { id: 'group:waiting', kind: 'branch' as const, type: 'group', title: '', titleCode: 'waiting', facts: [{ count: shares.length + invites.length, unit: 'waiting' }] },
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

        // The panel the selection opens
        const [kind, id = ''] = sel.split(/:(.*)/s) as [string, string?];
        const org = kind === 'org' && id !== 'me' ? memberships.find((each) => each.id === id) : undefined;
        const share = kind === 'share' ? shares.find((each) => each.appId === id) : undefined;
        const invite = kind === 'invite' ? invites.find((each) => each.id === id) : undefined;
        const open =
            sel === 'person' ? 'profile' : org !== undefined || (kind === 'org' && id === 'me') ? 'org' : share !== undefined ? 'share' : invite !== undefined ? 'invite' : kind === 'data' || sel === 'group:data' ? 'data' : kind === 'signIn' || sel === 'group:signIn' ? 'signIn' : 'use';
        const adminOrg = memberships.find((each) => each.role === 'owner' || each.role === 'admin');
        const appsHere = org !== undefined ? (orgApps.get(org.id) ?? []) : ownApps;
        // The panel's title: a name, or the document's words for a code
        const titles: Record<string, string> = { profile: user.name, org: org?.name ?? '', share: share?.name ?? '', invite: invite?.org.name ?? '' };
        const titleCodes: Record<string, string> = { org: org === undefined ? 'ownApps' : '', data: 'yourData', signIn: 'signIn', use: 'use' };
        return {
            ...tree,
            title: titles[open] ?? '',
            ...codeFlags('titleCode', titleCodes[open] ?? '', TITLE_CODES),
            ...panels(['use', 'profile', 'org', 'share', 'invite', 'data', 'signIn'], open),
            // Profile
            email: user.email ?? '',
            // Use
            spentMonth: round(spentMonth),
            spentToday: round(spent.today),
            spentTotal: round(spent.total),
            limit: round(limit ?? 0),
            left: round(left ?? 0),
            noLimit: limit === undefined,
            unlimited: limit !== undefined,
            avgDay: usd(language, average),
            daysLeft: left === undefined || average <= 0 ? '' : String(Math.floor(left / average)),
            noPace: left === undefined || average <= 0,
            days,
            byOrg: byWorkspace.map((row) => {
                const name = row.workspace_id === user.id ? undefined : orgOfWorkspace.get(row.workspace_id ?? '');
                return { id: `w${(row.workspace_id ?? 'none').replaceAll('-', '')}`, name: name ?? '', ...codeFlags('nameCode', row.workspace_id === user.id ? 'ownApps' : name === undefined ? 'elsewhere' : '', NAME_CODES), amount: usd(language, Number(row.dollars)) };
            }),
            byApp: byApp.map((row) => {
                const name = nameOfApp.get(row.app_id ?? '');
                return { id: `a${(row.app_id ?? '').replaceAll('-', '')}`, name: name ?? '', ...codeFlags('nameCode', name === undefined ? 'otherApp' : '', NAME_CODES), amount: usd(language, Number(row.dollars)) };
            }),
            noBuy: budgets.limits.canBuy !== true,
            limitOrg: adminOrg?.id ?? '',
            noSetLimit: adminOrg === undefined,
            // Org
            orgId: org?.id ?? (kind === 'org' ? 'me' : ''),
            ...choiceFlags('role', org?.role ?? 'member', ORG_ROLES),
            noRole: org === undefined,
            orgApps: appsHere.map((app) => ({ id: app.id, name: app.name })),
            noAdmin: org === undefined || !(org.role === 'owner' || org.role === 'admin'),
            // Share
            shareBy: share?.by ?? '',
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
                        await tx.query<{ address: string; updated_at: Date; name: string }>(
                            `SELECT h.address, h.updated_at, p.name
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
            for (const { head, state } of rows) found.push({ appId: head.address.split('/')[2] as string, app: head.name, orgId: place.orgId, org: place.org, updatedAt: head.updated_at, state: state as Json });
        }
        return found;
    }

    async function yourData(user: User, language: Language, query: Readonly<Record<string, string>>): Promise<Json> {
        const sel = query['sel'] ?? '';
        const memberships = await orgs.of(user.id);
        const instances = await instancesOf(user, memberships);
        // A persona is a binding of the person's own records (scope person), by its model, across their apps
        const personas = new Map<string, Array<{ appId: string; app: string; records: number }>>();
        const recordsOf = (state: Json): Array<{ id: string; name: string; amount: string; model: string; records: number }> => {
            const data = isRecord(state['data']) ? state['data'] : {};
            const models = isRecord(state['models']) ? state['models'] : {};
            return Object.entries(data).map(([binding, value]) => {
                const records = Array.isArray(value) ? value.length : isRecord(value) ? Object.keys(value).length : 0;
                return { id: binding, name: binding, amount: String(records), model: typeof models[binding] === 'string' ? (models[binding] as string) : binding, records };
            });
        };
        for (const instance of instances)
            for (const binding of recordsOf(instance.state)) personas.set(binding.model, [...(personas.get(binding.model) ?? []), { appId: instance.appId, app: instance.app, records: binding.records }]);

        const branches: Branch[] = [
            ...instances.map((instance) => ({
                head: { id: `app:${instance.appId}`, kind: 'plain' as const, type: 'app', title: instance.app, ...(instance.org === '' ? { lead: 'ownApps' } : { note: instance.org }) },
                cards: [{ id: `instance:${instance.appId}`, kind: 'plain' as const, type: 'instance', title: '', titleCode: 'yourInstance', note: date(language, instance.updatedAt) }]
            })),
            ...(personas.size === 0
                ? []
                : [
                      {
                          head: { id: 'group:personas', kind: 'branch' as const, type: 'group', title: '', titleCode: 'personas', facts: [{ count: personas.size, unit: 'persona' }] },
                          cards: [...personas.entries()].map(([model, uses]) => ({ id: `persona:${model}`, kind: 'shared' as const, type: 'persona', title: model, uses: uses.length }))
                      }
                  ])
        ];
        const tree = board({ id: 'data', kind: 'plain', type: 'root', title: '', titleCode: 'yourData', facts: [{ count: instances.length, unit: 'instance' }] }, branches, DATA_TYPES, sel, DATA_CODES);
        const [kind, id = ''] = sel.split(/:(.*)/s) as [string, string?];
        const instance = kind === 'app' || kind === 'instance' ? instances.find((each) => each.appId === id) : undefined;
        const persona = kind === 'persona' ? personas.get(id) : undefined;
        const open = instance !== undefined ? 'instance' : persona !== undefined ? 'persona' : 'overview';
        const route = instance !== undefined && isRecord(instance.state['route']) ? instance.state['route'] : {};
        const bindings = instance === undefined ? [] : recordsOf(instance.state);
        return {
            ...tree,
            title: instance?.app ?? (persona !== undefined ? id : ''),
            ...codeFlags('titleCode', instance === undefined && persona === undefined ? 'yourData' : '', TITLE_CODES),
            ...panels(['overview', 'instance', 'persona'], open),
            noConfirm: !(instance !== undefined && query['panel'] === 'reset'),
            appId: instance?.appId ?? '',
            orgId: instance?.orgId ?? '',
            orgName: instance?.org ?? '',
            ...codeFlags('orgNameCode', instance !== undefined && instance.org === '' ? 'ownApps' : '', NAME_CODES),
            screen: typeof route['screen'] === 'string' ? route['screen'] : '',
            saved: instance === undefined ? '' : date(language, instance.updatedAt),
            records: String(bindings.reduce((sum, each) => sum + each.records, 0)),
            bindings: bindings.map(({ id: binding, name, amount }) => ({ id: binding, name, amount })),
            noBindings: bindings.length === 0,
            personaApps: (persona ?? []).map((use) => ({ id: use.appId, name: use.app, amount: String(use.records) })),
            instanceCount: String(instances.length),
            personaCount: String(personas.size)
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
        const rows = [];
        for (const member of members) {
            const visible = await access.visibleApps(member.userId, org.workspaceId);
            const reach = all.filter((app) => visible.has(app.id));
            rows.push({
                id: `member:${member.userId}`,
                name: member.name,
                email: member.email ?? '',
                ...choiceFlags('role', member.role, ORG_ROLES),
                apps: reach.length === all.length ? '' : reach.map((app) => app.name).join(', '),
                ...codeFlags('appsCode', reach.length === all.length ? 'allApps' : reach.length === 0 ? 'noApps' : '', NAME_CODES),
                amount: usd(language, spend.get(member.userId) ?? 0),
                member: true,
                invited: false
            });
        }
        for (const invite of invites)
            rows.push({ id: `invite:${invite.id}`, name: invite.email, email: date(language, invite.expires_at), ...choiceFlags('role', invite.role, ORG_ROLES), apps: '', ...codeFlags('appsCode', '', NAME_CODES), amount: '', member: false, invited: true });
        const spent = await budgets.workspaceSpent(org.workspaceId);
        const budget = (await policies.get(orgId)).monthlyBudget;
        const [kind, id = ''] = sel.split(/:(.*)/s) as [string, string?];
        const member = kind === 'member' ? members.find((each) => each.userId === id) : undefined;
        const invite = kind === 'invite' ? invites.find((each) => each.id === id) : undefined;
        const open = member !== undefined ? 'member' : invite !== undefined ? 'pending' : query['panel'] === 'invited' ? 'invited' : 'invite';
        return {
            title: org.name,
            orgId,
            selected: sel,
            rows,
            memberCount: String(members.length),
            ...countFlags('members', members.length),
            inviteCount: String(invites.length),
            ...countFlags('invites', invites.length),
            noInvites: invites.length === 0,
            spent: round(spent),
            budget: round(budget ?? 0),
            noBudget: budget === undefined,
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
            inviteRole: 'member',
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
        return {
            title: org.name,
            orgId,
            spent: round(spent),
            budget: round(budget ?? 0),
            left: round(budget === undefined ? 0 : Math.max(0, budget - spent)),
            noBudget: budget === undefined,
            hasBudget: budget !== undefined,
            over: budget !== undefined && spent >= budget,
            notOver: !(budget !== undefined && spent >= budget),
            budgetValue: budget ?? 0,
            byPerson: [...byPerson.entries()].sort((a, b) => b[1] - a[1]).map(([userId, dollars]) => ({ id: `u${userId.replaceAll('-', '')}`, name: names.get(userId) ?? '', ...codeFlags('nameCode', names.has(userId) ? '' : 'formerMember', NAME_CODES), amount: usd(language, dollars) })),
            payments: credits.map((credit) => ({ id: `c${credit.id.replaceAll('-', '')}`, name: date(language, credit.at), amount: usd(language, Number(credit.dollars)), ...choiceFlags('kind', credit.kind, CREDIT_KINDS) })),
            yours: round(Math.max(0, (allowance ?? 0) + mine.bought - mine.total)),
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
        return {
            title: org.name,
            orgId,
            selected: sel,
            domains: list.map((each) => ({ id: `domain:${each.domain}`, name: each.domain, verified: each.verifiedAt !== undefined, waiting: each.verifiedAt === undefined, note: each.verifiedAt === undefined ? '' : date(language, new Date(each.verifiedAt)) })),
            noDomains: list.length === 0,
            ...panels(['addPanel', 'domainPanel', 'samlPanel'], open),
            domain: domain?.domain ?? '',
            recordName: domain?.recordName ?? '',
            recordValue: domain?.recordValue ?? '',
            domainVerified: domain?.verifiedAt !== undefined,
            domainWaiting: domain !== undefined && domain.verifiedAt === undefined,
            newDomain: '',
            samlOn: provider?.enabled === true,
            samlOff: provider === undefined || !provider.enabled,
            noSaml: provider === undefined,
            hasSaml: provider !== undefined,
            samlIdp: provider?.entityId ?? '',
            samlRead: provider?.fetchedAt === undefined ? '' : date(language, new Date(provider.fetchedAt)),
            samlError: provider?.fetchError ?? '',
            noSamlError: provider?.fetchError === undefined,
            samlEntityId: '',
            metadataUrl: provider?.metadataUrl ?? '',
            emailAttribute: provider?.emailAttribute ?? '',
            samlEnabled: provider?.enabled === true,
            noOwner: !owner,
            isOwner: owner,
            scimOn: scimStatus !== undefined,
            scimOff: scimStatus === undefined,
            scimUsers: String(scimStatus?.users ?? 0),
            scimHeld: String(scimStatus?.held ?? 0),
            scimGroups: String(scimStatus?.groups ?? 0),
            scimUsed: scimStatus?.lastUsedAt === undefined ? '' : date(language, new Date(scimStatus.lastUsedAt)),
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

