import { CARD_KINDS } from './cards.js';
import { boardList, foldedList, LIST_SHOWN } from './layout.js';

type Json = Record<string, unknown>;

const node = (id: string, parent: string): Json & { id: string; parent: string } => ({ id, parent, kind: 'plain', type: 'app', title: id });

/** A root, a branch with five cards (one with a card of its own) and a branch with one */
const list = boardList([node('root', ''), node('apps', 'root'), node('a1', 'apps'), node('screen', 'a1'), ...['a2', 'a3', 'a4', 'a5'].map((id) => node(id, 'apps')), node('parts', 'root'), node('theme', 'parts')] as never);

describe("the phone's folded list", () => {
    it('should show the first cards of a branch and a row of how many more, with the root open', () => {
        // Act
        const rows = foldedList(list, {}, CARD_KINDS, LIST_SHOWN);

        // Assert
        expect(rows.map((row) => row['id'])).toEqual(['root', 'apps', 'a1', 'screen', 'a2', 'a3', 'apps~more', 'parts', 'theme']);
        expect(rows[6]).toMatchObject({ more: true, notMore: false, count: 2, parent: 'apps', kindNot_plain: true, kindNot_branch: true });
        expect(rows[1]).toMatchObject({ count: 5, notOpen: false, notShut: true, shallow: false, shallow2: true });
        expect(rows[2]).toMatchObject({ count: 1, notOpen: false, more: false, shallow: false, shallow2: false });
        expect(rows[8]).toMatchObject({ count: 0, notOpen: true, notShut: true });
    });

    it('should hide a folded head\'s cards and show every card of an open one', () => {
        // Act
        const folded = foldedList(list, { apps: 'folded', a1: 'folded' }, CARD_KINDS, LIST_SHOWN);
        const open = foldedList(list, { apps: 'open', a1: 'folded' }, CARD_KINDS, LIST_SHOWN);

        // Assert
        expect(folded.map((row) => row['id'])).toEqual(['root', 'apps', 'parts', 'theme']);
        expect(folded[1]).toMatchObject({ notShut: false, notOpen: true });
        expect(open.map((row) => row['id'])).toEqual(['root', 'apps', 'a1', 'a2', 'a3', 'a4', 'a5', 'parts', 'theme']);
    });
});
