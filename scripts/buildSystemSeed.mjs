// Builds Magnetic's pages into its system seed (docs/design/statenet-seed.md, stage 4: owner 1, this package's
// seed/, which statenet-server serves with --product): Magnetic's theme (its base in system/magneticTheme.json), and each page as an app with its models, its English definition, its de/fr/es locales and
// its logic, made through the tools as an agent would (scripts/system), in a statenet of files of a fresh temporary
// owner, then exported from it. Each part gets its starter id (`starterId("<kind>/<name>")`) and the fixed time the
// showcase uses, so the same sources always give the same seed. Run it with `npm run system:build` (after
// `npm run build`) when a page's sources change; `-- --shots <dir>` also writes a screenshot of each page with its
// sample data, at full page and at 375 px. Magnetic's settings are the dataset `settings`, which the seed keeps
// (`kept.json`): it fills it only while it is empty.
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { adminApp } from './system/admin.mjs';
import { appsApp } from './system/apps.mjs';
import { billingApp } from './system/billing.mjs';
import { busyApp } from './system/busy.mjs';
import { runApp } from './system/run.mjs';
import { errorApp } from './system/error.mjs';
import { connectionsApp } from './system/connections.mjs';
import { dataApp } from './system/data.mjs';
import { EDITOR, EDITOR_ICONS } from './system/editor/editor.mjs';
import { EDITOR_PAGES } from './system/editor/pages.mjs';
import { EDITOR_TEXTS } from './system/editor/texts.mjs';
import { homeApp } from './system/home.mjs';
import { PAGE_DATA } from './system/pageData.mjs';
import { splitPage } from './system/editor/split.mjs';
import { linkApp } from './system/link.mjs';
import { ORG_PAGES } from './system/orgPages.mjs';
import { privacyApp } from './system/privacy.mjs';
import { requestsApp } from './system/requests.mjs';
import { PERSON_SETTINGS_FIELDS, PERSON_SETTINGS_LOCAL, PERSON_SETTINGS_MODEL } from './system/personSettings.mjs';
import { THEME, THEME_TOKENS } from './system/pages.mjs';
import { SETTINGS_DATASET, SETTINGS_DEFAULTS, SETTINGS_FIELDS, SETTINGS_MODEL, SETTINGS_RECORD } from './system/settings.mjs';
import { signInApp } from './system/signin.mjs';
import { LANGUAGES, TEXTS } from './system/texts.mjs';

/** Magnetic's system seed: this package's `seed/` */
export const SYSTEM_SEED_DIR = resolve(import.meta.dirname, '..', 'seed');

/** The time every part of the system seed was made: the showcase's */
export const BUILT_AT = '2026-11-06T00:00:00.000Z';

/** The pages, in the order the build makes them */
// Each page that names its data keeps only that in `$.data`: its other fields are split into settings and working values
export const SYSTEM_PAGES = () => [homeApp(), signInApp(), linkApp(), adminApp(), appsApp(), privacyApp(), busyApp(), runApp(), errorApp(), billingApp(), connectionsApp(), dataApp(), requestsApp(), ...ORG_PAGES(), ...EDITOR_PAGES()].map((page) => (PAGE_DATA[page.name] === undefined ? page : splitPage(page, PAGE_DATA[page.name])));


/** Each English text by its words, in a table of texts */
// A text is found by its English: a string, or plural forms ({ one, other }) by their JSON
const textId = (english) => (typeof english === 'string' ? english : JSON.stringify(english));
const keysOf = (texts) => new Map(Object.entries(texts).map(([key, text]) => [textId(text.en), key]));
const isForms = (value) => typeof value === 'object' && value !== null && !Array.isArray(value) && typeof value.other === 'string' && Object.values(value).every((form) => typeof form === 'string');
const KEYS_OF = new Map([[TEXTS, keysOf(TEXTS)], [EDITOR_TEXTS, keysOf(EDITOR_TEXTS)]]);

/**
 * The translations of a tree in one language: every content value (`_…`) whose English is one of the texts (the
 * seeded pages' own, or the boards' and the editor's, `EDITOR_TEXTS`); a text of plural forms is translated form by form
 */
export function localeOperations(tree, language, at = 'root', texts = TEXTS) {
    const KEY_OF = KEYS_OF.get(texts) ?? keysOf(texts);
    const operations = [];
    const visit = (value, path) => {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) return;
        for (const [key, inner] of Object.entries(value)) {
            const here = `${path}.${key}`;
            if (key.startsWith('_') && typeof inner === 'string') {
                const textKey = KEY_OF.get(inner);
                // A text with no key (a number, a language's own name, a type) is the same in every language
                const translated = textKey === undefined ? inner : texts[textKey][language];
                // A text the same in a language (Magnetic) is written too, so the locale is whole
                if (translated !== undefined) operations.push({ op: 'set', path: here, value: translated });
            } else if (key.startsWith('_') && isForms(inner) && KEY_OF.has(textId(inner))) {
                const translated = texts[KEY_OF.get(textId(inner))][language];
                if (isForms(translated)) for (const [form, text] of Object.entries(translated)) operations.push({ op: 'set', path: `${here}.${form}`, value: text });
            } else if (!key.startsWith('<-') && key !== 'on') {
                visit(inner, here);
            }
        }
    };
    visit(tree, at);
    return operations;
}

/**
 * Magnetic's base theme tokens and overlays (`system/magneticTheme.json`, the look Magnetic's pages were made in), as
 * theme operations: each overlay added, then every token set
 */
function magneticThemeOperations() {
    const theme = JSON.parse(readFileSync(resolve(import.meta.dirname, 'system/magneticTheme.json'), 'utf8'));
    const operations = Object.entries(theme.overlays ?? {}).map(([overlay, { kind }]) => ({ op: 'add-overlay', overlay, kind }));
    const leaves = (tree, at, overlay) => {
        for (const [key, value] of Object.entries(tree)) {
            const path = at === '' ? key : `${at}.${key}`;
            if (typeof value === 'object' && value !== null) leaves(value, path, overlay);
            else operations.push({ op: 'set', path, value, ...(overlay !== undefined && { overlay }) });
        }
    };
    leaves(theme.tokens, '');
    for (const [overlay, { tokens }] of Object.entries(theme.overlays ?? {})) leaves(tokens, '', overlay);
    return operations;
}

/** A list in parts of at most 50, as a tool call takes its operations */
const chunks = (list) => Array.from({ length: Math.ceil(list.length / 50) }, (_, index) => list.slice(index * 50, index * 50 + 50));

/** Makes Magnetic's pages with a server's tools (`createAgentTools`); a refused call or an app that is not valid throws */
export async function buildSystem(tools, shots, only) {
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const step = async (name, args) => {
        const outcome = await byName.get(name).run(args);
        if (outcome.isError) throw new Error(`${name} failed: ${JSON.stringify(outcome.body).slice(0, 4000)}`);
        return outcome;
    };

    let themeRevision;
    for (const part of chunks(magneticThemeOperations())) {
        themeRevision = (await step('ui_theme_write', { theme: THEME, operations: part, ...(themeRevision !== undefined && { expectedRevision: themeRevision }) })).body.revision;
    }
    await step('ui_theme_write', {
        theme: THEME,
        expectedRevision: themeRevision,
        operations: [
            ...Object.entries(THEME_TOKENS.light).map(([path, value]) => ({ op: 'set', path, value })),
            ...Object.entries(THEME_TOKENS.dark).map(([path, value]) => ({ op: 'set', path, value, overlay: 'dark' }))
        ]
    });

    // Magnetic's settings: a dataset the seed fills only while it is empty (`kept`)
    await step('ui_model_write', { model: SETTINGS_MODEL, operations: SETTINGS_FIELDS });
    await step('ui_data_write', { dataset: SETTINGS_DATASET, model: SETTINGS_MODEL, operations: [{ op: 'set', path: SETTINGS_RECORD, value: SETTINGS_DEFAULTS }] });

    // A person's settings: the model the edge checks `<person>/settings` against (its `@local` is added on export)
    await step('ui_model_write', { model: PERSON_SETTINGS_MODEL, operations: PERSON_SETTINGS_FIELDS });

    // The editor's own icons, as icon parts of Magnetic's owner, which every page of it may name
    await step('ui_assets_write', { operations: Object.entries(EDITOR_ICONS).map(([name, icon]) => ({ op: 'set', name, asset: { type: 'icon', taxonomy: 'ui.system', ...icon } })) });

    for (const app of SYSTEM_PAGES().filter((page) => only === undefined || only.includes(page.name))) {
        for (const [model, operations] of Object.entries(app.models)) {
            let at;
            for (const part of chunks(operations)) at = (await step('ui_model_write', { model, operations: part, ...(at !== undefined && { expectedRevision: at }) })).body.revision;
        }
        let revision = (await step('ui_app_create', { ...app.create, themes: [THEME] })).body.revision;
        // A page with a screen per role (an org's) has its other screens beside home, each a root
        for (const [name, root] of Object.entries(app.screens ?? {})) revision = (await step('ui_screen_create', { app: app.name, name, expectedRevision: revision, root })).body.revision;
        const screens = { home: app.create.home, ...app.screens };
        // An English-only page (admin) has no locales
        for (const language of app.languages ?? LANGUAGES) {
            for (const [screen, root] of Object.entries(screens)) {
                const operations = [...localeOperations(root, language, 'root', app.texts ?? TEXTS), ...Object.entries(app.locales?.[screen]?.[language] ?? {}).map(([path, value]) => ({ op: 'set', path, value }))];
                // A call takes at most 50 operations
                for (const part of chunks(operations)) revision = (await step('ui_locale_write', { app: app.name, screen, language, expectedRevision: revision, operations: part })).body.revision;
            }
        }
        for (const part of chunks(Object.entries(app.logic ?? {}).map(([unit, value]) => ({ op: 'set', unit, value })))) revision = (await step('ui_logic_write', { app: app.name, expectedRevision: revision, operations: part })).body.revision;
        const checked = (await step('ui_validate', { app: app.name })).body;
        if (!checked.valid) throw new Error(`${app.name} is not valid: ${JSON.stringify(checked.errors).slice(0, 4000)}`);
        // Screens laid out alike are advice to an agent; the pages of one role-set (home, admin, owner) are alike on purpose
        const warnings = (checked.warnings ?? []).filter((warning) => warning.code !== 'SUI-LAYOUT-ALIKE');
        if (warnings.length > 0) throw new Error(`${app.name} has warnings: ${JSON.stringify(warnings).slice(0, 4000)}`);
        if (shots === undefined) continue;
        for (const [path, value] of Object.entries(app.sample ?? {})) await step('ui_state_set', { app: app.name, path, value });
        const shoot = async (suffix, args) => {
            const shot = await step('ui_screenshot', { app: app.name, ...args });
            const image = shot.content?.find((item) => item.type === 'image') ?? shot.images?.[0];
            const data = image?.data;
            if (typeof data === 'string') await writeFile(join(shots, `${app.name}-${suffix}.png`), Buffer.from(data, 'base64'));
            else console.warn(`No image for ${app.name} ${suffix}: ${Object.keys(shot).join(', ')}`);
        };
        for (const [suffix, args] of [['full', { fullPage: true }], ['375', { fullPage: true, width: 375 }], ['dark', { fullPage: true, mode: 'dark' }]]) await shoot(suffix, args);
        // A page with more than one view (Your apps' tabs) is shown in each, at full page and on a phone
        // A view may name its screen (`@screen`: an org's page has one per role)
        for (const [view, { '@screen': screen, ...state }] of Object.entries(app.views ?? {})) {
            for (const [path, value] of Object.entries(state)) await step('ui_state_set', { app: app.name, path, value });
            await shoot(`${view}-full`, { fullPage: true, ...(screen !== undefined && { screen }) });
            await shoot(`${view}-375`, { fullPage: true, width: 375, ...(screen !== undefined && { screen }) });
        }
    }
}

/**
 * Each page's assembled document passes the check a mount runs (`validateDocument`), which ui_validate does not wholly
 * repeat: ui_validate takes a `$.data` link to any path below a field its model declares, while a mount needs the path
 * in the page's data. A page that fails it would never mount (the editor stuck on Loading)
 */
async function mountable(services, only) {
    const { validateDocument } = await import('@punyts/stateui-app/core');
    const catalog = JSON.parse(await readFile(createRequire(import.meta.url).resolve('@punyts/stateui-components/catalog.json'), 'utf8'));
    for (const page of SYSTEM_PAGES().filter((each) => only === undefined || only.includes(each.name))) {
        const app = await services.parts.findByName('apps', page.name);
        const { document } = await services.instanceViews.message(app, 'attach');
        const errors = validateDocument(document, catalog).errors.filter((error) => error.severity !== 'warning');
        if (errors.length > 0) throw new Error(`${page.name} would not mount: ${JSON.stringify(errors).slice(0, 4000)}`);
    }
}

/** Magnetic's pages as seed namespaces: built in a temporary owner, exported, each part with its starter id and `BUILT_AT` */
export async function systemSeed(shots, only) {
    const { createServices, startViewServer } = await import('@punyts/stateui-mcp');
    const { createAgentTools } = await import('@punyts/statenet/stateui');
    const { LOCAL_OWNER_ID, starterId } = await import('@punyts/statenet/stateui');
    const { fileSeedSource, seedOf } = await import('@punyts/statenet');
    const dataDir = await mkdtemp(join(tmpdir(), 'system-seed-'));
    try {
        let origin = 'http://127.0.0.1';
        const report = { info: () => undefined, warn: () => undefined, error: () => undefined, debug: () => undefined };
        const services = createServices({ dataDir, report, origin: () => origin });
        // Screenshots need the view pages, served as stateui-mcp serves them
        const http = shots === undefined ? undefined : await startViewServer(services, report);
        if (http !== undefined) origin = http.origin;
        try {
            await buildSystem(createAgentTools(services), shots, only);
            await mountable(services, only);
        } finally {
            await http?.close();
            await services.browser.close();
            await services.authorities.close();
        }
        const seed = await seedOf(fileSeedSource(join(dataDir, 'state')), LOCAL_OWNER_ID);
        return seed.map(({ path, state }) => {
            const part = state['@part'];
            // The persona in use stays on the device: the model says so, which the tools do not write
            if (path === `model/${PERSON_SETTINGS_MODEL}`) state = { ...state, '@local': PERSON_SETTINGS_LOCAL };
            return { path, state: { ...state, '@part': { ...part, id: starterId(`${part.kind}/${path.split('/')[1]}`), createdAt: BUILT_AT } }, ...(path === `data/${SETTINGS_DATASET}` && { kept: true }) };
        });
    } finally {
        await rm(dataDir, { recursive: true, force: true });
    }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const { writeSeed } = await import('@punyts/statenet');
    const at = process.argv.indexOf('--shots');
    const shots = at < 0 ? undefined : resolve(process.argv[at + 1] ?? 'system-shots');
    if (shots !== undefined) await mkdir(shots, { recursive: true });
    // `--only a,b`: builds and checks only those pages (with their screenshots under --shots) and writes no seed
    const onlyAt = process.argv.indexOf('--only');
    const only = onlyAt < 0 ? undefined : (process.argv[onlyAt + 1] ?? '').split(',').filter((name) => name !== '');
    if (only !== undefined) {
        await systemSeed(shots, only);
        console.log(`Built and checked ${only.join(', ')}; no seed written${shots === undefined ? '' : `, screenshots in ${shots}`}`);
        process.exit(0);
    }
    const seed = (await systemSeed(shots)).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    await writeSeed(SYSTEM_SEED_DIR, seed);
    console.log(`Wrote the system seed: ${seed.length} namespaces${shots === undefined ? '' : `, screenshots in ${shots}`}`);
}
