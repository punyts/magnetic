/**
 * What the org group's page scripts share (inside `m2PageScript`, with `page` in scope): loading a board from the
 * group's endpoint into the page's record, and showing the selection of the address on it. Data only: which card is
 * selected, and its details as the server gave them; no words, layout or styling
 */
export const BOARD_JS = String.raw`const D = page.data;
let board = { nodes: [], links: [], list: [], details: {}, empty: undefined };
let loadedFor = null;
/** The id a card's report names: the record's id, or the key itself */
const idOf = (payload) => (typeof payload === 'string' ? payload : payload && typeof payload === 'object' ? (payload.id || payload.key || '') : '');
/** Writes each field of a record to the page's record */
const writeAll = (record) => { for (const [key, value] of Object.entries(record || {})) page.write(D + '.' + key, value); };
/** The board of the endpoint, loaded once per address's org (and again when asked) */
async function loadBoard(url, force) {
    if (!force && loadedFor === url) return false;
    loadedFor = url;
    const answer = await page.get(url);
    board = answer.board;
    writeAll(answer.record);
    page.write(D + '.links', board.links);
    return answer;
}
/** The selected card's id in the board, or '' */
const selectionOf = (place) => (board.details[(place.query && place.query.sel) || ''] ? place.query.sel : '');
/** Marks the selected card (and shows its link's words) and writes its details for the panel; the org's own card ('org') shows the page's own panel */
function showSelection(id) {
    // a link's words (a label card) show beside the selected card only, as its link does
    const mark = (node) => ({ ...node, selected: node.id === id, notSelected: node.id !== id, ...(node.look === 'label' && { lookNot_label: node.parent !== id }) });
    page.write(D + '.nodes', board.nodes.map(mark));
    page.write(D + '.list', board.list.map(mark));
    page.write(D + '.selected', id);
    // No card: the board's empty selection (every part of a card's panel hidden), when it has one
    page.write(D + '.selection', id === '' ? board.empty || {} : board.details[id]);
    page.write(D + '.noSelection', id === '' || id === 'org');
}
/** Where a card opens, if anywhere */
const hrefOf = (id) => (board.details[id] && board.details[id].href) || '';
page.on('select', (payload) => { const id = idOf(payload); if (board.details[id]) page.select(id); });
page.on('pick', (payload) => { const id = idOf(payload); if (board.details[id]) page.select(id); });
page.on('canvas', () => { if (page.place.query.sel) page.select(''); });
page.on('open', (payload) => { const href = hrefOf(idOf(payload)); if (href) page.go(href); });
page.on('openCard', () => { const href = hrefOf(page.place.query.sel || ''); if (href) page.go(href); });
`;
