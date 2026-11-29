import { cardRecord } from './cards.js';
import type { CardCodes, CardInput, CardRecord } from './cards.js';

/** A card of a branch, before it is placed: its parent is the branch's head */
export type BranchCard = Omit<CardInput, 'parent'>;

/** One branch of a board: its heading card (a `branch` pill, or any card) and the cards that hang from it */
export interface Branch {
    readonly head: BranchCard;
    readonly cards: readonly BranchCard[];
}

/** A line across the tree (`treeDiagram`'s `links`, drawn dashed): a shared part to each app that uses it */
export interface BoardLink {
    readonly from: string;
    readonly to: string;
    readonly kind: string;
    readonly label?: string;
}

/** A board's records: the tree's nodes and the lines across it */
export interface BoardTree {
    readonly nodes: readonly CardRecord[];
    readonly links: readonly BoardLink[];
}

/** A branch with more cards than this lays them out as a block (`wrap`), not one column */
export const WRAP_AFTER = 4;

/**
 * The branch/bus layout of the boards (S1, S2, S3): a root card, its branches to its right, each branch's cards to the
 * right of its heading; a branch with more than `WRAP_AFTER` cards shares a block of leaves. `types` are the board's
 * card types (`cardTemplate`'s), `selected` the id of the selected card, `codes` the template's other codes. Answers
 * the tree's records, in order
 */
export function branchTree(root: BranchCard, branches: readonly Branch[], types: readonly string[], selected = '', codes: CardCodes = {}): BoardTree {
    const place = (card: BranchCard, parent: string, wrap = false): CardRecord => cardRecord({ ...card, parent, wrap: card.wrap ?? wrap, selected: card.id === selected }, types, codes);
    const nodes: CardRecord[] = [place(root, '')];
    for (const branch of branches) {
        nodes.push(place(branch.head, root.id));
        const wrap = branch.cards.length > WRAP_AFTER;
        for (const card of branch.cards) nodes.push(place(card, branch.head.id, wrap));
    }
    return { nodes, links: [] };
}

/** The lines from a shared part to each app that uses it, by the apps' card ids */
export function sharedLinks(partId: string, appIds: readonly string[], kind = 'shared'): BoardLink[] {
    return appIds.map((appId) => ({ from: partId, to: appId, kind }));
}

/** The same records with one card selected (`''` for none) */
export function selectIn(nodes: readonly CardRecord[], id: string): CardRecord[] {
    return nodes.map((node) => ({ ...node, selected: node.id === id }));
}

/**
 * The board as a list, for a phone (the design's "list form"): the cards in tree order, each with its depth, so the
 * list's row shows the same card template indented by `depth`
 */
export function boardList(nodes: readonly CardRecord[]): (CardRecord & { readonly depth: number })[] {
    const depthOf = new Map<string, number>();
    return nodes.map((node) => {
        const depth = node.parent === '' ? 0 : (depthOf.get(node.parent) ?? 0) + 1;
        depthOf.set(node.id, depth);
        return { ...node, depth };
    });
}

/** How many cards of a branch the phone's list shows before its "N more" row */
export const LIST_SHOWN = 3;

/**
 * The phone's list with its branches folded (artboard Phone): each card that has cards under it is a branch head with
 * its count and a chevron; a head is `folded` (none of its cards), `some` (the first `shown`, then a row "N more") or
 * `open` (all). `folds` holds the heads the person changed; the root is open and every other head shows `some` until
 * then. Each row carries the flags the list's row reads: `notShut` / `notOpen` (which chevron, none when it is no head),
 * `count`, `more` / `notMore` (the "N more" row, whose `kindNot` hides every card) and `shallow` / `shallow2` (the
 * indent of depth 1 and 2). Self-contained: the browser runs it as written (src/magnetic2/client.ts)
 */
export function foldedList(list: readonly Record<string, unknown>[], folds: Readonly<Record<string, string>>, kinds: readonly string[], shown: number): Record<string, unknown>[] {
    const children: Record<string, number> = {};
    const depthOf: Record<string, number> = {};
    for (const row of list) {
        const parent = String(row['parent'] ?? '');
        if (parent !== '') children[parent] = (children[parent] ?? 0) + 1;
        depthOf[String(row['id'])] = Number(row['depth'] ?? 0);
    }
    const modeOf = (id: string): string => folds[id] ?? ((depthOf[id] ?? 0) === 0 ? 'open' : 'some');
    const hidden = new Set<string>();
    const seen: Record<string, number> = {};
    const rows: Record<string, unknown>[] = [];
    for (const row of list) {
        const id = String(row['id']);
        const parent = String(row['parent'] ?? '');
        const depth = Number(row['depth'] ?? 0);
        if (parent !== '') {
            if (hidden.has(parent)) {
                hidden.add(id);
                continue;
            }
            const mode = modeOf(parent);
            const index = (seen[parent] = (seen[parent] ?? 0) + 1);
            if (mode === 'folded' || (mode === 'some' && index > shown)) {
                if (mode === 'some' && index === shown + 1) {
                    rows.push({ id: `${parent}~more`, parent, depth, count: (children[parent] ?? 0) - shown, more: true, notMore: false, notShut: true, notOpen: true, shallow: depth < 1, shallow2: depth < 2, selected: false, ...Object.fromEntries(kinds.map((kind) => [`kindNot_${kind}`, true])) });
                }
                hidden.add(id);
                continue;
            }
        }
        const count = children[id] ?? 0;
        const folded = modeOf(id) === 'folded';
        rows.push({ ...row, count, more: false, notMore: true, notShut: count === 0 || !folded, notOpen: count === 0 || folded, shallow: depth < 1, shallow2: depth < 2 });
    }
    return rows;
}
