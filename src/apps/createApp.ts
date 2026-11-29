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
 * the starter layout, and the starter screen or a pattern, with themes when given. Used by `/new`, an org's
 * `POST /orgs/<id>/apps` and magnetic2's New app. Throws `AppMakeError` with words for the person
 */
export async function createApp(tools: readonly UiToolDefinition[], typed: string, starter: AppStarter = {}): Promise<{ readonly id: string; readonly name: string }> {
    const name = appNameOf(typed);
    if (name === undefined) throw new AppMakeError('Give the app a name that starts with a letter.');
    const create = tools.find((tool) => tool.name === 'ui_app_create');
    const input = { name, app: { layout: STARTER_APP_LAYOUT }, home: starter.home ?? starterScreen(true), ...(starter.themes !== undefined && starter.themes.length > 0 && { themes: starter.themes }) };
    const outcome = create === undefined ? undefined : await create.run(input as never);
    const created = outcome?.body as { id?: unknown; message?: unknown } | undefined;
    if (outcome === undefined || outcome.isError || typeof created?.id !== 'string') throw new AppMakeError(typeof created?.message === 'string' ? created.message : 'The app could not be made.');
    return { id: created.id, name };
}
