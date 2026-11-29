import type { UiToolDefinition } from '@punyts/stateui-mcp';
import { STARTER_APP_LAYOUT, starterScreen } from '../editor/StarterScreen.js';

/** An app name from what a person typed: lower case words joined by dashes */
export function appNameOf(typed: string): string | undefined {
    const name = typed
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
    return /^[a-z][a-z0-9-]*$/.test(name) ? name : undefined;
}

/** Words that start a description rather than name the app: "make an app to ...", "a ..." */
const LEADING = /^(?:(?:please|i\s+(?:want|need)|let'?s|make|build|create|start|an?|the|new|simple|small|my|our)\s+)+/i;
/** Words a description goes on with after the app's name: "visit planner for sales reps" */
const CONNECTOR = /\s+(?:for|to|that|which|who|where|with|so|and|of)\s+/i;
/** The most words a title made from a description keeps */
const TITLE_WORDS = 4;

/**
 * A short title from what a person typed: its first clause (up to a colon, dash, full stop, comma or new line), without
 * leading "make a" and the like, cut before a connecting word ("for", "to", "that") and to at most four words, with a
 * capital first letter. "Visit planner: plan visits for the week" is "Visit planner"; undefined when nothing is left
 */
export function appTitleOf(typed: string): string | undefined {
    const clause = (typed.split(/[:.;!?,\n–—(]|\s-\s/)[0] ?? '').replace(/\s+/g, ' ').trim().replace(LEADING, '').replace(/^app\s+(?:(?:to|for|that)\s+)?/i, '');
    const words = (clause.split(CONNECTOR)[0] ?? clause).split(' ').filter((word) => word !== '').slice(0, TITLE_WORDS);
    const title = words.join(' ').trim();
    if (title === '' || !/\p{L}/u.test(title)) return undefined;
    return title.charAt(0).toLocaleUpperCase() + title.slice(1);
}

/** Why an app could not be made, in words for the person */
export class AppMakeError extends Error {}

/** What a new app starts from beside the starter: its first screen (a pattern) and its themes */
export interface AppStarter {
    /** The home screen: the starter screen unless a pattern is named (`{ pattern }`) */
    readonly home?: Record<string, unknown>;
    readonly themes?: readonly string[];
}

/**
 * Makes an app with the agent's own tools in a workspace (`tools` are that workspace's): the name the person typed,
 * the starter layout, and the starter screen or a pattern, with themes when given. Its title is a short one made from
 * what was typed (`appTitleOf`), its name the slug of all of it. Used by `/new`, an org's
 * `POST /orgs/<id>/apps` and magnetic2's New app. Throws `AppMakeError` with words for the person
 */
export async function createApp(tools: readonly UiToolDefinition[], typed: string, starter: AppStarter = {}): Promise<{ readonly id: string; readonly name: string }> {
    const name = appNameOf(typed);
    if (name === undefined) throw new AppMakeError('Give the app a name that starts with a letter.');
    const create = tools.find((tool) => tool.name === 'ui_app_create');
    const title = appTitleOf(typed);
    const input = { name, ...(title !== undefined && { title }), app: { layout: STARTER_APP_LAYOUT }, home: starter.home ?? starterScreen(true), ...(starter.themes !== undefined && starter.themes.length > 0 && { themes: starter.themes }) };
    const outcome = create === undefined ? undefined : await create.run(input as never);
    const created = outcome?.body as { id?: unknown; message?: unknown } | undefined;
    if (outcome === undefined || outcome.isError || typeof created?.id !== 'string') throw new AppMakeError(typeof created?.message === 'string' ? created.message : 'The app could not be made.');
    return { id: created.id, name };
}
