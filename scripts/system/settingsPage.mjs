// What Magnetic's settings pages share (Agent use, Connections, Data, Requests): the column a page sits in with
// Magnetic's brand and the way home at its top, the title and what the server says, the workspace menu, and the logic
// that sends a request and follows its answer.
import { brand, field, nodeAt } from './pages.mjs';

/** Where the press of a node below the page's column is written: events are state */
export const pressed = (...keys) => `${nodeAt(...keys).replace(/^\$\./, '$.raised.')}.press`;

/** A navigate command: to a page of the origin (`/…`, `value` its params) or to the page a state path holds */
export const go = (target, value) => ({ command: 'navigate', target, ...(value !== undefined && { value }) });

/**
 * A write. A request replaces its effect's holder (request, status, value, error): the server's data carries no holder,
 * and a write below a missing parent is refused
 */
export const set = (target, value) => (target.endsWith('.request') ? { command: 'set', target: target.slice(0, -'.request'.length), value: { request: value } } : { command: 'set', target, value });

/** A rule that runs `commands` while the value at `path` is there */
export const whenThere = (name, path, ...commands) => ({ [`rules.${name}`]: { when: { path, if: '!empty($trigger)' }, do: commands } });

/** A row's press writes the row's field (its `href`, by default) at `target` */
export const pressWrites = (target, value = '$row.href') => ({ press: { command: 'set', target, value } });

/** Each request differs from the last, so the same press sends again */
export const AT = '{{ now() }}';

/** A text model field with an empty default */
export const text = (name) => field(name, 'string', '');

/** A record model's fields: no defaults, so a map of records holds only records */
export const recordModel = (strings, booleans = []) => [...strings.map((name) => ({ op: 'set', field: name, type: 'string' })), ...booleans.map((name) => ({ op: 'set', field: name, type: 'boolean' }))];

/**
 * A settings page's screen: Magnetic's brand with the way home (`back`, a button to Your apps), the page's title, then
 * `children`, in a column of eight of twelve columns (the whole width on a phone)
 */
export function settingsScreen(title, back, children) {
    return {
        component: 'panel',
        padding: 'lg',
        layout: { type: 'grid', cols: 12, collapseBelow: 'md' },
        children: {
            page: {
                component: 'panel',
                padding: 'none',
                placement: { col: 3, span: 8 },
                layout: { type: 'column', gap: 'lg' },
                children: {
                    head: {
                        component: 'panel',
                        padding: 'none',
                        layout: { type: 'row', gap: 'sm', align: 'center' },
                        children: {
                            brand: { ...brand(), placement: { grow: 1 } },
                            home: { component: 'button', variant: 'ghost', size: 'sm', icon: 'arrow-left', _title: back }
                        }
                    },
                    title: { component: 'text', textRole: 'title', element: 'h1', _text: title },
                    ...children
                }
            }
        }
    };
}

/** What the server says after a change: a notice and a refusal, each shown only while there */
export const saidAlerts = (at) => ({
    notice: { component: 'alert', tone: 'success', '<-_text': `${at}.notice`, hidden: true },
    error: { component: 'alert', tone: 'danger', '<-_text': `${at}.error`, hidden: true }
});

/** The menu of the workspaces a person manages (`$.data.workspaces`), shown only when there is more than one */
export const workspaceMenu = (at, label) => ({ component: 'selectField', hidden: true, width: '320px', _label: label, '<-options': '$.data.workspaces', optionValue: 'id', optionLabel: 'name', '<-value': `${at}.workspace` });

/** The logic every settings page has: the way home, and the notice and refusal shown while there */
export function pageLogic(at, shownWhile) {
    return {
        'rules.home': { when: { path: pressed('head', 'home') }, do: [go('/')] },
        ...shownWhile('notice', `${at}.notice`, nodeAt('notice')),
        ...shownWhile('error', `${at}.error`, nodeAt('error'))
    };
}

/**
 * A choice of the workspace menu leaves for the page of that workspace: `workspaceNow` is the one the server opened,
 * so the server's own value does not leave
 */
export const workspaceChosen = (at, page) => ({
    'rules.workspace': { when: { path: `${at}.workspace`, if: `!empty(${at}.workspaceNow) && $trigger != ${at}.workspaceNow` }, do: [go(page, { w: '{{ $trigger }}' })] }
});

/**
 * The rules that follow the request effects `names` of a page's data `at`: an answer's `next` is the page to go to, and
 * a refusal is shown as the page's error and clears the presses `cleared` write, so the same press works again
 */
export function followed(at, names, cleared = []) {
    return Object.assign(
        {},
        ...names.map((name) => ({
            ...whenThere(`${name}-next`, `${at}.${name}.value.next`, go(`${at}.${name}.value.next`)),
            ...whenThere(`${name}-error`, `${at}.${name}.error`, set(`${at}.error`, '{{ $trigger.reason }}'), set(`${at}.notice`, ''), ...cleared.map((path) => set(path, '')))
        }))
    );
}
