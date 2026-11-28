import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { INSPECT_JS } from './inspect.js';
import { COMMANDS_TEXT_JS, PRESS_ACTIONS_JS, actionKind, actionWrites, actionsOf, commandsText, screenFits } from './pressActions.js';
import { VIEWS_JS } from './views.js';

const P = '$.screens.home.children.go';
const about = { command: 'navigate', target: 'about' };
const home = { command: 'navigate', target: 'home' };

describe('what an event of a part does', () => {
    it('should read the actions of an event as a list: one command, a list of them, or none', () => {
        // Arrange
        const on = { press: about, change: [{ command: 'undo' }, home] };

        // Act and Assert
        expect(actionsOf(on, 'press')).toEqual([about]);
        expect(actionsOf(on, 'change')).toEqual([{ command: 'undo' }, home]);
        expect(actionsOf(on, 'input')).toEqual([]);
        expect(actionsOf(undefined, 'press')).toEqual([]);
        expect(actionsOf(on, 'constructor')).toEqual([]);
    });

    it('should name the sentence of an action, and call any action the sentences do not cover other', () => {
        // Arrange
        const screens = ['home', 'about'];

        // Act and Assert
        expect(actionKind(about, screens)).toBe('navigate');
        expect(actionKind({ command: 'undo' }, screens)).toBe('undo');
        expect(actionKind({ command: 'redo' }, screens)).toBe('redo');
        // A screen that is not there, route params, a value read from the event, a set and a component's command
        expect(actionKind({ command: 'navigate', target: 'gone' }, screens)).toBe('other');
        expect(actionKind({ command: 'navigate', target: 'about', value: { id: 'r1' } }, screens)).toBe('other');
        expect(actionKind({ command: 'navigate', target: 'about', from: 'key' }, screens)).toBe('other');
        expect(actionKind({ command: 'set', target: '#note.hidden', value: true }, screens)).toBe('other');
        expect(actionKind({ command: 'undo', target: '#note' }, screens)).toBe('other');
        expect(actionKind('navigate', screens)).toBe('other');
    });

    it('should give a node without on its first action by a merge, taken back by removing the on', () => {
        // Act
        const writes = actionWrites(P, undefined, 'press', [about]);

        // Assert
        expect(writes.operations).toEqual([{ op: 'merge', path: P, value: { on: { press: about } } }]);
        expect(writes.back).toEqual([{ op: 'remove', path: `${P}.on` }]);
    });

    it('should set the event of a node that has on: one action as the command, several as a list, each taken back to what it was', () => {
        // Arrange
        const on = { press: about };

        // Act
        const second = actionWrites(P, on, 'press', [about, { command: 'undo' }]);
        const changed = actionWrites(P, on, 'press', [home]);
        const other = actionWrites(P, on, 'change', [home]);
        const same = actionWrites(P, on, 'press', [about]);

        // Assert
        expect(second.operations).toEqual([{ op: 'set', path: `${P}.on.press`, value: [about, { command: 'undo' }] }]);
        expect(second.back).toEqual([{ op: 'set', path: `${P}.on.press`, value: about }]);
        expect(changed.operations).toEqual([{ op: 'set', path: `${P}.on.press`, value: home }]);
        expect(other.operations).toEqual([{ op: 'set', path: `${P}.on.change`, value: home }]);
        expect(other.back).toEqual([{ op: 'remove', path: `${P}.on.change` }]);
        expect(same).toEqual({ operations: [], back: [] });
    });

    it('should remove the event with its last action, the on when no event is left, and nothing the on does not hold', () => {
        // Arrange
        const both = { press: [about, home], change: home };

        // Act
        const one = actionWrites(P, both, 'press', [about]);
        const event = actionWrites(P, both, 'press', []);
        const whole = actionWrites(P, { press: about }, 'press', []);
        const absent = actionWrites(P, { press: about }, 'change', []);
        const none = actionWrites(P, undefined, 'press', []);

        // Assert
        expect(one.operations).toEqual([{ op: 'set', path: `${P}.on.press`, value: about }]);
        expect(one.back).toEqual([{ op: 'set', path: `${P}.on.press`, value: [about, home] }]);
        expect(event.operations).toEqual([{ op: 'remove', path: `${P}.on.press` }]);
        expect(event.back).toEqual([{ op: 'set', path: `${P}.on.press`, value: [about, home] }]);
        expect(whole.operations).toEqual([{ op: 'remove', path: `${P}.on` }]);
        expect(whole.back).toEqual([{ op: 'merge', path: P, value: { on: { press: about } } }]);
        expect(absent).toEqual({ operations: [], back: [] });
        expect(none).toEqual({ operations: [], back: [] });
    });

    it('should say commands in a line, each by its name and what it acts on', () => {
        // Act and Assert
        expect(commandsText([{ command: 'set', target: '#note.hidden', value: true }, about])).toBe('set #note.hidden, navigate about');
        expect(commandsText({ command: 'undo' })).toBe('undo');
        expect(commandsText(undefined)).toBe('—');
    });

    it('should offer a screen only with the route params it needs and declares: none for a Go to a screen, any for params known when it runs', () => {
        // Arrange
        const home = { params: [], needs: [] };
        const item = { params: ['id'], needs: ['id'] };
        const list = { params: ['page', 'sort'], needs: [] };

        // Act and Assert
        expect([home, item, list].map((screen) => screenFits(screen, []))).toEqual([true, false, true]);
        expect([home, item, list].map((screen) => screenFits(screen, ['id']))).toEqual([false, true, false]);
        expect(screenFits(list, ['sort'])).toBe(true);
        expect(screenFits(item, null)).toBe(true);
    });

    it('should be the same functions in the page scripts, which hold their text', () => {
        // Arrange
        const page = runInNewContext(`${PRESS_ACTIONS_JS}({ commandsText, actionsOf, actionKind, actionWrites, screenFits })`) as {
            commandsText: typeof commandsText;
            actionsOf: typeof actionsOf;
            actionKind: typeof actionKind;
            actionWrites: typeof actionWrites;
            screenFits: typeof screenFits;
        };
        const on = { press: [about, { command: 'set', target: '#note.hidden', value: true }] };

        // Act
        const actions = page.actionsOf(on, 'press');
        const writes = page.actionWrites(P, on, 'press', [about]);

        // Assert
        expect(JSON.parse(JSON.stringify(actions))).toEqual(on.press);
        expect(actions.map((action) => page.actionKind(action, ['about']))).toEqual(['navigate', 'other']);
        expect(page.commandsText(actions[1])).toBe('set #note.hidden');
        expect(JSON.parse(JSON.stringify(writes))).toEqual(actionWrites(P, on, 'press', [about]));
        expect(page.screenFits({ params: ['id'], needs: ['id'] }, [])).toBe(false);
        expect(INSPECT_JS).toContain(PRESS_ACTIONS_JS);
        expect(VIEWS_JS).toContain(COMMANDS_TEXT_JS);
    });
});
