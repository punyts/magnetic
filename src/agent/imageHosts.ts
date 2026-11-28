import type { ToolOutcome } from '@punyts/stateui-mcp';

/**
 * The agent's tools that write nodes: an app's home, a screen, a tree of nodes, an owner component and an owner
 * pattern
 */
export const NODE_WRITE_TOOLS: ReadonlySet<string> = new Set(['ui_app_create', 'ui_screen_create', 'ui_nodes_write', 'ui_composed_write', 'ui_pattern_write']);

/**
 * The tools whose input is checked after a web call: the node writes, and the writes that reach an image without one
 * (a logic rule or an app's logic params that set it, and the data or state an image links to). Themes, texts and
 * icons hold no URL a page loads
 */
export const CHECKED_TOOLS: ReadonlySet<string> = new Set([...NODE_WRITE_TOOLS, 'ui_logic_write', 'ui_data_write', 'ui_state_set', 'ui_app_configure']);

/**
 * The property names a library component loads from a URL by itself, without a press: `src` (image, avatar, the people
 * of avatarGroup, mediaPlayer and its tracks, the images of lightbox), `poster` (mediaPlayer) and `tiles` (map). A
 * URL anywhere in a checked write is checked whatever its key; this list says where a value whose host cannot be
 * known when written (a template, a link to a node, a command) is refused. The catalog test in `imageHosts.test.ts`
 * fails when a `url` property is missing from it; a string property that loads an image, as `tiles`, is added by hand
 */
export const IMAGE_URL_PROPERTIES: ReadonlySet<string> = new Set(['src', 'poster', 'tiles']);

/** Inputs whose every string may reach an image of the nodes the pattern places, so a template in them is refused */
const PARAM_KEYS: ReadonlySet<string> = new Set(['params', 'patternParams']);

/** Where a relative URL resolves to: the app's own origin, which the page's policy allows as `'self'` */
const OWN_ORIGIN = 'https://own-origin.invalid/';
const OWN_HOST = new URL(OWN_ORIGIN).hostname;

/** The error code of a write refused for a URL on a host the person did not name */
export const IMAGE_HOST_NOT_NAMED = 'image-host-not-named';

/**
 * A refused write: the property path, and whether its URL is on a host the person did not name (`not-named`) or it
 * gives an image a value whose host cannot be known when written (`unknown`)
 */
export interface HostRefusal {
    readonly path: string;
    readonly reason: 'not-named' | 'unknown';
}

/** A host as it is compared: lower case, without a leading `www.` */
const normalHost = (host: string): string => host.toLowerCase().replace(/^www\./, '');

/** URLs with a scheme */
const URL_PATTERN = /\b[a-z][a-z0-9+.-]*:\/\/[^\s<>"'`()]+/gi;
/**
 * Bare host names such as `images.example.com`, in any script: whole, so a match never starts or ends inside a longer
 * word or label (`my_blog.blogspot.com` names nothing, rather than `blogspot.com`)
 */
const HOST_PATTERN = /(?<![\p{L}\p{N}_.-])(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+\p{L}{2,63}(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}])/gu;

/** The host of a URL as the browser reads it (punycode, lower case), or undefined when it has none */
function hostOfUrl(text: string): string | undefined {
    try {
        const host = new URL(text).hostname;
        return host === '' ? undefined : normalHost(host);
    } catch {
        return undefined;
    }
}

/**
 * The hosts the person named in the text of their request: the hosts of its URLs, and the bare host names in the
 * text outside them
 */
export function namedHosts(text: string): string[] {
    const hosts = new Set<string>();
    for (const match of text.matchAll(URL_PATTERN)) {
        const host = hostOfUrl(match[0]);
        if (host !== undefined) hosts.add(host);
    }
    const rest = text.replace(URL_PATTERN, ' ');
    for (const match of rest.matchAll(HOST_PATTERN)) {
        const host = hostOfUrl(`https://${match[0]}/`);
        if (host !== undefined) hosts.add(host);
    }
    return [...hosts];
}

/**
 * The host a URL value loads from when it is not the app's own origin, or `null` when it cannot be read as a URL at
 * all. Undefined for what the page's policy allows without another host: a `data:` URL, a relative path and an empty
 * value. The value is resolved as the browser resolves it, so `//host` and `/\host` name a host
 */
export function remoteHostOf(value: string): string | null | undefined {
    let url: URL;
    try {
        url = new URL(value.trim(), OWN_ORIGIN);
    } catch {
        return null;
    }
    // A relative path resolves to the own origin; a `data:` URL, or any other URL without a host, loads from no host
    if (url.hostname === OWN_HOST || url.hostname === '') return undefined;
    return url.hostname.toLowerCase();
}

/** Whether a host is one the person named, or a subdomain of one (a person who names example.com names images.example.com) */
export function isNamedHost(host: string, named: readonly string[]): boolean {
    const own = normalHost(host);
    return named.some((name) => own === name || own.endsWith(`.${name}`));
}

const isTemplate = (value: string): boolean => value.includes('{{');

/**
 * Whether a string loads from a host the person did not name. A string no browser reads as a URL loads nothing, so
 * it passes, unless it is a template whose result may be one, or it is an image's own value
 */
function unnamed(value: string, image: boolean, named: readonly string[]): boolean {
    const host = remoteHostOf(value);
    if (host === undefined) return false;
    if (host === null) return image || isTemplate(value);
    return !isNamedHost(host, named);
}

/** Whether a command target (`.src`, `#hero.src`, `$.screens.home.children.hero.src`) is an image property */
const targetsImage = (target: string): boolean => IMAGE_URL_PROPERTIES.has(target.split('.').at(-1) ?? '');

/** Whether a command value is a written string, not a path (`$…`, `#…`, `.…`) or a template the command reads */
const isLiteral = (value: unknown): value is string => typeof value === 'string' && !isTemplate(value) && !/^[$#.]/.test(value.trim());

/**
 * The first refusal under `value`: a URL on a host the person did not name anywhere, or a value whose host cannot be
 * known where it reaches an image. `params` is set inside pattern params, whose strings may reach any property
 */
function walk(value: unknown, path: string, key: string, params: boolean, named: readonly string[]): HostRefusal | undefined {
    if (typeof value === 'string') {
        const link = key.startsWith('<-');
        const image = IMAGE_URL_PROPERTIES.has(link ? key.slice(2) : key);
        // A link to an image takes its value from data or a row, which checked writes put there, never from a node
        if (link) return image && /^[#.]/.test(value.trim()) ? { path, reason: 'unknown' } : undefined;
        if ((image || params) && isTemplate(value)) return { path, reason: 'unknown' };
        return unnamed(value, image, named) ? { path, reason: 'not-named' } : undefined;
    }
    if (typeof value !== 'object' || value === null) return undefined;
    if (Array.isArray(value)) {
        for (const [index, item] of value.entries()) {
            const found = walk(item, `${path}[${index}]`, key, params, named);
            if (found !== undefined) return found;
        }
        return undefined;
    }
    const record = value as Record<string, unknown>;
    // A command that sets an image (in a node's `on` or a logic rule) writes only a URL whose host is checked here
    if (typeof record['command'] === 'string' && typeof record['target'] === 'string' && targetsImage(record['target']) && 'value' in record && !isLiteral(record['value'])) {
        return { path: path === '' ? 'value' : `${path}.value`, reason: 'unknown' };
    }
    for (const [name, item] of Object.entries(record)) {
        const found = walk(item, path === '' ? name : `${path}.${name}`, name, params || PARAM_KEYS.has(name), named);
        if (found !== undefined) return found;
    }
    return undefined;
}

/**
 * The first refusal of a checked write after a web call, or undefined when it may run: a URL on a host the person
 * did not name, under any key, or a value whose host cannot be known (a template, a link to a node, a command that
 * sets it from a path or template) where it reaches an image. A `ui_nodes_write` operation is read at its node path
 * (`root.children.hero.src`); another tool's input at its own path (`tree.images.dock.src`, `operations[0].value.photo`).
 * Never the URL itself
 */
export function unnamedImagePath(tool: string, input: unknown, named: readonly string[]): HostRefusal | undefined {
    if (!CHECKED_TOOLS.has(tool) || typeof input !== 'object' || input === null) return undefined;
    const operations = (input as { operations?: unknown }).operations;
    if (tool === 'ui_nodes_write' && Array.isArray(operations)) {
        for (const operation of operations) {
            if (typeof operation !== 'object' || operation === null) continue;
            const { op, path, value, key } = operation as { op?: unknown; path?: unknown; value?: unknown; key?: unknown };
            if (typeof path !== 'string') continue;
            const at = op === 'add' ? `${path}.children.${typeof key === 'string' ? key : '(new)'}` : path;
            const found = walk(value, at, at.split('.').at(-1) ?? '', false, named);
            if (found !== undefined) return found;
        }
        return walk(Object.fromEntries(Object.entries(input).filter(([name]) => name !== 'operations')), '', '', false, named);
    }
    return walk(input, '', '', false, named);
}

/** The tool error of a refused write: the property path and why, in words the model can act on */
export function imageHostRefusal(refusal: HostRefusal): ToolOutcome {
    const { path } = refusal;
    const message =
        refusal.reason === 'not-named'
            ? `Not run: ${path} is a URL on a host the person did not name in their request. After a web search or fetch in this turn, a write may hold a URL only on a host the person named, as a page could load it as an image. Leave it out, or ask the person to name its host.`
            : `Not run: ${path} gives an image a value whose host is not known when it is written (a {{ }} template, a link to another node, or a command that sets it from a path or template). After a web search or fetch in this turn, an image takes only a written URL on a host the person named, a path of the app's own files, a data: URL, or a link to data. Write the URL itself, or ask the person to name its host.`;
    return { isError: true, body: { error: IMAGE_HOST_NOT_NAMED, message, path } };
}
