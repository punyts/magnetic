// The editor and the views on its canvas as pages of the system seed: each page spec (Magnetic's former
// `src/<view>/<View>Page.ts`, the same definitions) as the build makes it, with its texts.
import { pageSpec } from './common.mjs';
import { EDITOR } from './editor.mjs';
import { LOCALE_APP, LOCALE_SOURCE } from './locale.mjs';
import { LOGIC_APP, LOGIC_SOURCE } from './logic.mjs';
import { SCREENS_APP, SCREENS_SOURCE } from './screens.mjs';
import { SIDE_APP, SIDE_SOURCE } from './side.mjs';
import { STATENET_APP, STATENET_SOURCE } from './statenet.mjs';
import { THEME_APP, THEME_SOURCE } from './theme.mjs';
import { COMPONENTS_APP, COMPONENTS_SOURCE } from './components.mjs';
import { EDITOR_TEXTS } from './texts.mjs';

/** A page spec as the build makes it: its models, the app in English, and the sample its screenshots show */
function pageOf(spec) {
    return { name: spec.name, models: spec.models, create: { name: spec.name, ...spec.definition() }, logic: spec.logic ?? {}, sample: spec.sample ?? {}, texts: EDITOR_TEXTS, ...(spec.name === EDITOR.name && { locales: { home: TYPING } }) };
}

/** The chat's typing dots carry the message list's own text, which its locales do not translate inside a row */
const TYPING_PATH = 'root.children.stage.children.chat.children.messages.row.children.content.children.typing._label';
const TYPING = { de: { [TYPING_PATH]: 'Schreibt' }, fr: { [TYPING_PATH]: "En train d'écrire" }, es: { [TYPING_PATH]: 'Escribiendo' } };

/** The views on the editor's canvas, by app name: each holds no data of its own (6s) */
const VIEWS = { [SCREENS_APP]: SCREENS_SOURCE, [STATENET_APP]: STATENET_SOURCE, [THEME_APP]: THEME_SOURCE, [COMPONENTS_APP]: COMPONENTS_SOURCE, [LOGIC_APP]: LOGIC_SOURCE, [LOCALE_APP]: LOCALE_SOURCE, [SIDE_APP]: SIDE_SOURCE };

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Calls `visit` with each embedded view of a definition: the node, for each `inputs` and `outputs` it binds */
function eachView(value, visit) {
    if (Array.isArray(value)) return value.forEach((item) => eachView(item, visit));
    if (!isObject(value)) return;
    if (value['component'] === 'embeddedApp' && typeof value['app'] === 'string' && Object.hasOwn(VIEWS, value['app'])) visit(value);
    for (const inner of Object.values(value)) eachView(inner, visit);
}

/** The paths inside each view that the editor binds (`inputs` and `outputs` keys), by the view's app name */
function boundByView(definition) {
    const bound = new Map();
    eachView(definition, (node) => {
        for (const key of ['inputs', 'outputs']) for (const inside of Object.keys(node[key] ?? {})) bound.set(node['app'], new Set([...(bound.get(node['app']) ?? []), inside]));
    });
    return bound;
}

/** The field of a view that a bound path names or is below (`$.data.screens.settings.columns` is below `settings`) */
function fieldOf(source, path) {
    const fields = source.records.flatMap((record) => (source.models[record.model] ?? []).filter((operation) => typeof operation['field'] === 'string').map((operation) => `${record.path}.${operation['field']}`));
    const field = fields.find((each) => path === each || path.startsWith(`${each}.`));
    if (field === undefined) throw new Error(`The editor binds ${path}, which ${source.name} has no field for`);
    return field;
}

/** Where a path of a view went: its field's new place, with the rest of the path after it */
function placeOf(moved, path) {
    for (const [from, to] of Object.entries(moved)) if (path === from || path.startsWith(`${from}.`)) return to + path.slice(from.length);
    return path;
}

/**
 * The editor's pages: each view split with no data, the fields the editor binds into it working values of its logic
 * (`$.work`), and the editor's bindings keyed by where they went
 */
function editorPages() {
    const bound = boundByView(EDITOR.definition());
    const views = Object.entries(VIEWS).map(([app, source]) => pageSpec({ ...source, data: [], bound: [...new Set([...(bound.get(app) ?? [])].map((path) => fieldOf(source, path)))] }));
    const moved = new Map(views.map((view) => [view.name, view.moved]));
    const editor = {
        ...EDITOR,
        definition: () => {
            const definition = EDITOR.definition();
            eachView(definition, (node) => {
                for (const key of ['inputs', 'outputs'])
                    if (isObject(node[key])) node[key] = Object.fromEntries(Object.entries(node[key]).map(([inside, here]) => [placeOf(moved.get(node['app']), inside), here]));
            });
            return definition;
        }
    };
    return [editor, ...views];
}

/** The editor's pages, in the order the build makes them */
export const EDITOR_PAGES = () => editorPages().map(pageOf);
