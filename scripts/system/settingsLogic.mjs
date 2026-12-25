// The person's settings as a page's own logic (docs/design/person-settings.md, docs/design/editor-all-stateui.md 6t):
// each page of a signed-in person that runs an app hears the settings in use on this device, and writes the choices of
// its menus, with no script of the edge's.
//
// - A streaming read of `/settings/person/events` (`settingsHeard`), opened with the page and again 3 seconds after it
//   ends, hears the settings in use (`mode`, `motion`, `language`, `persona`, '' for the base settings, `personas`) on
//   opening and after each change, from this page or another page or device of the person. The newest is
//   `settingsNow`; the one before it `settingsWas`. The server ends the stream when a page of the person switches the
//   persona, so every page opens it again with the persona its browser uses now.
// - The settings in use are shown: the page's own mode and motion (`$.theme.active`), the page's menus (`shows`), and
//   the page (its `data-mode` and `data-motion`) and the live app beside a page that runs one (the `live` effect's
//   `settings`). A new language loads the page again, since the edge writes its texts.
// - A menu's choice other than the settings in use (`chosen`, by setting: the path its menu writes) is posted to
//   `/settings/person` (`settingsWrite`); the answer is the settings in use then, and a refusal shows the settings in
//   use again (`refused`, any more commands the page runs then).
import { field } from './pages.mjs';

const NOW = '{{ nowMs() }}';
const set = (target, value) => ({ command: 'set', target, value });
/** A request of the effect `name` of the page's data `at`: its holder replaced, so a holder the data lacks is no matter */
const ask = (at, name, request) => set(`${at}.${name}`, { request });

/** The fields of a page's model the settings logic keeps */
export const SETTINGS_FIELDS = [
    field('settingsHeard', 'object', {}),
    field('settingsAgain', 'number', 0),
    field('settingsNow', 'object', {}),
    field('settingsWas', 'object', {}),
    field('settingsWrite', 'object', {}),
    field('settingsLive', 'object', {}),
    field('settingsReload', 'object', {})
];

/** The holder of an effect of the page's data `at`: its request, status, value and error */
const holder = (at, name) => ({ request: `${at}.${name}.request`, status: `${at}.${name}.status`, value: `${at}.${name}.value`, error: `${at}.${name}.error`, runs: 'browser' });

/**
 * The settings logic of a page whose model, at `at`, has `SETTINGS_FIELDS`. `shows`: more commands that show the
 * settings in use (`now`, an expression of them, is given). `chosen`: the paths the page's menus write, by setting
 * (`mode`, `motion`, `language`, `persona`, '-' for the base settings). `refused`: more commands run when a
 * choice is refused
 */
export function settingsLogic(at, { shows = () => [], chosen = {}, refused = [] } = {}) {
    const now = `${at}.settingsNow`;
    const heard = `${at}.settingsHeard`;
    const shown = [
        set('$.theme.active.mode', `{{ ${now}.mode }}`),
        set('$.theme.active.motion', `{{ ${now}.motion }}`),
        ...shows(now),
        ask(at, 'settingsLive', { settings: { mode: `{{ ${now}.mode }}`, motion: `{{ ${now}.motion }}` }, at: NOW })
    ];
    /** The setting in use a menu shows: the persona as its menu names it */
    const inUse = (key) => (key === 'persona' ? `(${now}.persona == '' ? '-' : ${now}.persona)` : `${now}.${key}`);
    return {
        // The stream, opened with the page and again 3 seconds after it ends or could not be opened
        'effects.settingsHeard': { ...holder(at, 'settingsHeard'), route: '/settings/person/events', stream: true },
        'rules.settingsOpen': { when: { path: `${at}.settingsAgain` }, onLoad: true, do: [ask(at, 'settingsHeard', { at: NOW })], runs: 'browser' },
        'rules.settingsEnded': {
            when: { path: `${heard}.status.state`, debounce: 3000, if: `${heard}.status.state == 'ready' || ${heard}.status.state == 'error'` },
            do: [set(`${at}.settingsAgain`, NOW)],
            runs: 'browser'
        },
        'rules.settingsHeard': { when: { path: `${heard}.value`, if: '!empty($trigger)' }, do: [set(`${at}.settingsWas`, `{{ ${now} }}`), set(now, `{{ last($trigger) }}`)], runs: 'browser' },
        // The settings in use, shown; a new language loads the page again
        'rules.settingsShown': { when: { path: now, if: '!empty($trigger)' }, do: shown, runs: 'browser' },
        'rules.settingsLanguage': {
            when: { path: now, if: `!empty(${at}.settingsWas.language) && ${now}.language != ${at}.settingsWas.language` },
            do: [ask(at, 'settingsReload', { reload: true, at: NOW })],
            runs: 'browser'
        },
        'effects.settingsReload': { ...holder(at, 'settingsReload'), browser: 'address' },
        'effects.settingsLive': { ...holder(at, 'settingsLive'), browser: 'live' },
        // A menu's choice other than the settings in use is written; the answer is the settings in use then
        ...Object.fromEntries(Object.entries(chosen).map(([key, path]) => [
            `rules.settingsChose_${key}`,
            {
                when: { path, if: `!empty(${now}) && $trigger != null && $trigger != ${inUse(key)}` },
                do: [ask(at, 'settingsWrite', { [key]: key === 'persona' ? "{{ $trigger == '-' ? '' : $trigger }}" : '{{ $trigger }}', at: NOW })],
                runs: 'browser'
            }
        ])),
        'effects.settingsWrite': { ...holder(at, 'settingsWrite'), method: 'POST', route: '/settings/person' },
        'rules.settingsWritten': { when: { path: `${at}.settingsWrite.value`, if: '!empty($trigger)' }, do: [set(`${at}.settingsWas`, `{{ ${now} }}`), set(now, '{{ $trigger }}')], runs: 'browser' },
        'rules.settingsRefused': { when: { path: `${at}.settingsWrite.error`, if: '!empty($trigger)' }, do: [...shown, ...refused], runs: 'browser' }
    };
}
