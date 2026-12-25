// Magnetic's running app: an app the person may edit, opened at /apps/<id>, fills the window; the editor is a key chord
// away (Ctrl+Shift+-, Cmd on a Mac), which a hint says once in each browser. The server runs the app beside this page
// (statenet's startEdge.ts, `live`) and writes which app it is into $.data.run.
import { field } from './pages.mjs';
import { SETTINGS_FIELDS, settingsLogic } from './settingsLogic.mjs';
import { SMALL_PAGES_TEXTS, st } from './smallPagesTexts.mjs';

const R = '$.data.run';
const NOW = '{{ nowMs() }}';
/** The holder of a browser effect's request, status, value and error */
const holder = (name) => ({ request: `${R}.${name}.request`, status: `${R}.${name}.status`, value: `${R}.${name}.value`, error: `${R}.${name}.error` });
/** The editor's page, on the screen the app was opened on, with the address's query */
const EDIT = `{{ '/edit/' + ${R}.appId + (${R}.screen != '' ? '/screens/' + ${R}.screen : '') + ${R}.query }}`;
/** The key the hint is kept under in this browser */
const HINTED = 'magnetic.hinted';

export function runApp() {
    return {
        name: 'magnetic-run',
        texts: SMALL_PAGES_TEXTS,
        models: {
            'magnetic-runpage': [
                field('appId', 'string', ''),
                field('appName', 'string', ''),
                field('screen', 'string', ''),
                field('query', 'string', ''),
                field('zoomOut', 'boolean', false),
                field('shown', 'string', ''),
                { op: 'set', field: 'navigated', type: 'any' },
                field('address', 'object', {}),
                { op: 'set', field: 'hostKey', type: 'any' },
                field('phase', 'string', 'idle'),
                field('hintedRead', 'object', {}),
                field('hintedKeep', 'object', {}),
                ...SETTINGS_FIELDS
            ]
        },
        create: {
            name: 'magnetic-run',
            title: 'Magnetic',
            data: { run: { model: 'magnetic-runpage', scope: 'person' } },
            app: { on: { 'message.hostKey': [{ command: 'set', target: `${R}.hostKey`, value: '$event' }] } },
            home: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'column' },
                on: { 'key.mod+underscore': [{ command: 'set', target: `${R}.zoomOut`, value: true }] },
                children: { frame: { component: 'panel', padding: 'none', layout: { type: 'adhoc' }, placement: { height: 'calc(100vh - 0px)' }, children: {
                    app: { component: 'embeddedApp', live: true, fill: true, '<-app': `${R}.appId`, '<-appScreen': `${R}.screen`, '<-_label': `${R}.appName`, placement: { x: '0px', y: '0px', width: '100%', height: '100%' }, on: { navigated: [{ command: 'set', target: `${R}.navigated`, value: '$event.screen' }] } },
                    hint: {
                        component: 'panel',
                        elevation: 'raised',
                        padding: 'sm',
                        hidden: true,
                        '@id': 'hint',
                        placement: { x: 'calc(50% - 160px)', y: 'calc(100% - 72px)', width: '320px', z: 1 },
                        children: { text: { component: 'text', textRole: 'caption', align: 'center', _text: st('run.hint') } }
                    }
                } } }
            }
        },
        logic: {
            // The person's settings, shown in the page and in the app it runs
            ...settingsLogic(R),
            // Once the page knows the app, it reads whether this browser was shown the hint; the first time, it shows for
            // five seconds and is kept as shown
            'rules.hintAsk': { when: { path: `${R}.appId`, if: `${R}.appId != ''` }, do: [{ command: 'set', target: `${R}.hintedRead.request`, value: { key: HINTED, at: NOW } }], runs: 'browser' },
            'effects.hintedRead': { ...holder('hintedRead'), browser: 'kept', runs: 'browser' },
            'effects.hintedKeep': { ...holder('hintedKeep'), browser: 'kept', runs: 'browser' },
            'rules.hintShow': {
                when: { path: `${R}.hintedRead.status.state`, if: `${R}.hintedRead.status.state == 'ready' && ${R}.hintedRead.value == null` },
                do: [
                    { command: 'set', target: '#hint.hidden', value: false },
                    { command: 'set', target: `${R}.hintedKeep.request`, value: { key: HINTED, value: true, at: NOW } },
                    { command: 'set', target: `${R}.phase`, value: 'shown' }
                ],
                runs: 'browser'
            },
            'rules.hintGone': {
                when: { path: `${R}.phase`, debounce: 5000, if: `${R}.phase == 'shown'` },
                do: [{ command: 'set', target: '#hint.hidden', value: true }, { command: 'set', target: `${R}.phase`, value: 'gone' }],
                runs: 'browser'
            },
            // The app moved to another screen itself: the address names it, a new entry Back undoes, and the editor opens on
            // it. The screen it opened on, reported first, the address already names; opened without one, the app reports no first
            // screen, so any screen it reports is a move
            'effects.address': { ...holder('address'), browser: 'address', runs: 'browser' },
            'rules.firstShown': {
                when: { path: `${R}.navigated`, if: `${R}.navigated != null && ${R}.shown == '' && ${R}.navigated == ${R}.screen && ${R}.screen != ''` },
                do: [{ command: 'set', target: `${R}.shown`, value: `{{ ${R}.navigated }}` }, { command: 'set', target: `${R}.navigated`, value: null }],
                runs: 'browser'
            },
            'rules.navigated': {
                when: { path: `${R}.navigated`, if: `${R}.navigated != null && ${R}.navigated != '' && ${R}.navigated != ${R}.shown && (${R}.shown != '' || ${R}.navigated != ${R}.screen)` },
                do: [
                    { command: 'set', target: `${R}.address.request`, value: { go: `{{ '/apps/' + ${R}.appId + '/screens/' + ${R}.navigated + ${R}.query }}`, push: true, at: NOW } },
                    { command: 'set', target: `${R}.screen`, value: `{{ ${R}.navigated }}` },
                    { command: 'set', target: `${R}.shown`, value: `{{ ${R}.navigated }}` },
                    { command: 'set', target: `${R}.navigated`, value: null }
                ],
                runs: 'browser'
            },
            // Ctrl+Shift+- on this page, or in the app (which the page takes from it as a host key), opens the editor
            'rules.zoomOut': { when: { path: `${R}.zoomOut`, is: true }, do: [{ command: 'set', target: `${R}.zoomOut`, value: false }, { command: 'navigate', target: EDIT }], runs: 'browser' },
            'rules.hostKey': { when: { path: `${R}.hostKey`, if: `${R}.hostKey != null && ${R}.hostKey.key == 'mod+shift+-'` }, do: [{ command: 'navigate', target: EDIT }], runs: 'browser' }
        },
        sample: { [R]: { appId: '', appName: 'An app', screen: '', query: '' } }
    };
}
