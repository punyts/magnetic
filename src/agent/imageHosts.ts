import type { ToolOutcome } from '@punyts/stateui-mcp';

/**
 * The agent's tools that write nodes: an app's home, a screen, a tree of nodes, an owner component and an owner
 * pattern. Every other write (data, logic, themes, texts, state) is not a node write
 */
export const NODE_WRITE_TOOLS: ReadonlySet<string> = new Set(['ui_app_create', 'ui_screen_create', 'ui_nodes_write', 'ui_composed_write', 'ui_pattern_write']);

/**
 * The property names a library component loads from a URL by itself, without a press: `src` (image, avatar, the people
 * of avatarGroup, mediaPlayer and its tracks, the images of lightbox), `poster` (mediaPlayer) and `tiles` (map). A
 * link's `href` loads nothing until pressed and refuses `https:`, and the URL of a sources item is a link. The
 * catalog test in `imageHosts.test.ts` fails when a component gains a URL property this list lacks
 */
export const IMAGE_URL_PROPERTIES: ReadonlySet<string> = new Set(['src', 'poster', 'tiles']);

/** Inputs whose every string reaches nodes the pattern places, so any URL in them is checked whatever its name */
const PARAM_KEYS: ReadonlySet<string> = new Set(['params', 'patternParams']);

/** Where a relative URL resolves to: the app's own origin, which the page's policy allows as `'self'` */
const OWN_ORIGIN = 'https://own-origin.invalid/';
const OWN_HOST = new URL(OWN_ORIGIN).hostname;

/** The error code of a node write refused for an image on a host the person did not name */
export const IMAGE_HOST_NOT_NAMED = 'image-host-not-named';

/** A host as it is compared: lower case, without a leading `www.` */
const normalHost = (host: string): string => host.toLowerCase().replace(/^www\./, '');

/** URLs with a scheme, and bare host names such as `images.example.com` */
const URL_PATTERN = /\b[a-z][a-z0-9+.-]*:\/\/[^\s<>"'`()]+/gi;
const HOST_PATTERN = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\b/gi;

/** The hosts the person named in the text of their request: the hosts of its URLs and its bare host names */
export function namedHosts(text: string): string[] {
    const hosts = new Set<string>();
    for (const match of text.matchAll(URL_PATTERN)) {
        try {
            const host = new URL(match[0]).hostname;
            if (host !== '') hosts.add(normalHost(host));
        } catch {
            // Not a URL after all; its host name, if it has one, is found below
        }
    }
    for (const match of text.matchAll(HOST_PATTERN)) hosts.add(normalHost(match[0]));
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

/** Whether a string at this place loads a URL from a host the person did not name */
function unnamed(value: string, named: readonly string[]): boolean {
    const host = remoteHostOf(value);
    return host !== undefined && (host === null || !isNamedHost(host, named));
}

/** The path of the first image URL under `value` on a host the person did not name; `any` checks every string */
function walk(value: unknown, path: string, key: string, any: boolean, named: readonly string[]): string | undefined {
    if (typeof value === 'string') return (any || IMAGE_URL_PROPERTIES.has(key)) && unnamed(value, named) ? path : undefined;
    if (typeof value !== 'object' || value === null) return undefined;
    if (Array.isArray(value)) {
        for (const [index, item] of value.entries()) {
            const found = walk(item, `${path}[${index}]`, key, any, named);
            if (found !== undefined) return found;
        }
        return undefined;
    }
    for (const [name, item] of Object.entries(value)) {
        const found = walk(item, path === '' ? name : `${path}.${name}`, name, any || PARAM_KEYS.has(name), named);
        if (found !== undefined) return found;
    }
    return undefined;
}

/**
 * The property path of the first image URL a node write puts on a host the person did not name, or undefined when it
 * puts none. A `ui_nodes_write` operation is read at its node path (`root.children.hero.src`); another tool's input at
 * its own path (`root.children.hero.src`, `home.params.cover`). Never the URL itself
 */
export function unnamedImagePath(tool: string, input: unknown, named: readonly string[]): string | undefined {
    if (!NODE_WRITE_TOOLS.has(tool) || typeof input !== 'object' || input === null) return undefined;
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

/** The tool error of a refused node write: the property path and why, in words the model can act on */
export function imageHostRefusal(path: string): ToolOutcome {
    return {
        isError: true,
        body: {
            error: IMAGE_HOST_NOT_NAMED,
            message: `Not run: ${path} is an image URL on a host the person did not name in their request. After a web search or fetch in this turn, an image may come only from a host the person named. Leave the image out, or ask the person to name its host.`,
            path
        }
    };
}
