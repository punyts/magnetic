-- Magnetic's own tables, on top of the browser edge's (@punyts/statenet-pg's STATENET_EDGE_MIGRATIONS) and
-- @punyts/stateui-pg's: the namespaces' workspaces, Magnetic's published pages, editor views, preview errors, app moves,
-- dataset settings and the names of the system and seed owners. A schema change edits this file and the databases are
-- reset (owner, 2026-11-22).

-- The workspace each statenet namespace's app is in (docs/design/statenet-relays.md, "Topology, in steps", 3): the
-- server that takes a namespace over starts its instance there. No row-level security: only Magnetic's servers reach
-- it, and it holds no state
CREATE TABLE statenet_namespace (
    address text NOT NULL,
    workspace_id uuid NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT statenet_namespace_pkey PRIMARY KEY (address)
);

-- Magnetic's own pages as an admin published them (docs/design/magnetic-editable.md): the assembled document and icons
-- a page serves, the app and the parts it reaches that a person's copy is made from, the English of each text at the
-- publish (to drop the translations of texts that changed since), and who published it when. Without a row a page is
-- served from Magnetic's code. `json`, not `jsonb`: key order matters
CREATE TABLE magnetic_page (
    name text NOT NULL,
    stamp text NOT NULL,
    base text NOT NULL,
    document json NOT NULL,
    icons json NOT NULL,
    parts json NOT NULL,
    english json NOT NULL,
    published_by uuid NOT NULL,
    published_at timestamp with time zone NOT NULL,
    CONSTRAINT magnetic_page_pkey PRIMARY KEY (name)
);

-- Where each person left a view of the editor, per app (docs/design/magnetic-statenet-diagram.md): Statenet's pan and
-- zoom, so it opens as they left it in any browser. Keyed by person, not workspace, so it has no row-level security.
-- `app_id` is text, as in share_answer; `value` is json, as StateUI JSON is
CREATE TABLE editor_view (
    user_id uuid NOT NULL,
    app_id text NOT NULL,
    view text NOT NULL,
    value json NOT NULL,
    kept_at timestamp with time zone NOT NULL,
    CONSTRAINT editor_view_view_check CHECK ((view = ANY (ARRAY['statenet'::text, 'screens'::text]))),
    CONSTRAINT editor_view_pkey PRIMARY KEY (user_id, app_id, view)
);

-- Each app's preview errors (src/storage/workspace/): an edge store, not state, with the workspace row-level
-- security of stateui-pg's tables
-- The bounded runtime error log of an app, oldest first, each error with the view load it came from
CREATE TABLE preview_error (
    workspace_id uuid NOT NULL,
    app_id uuid NOT NULL,
    entries json NOT NULL,
    PRIMARY KEY (workspace_id, app_id)
);

ALTER TABLE preview_error ENABLE ROW LEVEL SECURITY;
ALTER TABLE preview_error FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_rows ON preview_error USING (workspace_id = ANY (app_workspace_ids())) WITH CHECK (workspace_id = ANY (app_workspace_ids()));

-- An app being moved from a person's own workspace into an org's (src/orgs/AppAccess.ts): written before its parts are
-- copied, given what the copy made (`copied`), marked `moved` in the transaction that moves its preview errors, chats and
-- links, and deleted once the personal app is. A move tried again goes on from where its row says it stopped
CREATE TABLE app_move (
    user_id uuid NOT NULL,
    app_id text NOT NULL,
    org_id uuid NOT NULL,
    copied json,
    moved boolean NOT NULL DEFAULT false,
    started_at timestamp with time zone NOT NULL,
    CONSTRAINT app_move_pkey PRIMARY KEY (user_id, app_id)
);

-- What people using a workspace's apps may do to one of its datasets (docs/design/statenet-requests.md, R3c): write it,
-- or request changes that wait request_days for the owner. Keyed by the data part's id, so a rename keeps it; a
-- dataset without a row is written.
CREATE TABLE dataset_setting (
    workspace_id uuid NOT NULL,
    part_id uuid NOT NULL,
    bound_rights text NOT NULL,
    request_days integer NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    updated_by uuid,
    CONSTRAINT dataset_setting_pkey PRIMARY KEY (workspace_id, part_id),
    CONSTRAINT dataset_setting_rights_check CHECK ((bound_rights = ANY (ARRAY['write'::text, 'request'::text]))),
    CONSTRAINT dataset_setting_days_check CHECK (((request_days >= 1) AND (request_days <= 30)))
);
ALTER TABLE dataset_setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE dataset_setting FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_rows ON dataset_setting USING (workspace_id = ANY (app_workspace_ids())) WITH CHECK (workspace_id = ANY (app_workspace_ids()));

INSERT INTO statenet_system_owner (id, name, owner_number) VALUES
    ('00000000-0000-4000-8000-000000000000', 'Magnetic', 1),
    ('00000000-0000-4000-8000-000000000002', 'Demo', 2),
    ('00000000-0000-4000-8000-000000000003', 'Showcase', 3),
    ('00000000-0000-4000-8000-000000000004', 'Library', 4),
    ('00000000-0000-4000-8000-000000000001', 'Magnetic pages', 100);

