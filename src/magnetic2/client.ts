import { HEARING_JS } from '../http/raised.js';
import { CARD_KINDS } from './board/cards.js';
import { foldedList, LIST_SHOWN } from './board/layout.js';
import { agentAt, threadAt } from './frame/FramePage.js';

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
 *   paths of the app, as the turns endpoint takes them), with the chip's words; `page.agent(text)`: sends a turn;
 * - a screen's preview (`M2_PREVIEW`): a press on it runs `previewPick` with the node paths at that point, innermost
 *   first; `page.markPreview(path)` outlines that node in the previews ('' for none).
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
    /**
     * The previews mounted now, each { panel, element }, and the node path marked in them. A press on a preview (inert,
     * so its embed's frame takes the press) asks the preview which nodes are at that point and runs the page's
     * previewPick with their paths, innermost first; the marked node gets a focus-coloured outline that follows it
     */
    const previews = [];
    let marked = '';
    function markIn(preview) {
        const frame = preview.element.parentElement;
        if (!frame) return;
        if (marked === '') {
            if (preview.mark) preview.mark.style.display = 'none';
            preview.panel.watch([], () => undefined);
            return;
        }
        if (!preview.mark) {
            preview.mark = document.createElement('div');
            preview.mark.style.cssText = 'position: absolute; pointer-events: none; display: none; box-sizing: border-box; border: 2px solid var(--ui-color-focus); border-radius: 4px; z-index: 1;';
            frame.append(preview.mark);
        }
        const path = marked;
        preview.panel.watch([path], (nodes) => {
            const node = nodes.find((each) => each.path === path);
            if (!node || path !== marked) { preview.mark.style.display = 'none'; return; }
            const holder = preview.panel.frame().getBoundingClientRect();
            const box = frame.getBoundingClientRect();
            Object.assign(preview.mark.style, { display: 'block', left: holder.x - box.x + node.rect.x - 2 + 'px', top: holder.y - box.y + node.rect.y - 2 + 'px', width: node.rect.width + 4 + 'px', height: node.rect.height + 4 + 'px' });
        });
    }
    function previewMounted(panel, element) {
        const preview = { panel, element };
        previews.push(preview);
        const frame = element.parentElement;
        if (frame) frame.addEventListener('click', async (event) => {
            const holder = panel.frame();
            const box = holder.getBoundingClientRect();
            const zoom = holder.offsetWidth > 0 ? box.width / holder.offsetWidth : 1;
            const inert = element.inert;
            element.inert = false;
            const answer = await panel.inspect({ at: { x: (event.clientX - box.x) / zoom, y: (event.clientY - box.y) / zoom } }).finally(() => { element.inert = inert; });
            const paths = answer && Array.isArray(answer.nodes) ? answer.nodes.map((node) => node.path) : [];
            if (paths.length > 0) run(place.page, 'previewPick', paths);
        });
        panel.frame().addEventListener('scroll', () => markIn(preview), { passive: true });
        markIn(preview);
    }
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
                if (entry.reveal && !entry.routing) entry.reveal();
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
            agent: (text) => send(text),
            markPreview(path) {
                marked = typeof path === 'string' ? path : '';
                for (const preview of previews) markIn(preview);
            }
        };
    }

    // A phone (below 760px): a board page's <data>.onPhone, which hides its canvas where the list stands for it
    const PHONE = window.matchMedia('(max-width: 759.98px)');
    function writePhone(name) {
        const page = served[name];
        if (page && Object.hasOwn(page.own || {}, page.data + '.onPhone')) pages[name].api.write(page.data + '.onPhone', PHONE.matches);
    }
    PHONE.addEventListener('change', () => { for (const name of Object.keys(pages)) { writePhone(name); writeSide(name); } });
    // The right panel beside a board (sidePanel's <data>.sideShut and .sideOpen), shut or open as the person left it,
    // kept in their preferences; on a phone it stays open below the list. The agent box and its thread keep beside it
    const AGENT_AT = { open: ${JSON.stringify(agentAt(false))}, shut: ${JSON.stringify(agentAt(true))} };
    const THREAD_AT = { open: ${JSON.stringify(threadAt(false))}, shut: ${JSON.stringify(threadAt(true))} };
    function writeSide(name) {
        const page = served[name];
        if (!page || !pages[name] || !Object.hasOwn(page.own || {}, page.data + '.sideShut')) return;
        const shut = frameData.panelShut === true && !PHONE.matches;
        pages[name].api.write(page.data + '.sideShut', shut);
        pages[name].api.write(page.data + '.sideOpen', !shut);
    }
    function writeAgentAt() {
        const shut = frameData.panelShut === true ? 'shut' : 'open';
        writeFrame(F + '.agentAt', AGENT_AT[shut]);
        writeFrame(F + '.threadAt', THREAD_AT[shut]);
    }
    function panelShut(shut) {
        if (frameData.panelShut === shut) return;
        frameData.panelShut = shut;
        writeFrame(F + '.panelShut', shut);
        writeAgentAt();
        for (const name of Object.keys(pages)) writeSide(name);
        json('/prefs', { method: 'POST', body: JSON.stringify({ panelShut: shut }) }).catch(() => undefined);
    }
    // Where the rail stands beside the board (the frame's RAIL_BELOW): there its button hides and shows it, kept in the person's preferences; below, it opens the drawer
    const RAIL = window.matchMedia('(min-width: 1100px)');
    // The agent box's thread button only where the rail stands beside the board: narrower, the ask needs the room, and a turn sent opens the thread
    const writeThreadButton = () => writeFrame(F + '.noThreadButton', frameData.noThreadButton !== false || !RAIL.matches);
    RAIL.addEventListener('change', writeThreadButton);

    function ensurePage(name) {
        if (!pages[name]) {
            pages[name] = { handlers: {}, panel: undefined, element: undefined, ready: false, queued: [], hearing: hearingOf({}), list: [], folds: {} };
            pages[name].api = apiOf(name);
        }
        return pages[name];
    }

    /**
     * A page's first route, the page kept out of sight until its data comes: the first write after the route's own
     * synchronous part, the route's promises settled, or 3 seconds, whichever is first. So a board never shows its
     * empty lists' words before the first data
     */
    function routeFirst(name, element) {
        const entry = pages[name];
        let shown = false;
        const reveal = () => {
            if (shown) return;
            shown = true;
            entry.reveal = undefined;
            element.style.visibility = '';
        };
        entry.reveal = reveal;
        setTimeout(reveal, 3000);
        const handlers = entry.handlers.route || [];
        if (handlers.length === 0) { reveal(); return; }
        entry.routing = true;
        const results = [];
        for (const handler of handlers) {
            try { results.push(handler(place)); } catch (error) { console.error(error); }
        }
        entry.routing = false;
        const waits = results.filter((result) => result && typeof result.then === 'function');
        if (waits.length > 0) Promise.allSettled(waits).then(reveal);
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
            if (typeof answer.title === 'string') document.title = answer.title;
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
        writeThreadButton();
        writeAgentAt();
        listen(data.appId || '');
    }

    // The agent
    // The thread's messages are the client's alone: the frame's data never carries them, so a route on the same app keeps them
    function show(list) {
        messages = list;
        writeFrame(F + '.messages', messages.map((message, index) => ({ ...message, id: 'm' + index, notMine: !message.mine })));
    }
    function listen(appId) {
        if (appId === eventsApp) return;
        if (events) events.close();
        events = undefined;
        eventsApp = appId;
        show([]);
        writeFrame(F + '.streaming', false);
        if (appId === '') return;
        events = new EventSource('/edit/' + encodeURIComponent(appId) + '/events');
        events.onmessage = (message) => {
            let event;
            try { event = JSON.parse(message.data); } catch { return; }
            const T = frameData.words || {};
            if (event.type === 'state') {
                writeFrame(F + '.streaming', event.running === true);
                show((event.history || []).map((entry) => ({ author: entry.role === 'person' ? T.you : T.agent, mine: entry.role === 'person', text: entry.text, streaming: false })));
            } else if (event.type === 'person') {
                show([...messages, { author: T.you, mine: true, text: event.text, streaming: false }, { author: T.agent, mine: false, text: '', streaming: true }]);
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
        newOrg: () => go('/m2?panel=newOrg'),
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
        railCollapse: () => {
            if (!RAIL.matches) { writeFrame(F + '.railOpen', true); return; }
            frameData.railShut = !frameData.railShut;
            writeFrame(F + '.railShut', frameData.railShut);
            json('/prefs', { method: 'POST', body: JSON.stringify({ railShut: frameData.railShut }) }).catch(() => undefined);
        },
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
                if (PREVIEW.test(name)) { previewMounted(panel, element); return; }
                const entry = ensurePage(name);
                entry.panel = panel;
                entry.element = element;
                entry.ready = false;
                // Out of sight until its first data (routeFirst); the embed's own surface shows meanwhile
                element.style.visibility = 'hidden';
                // Shown after 3 seconds whatever happens, so a page whose ready or first route never comes is not left hidden
                setTimeout(() => { element.style.visibility = ''; }, 3000);
                element.addEventListener('stateui:raised', (event) => {
                    event.stopPropagation();
                    const report = event.detail || {};
                    if (report.event === 'press' && (report.id === 'sideHideButton' || report.id === 'sideShowButton')) panelShut(report.id === 'sideHideButton');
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
                    writeSide(name);
                    panel.write(entry.queued.splice(0));
                    if (place.page === name) routeFirst(name, element);
                    else element.style.visibility = '';
                });
                if (scripts[name] && !entry.started) {
                    entry.started = true;
                    scripts[name](entry.api);
                }
            },
            disposed(name, panel) {
                if (PREVIEW.test(name)) {
                    const at = previews.findIndex((preview) => preview.panel === panel);
                    if (at >= 0) previews.splice(at, 1);
                    return;
                }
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
