import { HEARING_JS } from '../http/raised.js';
import { CARD_KINDS } from './board/cards.js';
import { foldedList, LIST_SHOWN } from './board/layout.js';

/** The name a screen's preview asks the frame's pages provider for (`previewApp` in src/magnetic2/app/server.ts) */
export const M2_PREVIEW = /^m2-app:([A-Za-z0-9-]{1,64}):([a-z][a-z0-9-]{0,63}):([a-z][a-z0-9-]{0,31}):([A-Za-z-]{2,12}):\d+$/;

/**
 * magnetic2's browser side, `/m2/assets/m2.js`, loaded by the page shell after the host script (src/http/appPage.ts).
 * It is thin: it mounts the frame (`stateuiHost.mount` in the page), serves each board page to the frame's
 * `embeddedApp` by name (`stateuiHost.pages`), routes (every level, selection and open panel is an address, and Back
 * works), streams the agent's turns into the frame, and runs each page's script. It writes `$.data.<ns>`, hears the
 * nodes with an `@id` the tables name, and calls endpoints: nothing else.
 *
 * A page's script (`m2PageScript`) gets `page`:
 * - `page.on(name, handler)`: `route` (with the place: `{ key, page, path, params, query, title, orgId, appId }`) on
 *   mount and on every change of the address; each name of the page's hearing table, with the payload; `find` (the top
 *   bar's search), `agentSend` (answer true to take the agent box's text over, as New app does);
 * - `page.data`: the page's record path, `$.data.<level>`; `page.write(path, value)`: a write to it (a node's own state
 *   reaches the node by id); `page.known(path)`: what was written or kept there;
 * - `page.command(target, command, value)`: a command of a node, by its state path;
 * - `page.go(url, { replace })`, `page.select(sel)` (`?sel=`), `page.query(name, value)`: change the address;
 * - `page.get(url)`, `page.post(url, body, method)`: JSON endpoints; a refusal shows as the frame's notice and throws;
 * - `page.say(text)`: the frame's notice; `page.focus(paths, label)`: what the agent box asks about (at most 5 state
 *   paths of the app, as the turns endpoint takes them), with the chip's words; `page.agent(text)`: sends a turn.
 *
 * A board's phone list (`phoneList`) is folded here: a write of `<data>.list` is kept whole and shown folded
 * (`foldedList` in src/magnetic2/board/layout.ts), and its `fold` / `more` reports change the folds.

 */
export const M2_CORE_JS = String.raw`${HEARING_JS}
${foldedList.toString()}
const M2 = (() => {
    const CARD_KINDS = ${JSON.stringify(CARD_KINDS)};
    /** A screen's preview (S4): an app's document the app group serves, 'm2-app:<id>:<screen>:<mode>:<lang>:<revision>' */
    const PREVIEW = ${M2_PREVIEW.toString()};
    const read = (id) => JSON.parse(document.getElementById(id).textContent);
    const F = '$.data.frame';
    let frameOwn = {};
    let place = { page: '', params: {}, query: {} };
    let frameData = {};
    const scripts = {};
    /** The pages served, by name: { document, icons, own, hearing, data } */
    const served = {};
    /** Each page's state, by name: { api, handlers, panel, element, ready, queued, hearing } */
    const pages = {};
    let frame;
    let frameReady = false;
    const frameQueue = [];
    let focus = [];
    let messages = [];
    let events;
    let eventsApp = '';

    function writeFrame(path, value) {
        const writes = ownWrites(frameOwn, [{ path, value }]);
        if (frameReady) frame.write(writes);
        else frameQueue.push(...writes);
    }
    function say(text) {
        writeFrame(F + '.notice', String(text));
        writeFrame(F + '.noNotice', false);
    }

    async function json(url, options) {
        const response = await fetch(url, { ...options, headers: { Accept: 'application/json', ...(options && options.body !== undefined ? { 'Content-Type': 'application/json' } : {}) } });
        const text = await response.text();
        const body = text === '' ? undefined : JSON.parse(text);
        if (!response.ok) {
            const message = body && typeof body.message === 'string' ? body.message : response.statusText;
            say(message);
            throw new Error(message);
        }
        return body;
    }


    function run(name, event, ...args) {
        const entry = pages[name];
        if (!entry) return undefined;
        let answer;
        for (const handler of entry.handlers[event] || []) {
            try {
                const result = handler(...args);
                if (result !== undefined) answer = result;
            } catch (error) {
                console.error(error);
            }
        }
        return answer;
    }
    const current = () => pages[place.page];

    function apiOf(name) {
        const entry = pages[name];
        return {
            name,
            get data() { return served[name] ? served[name].data : ''; },
            get place() { return place; },
            on(event, handler) { (entry.handlers[event] = entry.handlers[event] || []).push(handler); },
            write(path, value) {
                if (served[name] && path === served[name].data + '.list' && Array.isArray(value)) {
                    entry.list = value;
                    value = foldedList(value, entry.folds, CARD_KINDS, ${LIST_SHOWN});
                } else if (served[name] && path === served[name].data && value && Array.isArray(value.list)) {
                    // A whole record written at once folds its list as a write of <data>.list would
                    entry.list = value.list;
                    value = { ...value, list: foldedList(value.list, entry.folds, CARD_KINDS, ${LIST_SHOWN}) };
                }
                entry.hearing.keep(path, value);
                const writes = ownWrites(served[name].own, [{ path, value }]);
                if (entry.ready && entry.panel) entry.panel.write(writes);
                else entry.queued.push(...writes);
            },
            known: (path) => entry.hearing.known(path),
            command: (target, command, value) => entry.panel && entry.panel.command(target, command, value),
            go: (url, options) => go(url, options && options.replace === true),
            select: (sel) => setQuery('sel', sel),
            query: (key, value) => setQuery(key, value),
            get: (url) => json(url),
            post: (url, body, method) => json(url, { method: method || 'POST', body: JSON.stringify(body === undefined ? {} : body) }),
            say,
            focus(paths, label) {
                focus = (paths || []).slice(0, 5);
                const scope = String(label || '');
                writeFrame(F + '.scope', scope);
                writeFrame(F + '.noScope', scope === '');
                writeFrame(F + '.noScopeYou', scope !== '');
            },
            agent: (text) => send(text)
        };
    }

    // A phone (below 760px): a board page's <data>.onPhone, which hides its canvas where the list stands for it
    const PHONE = window.matchMedia('(max-width: 759.98px)');
    function writePhone(name) {
        const page = served[name];
        if (page && Object.hasOwn(page.own || {}, page.data + '.onPhone')) pages[name].api.write(page.data + '.onPhone', PHONE.matches);
    }
    PHONE.addEventListener('change', () => { for (const name of Object.keys(pages)) writePhone(name); });

    function ensurePage(name) {
        if (!pages[name]) {
            pages[name] = { handlers: {}, panel: undefined, element: undefined, ready: false, queued: [], hearing: hearingOf({}), list: [], folds: {} };
            pages[name].api = apiOf(name);
        }
        return pages[name];
    }

    function routeAll() {
        const entry = current();
        if (entry && entry.ready) run(place.page, 'route', place);
    }

    // The address
    async function go(url, replace, popped) {
        writeFrame(F + '.railOpen', false);
        const target = new URL(url, location.href);
        if (target.origin !== location.origin || !target.pathname.startsWith('/m2')) {
            location.assign(target.href);
            return;
        }
        try {
            const answer = await json('/m2/api/route?path=' + encodeURIComponent(target.pathname + target.search));
            if (answer.redirect) { location.assign(answer.redirect); return; }
            const same = answer.place.page === place.page;
            place = answer.place;
            if (!popped) history[replace ? 'replaceState' : 'pushState']({}, '', place.path + (target.search || ''));
            else if (place.path !== target.pathname) history.replaceState({}, '', place.path + target.search);
            applyFrame(answer.frame);
            if (same) routeAll();
        } catch (error) {
            console.error(error);
        }
    }
    function setQuery(key, value) {
        const url = new URL(location.href);
        if (value === undefined || value === null || value === '') url.searchParams.delete(key);
        else url.searchParams.set(key, String(value));
        place = { ...place, query: Object.fromEntries(url.searchParams) };
        history.pushState({}, '', url.pathname + url.search);
        writeFrame(F + '.noThread', place.query.agent !== 'thread');
        routeAll();
    }
    window.addEventListener('popstate', () => go(location.href, true, true));
    // Ctrl+Shift+= and Ctrl+Shift+- (Cmd on a Mac, the keypad's + and - too) zoom a level in and out, before the
    // browser's page zoom (docs/design/magnetic-zoom.md): in opens the selected card, out goes to the breadcrumb's level above
    window.addEventListener('keydown', (event) => {
        if (!(event.ctrlKey || event.metaKey) || !event.shiftKey || event.altKey) return;
        const zoomIn = event.code === 'Equal' || event.code === 'NumpadAdd';
        const zoomOut = event.code === 'Minus' || event.code === 'NumpadSubtract';
        if (!zoomIn && !zoomOut) return;
        event.preventDefault();
        if (zoomIn) {
            const sel = (place.query || {}).sel;
            if (sel) run(place.page, 'open', sel);
            return;
        }
        const links = frameData.crumbLinks || {};
        const up = place.key === 'you' ? '' : place.key === 'yourData' || place.key === 'org' ? links.you : place.key === 'app' ? links.org : (links.app || links.org || links.you);
        if (up) go(up);
    }, true);

    function applyFrame(data) {
        frameData = data;
        for (const [key, value] of Object.entries(data)) writeFrame(F + '.' + key, value);
        listen(data.appId || '');
    }

    // The agent
    function show(list) {
        messages = list;
        writeFrame(F + '.messages', messages.map((message, index) => ({ ...message, id: 'm' + index })));
    }
    function listen(appId) {
        if (appId === eventsApp) return;
        if (events) events.close();
        events = undefined;
        eventsApp = appId;
        show([]);
        if (appId === '') return;
        events = new EventSource('/edit/' + encodeURIComponent(appId) + '/events');
        events.onmessage = (message) => {
            let event;
            try { event = JSON.parse(message.data); } catch { return; }
            const T = frameData.words || {};
            if (event.type === 'state') {
                writeFrame(F + '.streaming', event.running === true);
                show((event.history || []).map((entry) => ({ author: entry.role === 'person' ? T.you : T.agent, text: entry.text, time: entry.at, streaming: false })));
            } else if (event.type === 'person') {
                show([...messages, { author: T.you, text: event.text, time: event.at, streaming: false }, { author: T.agent, text: '', time: event.at, streaming: true }]);
                writeFrame(F + '.streaming', true);
            } else if (event.type === 'say') {
                const last = messages[messages.length - 1];
                if (last && last.streaming) show([...messages.slice(0, -1), { ...last, text: last.text + event.delta }]);
            } else if (event.type === 'done') {
                const last = messages[messages.length - 1];
                if (last && last.streaming) show([...messages.slice(0, -1), { ...last, text: last.text === '' ? (event.message || T.done) : last.text, streaming: false }]);
                writeFrame(F + '.streaming', false);
                run(place.page, 'turnDone', event);
            }
        };
    }
    async function send(text) {
        const words = String(text || '').trim();
        if (words === '') return;
        if (run(place.page, 'agentSend', words, focus) === true) return;
        const appId = frameData.appId || '';
        if (appId === '') return;
        writeFrame(F + '.ask', '');
        await json('/edit/' + encodeURIComponent(appId) + '/turns', { method: 'POST', body: JSON.stringify({ text: words, focus }) }).catch(() => undefined);
        if (place.query.agent !== 'thread') setQuery('agent', 'thread');
    }

    // What the frame hears
    const orgOf = () => place.params.orgId || 'me';
    // The rail's open org: the address's, else the one the person has the highest role in
    const openOrg = () => (frameData.open && frameData.open.id) || orgOf();
    const crumb = (key) => {
        const link = (frameData.crumbLinks || {})[key];
        if (link) go(link);
    };
    const FRAME = {
        me: () => go('/m2'),
        org: (id) => go('/m2/orgs/' + encodeURIComponent(id)),
        openOrg: () => go('/m2/orgs/' + encodeURIComponent(openOrg())),
        people: () => go('/m2/orgs/' + encodeURIComponent(openOrg()) + '/people'),
        plan: () => go('/m2/orgs/' + encodeURIComponent(openOrg()) + '/plan'),
        signIn: () => go('/m2/orgs/' + encodeURIComponent(openOrg()) + '/sign-in'),
        newOrg: () => location.assign('/settings/orgs'),
        crumbYou: () => crumb('you'),
        crumbData: () => crumb('data'),
        crumbOrg: () => crumb('org'),
        crumbApp: () => crumb('app'),
        // A screen's back button on a phone: up to its app
        back: () => crumb(frameData.crumbLinks && frameData.crumbLinks.app ? 'app' : 'org'),
        findToggle: () => { frameData.findShut = !(frameData.findShut ?? true); writeFrame(F + '.findShut', frameData.findShut); },
        find: async (text) => {
            writeFrame(F + '.findShut', true);
            frameData.findShut = true;
            const words = String(text || '').trim();
            if (words === '' || run(place.page, 'find', words) === true) return;
            const found = await json('/search?q=' + encodeURIComponent(words)).catch(() => undefined);
            const first = found && found.apps && found.apps[0];
            if (first) go('/m2/orgs/' + encodeURIComponent(orgOf()) + '/apps/' + encodeURIComponent(first.id));
        },
        newApp: () => go('/m2/orgs/' + encodeURIComponent(orgOf()) + '/new'),
        publish: () => { if (frameData.appId) go('/m2/orgs/' + encodeURIComponent(orgOf()) + '/apps/' + encodeURIComponent(frameData.appId) + '/settings?panel=share'); },
        addLanguage: () => run(place.page, 'addLanguage'),
        newDataset: () => run(place.page, 'newDataset'),
        preview: () => { if (frameData.appId) window.open('/apps/' + encodeURIComponent(frameData.appId), '_blank', 'noopener'); },
        // The composer raises send with { text, attachments }
        send: (value) => send(value && typeof value === 'object' ? value.text : value),
        stop: () => { if (frameData.appId) json('/edit/' + encodeURIComponent(frameData.appId) + '/stop', { method: 'POST', body: '{}' }).catch(() => undefined); },
        railOpen: () => writeFrame(F + '.railOpen', true),
        railClose: () => writeFrame(F + '.railOpen', false),
        threadOpen: () => setQuery('agent', 'thread'),
        threadClose: () => setQuery('agent', ''),
        dismiss: () => writeFrame(F + '.noNotice', true)
    };

    function start() {
        const frameApp = read('page-app-document');
        const frameHearing = hearingOf(read('page-app-hearing'));
        frameOwn = read('page-app-own');
        place = read('m2-place');
        frameData = read('page-app-data')[F];
        const holder = document.getElementById('page-app');
        holder.addEventListener('stateui:raised', (event) => {
            const heard = frameHearing.heard(event.detail);
            if (heard && Object.hasOwn(FRAME, heard.name)) void FRAME[heard.name](heard.payload);
        });
        holder.addEventListener('stateui:ready', () => {
            if (frameReady) return;
            frameReady = true;
            frame.write(frameQueue.splice(0));
            applyFrame(frameData);
        });
        window.stateuiHost.pages({
            open(name) {
                const preview = PREVIEW.exec(name);
                if (preview) {
                    const query = new URLSearchParams({ screen: preview[2], mode: preview[3], lang: preview[4] });
                    return json('/m2/api/app/' + encodeURIComponent(preview[1]) + '/preview?' + query).then((app) => ({ document: app.document, icons: app.icons, title: app.title }));
                }
                if (!/^m2-[a-z-]+$/.test(name)) return undefined;
                return json('/m2/assets/page/' + name + '.json').then((page) => {
                    served[name] = page;
                    const entry = ensurePage(name);
                    entry.hearing = hearingOf(page.hearing);
                    return { document: page.document, icons: page.icons, title: page.title };
                });
            },
            mounted(name, panel, element) {
                if (PREVIEW.test(name)) return;
                const entry = ensurePage(name);
                entry.panel = panel;
                entry.element = element;
                entry.ready = false;
                element.addEventListener('stateui:raised', (event) => {
                    event.stopPropagation();
                    const heard = entry.hearing.heard(event.detail);
                    if (heard && (heard.name === 'fold' || heard.name === 'more') && typeof heard.payload === 'string') {
                        const head = entry.list.find((row) => row.id === heard.payload);
                        const shown = entry.folds[heard.payload] || (head && head.depth === 0 ? 'open' : 'some');
                        const fold = heard.name === 'more' || (head && head.depth === 0) ? 'open' : 'some';
                        entry.folds = { ...entry.folds, [heard.payload]: heard.name === 'fold' && shown !== 'folded' ? 'folded' : fold };
                        entry.api.write(served[name].data + '.list', entry.list);
                    }
                    if (heard) run(name, heard.name, heard.payload, event.detail);
                });
                element.addEventListener('stateui:ready', (event) => {
                    event.stopPropagation();
                    if (entry.panel !== panel) return;
                    entry.ready = true;
                    writePhone(name);
                    panel.write(entry.queued.splice(0));
                    if (place.page === name) run(name, 'route', place);
                });
                if (scripts[name] && !entry.started) {
                    entry.started = true;
                    scripts[name](entry.api);
                }
            },
            disposed(name, panel) {
                if (PREVIEW.test(name)) return;
                const entry = pages[name];
                if (!entry || entry.panel !== panel) return;
                entry.panel = undefined;
                entry.ready = false;
                run(name, 'disposed');
            }
        });
        frame = window.stateuiHost.mount(holder, { ...frameApp, inPage: true }, document.title);
    }

    return {
        page(name, script) { scripts[name] = script; },
        start,
        get place() { return place; }
    };
})();
`;

/** A page's script, as `M2Page.script`: `body` runs once when the page first mounts, with `page` (see `M2_CORE_JS`) */
export function m2PageScript(name: string, body: string): string {
    return `M2.page(${JSON.stringify(name)}, function (page) {\n${body}\n});\n`;
}

/** `/m2/assets/m2.js`: the core, every page's script, and the start */
export function m2Js(scripts: readonly string[]): string {
    return `${M2_CORE_JS}\n${scripts.join('\n')}\nM2.start();\n`;
}
