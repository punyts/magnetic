// The editor and the views on its canvas as pages of the system seed: each page spec (Magnetic's former
// `src/<view>/<View>Page.ts`, the same definitions) as the build makes it, with its texts.
import { EDITOR } from './editor.mjs';
import { LOCALE } from './locale.mjs';
import { LOGIC } from './logic.mjs';
import { SCREENS } from './screens.mjs';
import { SIDE } from './side.mjs';
import { STATENET } from './statenet.mjs';
import { THEME } from './theme.mjs';
import { COMPONENTS } from './components.mjs';
import { EDITOR_TEXTS } from './texts.mjs';

/** A page spec as the build makes it: its models, the app in English, and the sample its screenshots show */
function pageOf(spec) {
    return { name: spec.name, models: spec.models, create: { name: spec.name, ...spec.definition() }, logic: spec.logic ?? {}, sample: spec.sample ?? {}, texts: EDITOR_TEXTS, ...(spec.name === EDITOR.name && { locales: { home: TYPING } }) };
}

/** The chat's typing dots carry the message list's own text, which its locales do not translate inside a row */
const TYPING_PATH = 'root.children.stage.children.chat.children.messages.row.children.content.children.typing._label';
const TYPING = { de: { [TYPING_PATH]: 'Schreibt' }, fr: { [TYPING_PATH]: "En train d'écrire" }, es: { [TYPING_PATH]: 'Escribiendo' } };

/** The editor's pages, in the order the build makes them */
export const EDITOR_PAGES = () => [EDITOR, SCREENS, STATENET, THEME, COMPONENTS, LOGIC, LOCALE, SIDE].map(pageOf);

/**
 * Each page's own state by its data path, with the nodes (`<id>.<property>`) a write there goes to: Magnetic's page
 * scripts keep the same maps (`src/pages/contracts.ts`), checked against the seed by its tests
 */
export const EDITOR_OWN = () => Object.fromEntries([EDITOR, SCREENS, STATENET, THEME, COMPONENTS, LOGIC, LOCALE, SIDE].map((spec) => [spec.name, spec.own]));
