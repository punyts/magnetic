/**
 * A page's state split three ways (docs/design/editor-all-stateui.md, 6r): `$.data` holds only data, "not component
 * settings" (owner, 2026-12-24). A source writes every field of its page as a field of its models (`$.data.<ns>.<field>`)
 * and names which are data (`data`); this compiles the rest away:
 *
 * - A field a node shows whole (`'<-hidden': '$.data.chat.noStatus'`, or the mark `'own:hidden'`) is a setting: each
 *   such node holds it as its own (`hidden`, with the field's first value, and an `@id`), and the logic reads and sets
 *   it on the first. A link reaches only what a component writes, so the others follow the first by a rule, and the
 *   first follows each of them when the property is one the person changes (a value, a check, an open state).
 * - Any other field is a working value of the logic, `$.work.<ns>.<field>`, declared with its first value as the
 *   logic's `work.<ns>`. A node that showed part of one (`'<-_text': '$.data.inspect.makeWrite.error.reason'`) is set
 *   from it by a rule. So is a field an embedded app binds (`inputs`, `outputs`), which a binding reaches only as a
 *   path: a node that showed it whole is set from it, and sets it when the property is one the person changes.
 * - A node's own `@id` stays; one that is not the only name of its node (another node has it as `@id` or key) is
 *   refused, since `#id` would reach both.
 * - The models keep the data fields; a model left with none is dropped, with its binding.
 *
 * Every text of the definition, the logic and the sample that names a field is rewritten to where it went
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { generatedIds, OWN_PREFIX } from './own.mjs';

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNode = (value) => isObject(value) && typeof value['component'] === 'string';
const LINK = '<-';
/**
 * The properties each component writes as it is used (a value typed, a view panned), by the catalog's shapes: a node
 * that holds one follows the others that hold it too, and a working value it showed follows it
 */
const WRITES = new Map(JSON.parse(readFileSync(createRequire(import.meta.url).resolve('@punyts/stateui-components/catalog.json'), 'utf8')).components.map((component) => [
    component.name,
    new Set(Object.entries(component.shape?.properties ?? {}).filter(([, property]) => property.exposed === true || property.written === true || (Array.isArray(property.writtenOn) && property.writtenOn.length > 0)).map(([name]) => name))
]));
/** Whether the component of a node writes a property of it */
const isWritten = (node, property) => WRITES.get(node['component'])?.has(property) === true;
const clone = (value) => JSON.parse(JSON.stringify(value));
/** A path followed by no more of a name: `$.data.chat.note` in `$.data.chat.note.x` but not in `$.data.chat.notes` */
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The trees of a definition: each with the key its nodes' chains start at, its state path and how to put it back */
function treesOf(definition) {
    const trees = [];
    for (const [key, value] of Object.entries(definition)) {
        if (key === 'home')
            trees.push({ top: 'home', path: '$.screens.home', get: (d) => d.home, set: (d, v) => { d.home = v; } });
        else if (key === 'screens' && isObject(value)) {
            for (const [screen, body] of Object.entries(value)) {
                const rooted = isObject(body) && isObject(body['root']);
                trees.push({ top: screen, path: `$.screens.${screen}`, get: (d) => (rooted ? d.screens[screen].root : d.screens[screen]), set: (d, v) => { if (rooted) d.screens[screen].root = v; else d.screens[screen] = v; } });
            }
        }
        else if (key === 'app' && isObject(value))
            trees.push({ top: 'app', path: '$.app', get: (d) => d.app, set: (d, v) => { d.app = v; } });
    }
    return trees;
}

/** Every `@id` and node key of a definition, counted: the names a made id must differ from */
function namesOf(value, into) {
    if (Array.isArray(value))
        return value.forEach((item) => namesOf(item, into));
    if (!isObject(value))
        return;
    const add = (name) => into.set(name, (into.get(name) ?? 0) + 1);
    // A node whose id is its own key is named once
    for (const [key, inner] of Object.entries(value))
        if (isNode(inner) && inner['@id'] !== key)
            add(key);
    if (typeof value['@id'] === 'string')
        add(value['@id']);
    for (const inner of Object.values(value))
        namesOf(inner, into);
}

/**
 * Each string value of a JSON value passed through `change`; keys stay (an embedded app's `inputs` and `outputs` are
 * keyed by paths of the app inside)
 */
function mapStrings(value, change) {
    if (typeof value === 'string')
        return change(value);
    if (Array.isArray(value))
        return value.map((item) => mapStrings(item, change));
    if (!isObject(value))
        return value;
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, mapStrings(inner, change)]));
}

/** The paths of this app that the embedded apps of a definition bind: the values of each `inputs` and `outputs` */
function boundOf(value, into) {
    if (Array.isArray(value))
        return value.forEach((item) => boundOf(item, into));
    if (!isObject(value))
        return;
    if (isNode(value))
        for (const key of ['inputs', 'outputs'])
            if (isObject(value[key]))
                for (const here of Object.values(value[key]))
                    if (typeof here === 'string')
                        into.add(here);
    for (const inner of Object.values(value))
        boundOf(inner, into);
}

/**
 * Splits a page. `definition` is the page's definition (the app's create arguments: `home`, `screens`, `data`, …),
 * `models` its models by name, `records` the namespaces of its data (`{ path: '$.data.<ns>', model }`), `logic` its
 * logic by unit (`'rules.x'`), `sample` the writes its screenshots show, and `data` the fields that are data, by name or
 * by path, and `bound` the fields an app around it binds into it. Returns the page with the fields moved, and `moved`: each moved field's path to where it went
 */
export function splitState({ definition, models, records, logic = {}, sample = {}, data, bound: outside = [] }) {
    /** Each field of a namespace: its path, its namespace and its first value */
    const fields = new Map();
    const byName = new Map();
    for (const record of records) {
        const operations = models[record.model];
        if (operations === undefined)
            throw new Error(`The page has no model ${record.model}`);
        for (const operation of operations) {
            if (typeof operation['field'] !== 'string')
                continue;
            const path = `${record.path}.${operation['field']}`;
            const field = { path, record, name: operation['field'], first: operation['default'] };
            fields.set(path, field);
            byName.set(operation['field'], [...(byName.get(operation['field']) ?? []), field]);
        }
    }
    const pathOf = (asked) => {
        if (fields.has(asked))
            return asked;
        const named = byName.get(asked) ?? [];
        if (named.length !== 1)
            throw new Error(`The page has ${named.length === 0 ? 'no' : 'more than one'} field ${asked}`);
        return named[0].path;
    };
    const kept = new Set(data.map(pathOf));
    const moving = (text) => (typeof text === 'string' && fields.has(text) && !kept.has(text) ? text : undefined);
    /** The field a text names a part of (`$.data.inspect.makeWrite.error.reason`), with the part */
    const partOf = (text) => {
        if (typeof text !== 'string')
            return undefined;
        for (const path of fields.keys())
            if (!kept.has(path) && text.startsWith(`${path}.`))
                return { path, part: text.slice(path.length + 1) };
        return undefined;
    };

    const compiled = clone(definition);
    const trees = treesOf(compiled);
    const counted = new Map();
    namesOf(compiled, counted);
    const names = new Set(counted.keys());
    /** A node's own id, when a reference to it reaches only it (`#size` reaches every node keyed `size` too) */
    const ownId = (node) => {
        if (typeof node['@id'] !== 'string')
            return undefined;
        if (counted.get(node['@id']) !== 1)
            throw new Error(`The node id ${node['@id']} is also another node's id or key: #${node['@id']} would reach both`);
        return node['@id'];
    };
    // The fields an app around this one binds (an embedded view's `inputs` and `outputs`) are bound as its own are
    const bound = new Set(outside.map(pathOf));
    boundOf(compiled, bound);
    // A namespace the logic names whole (a compute's output that writes every field of it) stays whole, a working value
    const named = new Set();
    const strings = (value) => (typeof value === 'string' ? named.add(value) : isObject(value) || Array.isArray(value) ? Object.values(value).forEach(strings) : undefined);
    strings(logic);
    const wholes = records.filter((record) => named.has(record.path) && ![...fields.values()].some((field) => field.record === record && kept.has(field.path)));
    for (const field of fields.values())
        if (wholes.includes(field.record))
            bound.add(field.path);
    /** Each node that holds or shows a moved field, by its state path: its keys from the screen down, and the node */
    const nodes = new Map();
    /** Each setting's places in tree order: `{ node, property, key }` */
    const places = new Map();
    /** Each part of a working value a node shows: `{ node, property, key, path, part }` */
    const parts = [];
    const collect = (value, keys, path) => {
        if (Array.isArray(value))
            return value.forEach((item, index) => collect(item, keys, `${path}.${index}`));
        if (!isObject(value))
            return;
        if (isNode(value)) {
            for (const [key, inner] of Object.entries(value)) {
                const property = key.startsWith(LINK) ? key.slice(LINK.length) : key.startsWith(OWN_PREFIX) ? key.slice(OWN_PREFIX.length) : undefined;
                if (property === undefined)
                    continue;
                const named = key.startsWith(OWN_PREFIX) ? pathOf(String(inner)) : moving(inner);
                if (named !== undefined && !kept.has(named)) {
                    nodes.set(path, { keys, node: value });
                    places.set(named, [...(places.get(named) ?? []), { node: path, property, key }]);
                    continue;
                }
                const part = key.startsWith(LINK) ? partOf(inner) : undefined;
                if (part !== undefined) {
                    nodes.set(path, { keys, node: value });
                    parts.push({ node: path, property, key, ...part });
                }
            }
        }
        for (const [key, inner] of Object.entries(value))
            collect(inner, isNode(inner) ? [...keys, key] : keys, `${path}.${key}`);
    };
    for (const tree of trees)
        collect(tree.get(compiled), [tree.top], tree.path);

    // The ids of the nodes that hold a setting or show a part, made as the own marks made them
    const chains = new Map([...nodes].filter(([, { node }]) => ownId(node) === undefined).map(([path, { keys }]) => [path, keys]));
    const made = generatedIds(chains, names);
    const idOf = (path) => {
        const { node } = nodes.get(path);
        if (typeof node['@id'] !== 'string')
            node['@id'] = made.get(path);
        return node['@id'];
    };

    /** Where each moved field went: a node's property (`#id.prop`) or a working value (`$.work.<ns>.<field>`) */
    const moved = new Map();
    const work = {};
    const rules = {};
    for (const [path, field] of fields) {
        if (kept.has(path))
            continue;
        const at = places.get(path);
        if (at === undefined || bound.has(path)) {
            const namespace = field.record.path.slice('$.data.'.length);
            const to = `$.work.${namespace}.${field.name}`;
            moved.set(path, to);
            (work[`work.${namespace}`] ??= {})[field.name] = field.first === undefined ? null : clone(field.first);
            // A node that showed a bound field whole follows it, and the field follows a property the person changes
            for (const place of at ?? []) {
                const node = nodes.get(place.node).node;
                delete node[place.key];
                if (field.first !== undefined)
                    node[place.property] = clone(field.first);
                const there = `#${idOf(place.node)}.${place.property}`;
                const name = there.slice(1).replace(/[^A-Za-z0-9]/g, '_');
                rules[`rules.shown_${name}`] = { when: { path: to }, do: [{ command: 'set', target: there, value: `{{ ${to} }}` }], onLoad: true, runs: 'browser' };
                if (isWritten(node, place.property))
                    rules[`rules.heard_${name}`] = { when: { path: there }, do: [{ command: 'set', target: to, value: `{{ ${there} }}` }], runs: 'browser' };
            }
            continue;
        }
        const [first, ...others] = at;
        const home = `#${idOf(first.node)}.${first.property}`;
        moved.set(path, home);
        const holder = nodes.get(first.node).node;
        delete holder[first.key];
        if (field.first !== undefined)
            holder[first.property] = clone(field.first);
        for (const other of others) {
            const node = nodes.get(other.node).node;
            delete node[other.key];
            if (field.first !== undefined)
                node[other.property] = clone(field.first);
            const there = `#${idOf(other.node)}.${other.property}`;
            const name = (from, to) => `rules.follow_${from.slice(1).replace(/[^A-Za-z0-9]/g, '_')}_${to.slice(1).replace(/[^A-Za-z0-9]/g, '_')}`;
            rules[name(home, there)] = { when: { path: home }, do: [{ command: 'set', target: there, value: `{{ ${home} }}` }], runs: 'browser' };
            if (isWritten(node, other.property))
                rules[name(there, home)] = { when: { path: there }, do: [{ command: 'set', target: home, value: `{{ ${there} }}` }], runs: 'browser' };
        }
    }
    for (const record of wholes)
        moved.set(record.path, `$.work.${record.path.slice('$.data.'.length)}`);
    // A node that showed part of a working value is set from it, at start and when it changes
    for (const shown of parts) {
        const node = nodes.get(shown.node).node;
        delete node[shown.key];
        const id = idOf(shown.node);
        const from = moved.get(shown.path);
        const value = `${from}.${shown.part}`;
        const name = `${id}_${shown.property.replace(/[^A-Za-z0-9]/g, '')}`;
        rules[`rules.shown_${name}`] = { when: { path: from }, do: [{ command: 'set', target: `#${id}.${shown.property}`, value: `{{ ${value} }}` }], onLoad: true, runs: 'browser' };
        // A part the component writes (a view panned) goes back to the working value
        if (isWritten(node, shown.property))
            rules[`rules.heard_${name}`] = { when: { path: `#${id}.${shown.property}` }, do: [{ command: 'set', target: value, value: `{{ #${id}.${shown.property} }}` }], runs: 'browser' };
    }

    // Every text that names a moved field names where it went, longest path first
    const order = [...moved.keys()].sort((a, b) => b.length - a.length);
    const pattern = order.length === 0 ? undefined : new RegExp(`(${order.map(escape).join('|')})(?![A-Za-z0-9_])`, 'g');
    const rewrite = (text) => (pattern === undefined ? text : text.replace(pattern, (path) => moved.get(path)));
    Object.assign(compiled, mapStrings(compiled, rewrite));
    const rewritten = mapStrings({ ...logic, ...rules }, rewrite);

    // The models keep their data; a namespace left with none loses its model and its binding
    const dropped = new Set();
    const keptModels = { ...models };
    for (const record of records) {
        const operations = models[record.model].filter((operation) => typeof operation['field'] !== 'string' || kept.has(`${record.path}.${operation['field']}`));
        if (operations.some((operation) => typeof operation['field'] === 'string'))
            keptModels[record.model] = operations;
        else {
            delete keptModels[record.model];
            dropped.add(record.path.slice('$.data.'.length));
        }
    }
    if (isObject(compiled['data']))
        compiled['data'] = Object.fromEntries(Object.entries(compiled['data']).filter(([namespace]) => !dropped.has(namespace)));

    // The sample's writes, each field at its new place: a namespace's record is split into its fields first
    const nodePath = (target) => {
        const [id, ...rest] = target.slice(1).split('.');
        const found = [...nodes].find(([, { node }]) => node['@id'] === id);
        return found === undefined ? target : [found[0], ...rest].join('.');
    };
    const writes = {};
    for (const [path, value] of Object.entries(sample)) {
        const record = records.find((each) => each.path === path);
        const spread = record !== undefined && isObject(value) ? Object.entries(value).map(([key, inner]) => [`${path}.${key}`, inner]) : [[path, value]];
        for (const [at, inner] of spread) {
            const to = rewrite(at);
            writes[to.startsWith('#') ? nodePath(to) : to] = inner;
        }
    }
    return {
        definition: compiled,
        models: keptModels,
        logic: { ...work, ...rewritten },
        sample: writes,
        moved: Object.fromEntries(moved),
        dropped: [...dropped]
    };
}

/** The state path of the node whose `@id` is `id` in a definition, or undefined */
function nodePathOf(definition, id) {
    const find = (value, path) => {
        if (!isObject(value))
            return undefined;
        if (isNode(value) && value['@id'] === id)
            return path;
        for (const [key, inner] of Object.entries(value)) {
            const found = find(inner, `${path}.${key}`);
            if (found !== undefined)
                return found;
        }
        return undefined;
    };
    for (const tree of treesOf(definition)) {
        const found = find(tree.get(definition), tree.path);
        if (found !== undefined)
            return found;
    }
    return undefined;
}

/**
 * A built page split as `splitState` splits a page spec (6s): `app` is a page as the build makes it (`models`, `create`
 * with its `home` and `data`, `screens` of roots, `logic`, `sample`, `views`), and `data` names its data by path: a
 * field (`$.data.home.tab`), or a whole namespace (`$.data.apps`), a list of records whose fields are each record's
 * and stay. Returns the page with every other field a node's setting or a working value, and `moved`
 */
export function splitPage(app, data) {
    const wholes = new Set(data.filter((path) => /^\$\.data\.[^.]+$/.test(path)).map((path) => path.slice('$.data.'.length)));
    const records = Object.entries(app.create.data ?? {}).filter(([namespace]) => !wholes.has(namespace)).map(([namespace, binding]) => ({ path: `$.data.${namespace}`, model: binding.model }));
    for (const namespace of wholes)
        if (app.create.data?.[namespace] === undefined)
            throw new Error(`${app.name} has no data ${namespace}`);
    const { screens: roots, ...create } = { ...app.create, ...(app.screens !== undefined && { screens: app.screens }) };
    const definition = { ...create, ...(roots !== undefined && { screens: roots }) };
    const views = Object.entries(app.views ?? {});
    // A model shared by a kept list and a split namespace keeps its fields for the list
    const shared = new Set(Object.entries(app.create.data ?? {}).filter(([namespace]) => wholes.has(namespace)).map(([, binding]) => binding.model));
    const made = splitState({ definition, models: app.models, records, logic: app.logic ?? {}, sample: app.sample ?? {}, data: data.filter((path) => !/^\$\.data\.[^.]+$/.test(path)) });
    const models = { ...made.models };
    for (const model of shared)
        models[model] = app.models[model];
    const moved = (path) => made.moved[path] ?? Object.entries(made.moved).reduce((at, [from, to]) => (at.startsWith(`${from}.`) ? `${to}${at.slice(from.length)}` : at), path);
    // A view writes state paths: a node's setting (`#id.prop`) is written at its node's path
    const rewrite = (path) => {
        const to = moved(path);
        if (!to.startsWith('#'))
            return to;
        const [id, ...rest] = to.slice(1).split('.');
        const at = nodePathOf(made.definition, id);
        if (at === undefined)
            throw new Error(`${app.name} has no node ${id}`);
        return [at, ...rest].join('.');
    };
    const { screens: splitScreens, ...splitCreate } = made.definition;
    return {
        ...app,
        models,
        create: { ...splitCreate, ...(app.create.screens !== undefined && { screens: splitScreens }) },
        ...(app.screens !== undefined && { screens: splitScreens }),
        logic: made.logic,
        sample: made.sample,
        ...(app.views !== undefined && {
            views: Object.fromEntries(views.map(([view, writes]) => [view, Object.fromEntries(Object.entries(writes).map(([path, value]) => [path === '@screen' ? path : rewrite(path), value]))]))
        }),
        moved: made.moved
    };
}
