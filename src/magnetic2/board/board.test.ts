import { runInNewContext } from 'node:vm';
import { m2Js } from '../client.js';
import { CARD_KINDS, cardHearing, cardRecord, cardTemplate } from './cards.js';
import { boardList, branchTree, sharedLinks, WRAP_AFTER } from './layout.js';
import { saveBar, saveBarHearing, saveBarRecord } from './saveBar.js';
import { choice, countWord } from './words.js';

const TYPES = ['org', 'app', 'theme', 'share'];
type Tree = { children: Record<string, Record<string, unknown>> };

describe("magnetic2's board helpers", () => {
    it('should flag a card for its kind, its type and its count so the template shows only its own variant', () => {
        // Act
        const record = cardRecord({ id: 'theme:brand', parent: 'org', kind: 'shared', type: 'theme', title: 'Brand', uses: 3 }, TYPES);

        // Assert
        expect(record).toMatchObject({ kindNot_plain: true, kindNot_branch: true, kindNot_shared: false, kindNot_waiting: true, kindNot_ghost: true });
        expect(record).toMatchObject({ typeNot_org: true, typeNot_app: true, typeNot_theme: false, typeNot_share: true });
        expect(record).toMatchObject({ usesOne: false, usesMany: true, noNote: true, selected: false, unchanged: true });
    });

    it("should draw one card per kind, shared in the theme's info colours and waiting in its warning colours, with answers heard by the card", () => {
        // Act
        const template = cardTemplate({ types: { app: 'App', share: 'Share' }, answers: { share: { yes: 'Accept', no: 'Reject' } } }) as Tree;

        // Assert
        expect(Object.keys(template.children)).toEqual([...CARD_KINDS]);
        expect(JSON.stringify(template.children['shared']?.['theme'])).toContain('{color.info.soft}');
        expect(JSON.stringify(template.children['waiting']?.['theme'])).toContain('{color.warning.base}');
        expect(JSON.stringify(template.children['waiting'])).toContain('"@id":"cardShareYes"');
        expect(cardHearing({ answers: { share: { yes: 'Accept', no: 'Reject' } } })).toEqual({ 'cardShareYes.press': { name: 'answerYes', from: 'row.id' }, 'cardShareNo.press': { name: 'answerNo', from: 'row.id' } });
    });

    it('should hang branches from the root and their cards from each branch, sharing a block past four cards', () => {
        // Arrange
        const apps = Array.from({ length: WRAP_AFTER + 1 }, (_, index) => ({ id: `app:a${index}`, kind: 'plain' as const, type: 'app', title: `App ${index}` }));

        // Act
        const tree = branchTree({ id: 'org', kind: 'plain', type: 'org', title: 'Acme' }, [{ head: { id: 'apps', kind: 'branch', type: 'app', title: 'Apps' }, cards: apps }], TYPES, 'app:a1');

        // Assert
        expect(tree.nodes.map((node) => [node.id, node.parent])).toEqual([['org', ''], ['apps', 'org'], ...apps.map((app) => [app.id, 'apps'])]);
        expect(tree.nodes.filter((node) => node.wrap).length).toBe(WRAP_AFTER + 1);
        expect(tree.nodes.find((node) => node.selected)?.id).toBe('app:a1');
        expect(boardList(tree.nodes).map((node) => node.depth)).toEqual([0, 1, ...apps.map(() => 2)]);
        expect(sharedLinks('theme:brand', ['app:a0'])).toEqual([{ from: 'theme:brand', to: 'app:a0', kind: 'shared' }]);
    });

    it("should choose words by code and by count in the document, hidden by the record's flags", () => {
        // Act
        const role = choice('$row', 'role', { owner: 'owner', member: 'member' }) as Tree;
        const apps = countWord('$row', 'uses', 'app', 'apps') as Tree;

        // Assert
        expect(role.children['role_owner']).toMatchObject({ _text: 'owner', '<-hidden': '$row.roleNot_owner' });
        expect(apps.children['uses_one']).toMatchObject({ _text: 'app', '<-hidden': '$row.usesMany' });
    });

    it('should show the save bar of a part only when more than one app uses it, and hear both saves', () => {
        // Act
        const one = saveBarRecord(1, [{ id: 'a', name: 'A' }]);
        const two = saveBarRecord(2, [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
        const bar = saveBar('$.data.theme');

        // Assert
        expect(one['noSave']).toBe(true);
        expect(two).toMatchObject({ noSave: false, usesMany: true, copyFor: 'a', apps: { a0: { id: 'a', name: 'A' }, a1: { id: 'b', name: 'B' } } });
        expect(JSON.stringify(bar)).toContain('Save to every app');
        expect(saveBarHearing('$.data.theme')).toEqual({
            'saveApp.change': { keep: '$.data.theme.save.copyFor' },
            'saveAll.press': { name: 'saveAll' },
            'saveCopy.press': { name: 'saveCopy', from: '$.data.theme.save.copyFor' }
        });
    });

    it('should give the browser a script that parses', () => {
        // Arrange
        const scripts = ['M2.page("m2-x", function (page) {});'];

        // Act
        const parse = (): unknown => runInNewContext(`(function () {${m2Js(scripts)}})`, {});

        // Assert
        expect(parse).not.toThrow();
    });
});
