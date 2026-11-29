import { choiceFlags } from '../board/words.js';
import { HISTORY_JS } from '../../http/history.js';

/**
 * The app group's page scripts (inside `m2PageScript`, with `page` in scope). Each loads its page's record from the
 * group's endpoints (src/magnetic2/app/routes.ts) into `$.data.<level>` and, when the page hears one of its `@id`s,
 * calls the existing endpoints: `/edit/<id>/nodes`, `/edit/<id>/screens`, `/edit/<id>/turns`, `/edit/<id>/share`,
 * `/edit/<id>/connections` and the org's access endpoints. No text, layout or styling is decided here
 */

/** What every page of the group shares: its record, the app's endpoints, and the agent's turns taken over (S15) */
const COMMON_JS = String.raw`const D = page.data;
let links = {};
const appId = () => page.place.params.appId || page.place.appId || '';
const api = (what) => '/m2/api/app/' + encodeURIComponent(appId()) + '/' + what;
const edit = (what) => '/edit/' + encodeURIComponent(appId()) + '/' + what;
const idOf = (payload) => (typeof payload === 'string' ? payload : payload && typeof payload === 'object' ? (payload.id || payload.key || '') : '');
const writeAll = (record) => { for (const [key, value] of Object.entries(record || {})) page.write(D + '.' + key, value); };
/** A turn the agent box sends from here begins a turn of the ledger first, so the turn page can list and undo it */
async function sendTurn(text, focus) {
    await page.post(api('turn/begin'), {}).catch(() => undefined);
    await page.post(edit('turns'), { text, focus });
    if (links.turn) page.go(links.turn + '?agent=thread');
}
page.on('agentSend', (text, focus) => { void sendTurn(text, focus).catch(() => undefined); return true; });
`;

/** The board of the app (S3) and of a turn (S15): cards, selection and what a card opens */
const BOARD_JS = String.raw`let board = { nodes: [], list: [], links: [], details: {}, empty: { fields: {}, href: '' } };
let revision = 0;
let loadedFor = '';
async function loadBoard(force) {
    const url = api('board') + (MARKED ? '?turn=1' : '');
    if (!force && loadedFor === url) return;
    loadedFor = url;
    const answer = await page.get(url);
    board = answer.board;
    revision = answer.revision;
    links = answer.links;
    if (WHOLE_RECORD) writeAll(answer.record);
    else page.write(D + '.title', answer.record.title);
    page.write(D + '.links', board.links);
}
function showSelection() {
    const sel = (page.place.query && page.place.query.sel) || '';
    const id = board.details[sel] ? sel : '';
    page.write(D + '.nodes', board.nodes.map((node) => ({ ...node, selected: node.id === id })));
    page.write(D + '.list', board.list.map((node) => ({ ...node, selected: node.id === id })));
    page.write(D + '.selected', id);
    writeAll((id ? board.details[id] : board.empty).fields);
}
const hrefOf = (id) => (board.details[id] && board.details[id].href) || '';
page.on('select', (payload) => { const id = idOf(payload); if (board.details[id]) page.select(id); });
page.on('pick', (payload) => { const id = idOf(payload); if (board.details[id]) page.select(id); });
page.on('canvas', () => { if (page.place.query.sel) page.select(''); });
page.on('open', (payload) => { const href = hrefOf(idOf(payload)); if (href) page.go(href); });
page.on('openCard', () => { const href = hrefOf(page.place.query.sel || ''); if (href) page.go(href); });
page.on('settings', () => { if (links.settings) page.go(links.settings); });
page.on('turn', () => { if (links.turn) page.go(links.turn); });
page.on('addScreen', async () => {
    const name = String(page.known(D + '.screenName') || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (name === '') return;
    await page.post(edit('screens'), { action: 'add', name, revision });
    page.go(links.app + '/screens/' + encodeURIComponent(name));
});
`;

/** The app's board (S3) */
export const APP_BOARD_SCRIPT = `${COMMON_JS}const MARKED = false;
const WHOLE_RECORD = true;
${BOARD_JS}page.on('route', async () => { await loadBoard(false); showSelection(); });
page.on('turnDone', async () => { await loadBoard(true); showSelection(); });
`;

/** The agent's turn (S15): the board with the turn's cards marked, the thread open, and the turn's changes */
export const TURN_SCRIPT = `${COMMON_JS}const MARKED = true;
const WHOLE_RECORD = false;
${BOARD_JS}let threadOpened = false;
async function loadTurn(answer) {
    const record = answer || (await page.get(api('turn')));
    writeAll(record.record);
}
page.on('route', async (place) => {
    if (!threadOpened && place.query.agent !== 'thread') { threadOpened = true; page.query('agent', 'thread'); return; }
    threadOpened = true;
    await loadBoard(false);
    showSelection();
    await loadTurn();
});
page.on('turnDone', async (event) => {
    const answer = await page.post(api('turn/end'), { cost: event && typeof event.cost === 'number' ? event.cost : 0 }).catch(() => undefined);
    await loadBoard(true);
    showSelection();
    await loadTurn(answer);
});
page.on('turnKeep', async () => {
    const turn = page.known(D + '.turnId');
    if (!turn) return;
    await loadTurn(await page.post(api('turn/keep'), { turn }));
    await loadBoard(true);
    showSelection();
});
page.on('turnUndo', async () => {
    const turn = page.known(D + '.turnId');
    if (!turn) return;
    await loadTurn(await page.post(api('turn/undo'), { turn }));
    await loadBoard(true);
    showSelection();
});
`;

/** The screen (S4, Phone2): the preview's controls, the outline, and the selected node's fields saved with Undo and Redo */
export const SCREEN_SCRIPT = `${COMMON_JS}${HISTORY_JS}let shown = { revision: 0, node: '', labelProp: '', valueProp: '', localePath: '', nodeValue: null, record: {}, links: { screens: {} } };
let history = { undo: [], redo: [] };
let edits = {};
/** Shows what can be saved, undone and redone */
function showEdits() {
    const dirty = Object.keys(edits).length > 0;
    page.write(D + '.noSave', !dirty);
    page.write(D + '.noUndo', history.undo.length === 0);
    page.write(D + '.noRedo', history.redo.length === 0);
    page.write(D + '.noHistory', !dirty && history.undo.length === 0 && history.redo.length === 0);
}
async function load() {
    const place = page.place;
    const q = place.query || {};
    const params = new URLSearchParams({ name: place.params.screen || '', node: q.node || '', device: q.device || '', mode: q.mode || '', lang: q.lang || '' });
    shown = await page.get(api('screen') + '?' + params.toString());
    links = shown.links;
    edits = {};
    writeAll(shown.record);
    page.write(D + '.selected', shown.node);
    showEdits();
    page.markPreview(shown.node);
    const screenTitle = shown.record.title || '';
    page.focus(shown.node ? [shown.node] : ['$.screens.' + (place.params.screen || '')], shown.node ? screenTitle + ' › ' + shown.record.node.title : screenTitle);
}
/** Sends each write of a step in order, at the revision last read; a refusal reloads the screen */
async function send(writes) {
    try {
        for (const write of writes) {
            const answer = await page.post(write.url === 'text' ? api('text') : edit('nodes'), { ...write.body, revision: shown.revision });
            shown.revision = answer.revision;
        }
        return true;
    } catch {
        await load();
        return false;
    }
}
const nodeWrite = (operations) => ({ url: 'nodes', body: { operations } });
const setOrRemove = (path, value) => (value === undefined || value === null ? { op: 'remove', path } : { op: 'set', path, value });
/** The writes of the fields changed since the screen was read, and the writes that put them back */
function editSteps() {
    const node = shown.node;
    const was = shown.record;
    const forward = [];
    const back = [];
    if ('label' in edits && shown.labelProp) { forward.push(nodeWrite([{ op: 'set', path: node + '.' + shown.labelProp, value: edits.label }])); back.push(nodeWrite([{ op: 'set', path: node + '.' + shown.labelProp, value: was.label }])); }
    if ('value' in edits && shown.valueProp) { forward.push(nodeWrite([{ op: 'set', path: node + '.' + shown.valueProp, value: edits.value }])); back.push(nodeWrite([{ op: 'set', path: node + '.' + shown.valueProp, value: was.value }])); }
    if ('press' in edits && !was.noPressEdit) {
        const old = shown.nodeValue && shown.nodeValue.on ? shown.nodeValue.on.press : undefined;
        const to = String(edits.press).startsWith('go_') ? { command: 'navigate', target: String(edits.press).slice(3) } : undefined;
        forward.push(nodeWrite([setOrRemove(node + '.on.press', to)]));
        back.push(nodeWrite([setOrRemove(node + '.on.press', old)]));
    }
    for (const name of ['tone', 'size']) {
        if (!(name in edits)) continue;
        const old = shown.nodeValue ? shown.nodeValue[name] : undefined;
        forward.push(nodeWrite([setOrRemove(node + '.' + name, edits[name] === 'none' ? undefined : edits[name])]));
        back.push(nodeWrite([setOrRemove(node + '.' + name, old)]));
    }
    const screen = page.place.params.screen || '';
    for (const row of was.texts || []) {
        const key = 'text_' + row.code;
        if (!(key in edits) || !shown.labelProp) continue;
        const path = shown.localePath + '.' + shown.labelProp;
        forward.push({ url: 'text', body: { screen, path, language: row.code, text: edits[key] } });
        back.push({ url: 'text', body: { screen, path, language: row.code, text: row.text } });
    }
    return { what: 'fields', forward, back: back.reverse() };
}
const edited = (name) => (value) => {
    const text = value && typeof value === 'object' && 'value' in value ? value.value : value;
    if (text === shown.record[name]) delete edits[name];
    else edits[name] = text;
    showEdits();
};
page.on('route', load);
page.on('turnDone', load);
page.on('strip', (payload) => { const id = idOf(payload); if (shown.links.screens[id]) page.go(shown.links.screens[id]); });
page.on('goes', (payload) => { const id = idOf(payload); if (shown.links.screens[id]) page.go(shown.links.screens[id]); });
/** Saves the fields changed since the screen was read, as one step of the history; true when nothing is left unsaved */
async function saveEdits() {
    if (!shown.node || Object.keys(edits).length === 0) return true;
    const step = editSteps();
    if (step.forward.length === 0) return true;
    if (!(await send(step.forward))) return false;
    history = recorded(history, step, UNDO_STEPS);
    edits = {};
    return true;
}
/** Selects a node (or none), saving the selected one's changes first */
async function selectNode(path) {
    if (!(await saveEdits())) return;
    if (path === (page.place.query.node || '') || path === shown.node) await load();
    else page.query('node', path);
}
page.on('node', (payload) => { void selectNode(idOf(payload)); });
// A press on a part in the preview (the frame's previewPick, innermost first): the first part of the screen's outline
page.on('previewPick', (paths) => {
    const ids = new Set((shown.record.nodes || []).map((row) => row.id));
    const path = (paths || []).find((each) => ids.has(each));
    if (path) void selectNode(path);
});
page.on('device', (value) => page.query('device', value === 'phone' ? 'phone' : ''));
page.on('mode', (value) => page.query('mode', value === 'dark' ? 'dark' : ''));
page.on('lang', (value) => page.query('lang', typeof value === 'string' ? value : ''));
page.on('nodeDone', () => { void selectNode(''); });
page.on('localeOpen', () => { if (links.locale) page.go(links.locale); });
page.on('labelEdit', edited('label'));
page.on('valueEdit', edited('value'));
page.on('pressEdit', edited('press'));
page.on('toneEdit', edited('tone'));
page.on('sizeEdit', edited('size'));
page.on('textEdit', (row) => {
    if (!row || typeof row !== 'object') return;
    const was = (shown.record.texts || []).find((each) => each.id === row.id);
    if (!was) return;
    if (row.text === was.text) delete edits['text_' + was.code];
    else edits['text_' + was.code] = String(row.text || '');
    showEdits();
});
page.on('nodeSave', async () => {
    if (!shown.node || Object.keys(edits).length === 0) return;
    if (await saveEdits()) await load();
});
page.on('nodeRemove', async () => {
    if (!shown.node || shown.record.noRemove || !shown.nodeValue) return;
    const step = { what: 'remove', forward: [nodeWrite([{ op: 'remove', path: shown.node }])], back: [nodeWrite([{ op: 'set', path: shown.node, value: shown.nodeValue }])] };
    if (await send(step.forward)) { history = recorded(history, step, UNDO_STEPS); page.query('node', ''); }
});
page.on('nodeUndo', async () => {
    const step = history.undo[history.undo.length - 1];
    if (!step) return;
    if (await send(step.back)) { history = undone(history); await load(); }
});
page.on('nodeRedo', async () => {
    const step = history.redo[history.redo.length - 1];
    if (!step) return;
    if (await send(step.forward)) { history = redone(history); await load(); }
});
`;

/** App settings (S16): name, who can open it, connections, languages, Delete, and sharing with people or a link */
export const SETTINGS_SCRIPT = `${COMMON_JS}${choiceFlags.toString()}
let settings = { revision: 0, orgId: '', record: {}, links: {} };
const RIGHTS = ['use', 'view', 'remix'];
async function loadLinks() {
    if (settings.record.noManage) return;
    const answer = await page.get(edit('share')).catch(() => undefined);
    const grants = (answer && answer.grants) || [];
    const rows = grants.filter((grant) => !grant.revoked).map((grant) => ({ id: grant.id, url: grant.url, members: String(grant.members || 0), ...choiceFlags('right', grant.right, RIGHTS) }));
    page.write(D + '.links', rows);
    page.write(D + '.noLinks', rows.length === 0);
}
async function loadConnections() {
    if (settings.record.noEdit) return;
    const answer = await page.get(edit('connections')).catch(() => undefined);
    const rows = ((answer && answer.connections) || []).map((connection) => ({ id: connection.name, name: connection.name, host: connection.host || '', endpoints: (connection.endpoints || []).map((each) => (typeof each === 'string' ? each : each.name || '')).join(', ') }));
    page.write(D + '.connections', rows);
    page.write(D + '.noConnections', rows.length === 0);
    page.write(D + '.hasConnections', rows.length > 0);
}
async function load() {
    settings = await page.get(api('settings'));
    links = settings.links;
    writeAll(settings.record);
    await Promise.all([loadLinks(), loadConnections()]);
}
const access = () => '/orgs/' + encodeURIComponent(settings.orgId) + '/apps/' + encodeURIComponent(appId());
page.on('route', load);
page.on('appRename', async () => {
    const title = String(page.known(D + '.name') || '').trim();
    if (title === '' || title === settings.record.name) return;
    await page.post(api('rename'), { title, revision: settings.revision });
    await load();
});
page.on('openToOrg', async (value) => {
    await page.post(access() + '/open', { open: value === true || (value && value.value === true) }).catch(() => undefined);
    await load();
});
page.on('personRemove', async (id) => {
    const at = String(id || '').indexOf(':');
    if (at < 0) return;
    await page.post(access() + '/access', { principalKind: id.slice(0, at), principalId: id.slice(at + 1), permission: null });
    await load();
});
page.on('shareAdd', async () => {
    const email = String(page.known(D + '.email') || '').trim();
    const permission = page.known(D + '.as') || 'use';
    if (email === '') return;
    const member = await page.post(api('member'), { email });
    await page.post(access() + '/access', { principalKind: member.principalKind, principalId: member.principalId, permission });
    page.write(D + '.email', '');
    await load();
});
page.on('linkMake', async () => {
    await page.post(edit('share'), { right: page.known(D + '.right') || 'use' });
    await loadLinks();
});
page.on('linkRevoke', async (id) => {
    if (!id) return;
    await page.post(edit('share/' + encodeURIComponent(id) + '/revoke'), {});
    await loadLinks();
});
page.on('connectionAdd', () => { if (links.connections) page.go(links.connections); });
page.on('localeOpen', () => { if (links.locale) page.go(links.locale); });
page.on('deleteCancel', () => { page.write(D + '.noConfirm', true); page.write(D + '.confirm', ''); });
page.on('appDelete', async () => {
    if (settings.record.noManage) return;
    const confirm = String(page.known(D + '.confirm') || '').trim();
    if (page.known(D + '.noConfirm') !== false) { page.write(D + '.noConfirm', false); return; }
    if (confirm === '') return;
    const answer = await page.post(api('delete'), { confirm, revision: settings.revision });
    if (answer && answer.next) page.go(answer.next);
});
`;
