// Magnetic's org pages as apps (docs/design/magnetic-pages-stateui.md): Your orgs (`/settings/orgs`), an org
// (`/settings/orgs/<id>`, one screen per role: home for members and builders, admin, owner), a member's state for
// support, an invite (`/invites/<token>`) and Shared by me (`/settings/shared`). The server writes each page's data in
// the person's language (statenet's src/edge/orgs/OrgApp.ts); every change is a request to the route the page's form
// posted to, whose answer says where to go, or why not.
import { blank, factRules, none } from './facts.mjs';
import { brand, field } from './pages.mjs';
import { o, ORG_TEXTS } from './orgTexts.mjs';

const AT = '{{ now() }}';
const go = (target) => ({ command: 'navigate', target });
const whenThere = (name, path, ...commands) => ({ [`rules.${name}`]: { when: { path, if: '!empty($trigger)' }, do: commands } });
/** A rule on each change of a flag a button toggles: every press flips it */
const onToggle = (name, path, ...commands) => ({ [`rules.${name}`]: { when: { path, if: '$trigger == true || $trigger == false' }, do: commands } });
/** A request: written whole into its effect's holder, as the data the server writes carries no holder */
const ask = (at, name, value) => ({ command: 'set', target: `${at}.${name}`, value: { request: { ...value, at: AT } } });
const set = (target, value) => ({ command: 'set', target, value });
/** A press that flips a flag of the page's data */
const flips = (target) => ({ press: { command: 'toggle', target } });
/** A row's press that copies the row (or one value of it) to `target` */
const copies = (target, from = '$row') => ({ press: { command: 'set', target, from } });

const text = (name) => field(name, 'string', '');
const flag = (name, value = false) => field(name, 'boolean', value);
const strings = (...names) => names.map((name) => ({ op: 'set', field: name, type: 'string' }));
const booleans = (...names) => names.map((name) => ({ op: 'set', field: name, type: 'boolean' }));

const row = (children, extra = {}) => ({ component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'end', wrap: true }, children, ...extra });
const column = (children, extra = {}) => ({ component: 'panel', padding: 'none', layout: { type: 'column', gap: 'sm' }, children, ...extra });
const box = (title, description, children, extra = {}) => ({
    component: 'panel',
    variant: 'outline',
    layout: { type: 'column', gap: 'md' },
    // The heading and its description are the box's first children: a panel draws no header of its own
    children: {
        heading: { component: 'text', textRole: 'heading', _text: title },
        ...(description !== undefined && { description: { component: 'text', textRole: 'caption', muted: true, _text: description } }),
        ...children
    },
    ...extra
});
const caption = (linked) => ({ component: 'text', textRole: 'caption', '<-_text': linked });
const line = (words) => ({ component: 'text', textRole: 'caption', _text: words });
const button = (title, on, extra = {}) => ({ component: 'button', size: 'sm', _title: title, on, ...extra });
const danger = (title, on, extra = {}) => button(title, on, { variant: 'soft', tone: 'danger', ...extra });
const textField = (label, value, extra = {}) => ({ component: 'textField', _label: label, '<-value': value, ...extra });
const readonly = (label, value) => ({ component: 'textField', readonly: true, _label: label, titlePosition: 'hidden', '<-value': value });
const select = (label, options, value, extra = {}) => ({ component: 'selectField', _label: label, '<-options': options, optionValue: 'id', optionLabel: 'name', '<-value': value, ...extra });
const toggle = (label, checked, extra = {}) => ({ component: 'switchField', _label: label, '<-checked': checked, ...extra });
const alert = (tone, linked, hidden, extra = {}) => ({ component: 'alert', tone, '<-_text': linked, '<-hidden': hidden, ...extra });
/**
 * A list of records, each row `rowNode`. A list draws its rows at one height, `lines` control heights: a row's texts
 * are cut to it, so a narrow window wraps nothing over the next row
 */
const list = (items, rowNode, empty, lines = 2) => ({
    component: 'list',
    '<-items': items,
    overflow: 'visible',
    divided: true,
    theme: { recordlist: { row: `calc({size.control.md} * ${lines})` } },
    ...(empty !== undefined && { _empty: empty }),
    row: { component: 'panel', padding: 'sm', layout: { type: 'column', gap: 'none' }, children: rowNode }
});
/** A row of a list: its texts on the left, cut to one line each, and its controls on the right */
const entry = (texts, controls = {}, extra = {}) => ({
    component: 'panel',
    padding: 'none',
    layout: { type: 'row', gap: 'sm', align: 'center' },
    children: { texts: { component: 'panel', padding: 'none', layout: { type: 'column', gap: 'none' }, placement: { grow: 1 }, children: texts }, ...controls },
    ...extra
});
const heading = (linked) => ({ component: 'text', textRole: 'heading', truncate: 1, '<-_text': linked });
const cut = (linked) => ({ component: 'text', textRole: 'caption', truncate: 1, '<-_text': linked });
const tab = (title, icon, children) => ({ component: 'panel', padding: 'none', placement: { _tab: title, icon }, layout: { type: 'column', gap: 'md' }, children });

/** A page: Magnetic's name, the page's buttons, its title and what goes under it; in ten of twelve columns */
function page(at, buttons, children, span = 10) {
    return {
        component: 'panel',
        padding: 'lg',
        layout: { type: 'grid', cols: 12, collapseBelow: 'md' },
        children: {
            page: {
                component: 'panel',
                padding: 'none',
                placement: { col: span === 10 ? 2 : 4, span },
                layout: { type: 'column', gap: 'md' },
                children: {
                    head: { component: 'panel', padding: 'none', layout: { type: 'row', gap: 'sm', align: 'center', wrap: true }, children: { brand: { ...brand(), placement: { grow: 1, basis: '260px' } }, ...buttons } },
                    title: { component: 'text', textRole: 'title', element: 'h1', '<-_text': `${at}.title` },
                    under: { component: 'text', textRole: 'caption', '<-_text': `${at}.under`, '<-hidden': `${at}.noUnder` },
                    notice: alert('success', `${at}.notice`, `${at}.noNotice`),
                    error: alert('danger', `${at}.error`, `${at}.noError`),
                    ...children
                }
            }
        }
    };
}

/** The fields every page's data has: its title, the line under it, its notice and error, and whether they show */
const PAGE_FIELDS = [text('title'), text('under'), flag('noUnder', true), text('notice'), flag('noNotice', true), text('error'), flag('noError', true)];
/** The line under the title, the notice and the error each show while there is one */
const pageFacts = (at, more = {}) => factRules({ [`${at}.noUnder`]: blank(`${at}.under`), [`${at}.noNotice`]: blank(`${at}.notice`), [`${at}.noError`]: blank(`${at}.error`), ...more });

/** A refusal shows as the page's error, and the picks that made it are cleared so the same press works again */
const refused = (at, name, picks = []) => whenThere(`${name}-error`, `${at}.${name}.error`, set(`${at}.error`, '{{ $trigger.reason }}'), set(`${at}.notice`, ''), ...picks.map((pick) => set(`${at}.${pick}`, '')));
const answered = (at, name) => whenThere(`${name}-next`, `${at}.${name}.value.next`, go(`${at}.${name}.value.next`));
const posted = (at, name, route) => ({
    [`effects.${name}`]: { request: `${at}.${name}.request`, method: 'POST', route, status: `${at}.${name}.status`, value: `${at}.${name}.value`, error: `${at}.${name}.error` }
});

/* ---------- Your orgs ---------- */

const L = '$.data.orgs';

export function orgsApp() {
    return {
        name: 'magnetic-orgs',
        texts: ORG_TEXTS,
        models: {
            'magnetic-orgs': [...PAGE_FIELDS, field('make', 'object', {}), text('name'), text('slug'), text('open'), flag('doHome'), flag('doMake')],
            'magnetic-org-entry': strings('id', 'name', 'role', 'href')
        },
        create: {
            name: 'magnetic-orgs',
            title: o('orgs.title'),
            data: { orgs: { model: 'magnetic-orgs', scope: 'person' }, orgList: { model: 'magnetic-org-entry', scope: 'person' } },
            home: page(
                L,
                { home: { component: 'button', variant: 'ghost', size: 'sm', _title: o('orgs.back'), on: flips(`${L}.doHome`) } },
                {
                    list: list('$.data.orgList', { entry: entry({ name: heading('$row.name'), role: cut('$row.role') }, { open: button(o('orgs.open'), copies(`${L}.open`, '$row.href')) }) }, o('orgs.none'), 2),
                    make: box(o('orgs.makeTitle'), undefined, {
                        name: textField(o('orgs.name'), `${L}.name`),
                        slug: textField(o('orgs.slug'), `${L}.slug`),
                        go: { component: 'button', _title: o('orgs.make'), on: flips(`${L}.doMake`) }
                    })
                },
                6
            )
        },
        logic: {
            ...pageFacts(L),
            ...onToggle('home', `${L}.doHome`, go('/')),
            ...whenThere('open', `${L}.open`, go(`${L}.open`)),
            ...onToggle('make', `${L}.doMake`, ask(L, 'make', { name: `{{ ${L}.name }}`, slug: `{{ ${L}.slug }}` })),
            ...posted(L, 'make', '/settings/orgs'),
            ...answered(L, 'make'),
            ...refused(L, 'make')
        },
        sample: {
            [L]: { title: 'Your orgs', under: o('orgs.intro'), noUnder: false, noNotice: true, noError: true },
            '$.data.orgList': { acme: { id: 'acme', name: 'Acme', role: 'Owner', href: '/settings/orgs/acme' }, studio: { id: 'studio', name: 'Studio', role: 'Builder', href: '/settings/orgs/studio' } }
        }
    };
}

/* ---------- An org ---------- */

const O = '$.data.org';

/**
 * The org page's settings from its facts: the section it opens on, a form or list shown while it has records, Leave
 * while SCIM did not add the person, moving apps in while the person builds, SSO's settings while the deployment offers
 * it, an invite's link and a SCIM token once made, and SCIM's switch by whether it has a token
 */
const ORG_FACTS = {
    // The page opens on the section of the change that was made, or People
    [`${O}.section`]: [`${O}.opensOn`, `${O}.opensOn`],
    [`${O}.noLeave`]: [`${O}.scimMember`, `${O}.scimMember == true`],
    [`${O}.notBuilder`]: [`${O}.builder`, `${O}.builder != true`],
    [`${O}.noOwnApps`]: none('$.data.ownApps'),
    [`${O}.noAppUsers`]: none('$.data.appUsers'),
    [`${O}.noRoleForm`]: none('$.data.changeable'),
    [`${O}.noGroupForm`]: none('$.data.groupOptions'),
    [`${O}.noInviteGroups`]: none('$.data.inviteGroups'),
    [`${O}.noManaged`]: none('$.data.managedApps'),
    [`${O}.noScim`]: [`${O}.scimOn`, `${O}.scimOn != true`],
    [`${O}.hasSso`]: [`${O}.ssoAvailable`, `${O}.ssoAvailable == true`],
    [`${O}.noSso`]: [`${O}.ssoAvailable`, `${O}.ssoAvailable != true`],
    [`${O}.noSamlStatus`]: blank(`${O}.samlStatus`),
    [`${O}.noMetadataKeep`]: blank(`${O}.samlStatus`),
    [`${O}.noSamlError`]: blank(`${O}.samlError`),
    [`${O}.noInvited`]: blank(`${O}.invitedLine`),
    [`${O}.noScimToken`]: blank(`${O}.scimToken`),
    // SCIM is on while it has a token: the one the page was served with (its counts) or one just made
    [`${O}.scimIsOn`]: [[`${O}.scimCounts`, `${O}.scimToken`], `(${O}.scimCounts ?? '') != '' || (${O}.scimToken ?? '') != ''`],
    [`${O}.scimIsOff`]: [[`${O}.scimCounts`, `${O}.scimToken`], `(${O}.scimCounts ?? '') == '' && (${O}.scimToken ?? '') == ''`]
};
/** The org page's own fields: what it shows, what the person types, the request and the flags its buttons flip */
const ORG_FIELDS = [
    ...PAGE_FIELDS,
    field('change', 'object', {}),
    field('section', 'string', 'people'),
    field('opensOn', 'string', 'people'),
    ...['id', 'slug', 'invitedLine', 'invitedLink', 'scimToken', 'groupName', 'inviteEmail', 'inviteRole', 'appName', 'moveApp', 'agentWebDomains', 'monthlyBudget', 'retentionDays', 'ownerSso', 'domain', 'ssoLine', 'redirectUri', 'issuer', 'clientId', 'clientSecret', 'samlLine', 'samlStatus', 'samlError', 'entityId', 'metadataUrl', 'metadataXml', 'emailAttribute', 'scimLine', 'scimBaseUrl', 'scimCounts', 'spendLine', 'confirm', 'exportHref', 'open', 'rolePerson', 'roleValue', 'groupPick', 'groupPerson', 'accessApp', 'accessWho'].map(text),
    field('accessPermission', 'string', 'use'),
    ...['pickRemove', 'pickOpen', 'pickVerify', 'pickRemoveDomain'].map((name) => field(name, 'object', {})),
    field('inviteGroups', 'array', []),
    field('agentModels', 'array', []),
    ...['noInvited', 'noScimToken', 'noLeave', 'notBuilder', 'noOwnApps', 'noInviteGroups', 'noAppUsers', 'noScim', 'noSso', 'hasSso', 'noSamlError', 'noSamlStatus', 'noMetadataKeep', 'scimIsOn', 'scimIsOff', 'noRoleForm', 'noGroupForm', 'noManaged'].map((name) => flag(name, true)),
    ...['externalLinks', 'grantsInOrg', 'connections', 'autoJoin', 'requireSso', 'agentWeb', 'ssoEnabled', 'samlEnabled', 'ssoAvailable', 'scimOn', 'scimMember', 'builder'].map((name) => flag(name)),
    ...['doHome', 'doAll', 'doRole', 'doGroup', 'doUngroup', 'doAccess', 'doLeave', 'doMakeGroup', 'doInvite', 'doMakeApp', 'doMoveIn', 'doPolicy', 'doAddDomain', 'doSso', 'doSaml', 'doScimOn', 'doScimToken', 'doScimOff', 'doExport', 'doDelete'].map((name) => flag(name))
];

const ORG_MODELS = {
    'magnetic-org': ORG_FIELDS,
    'magnetic-org-member': [...strings('id', 'name', 'line'), ...booleans('noRemove')],
    'magnetic-org-group': strings('id', 'name', 'people'),
    'magnetic-org-app': [...strings('id', 'name', 'line', 'access', 'href', 'openTitle', 'openNext'), ...booleans('noManage')],
    'magnetic-org-app-user': [...strings('id', 'name', 'line', 'href'), ...booleans('noLink')],
    'magnetic-org-domain': [...strings('id', 'domain', 'status', 'record'), ...booleans('verified')],
    'magnetic-org-spend': strings('id', 'person', 'app', 'dollars', 'requests'),
    'magnetic-org-event': strings('id', 'when', 'who', 'what', 'detail'),
    'magnetic-org-option': strings('id', 'name')
};

const ORG_DATA = {
    org: { model: 'magnetic-org', scope: 'person' },
    members: { model: 'magnetic-org-member', scope: 'person' },
    groups: { model: 'magnetic-org-group', scope: 'person' },
    apps: { model: 'magnetic-org-app', scope: 'person' },
    appUsers: { model: 'magnetic-org-app-user', scope: 'person' },
    domains: { model: 'magnetic-org-domain', scope: 'person' },
    spend: { model: 'magnetic-org-spend', scope: 'person' },
    audit: { model: 'magnetic-org-event', scope: 'person' },
    people: { model: 'magnetic-org-option', scope: 'person' },
    roles: { model: 'magnetic-org-option', scope: 'person' },
    changeable: { model: 'magnetic-org-option', scope: 'person' },
    groupOptions: { model: 'magnetic-org-option', scope: 'person' },
    managedApps: { model: 'magnetic-org-option', scope: 'person' },
    principals: { model: 'magnetic-org-option', scope: 'person' },
    permissions: { model: 'magnetic-org-option', scope: 'person' },
    inviteRoles: { model: 'magnetic-org-option', scope: 'person' },
    inviteGroups: { model: 'magnetic-org-option', scope: 'person' },
    ownApps: { model: 'magnetic-org-option', scope: 'person' },
    models: { model: 'magnetic-org-option', scope: 'person' }
};

function peopleTab(role) {
    const admin = role !== 'member';
    return tab(o('orgs.section.people'), 'users', {
        members: box(o('orgs.membersTitle'), o('orgs.membersText'), {
            list: list('$.data.members', { entry: entry({ name: heading('$row.name'), line: cut('$row.line') }, { remove: danger(o('orgs.remove'), copies(`${O}.pickRemove`), { '<-hidden': '$row.noRemove' }) }) }, undefined, 2),
            ...(admin && {
                role: row(
                    {
                        person: select(o('orgs.person'), '$.data.changeable', `${O}.rolePerson`, { placement: { grow: 1 } }),
                        role: select(o('orgs.role'), '$.data.roles', `${O}.roleValue`, { width: '16ch' }),
                        save: button(o('orgs.save'), flips(`${O}.doRole`))
                    },
                    { '<-hidden': `${O}.noRoleForm` }
                )
            }),
            leave: danger(o('orgs.leave'), flips(`${O}.doLeave`), { '<-hidden': `${O}.noLeave` })
        }),
        groups: box(o('orgs.groupsTitle'), o('orgs.groupsText'), {
            list: list('$.data.groups', { entry: entry({ name: heading('$row.name'), people: cut('$row.people') }) }, o('orgs.noGroups'), 2),
            ...(admin && {
                members: row(
                    {
                        group: select(o('orgs.groupsTitle'), '$.data.groupOptions', `${O}.groupPick`, { width: '20ch' }),
                        person: select(o('orgs.person'), '$.data.people', `${O}.groupPerson`, { placement: { grow: 1 } }),
                        add: button(o('orgs.addToGroup'), flips(`${O}.doGroup`)),
                        remove: danger(o('orgs.remove'), flips(`${O}.doUngroup`))
                    },
                    { '<-hidden': `${O}.noGroupForm` }
                ),
                make: row({ name: textField(o('orgs.groupName'), `${O}.groupName`, { placement: { grow: 1 } }), go: button(o('orgs.makeGroup'), flips(`${O}.doMakeGroup`)) })
            })
        }),
        ...(admin && {
            invite: box(o('orgs.invitesTitle'), o('orgs.invitesText'), {
                invited: {
                    component: 'panel',
                    variant: 'outline',
                    '<-hidden': `${O}.noInvited`,
                    layout: { type: 'column', gap: 'sm' },
                    children: { line: { component: 'text', '<-_text': `${O}.invitedLine` }, link: readonly(o('orgs.invitesTitle'), `${O}.invitedLink`), waits: line(o('orgs.inviteWaits')) }
                },
                email: textField(o('orgs.email'), `${O}.inviteEmail`),
                role: select(o('orgs.role'), '$.data.inviteRoles', `${O}.inviteRole`),
                groups: { component: 'multiSelectField', _label: o('orgs.inviteGroups'), '<-options': '$.data.inviteGroups', optionValue: 'id', optionLabel: 'name', '<-value': `${O}.inviteGroups`, '<-hidden': `${O}.noInviteGroups` },
                go: { component: 'button', _title: o('orgs.invite'), on: flips(`${O}.doInvite`) }
            })
        })
    });
}

function appsTab() {
    return tab(o('orgs.appsTitle'), 'apps', {
        about: line(o('orgs.appsText')),
        list: list(
            '$.data.apps',
            {
                entry: entry(
                    { name: heading('$row.name'), line: cut('$row.line'), access: cut('$row.access') },
                    {
                        org: { component: 'button', size: 'sm', variant: 'ghost', '<-_title': '$row.openTitle', '<-hidden': '$row.noManage', on: copies(`${O}.pickOpen`) },
                        open: button(o('orgs.open'), copies(`${O}.open`, '$row.href'))
                    }
                )
            },
            o('orgs.noApps'),
            2.75
        ),
        access: row(
            {
                app: select(o('orgs.app'), '$.data.managedApps', `${O}.accessApp`, { width: '20ch' }),
                who: select(o('orgs.who'), '$.data.principals', `${O}.accessWho`, { placement: { grow: 1 } }),
                permission: select(o('orgs.permission'), '$.data.permissions', `${O}.accessPermission`, { width: '14ch' }),
                give: button(o('orgs.give'), flips(`${O}.doAccess`))
            },
            { '<-hidden': `${O}.noManaged` }
        ),
        users: box(o('orgs.usersTitle'), undefined, {
            list: list('$.data.appUsers', { entry: entry({ name: heading('$row.name'), line: cut('$row.line') }, { see: button(o('orgs.openInstance'), copies(`${O}.open`, '$row.href'), { '<-hidden': '$row.noLink' }) }) }, undefined, 2)
        }, { '<-hidden': `${O}.noAppUsers` }),
        build: column(
            {
                make: row({ name: textField(o('orgs.makeApp'), `${O}.appName`, { _placeholder: o('orgs.appPlaceholder'), placement: { grow: 1 } }), go: button(o('orgs.make'), flips(`${O}.doMakeApp`)) }),
                move: column(
                    {
                        pick: row({ app: select(o('orgs.moveIn'), '$.data.ownApps', `${O}.moveApp`, { placement: { grow: 1 } }), go: button(o('orgs.moveButton'), flips(`${O}.doMoveIn`)) }),
                        about: line(o('orgs.moveText'))
                    },
                    { '<-hidden': `${O}.noOwnApps` }
                )
            },
            { '<-hidden': `${O}.notBuilder` }
        )
    });
}

function policiesTab(role) {
    return tab(o('orgs.policyTitle'), 'shield', {
        sharing: box(o('orgs.policyGroup.sharing'), undefined, {
            links: toggle(o('orgs.policy.externalLinks'), `${O}.externalLinks`),
            grants: toggle(o('orgs.policy.grantsInOrg'), `${O}.grantsInOrg`),
            connections: toggle(o('orgs.policy.connections'), `${O}.connections`)
        }),
        joining: box(o('orgs.policyGroup.joining'), undefined, {
            autoJoin: toggle(o('orgs.policy.autoJoin'), `${O}.autoJoin`),
            scim: { ...line(o('orgs.scimAutoJoin')), '<-hidden': `${O}.noScim` },
            requireSso: toggle(o('orgs.policy.requireSso'), `${O}.requireSso`, role === 'owner' ? {} : { disabled: true })
        }),
        agent: box(o('orgs.policyGroup.agent'), undefined, {
            models: { component: 'multiSelectField', _label: o('orgs.policy.models'), '<-options': '$.data.models', optionValue: 'id', optionLabel: 'name', '<-value': `${O}.agentModels` },
            web: toggle(o('orgs.policy.agentWeb'), `${O}.agentWeb`),
            domains: { component: 'textareaField', rows: 3, _label: o('orgs.policy.agentWebDomains'), _placeholder: 'docs.example.com', '<-value': `${O}.agentWebDomains` },
            budget: textField(o('orgs.policy.budget'), `${O}.monthlyBudget`)
        }),
        data: box(o('orgs.policyGroup.data'), undefined, { retention: textField(o('orgs.policy.retention'), `${O}.retentionDays`) }),
        save: { component: 'button', _title: o('orgs.save'), on: flips(`${O}.doPolicy`) }
    });
}

function signInTab(role) {
    const owner = role === 'owner';
    return tab(o('orgs.section.signin'), 'key', {
        domains: box(o('orgs.domainsTitle'), o('orgs.domainsText'), {
            list: list(
                '$.data.domains',
                {
                    entry: entry(
                        { domain: heading('$row.domain'), status: cut('$row.status') },
                        owner ? { verify: button(o('orgs.verify'), copies(`${O}.pickVerify`), { '<-hidden': '$row.verified' }), remove: danger(o('orgs.remove'), copies(`${O}.pickRemoveDomain`)) } : {}
                    ),
                    record: { component: 'textField', readonly: true, _label: 'TXT', titlePosition: 'hidden', '<-value': '$row.record', '<-hidden': '$row.verified' }
                },
                o('orgs.noDomains'),
                3.5
            ),
            ...(owner && { add: row({ domain: textField(o('orgs.domain'), `${O}.domain`, { _placeholder: 'example.com', placement: { grow: 1 } }), go: button(o('orgs.addDomain'), flips(`${O}.doAddDomain`)) }) })
        }),
        sso: box(o('orgs.ssoTitle'), o('orgs.samlOneKind'), {
            unavailable: { ...line(o('orgs.ssoUnavailable')), '<-hidden': `${O}.hasSso` },
            set: column(
                {
                    about: line(o('orgs.ssoText')),
                    redirect: readonly(o('orgs.ssoTitle'), `${O}.redirectUri`),
                    now: { component: 'text', '<-_text': `${O}.ssoLine` },
                    ...(owner && {
                        issuer: textField(o('orgs.issuer'), `${O}.issuer`, { _placeholder: 'https://' }),
                        client: textField(o('orgs.clientId'), `${O}.clientId`),
                        secret: textField(o('orgs.clientSecret'), `${O}.clientSecret`, { inputType: 'password' }),
                        enabled: toggle(o('orgs.ssoEnabled'), `${O}.ssoEnabled`),
                        save: button(o('orgs.save'), flips(`${O}.doSso`))
                    })
                },
                { '<-hidden': `${O}.noSso` }
            )
        }),
        saml: box(o('orgs.samlTitle'), o('orgs.samlText'), {
            entity: readonly(o('orgs.samlTitle'), `${O}.entityId`),
            now: { component: 'text', '<-_text': `${O}.samlLine` },
            status: { ...caption(`${O}.samlStatus`), '<-hidden': `${O}.noSamlStatus` },
            fetchError: alert('danger', `${O}.samlError`, `${O}.noSamlError`),
            ...(owner && {
                url: textField(o('orgs.metadataUrl'), `${O}.metadataUrl`, { _placeholder: 'https://' }),
                xml: { component: 'textareaField', rows: 4, _label: o('orgs.metadataXml'), '<-value': `${O}.metadataXml` },
                keep: { ...line(o('orgs.metadataKeep')), '<-hidden': `${O}.noMetadataKeep` },
                attribute: textField(o('orgs.emailAttribute'), `${O}.emailAttribute`),
                enabled: toggle(o('orgs.ssoEnabled'), `${O}.samlEnabled`),
                save: button(o('orgs.save'), flips(`${O}.doSaml`))
            })
        }),
        ...(owner && {
            scim: box(o('orgs.scimTitle'), o('orgs.scimText'), {
                now: { component: 'text', '<-_text': `${O}.scimLine` },
                enable: { component: 'button', size: 'sm', _title: o('orgs.scimEnable'), on: flips(`${O}.doScimOn`), '<-hidden': `${O}.scimIsOn` },
                on: column(
                    {
                        base: line(o('orgs.scimBaseUrl')),
                        url: readonly(o('orgs.scimTitle'), `${O}.scimBaseUrl`),
                        counts: caption(`${O}.scimCounts`),
                        token: button(o('orgs.scimNewToken'), flips(`${O}.doScimToken`)),
                        offText: line(o('orgs.scimDisableText')),
                        off: danger(o('orgs.scimDisable'), flips(`${O}.doScimOff`))
                    },
                    { '<-hidden': `${O}.scimIsOff` }
                )
            })
        })
    });
}

const spendTab = () =>
    tab(o('orgs.section.spend'), 'coins', {
        title: { component: 'text', textRole: 'heading', _text: o('orgs.spendTitle') },
        total: { component: 'text', '<-_text': `${O}.spendLine` },
        table: {
            component: 'table',
            stackBelow: 'sm',
            '<-items': '$.data.spend',
            striped: true,
            columns: { person: { _title: o('orgs.person'), field: 'person' }, app: { _title: o('orgs.app'), field: 'app' }, dollars: { _title: o('orgs.dollars'), field: 'dollars', align: 'end' }, requests: { _title: o('orgs.requests'), field: 'requests', align: 'end', hideBelow: 'md' } }
        }
    });

const auditTab = () =>
    tab(o('orgs.auditTitle'), 'history', {
        about: line(o('orgs.auditText')),
        table: {
            component: 'table',
            stackBelow: 'sm',
            '<-items': '$.data.audit',
            striped: true,
            columns: { when: { _title: o('orgs.when'), field: 'when', width: '160px' }, who: { _title: o('orgs.who'), field: 'who' }, what: { _title: o('orgs.what'), field: 'what' }, detail: { _title: o('orgs.detail'), field: 'detail', hideBelow: 'md' } }
        }
    });

const dangerTab = () =>
    tab(o('orgs.dangerTitle'), 'alert-triangle', {
        export: { component: 'button', variant: 'soft', _title: o('orgs.export'), on: flips(`${O}.doExport`) },
        about: line(o('orgs.deleteText')),
        delete: row({ confirm: textField(o('orgs.confirm'), `${O}.confirm`, { '<-_placeholder': `${O}.slug`, placement: { grow: 1 } }), go: danger(o('orgs.delete'), flips(`${O}.doDelete`)) })
    });

/** An org's page for a role: members and builders see People and Apps; admins also policies, sign-in, spend and the audit log; owners also export and delete */
function orgScreen(role) {
    const admin = role !== 'member';
    return page(
        O,
        {
            all: { component: 'button', variant: 'ghost', size: 'sm', _title: o('orgs.all'), on: flips(`${O}.doAll`) },
            home: { component: 'button', variant: 'ghost', size: 'sm', _title: o('orgs.back'), on: flips(`${O}.doHome`) }
        },
        {
            scimToken: {
                component: 'panel',
                variant: 'outline',
                '<-hidden': `${O}.noScimToken`,
                layout: { type: 'column', gap: 'sm' },
                children: { line: { component: 'text', _text: o('orgs.scimTokenOnce') }, token: readonly(o('orgs.scimTitle'), `${O}.scimToken`) }
            },
            tabs: {
                component: 'tabs',
                '<-active': `${O}.section`,
                children: {
                    people: peopleTab(role),
                    apps: appsTab(),
                    ...(admin && { policies: policiesTab(role), signin: signInTab(role), spend: spendTab(), audit: auditTab() }),
                    ...(role === 'owner' && { danger: dangerTab() })
                }
            }
        }
    );
}

/** A change of the org: one request to its page, with what to do in `do` */
const change = (what, fields = {}) => ask(O, 'change', { org: `{{ ${O}.id }}`, do: what, ...fields });
const value = (name) => `{{ ${O}.${name} }}`;
const PICKS = ['pickRemove', 'pickOpen', 'pickVerify', 'pickRemoveDomain', 'open'];

export function orgApp() {
    return {
        name: 'magnetic-org',
        texts: ORG_TEXTS,
        models: ORG_MODELS,
        create: { name: 'magnetic-org', title: o('orgs.pageTitle'), data: ORG_DATA, home: orgScreen('member') },
        screens: { admin: orgScreen('admin'), owner: orgScreen('owner') },
        logic: {
            ...pageFacts(O, ORG_FACTS),
            ...onToggle('home', `${O}.doHome`, go('/')),
            ...onToggle('all', `${O}.doAll`, go('/settings/orgs')),
            ...onToggle('export', `${O}.doExport`, go(`${O}.exportHref`)),
            ...whenThere('open', `${O}.open`, go(`${O}.open`)),
            // People
            ...onToggle('role', `${O}.doRole`, change('role', { userId: value('rolePerson'), role: value('roleValue') })),
            ...whenThere('remove', `${O}.pickRemove`, change('remove', { userId: '{{ $trigger.id }}' })),
            ...onToggle('leave', `${O}.doLeave`, change('leave')),
            ...onToggle('make-group', `${O}.doMakeGroup`, change('makeGroup', { name: value('groupName') })),
            ...onToggle('group', `${O}.doGroup`, change('group', { groupId: value('groupPick'), userId: value('groupPerson') })),
            ...onToggle('ungroup', `${O}.doUngroup`, change('ungroup', { groupId: value('groupPick'), userId: value('groupPerson') })),
            ...onToggle('invite', `${O}.doInvite`, change('invite', { email: value('inviteEmail'), role: value('inviteRole'), groups: `{{ join(${O}.inviteGroups, ',') }}` })),
            // Apps
            ...onToggle('access', `${O}.doAccess`, change('access', { appId: value('accessApp'), principal: value('accessWho'), permission: value('accessPermission') })),
            ...whenThere('open-to-org', `${O}.pickOpen`, change('open', { appId: '{{ $trigger.id }}', open: '{{ $trigger.openNext }}' })),
            ...onToggle('make-app', `${O}.doMakeApp`, change('makeApp', { name: value('appName') })),
            ...onToggle('move-in', `${O}.doMoveIn`, change('moveIn', { appId: value('moveApp') })),
            // Policies: the switches go as true or false, the models as one comma-separated field
            ...onToggle(
                'policy',
                `${O}.doPolicy`,
                change('policy', {
                    ...Object.fromEntries(['externalLinks', 'grantsInOrg', 'connections', 'autoJoin', 'requireSso', 'agentWeb'].map((name) => [name, value(name)])),
                    sso: value('ownerSso'),
                    agentModels: `{{ join(${O}.agentModels, ',') }}`,
                    agentWebDomains: value('agentWebDomains'),
                    monthlyBudget: value('monthlyBudget'),
                    retentionDays: value('retentionDays')
                })
            ),
            // Domains and sign-in
            ...onToggle('add-domain', `${O}.doAddDomain`, change('addDomain', { domain: value('domain') })),
            ...whenThere('verify-domain', `${O}.pickVerify`, change('verifyDomain', { domain: '{{ $trigger.domain }}' })),
            ...whenThere('remove-domain', `${O}.pickRemoveDomain`, change('removeDomain', { domain: '{{ $trigger.domain }}' })),
            ...onToggle('sso', `${O}.doSso`, change('sso', { issuer: value('issuer'), clientId: value('clientId'), clientSecret: value('clientSecret'), enabled: value('ssoEnabled') })),
            ...onToggle('saml', `${O}.doSaml`, change('saml', { metadataUrl: value('metadataUrl'), metadataXml: value('metadataXml'), emailAttribute: value('emailAttribute'), enabled: value('samlEnabled') })),
            ...onToggle('scim-on', `${O}.doScimOn`, change('scimOn')),
            ...onToggle('scim-token', `${O}.doScimToken`, change('scimToken')),
            ...onToggle('scim-off', `${O}.doScimOff`, change('scimOff')),
            ...onToggle('delete', `${O}.doDelete`, change('deleteOrg', { confirm: value('confirm') })),
            ...posted(O, 'change', '/settings/orgs/{org}'),
            // The answer: where to go, or an invite's link or a SCIM token shown once, here
            ...answered(O, 'change'),
            ...whenThere('invited', `${O}.change.value.invited`, set(`${O}.invitedLine`, '{{ $trigger.line }}'), set(`${O}.invitedLink`, '{{ $trigger.link }}'), set(`${O}.inviteEmail`, ''), set(`${O}.error`, '')),
            ...whenThere('scim-token-made', `${O}.change.value.scimToken`, set(`${O}.scimToken`, '{{ $trigger }}'), set(`${O}.error`, '')),
            ...refused(O, 'change', PICKS)
        },
        views: Object.fromEntries(['people', 'apps', 'policies', 'signin', 'spend', 'audit', 'danger'].map((section) => [section, { '@screen': 'owner', [`${O}.section`]: section }])),
        sample: {
            [O]: {
                id: 'acme',
                slug: 'acme',
                title: 'Acme',
                under: 'You are an owner here.',
                noUnder: false,
                opensOn: 'people',
                builder: true,
                noInviteGroups: false,
                inviteRole: 'member',
                noOwnApps: false,
                noAppUsers: false,
                noRoleForm: false,
                noGroupForm: false,
                noManaged: false,
                rolePerson: 'bob',
                roleValue: 'builder',
                accessApp: 'stock',
                accessPermission: 'use',
                externalLinks: true,
                agentModels: ['claude-haiku-5-5'],
                retentionDays: '90',
                ssoAvailable: true,
                redirectUri: 'https://magnetic.example/signin/org/callback',
                ssoLine: o('orgs.ssoOff'),
                entityId: 'https://magnetic.example/saml/acme',
                samlLine: o('orgs.ssoOff'),
                scimLine: o('orgs.scimOff'),
                scimIsOn: false,
                scimIsOff: true,
                spendLine: '$1.20 spent; no org budget.',
                exportHref: '/orgs/acme/export'
            },
            '$.data.changeable': { bob: { id: 'bob', name: 'Bob' } },
            '$.data.groupOptions': { sales: { id: 'sales', name: 'Sales' } },
            '$.data.managedApps': { stock: { id: 'stock', name: 'Stock count' } },
            '$.data.roles': { builder: { id: 'builder', name: 'Builder' }, member: { id: 'member', name: 'Member' } },
            '$.data.people': { alice: { id: 'alice', name: 'Alice' }, bob: { id: 'bob', name: 'Bob' } },
            '$.data.principals': { 'user:bob': { id: 'user:bob', name: 'Bob' }, 'group:sales': { id: 'group:sales', name: 'Group: Sales' } },
            '$.data.permissions': { manage: { id: 'manage', name: 'Manage' }, use: { id: 'use', name: 'Use' }, none: { id: 'none', name: 'Remove' } },
            '$.data.inviteRoles': { member: { id: 'member', name: 'Member' }, builder: { id: 'builder', name: 'Builder' } },
            '$.data.inviteGroups': { sales: { id: 'sales', name: 'Sales' } },
            '$.data.ownApps': { notes: { id: 'notes', name: 'Notes' } },
            '$.data.models': { 'claude-haiku-5-5': { id: 'claude-haiku-5-5', name: 'claude-haiku-5-5' }, 'claude-sonnet-5-5': { id: 'claude-sonnet-5-5', name: 'claude-sonnet-5-5' } },
            '$.data.members': {
                alice: { id: 'alice', name: 'Alice', line: 'alice@acme.example · Owner', noRemove: true },
                bob: { id: 'bob', name: 'Bob', line: 'bob@acme.example · Builder · Sales', noRemove: false }
            },
            '$.data.groups': { sales: { id: 'sales', name: 'Sales', people: 'Bob' } },
            '$.data.apps': { stock: { id: 'stock', name: 'Stock count', line: 'You: Manage', access: 'Bob: Use', href: '/apps/stock', openTitle: o('orgs.openToOrg'), openNext: 'true', noManage: false } },
            '$.data.appUsers': { 'stock-bob': { id: 'stock-bob', name: 'Bob in Stock count', line: 'Last used 3 Dec 2026', href: '/settings/orgs/acme/apps/stock/instances/bob', noLink: false } },
            '$.data.domains': { acme: { id: 'acme', domain: 'acme.example', status: o('orgs.notVerified'), record: '_magnetic.acme.example TXT magnetic-verify=abc', verified: false } },
            '$.data.spend': { one: { id: 'one', person: 'Bob', app: 'Stock count', dollars: '$1.20', requests: '14' } },
            '$.data.audit': { one: { id: 'one', when: '3 Dec 2026, 10:02', who: 'Alice', what: 'member.role', detail: '{"role":"builder"}' } }
        }
    };
}

/* ---------- A member's state, for support ---------- */

const S = '$.data.support';

export function supportApp() {
    return {
        name: 'magnetic-support',
        texts: ORG_TEXTS,
        models: { 'magnetic-support': [...PAGE_FIELDS, ...['back', 'backHref', 'used', 'instance', 'data'].map(text), flag('noData', true), flag('doBack')] },
        create: {
            name: 'magnetic-support',
            title: o('orgs.pageTitle'),
            data: { support: { model: 'magnetic-support', scope: 'person' } },
            home: page(S, { back: { component: 'button', variant: 'ghost', size: 'sm', '<-_title': `${S}.back`, on: flips(`${S}.doBack`) } }, {
                used: caption(`${S}.used`),
                instance: box(o('orgs.supportInstance'), undefined, { json: { component: 'textareaField', readonly: true, rows: 12, '<-value': `${S}.instance` } }),
                data: box(o('orgs.supportData'), undefined, {
                    none: { ...line(o('orgs.supportNoData')), '<-hidden': `${S}.noData` },
                    json: { component: 'textareaField', readonly: true, rows: 12, '<-value': `${S}.data` }
                })
            })
        },
        logic: { ...pageFacts(S, { [`${S}.noData`]: [`${S}.data`, `(${S}.data ?? '') != ''`] }), ...onToggle('back', `${S}.doBack`, go(`${S}.backHref`)) },
        sample: { [S]: { title: 'Bob in Stock count', under: o('orgs.supportText'), noUnder: false, back: 'Acme', backHref: '/settings/orgs/acme', used: 'Last used 3 Dec 2026, 10:02', instance: '{\n  "screen": "home"\n}', data: '{}', noData: false } }
    };
}

/* ---------- An invite ---------- */

const I = '$.data.invite';

export function inviteApp() {
    return {
        name: 'magnetic-invite',
        texts: ORG_TEXTS,
        models: { 'magnetic-invite': [...PAGE_FIELDS, field('join', 'object', {}), ...['token', 'from', 'name', 'confirms'].map(text), flag('gone'), flag('signedIn'), flag('doJoin')] },
        create: {
            name: 'magnetic-invite',
            title: o('orgs.pageTitle'),
            data: { invite: { model: 'magnetic-invite', scope: 'person' } },
            home: page(
                I,
                {},
                {
                    form: column(
                        {
                            from: caption(`${I}.from`),
                            name: textField(o('orgs.inviteName'), `${I}.name`, { '<-hidden': `${I}.signedIn` }),
                            confirms: caption(`${I}.confirms`),
                            join: { component: 'button', _title: o('orgs.accept'), on: flips(`${I}.doJoin`) }
                        },
                        { '<-hidden': `${I}.gone`, layout: { type: 'column', gap: 'md' } }
                    )
                },
                6
            )
        },
        logic: {
            ...pageFacts(I),
            ...onToggle('join', `${I}.doJoin`, ask(I, 'join', { token: `{{ ${I}.token }}`, name: `{{ ${I}.name }}` })),
            ...posted(I, 'join', '/invites/{token}'),
            ...answered(I, 'join'),
            ...refused(I, 'join')
        },
        sample: { [I]: { title: 'Join Acme', under: 'You are invited to join Acme as a builder, with the email bob@acme.example.', noUnder: false, token: 'abc', from: 'From Alice.', confirms: o('orgs.inviteConfirms'), name: 'Bob' } }
    };
}

/* ---------- Shared by me ---------- */

const H = '$.data.shared';

export function sharedApp() {
    return {
        name: 'magnetic-shared',
        texts: ORG_TEXTS,
        models: {
            'magnetic-shared': [...PAGE_FIELDS, field('revoke', 'object', {}), text('pick'), flag('doHome')],
            'magnetic-shared-entry': [...strings('id', 'to', 'what', 'when'), ...booleans('revoked')]
        },
        create: {
            name: 'magnetic-shared',
            title: o('shared.title'),
            data: { shared: { model: 'magnetic-shared', scope: 'person' }, entries: { model: 'magnetic-shared-entry', scope: 'person' } },
            home: page(H, { home: { component: 'button', variant: 'ghost', size: 'sm', _title: o('shared.back'), on: flips(`${H}.doHome`) } }, {
                list: list(
                    '$.data.entries',
                    { entry: entry({ to: heading('$row.to'), what: cut('$row.what'), when: cut('$row.when') }, { revoke: danger(o('shared.revoke'), copies(`${H}.pick`, '$row.id'), { '<-hidden': '$row.revoked' }) }) },
                    o('shared.none'),
                    2.75
                )
            })
        },
        logic: {
            ...pageFacts(H),
            ...onToggle('home', `${H}.doHome`, go('/')),
            ...whenThere('pick', `${H}.pick`, ask(H, 'revoke', { id: '{{ $trigger }}' })),
            ...posted(H, 'revoke', '/settings/shared'),
            ...answered(H, 'revoke'),
            ...refused(H, 'revoke', ['pick'])
        },
        sample: {
            [H]: { title: o('shared.title'), under: o('shared.intro'), noUnder: false },
            '$.data.entries': {
                one: { id: 'one', to: 'Anyone with the view link', what: 'Stock count · $ · read', when: 'While you are a member · last used never', revoked: false },
                two: { id: 'two', to: 'Bob', what: 'Notes · $.lists · read, write', when: 'Revoked · last used 2026-12-01 10:02', revoked: true }
            }
        }
    };
}

/** The org pages, in the order the seed builds them */
export const ORG_PAGES = () => [orgsApp(), orgApp(), supportApp(), inviteApp(), sharedApp()];
