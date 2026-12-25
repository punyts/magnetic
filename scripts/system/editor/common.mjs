// What the editor's pages (the editor and the views on its canvas) share: their texts, the page spec that turns a
// node's own state (`own:<property>`) into an `@id` the page script writes it by, and Magnetic's lists they show.
import { readFileSync } from 'node:fs';
import { ownSample, ownTree } from './own.mjs';
import { splitState } from './split.mjs';
import { EDITOR_TEXTS } from './texts.mjs';

export { hiddenBy } from './own.mjs';

/**
 * The editor's zoom on a canvas page (docs/design/editor-all-stateui.md, 6o): the editor hands each page its zoom asked
 * (`zoomGo`, `{ kind, view, at }`), and the page shown runs the command on its canvas (the node `#canvas`); Fit runs
 * the page's own `fit` commands
 */
export const zoomRules = (at, view, fit) => Object.fromEntries([['zoomIn', 'zoomIn'], ['zoomOut', 'zoomOut'], ['zoomReset', 'zoomReset'], ['zoomFit', null]].map(([kind, name]) => [
    `rules.zoom_${kind}`,
    {
        when: { path: `${at}.zoomGo`, if: `${at}.zoomGo.view == '${view}' && ${at}.zoomGo.kind == '${kind}'` },
        do: name === null ? fit : [{ command: 'node-command', target: '#canvas', name }],
        runs: 'browser'
    }
]));
/**
 * A view's way back to Statenet (6o): the button shows while the editor says Statenet led there (`noBack` false), and a
 * press (`backPressed`) stamps `goBack`, which the editor takes as its view going back to Statenet
 */
export const backRules = (at) => ({
    'rules.noBack': { when: { path: `${at}.noBack` }, do: [{ command: 'set', target: '#back.hidden', value: `{{ ${at}.noBack }}` }], runs: 'browser' },
    'rules.backPressed': {
        when: { path: `${at}.backPressed`, is: true },
        do: [{ command: 'set', target: `${at}.goBack`, value: '{{ nowMs() }}' }, { command: 'set', target: `${at}.backPressed`, value: false }],
        runs: 'browser'
    }
});
export const backPress = (at) => ({ press: [{ command: 'set', target: `${at}.backPressed`, value: true }] });
/**
 * A press of a page's node: its `on` entry writes the press's name at `<at>.press`, since an `on` entry writes its
 * values as given and evaluates no template (`SUI-ON-TEMPLATE`)
 */
export const pressOf = (at) => (name) => ({ command: 'set', target: `${at}.press`, value: name });
/**
 * The rules that do what each press asks: `rules.press_<name>` runs the commands when `<at>.press` is the name, then
 * sets it back to '', so the same press again is a change
 */
export const pressRulesOf = (at) => (presses) => Object.fromEntries(Object.entries(presses).map(([name, commands]) => [
    `rules.press_${name}`,
    { when: { path: `${at}.press`, is: name }, do: [...commands(), { command: 'set', target: `${at}.press`, value: '' }], runs: 'browser' }
]));

/** The keys a page asked for, so the texts file holds only those (`scripts/system/editor/texts.mjs`) */
export const USED_TEXTS = new Set();

/** The texts of a language by key, as Magnetic's `textsOf` gives them; a key Magnetic has no text for throws */
export function textsOf(language) {
    return new Proxy(
        {},
        {
            get: (_, key) => {
                if (typeof key !== 'string') return undefined;
                const text = EDITOR_TEXTS[key];
                if (text === undefined) throw new Error(`No text ${key}`);
                USED_TEXTS.add(key);
                return text[language] ?? text.en;
            }
        }
    );
}

/** The ids of the nodes a page script hears: each `<id>.<event>` of a hearing table without its event (which may hold a dot: `key.space`) */
export function hearingIds(hearing) {
    return [...new Set(Object.keys(hearing).map((key) => key.slice(0, key.indexOf('.'))))];
}

/** Magnetic's logo, the same as `scripts/system/logo.svg` */
export const LOGO_SVG = readFileSync(new URL('../logo.svg', import.meta.url), 'utf8');

/** The component categories, in the order the library shows them */
export const COMPONENT_CATEGORIES = ['layout', 'navigation', 'forms', 'data', 'feedback', 'overlays', 'content', 'conversation', 'graphics'];
export const LANGUAGES = ['en', 'de', 'fr', 'es'];
export const LANGUAGE_NAMES = { en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español' };
export const MODES = ['system', 'light', 'dark'];

/**
 * A page's spec from its source: each node marked with `own:<property>` holds that state itself, with an `@id`, and a
 * rule of the page's logic sets it from its field (`ownTree`); the sample sets the nodes too
 */
export function pageSpec(source) {
    if (source.data !== undefined) {
        const { records, data, bound, ...rest } = source;
        const split = () => splitState({ definition: source.definition(), models: source.models, records, logic: source.logic, sample: source.sample, data, bound: source.bound });
        const made = split();
        return { ...rest, models: made.models, definition: () => split().definition, logic: made.logic, ...(source.sample !== undefined && { sample: made.sample }), moved: made.moved };
    }
    const { records, ...rest } = source;
    const owned = ownTree(source.definition(), source.models, records);
    const logic = { ...(source.logic ?? {}), ...owned.rules };
    return {
        ...rest,
        definition: () => ownTree(source.definition(), source.models, records).definition,
        ...(Object.keys(logic).length > 0 && { logic }),
        ...(source.sample !== undefined && { sample: ownSample(owned.own, owned.paths, source.sample) })
    };
}
