import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Services, UiToolDefinition } from '@punyts/stateui-mcp';
import type { Database } from '@punyts/stateui-pg';
import type { User } from '../accounts/Accounts.js';
import type { Budgets } from '../agent/Budgets.js';
import type { Grants } from '../sharing/Grants.js';
import type { AppAccess } from '../orgs/AppAccess.js';
import type { AppInstances } from '../orgs/Instances.js';
import type { OrgPolicies } from '../orgs/Policies.js';
import type { Membership, Orgs } from '../orgs/Orgs.js';
import type { Hearing } from '../http/raised.js';
import type { PageSpec } from '../pages/PageSpec.js';
import type { SitePages } from '../pages/SitePages.js';
import type { Preferences } from '../prefs/Preferences.js';
import type { Workspaces } from '../workspaces/Workspaces.js';
import type { M2PageName, M2Params } from './urls.js';

/** The five groups of magnetic2's pages, each a folder under src/magnetic2 that one builder owns */
export type M2GroupName = 'person' | 'org' | 'app' | 'parts' | 'locale';

/**
 * The texts of a group in every language Magnetic speaks: English is the source, and each other language has every
 * English key (a missing key fails the typecheck). Keys start with `m2.<group>.`. The pages' English content values
 * (`_text`, `_title`, ...) that are one of these texts get their translations as locales (src/stateui/localize.ts)
 */
export interface M2Texts<K extends string = string> {
    readonly en: Readonly<Record<K, string>>;
    readonly de: Readonly<Record<K, string>>;
    readonly fr: Readonly<Record<K, string>>;
    readonly es: Readonly<Record<K, string>>;
}

/**
 * One page of magnetic2: a StateUI app (its `spec`, a PageSpec registered in SitePages, so an admin edits and publishes
 * it from /admin/pages) shown in the frame's board area, and the client script that drives it.
 *
 * `script` is JavaScript that runs in the browser inside m2.js, written with `m2PageScript` (src/magnetic2/client.ts):
 * it is handed the page (`page.write`, `page.on`, `page.get`, `page.post`, `page.go`, ...) when the page is mounted and
 * every time its route changes. It loads data into `$.data.<ns>` and calls endpoints when the page hears one of its
 * `@id`s: nothing else. No text, layout or styling is decided in it
 */
export interface M2Page {
    readonly spec: PageSpec;
    /** What the script hears of the page's nodes (src/http/raised.ts); its ids are the spec's `required` */
    readonly hearing: Hearing;
    readonly script: string;
}

/** What the server knows of a request at an /m2 address after it checked the person may see it */
export interface M2Place {
    readonly user: User;
    readonly look: Preferences;
    readonly page: M2PageName;
    readonly params: M2Params;
    /** The query of the address: selection (`sel`), an open panel (`panel`), a node (`node`), the agent thread (`agent`) */
    readonly query: Readonly<Record<string, string>>;
    /** The org of the address, or undefined at the person's level and for `me` (the person's own workspace) */
    readonly org?: Membership;
    /** The workspace of the address: the org's, or the person's own for `me`; undefined at the person's level */
    readonly workspaceId?: string;
    /** The app of the address, once it was found where the person may reach it */
    readonly app?: { readonly id: string; readonly name: string; readonly permission: string };
}

/**
 * What the server gives magnetic2's routes: the services the current UI's routes use, so a group's own endpoints reuse
 * them rather than copying them. Groups add JSON endpoints under `/m2/api/<group>/...` through `M2Group.routes`
 */
export interface M2Context {
    readonly db: Database;
    readonly orgs: Orgs;
    readonly access: AppAccess;
    readonly instances: AppInstances;
    readonly policies: OrgPolicies;
    readonly budgets: Budgets;
    readonly grants: Grants;
    readonly workspaces: Workspaces;
    readonly sitePages: SitePages;
    readonly toolsOf: (services: Services) => readonly UiToolDefinition[];
    readonly signedIn: (request: IncomingMessage) => Promise<{ readonly user: User; readonly token: string } | undefined>;
    readonly lookOf: (request: IncomingMessage, userId: string) => Promise<Preferences>;
    /** An app a person reaches: one of their own, or an org's they may at least view */
    readonly reach: (userId: string, appId: string) => Promise<{ readonly services: Services; readonly app: { readonly id: string; readonly name: string }; readonly workspaceId: string; readonly orgId?: string; readonly permission: string } | undefined>;
    readonly readJson: (request: IncomingMessage, limit?: number) => Promise<unknown>;
    readonly sendJson: (response: ServerResponse, status: number, body: unknown) => void;
    /** Sends a page made with `appPage` under the policy of Magnetic's StateUI pages */
    readonly sendAppPage: (request: IncomingMessage, response: ServerResponse, html: string, status?: number) => void;
    readonly sendAsset: (response: ServerResponse, type: string, body: string) => void;
    readonly redirect: (response: ServerResponse, location: string) => void;
    /** The runtime page the host script is given, as the request's browser reaches it */
    readonly runtimeUrl: (request: IncomingMessage) => string;
    /** The hash of the page bundle (`/assets/page/<hash>.js`) */
    readonly pageBundle: string;
    readonly report: (message: string, fields?: Record<string, unknown>) => void;
}

/**
 * A group's own server endpoints: answers true when it handled the request. Called for every request under
 * `/m2/api/<group>/`, after magnetic2 checked the person is signed in; it checks what the person may do itself
 */
export type M2RouteHandler = (request: IncomingMessage, response: ServerResponse, method: string, path: string, who: { readonly user: User }) => Promise<boolean>;

/** A group as its index.ts exports it, and the central registry (src/magnetic2/registry.ts) imports it */
export interface M2Group {
    readonly name: M2GroupName;
    /** Its pages; each page name is one of `M2_PAGES` whose group is this one */
    readonly pages: readonly M2Page[];
    /** Its JSON endpoints under `/m2/api/<group>/` */
    readonly routes?: (context: M2Context) => M2RouteHandler;
    readonly texts: M2Texts;
}
