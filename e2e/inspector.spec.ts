import type { Locator, Page } from '@playwright/test';
import { EditorPage, expect, seedDataApp, seedDataset, signIn, test, uniqueName } from './fixtures.js';

test.describe('The inspector', () => {
    let editor: EditorPage;

    test.beforeEach(async ({ context, home }, info) => {
        await signIn(context, 'alice');
        await home.goto();
        editor = await home.makeApp(uniqueName(info, 'inspect'));
        await editor.ask('One');
        await editor.ask('Two');
        await editor.button('Close the chat').click();
        await editor.closeLibrary();
    });

    /** Selects a part of the app by its text with the Select tool */
    async function select(page: Page, text: string): Promise<void> {
        if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').click();
        const box = await editor.app.getByText(text, { exact: true }).boundingBox();
        expect(box).not.toBeNull();
        if (box !== null) await page.mouse.click(box.x + 4, box.y + box.height / 2);
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toBeVisible();
        await expect(editor.editor.getByRole('tabpanel').getByRole('textbox', { name: 'Text', exact: true })).toHaveValue(text);
    }
    /** The top of a part's text, once it is shown; NaN while it is drawn again, so a poll tries again */
    const yOf = async (text: string): Promise<number> => {
        const part = editor.app.getByText(text, { exact: true });
        await expect(part).toBeVisible();
        return (await part.boundingBox())?.y ?? Number.NaN;
    };

    /** The path of the part that shows a text, found through the editor's own route as its page reads it */
    async function pathOf(page: Page, text: string): Promise<string> {
        const walk = async (path: string): Promise<string | undefined> => {
            const node = (await (await page.request.get(`/edit/${editor.appId}/node?path=${encodeURIComponent(path)}`)).json()) as { settings: Record<string, unknown>; children: string[] };
            if (node.settings['_text'] === text) return path;
            for (const key of node.children) {
                const found = await walk(`${path}.children.${key}`);
                if (found !== undefined) return found;
            }
            return undefined;
        };
        const found = await walk('$.screens.home');
        expect(found, `the part that shows ${text}`).toBeDefined();
        return found as string;
    }
    /** A node's settings as the server holds them */
    async function settingsOf(page: Page, path: string): Promise<Record<string, unknown>> {
        return ((await (await page.request.get(`/edit/${editor.appId}/node?path=${encodeURIComponent(path)}`)).json()) as { settings: Record<string, unknown> }).settings;
    }
    /** The revision the app is at, as another writer reads it */
    async function revisionNow(page: Page): Promise<number> {
        return ((await (await page.request.get(`/edit/${editor.appId}/screens`)).json()) as { revision: number }).revision;
    }
    /** A write by another writer of the app (the agent, or another window): one checked write the page did not make */
    async function writeElsewhere(page: Page, operations: unknown[]): Promise<void> {
        const response = await page.request.post(`/edit/${editor.appId}/nodes`, { data: { operations, revision: await revisionNow(page) }, headers: { Origin: new URL(page.url()).origin } });
        expect(response.status(), await response.text()).toBe(200);
    }
    const panel = (): Locator => editor.editor.getByRole('tabpanel');

    test('a named part shows its name and where it is used; Rename rewrites the links to it, and Undo takes the rename back', async ({ page }) => {
        // Arrange: One has a name, and Two hides when One does
        const one = await pathOf(page, 'One');
        const two = await pathOf(page, 'Two');
        await writeElsewhere(page, [{ op: 'set', path: `${one}.@id`, value: 'first' }, { op: 'set', path: `${two}.<-hidden`, value: '#first.hidden' }]);
        await select(page, 'One');
        await expect(panel().getByText('Named first, used in 1 places', { exact: true })).toBeVisible();
        await expect(panel().getByRole('button', { name: /^Undo/ })).toBeHidden();

        // Act and Assert: a name with a space, then one another part has, are said in words and nothing is written
        await panel().getByRole('button', { name: 'Rename', exact: true }).click();
        const name = panel().getByRole('textbox', { name: 'Rename', exact: true });
        await expect(name).toHaveValue('first');
        await name.fill('opening line');
        await name.press('Enter');
        await panel().getByRole('button', { name: 'Save', exact: true }).click();
        await expect(editor.editor.getByText('A name has letters, digits, - and _ and no spaces', { exact: true })).toBeVisible();
        await name.fill('home');
        await name.press('Enter');
        await panel().getByRole('button', { name: 'Save', exact: true }).click();
        await expect(editor.editor.getByText('Another part is already named home', { exact: true })).toBeVisible();
        expect((await settingsOf(page, one))['@id']).toBe('first');

        // A free name is written with the link that names the part, in one step
        await name.fill('opening');
        await name.press('Enter');
        await panel().getByRole('button', { name: 'Save', exact: true }).click();
        await expect(panel().getByText('Named opening, used in 1 places', { exact: true })).toBeVisible();
        expect((await settingsOf(page, one))['@id']).toBe('opening');
        expect((await settingsOf(page, two))['<-hidden']).toBe('#opening.hidden');

        // Undo takes both back, and is then gone
        await panel().getByRole('button', { name: 'Undo: Rename', exact: true }).click();
        await expect(panel().getByText('Named first, used in 1 places', { exact: true })).toBeVisible();
        expect((await settingsOf(page, one))['@id']).toBe('first');
        expect((await settingsOf(page, two))['<-hidden']).toBe('#first.hidden');
        await expect(panel().getByRole('button', { name: /^Undo/ })).toBeHidden();

        // The place that uses the name selects its part
        await panel().getByRole('button', { name: 'text · Two', exact: true }).click();
        await expect(panel().getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('Two');
    });

    test('Rename changes only the targets that name the part, never a text that mentions the name, and a part in use keeps a name', async ({ page }) => {
        // Arrange: One has a name; a button hides it and writes a text that holds the name into a field
        const one = await pathOf(page, 'One');
        const parent = one.replace(/\.children\.[^.]+$/, '');
        await writeElsewhere(page, [
            { op: 'set', path: `${one}.@id`, value: 'first' },
            { op: 'add', path: parent, key: 'note', value: { component: 'textField', '@id': 'note', _label: 'Note' } },
            {
                op: 'add',
                path: parent,
                key: 'go',
                value: {
                    component: 'button',
                    _title: 'Go',
                    on: { press: [{ command: 'set', target: '#first.hidden', value: true }, { command: 'set', target: '#note.value', value: 'see #first' }] }
                }
            }
        ]);
        await select(page, 'One');
        await expect(panel().getByText('Named first, used in 1 places', { exact: true })).toBeVisible();

        // Act
        await panel().getByRole('button', { name: 'Rename', exact: true }).click();
        const name = panel().getByRole('textbox', { name: 'Rename', exact: true });
        await name.fill('opening');
        await name.press('Enter');
        await panel().getByRole('button', { name: 'Save', exact: true }).click();

        // Assert: the target follows the name; the text the button writes is the person's and stays
        await expect(panel().getByText('Named opening, used in 1 places', { exact: true })).toBeVisible();
        expect((await settingsOf(page, `${parent}.children.go`))['on']).toEqual({
            press: [{ command: 'set', target: '#opening.hidden', value: true }, { command: 'set', target: '#note.value', value: 'see #first' }]
        });

        // An emptied name is not written while something names the part, and the line says why
        await panel().getByRole('button', { name: 'Rename', exact: true }).click();
        const again = panel().getByRole('textbox', { name: 'Rename', exact: true });
        await again.fill('');
        await again.press('Enter');
        await panel().getByRole('button', { name: 'Save', exact: true }).click();
        await expect(editor.editor.getByText('This part is used in 1 places, so it keeps a name', { exact: true })).toBeVisible();
        expect((await settingsOf(page, one))['@id']).toBe('opening');
    });

    test('the selected part is read again when the page reads the app at a later revision, so a change is not built from what the part was', async ({ page }) => {
        // Arrange: One is selected
        const one = await pathOf(page, 'One');
        const two = await pathOf(page, 'Two');
        await select(page, 'One');
        const text = panel().getByRole('textbox', { name: 'Text', exact: true });

        // Act: another writer changes the part; the page reads the new document and takes its revision
        await writeElsewhere(page, [{ op: 'set', path: `${one}._text`, value: 'Uno' }, { op: 'set', path: `${two}._text`, value: 'Dos' }]);
        await expect(editor.app.getByText('Uno', { exact: true })).toBeVisible();

        // Assert: the inspector shows the part as the app holds it, and the next change is written at once
        await expect(text).toHaveValue('Uno');
        await text.fill('Un');
        await text.press('Enter');
        await expect(editor.app.getByText('Un', { exact: true })).toBeVisible();
        expect((await settingsOf(page, two))['_text']).toBe('Dos');
    });

    test("text typed in a property survives a revision from another window, with its caret, and takes the app's value once left", async ({ page }) => {
        // Arrange: One selected, its Text typed into and saved, the focus still in the field
        const one = await pathOf(page, 'One');
        const two = await pathOf(page, 'Two');
        await select(page, 'One');
        const text = panel().getByRole('textbox', { name: 'Text', exact: true });
        await text.click();
        await text.press('End');
        await text.pressSequentially(' more');
        await expect.poll(async () => (await settingsOf(page, one))['_text']).toBe('One more');

        // Act: another window changes the part's text and its alignment, and Two; the page reads that revision
        await writeElsewhere(page, [{ op: 'set', path: `${one}._text`, value: 'Uno' }, { op: 'set', path: `${one}.align`, value: 'center' }, { op: 'set', path: `${two}._text`, value: 'Dos' }]);
        await expect(editor.app.getByText('Dos', { exact: true })).toBeVisible();

        // Assert: the field keeps the text typed and the focus, the other field shows the new revision
        await expect(panel().getByRole('combobox', { name: 'Align', exact: true })).toHaveValue('center');
        await expect(text).toHaveValue('One more');
        await expect(text).toBeFocused();

        // Act and Assert: typing goes on at the caret, after "One more"
        await text.pressSequentially('!');
        await expect(text).toHaveValue('One more!');
        await expect.poll(async () => (await settingsOf(page, one))['_text']).toBe('One more!');

        // Act and Assert: another change while typing, then the field left: it shows the app's value
        await writeElsewhere(page, [{ op: 'set', path: `${one}._text`, value: 'Una' }, { op: 'set', path: `${two}._text`, value: 'Dosa' }]);
        await expect(editor.app.getByText('Dosa', { exact: true })).toBeVisible();
        await expect(text).toHaveValue('One more!');
        await text.blur();
        await expect(text).toHaveValue('Una');
    });

    test('Cancel leaves the name as it was, another change of the page drops Undo, and a part a rule names is not renamed', async ({ page }) => {
        // Arrange
        const one = await pathOf(page, 'One');
        await writeElsewhere(page, [{ op: 'set', path: `${one}.@id`, value: 'first' }]);
        await select(page, 'One');
        await expect(panel().getByText('Named first', { exact: true })).toBeVisible();

        // Act and Assert: Cancel writes nothing
        await panel().getByRole('button', { name: 'Rename', exact: true }).click();
        await panel().getByRole('textbox', { name: 'Rename', exact: true }).fill('other');
        await panel().getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(panel().getByText('Named first', { exact: true })).toBeVisible();
        expect((await settingsOf(page, one))['@id']).toBe('first');

        // A rename can be undone until the page writes something else: a property changed drops the step
        await panel().getByRole('button', { name: 'Rename', exact: true }).click();
        const name = panel().getByRole('textbox', { name: 'Rename', exact: true });
        await name.fill('second');
        await name.press('Enter');
        await panel().getByRole('button', { name: 'Save', exact: true }).click();
        await expect(panel().getByRole('button', { name: 'Undo: Rename', exact: true })).toBeVisible();
        const text = panel().getByRole('textbox', { name: 'Text', exact: true });
        await text.fill('Uno');
        await text.press('Enter');
        await expect(editor.app.getByText('Uno', { exact: true })).toBeVisible();
        await expect(panel().getByRole('button', { name: /^Undo/ })).toBeHidden();
        await expect(panel().getByText('Named second', { exact: true })).toBeVisible();

        // A rule that names the part: the unit is listed, and Rename says why it is off
        const ruled = await page.request.post(`/edit/${editor.appId}/views/logic`, {
            data: { unit: 'rules.showAgain', revision: await revisionNow(page), value: { when: { path: '#second.hidden', is: true }, do: [{ command: 'set', target: '#second.hidden', value: false }] } },
            headers: { Origin: new URL(page.url()).origin }
        });
        expect(ruled.status(), await ruled.text()).toBe(200);
        await page.keyboard.press('Escape');
        await select(page, 'Uno');
        await expect(panel().getByText('Named second, used in 1 places', { exact: true })).toBeVisible();
        await expect(panel().getByText('rules.showAgain', { exact: true })).toBeVisible();
        await expect(panel().getByText('A rule names this part', { exact: true })).toBeVisible();
        await expect(panel().getByRole('button', { name: 'Rename', exact: true })).toBeDisabled();
    });

    /** A second screen, About, with a text on it, and parts added beside One on the home screen, all by another writer */
    async function withAbout(page: Page, parts: Record<string, Record<string, unknown>>): Promise<string> {
        const one = await pathOf(page, 'One');
        const parent = one.replace(/\.children\.[^.]+$/, '');
        const added = await page.request.post(`/edit/${editor.appId}/screens`, { data: { action: 'add', name: 'about', revision: await revisionNow(page) }, headers: { Origin: new URL(page.url()).origin } });
        expect(added.status(), await added.text()).toBe(200);
        await writeElsewhere(page, [{ op: 'add', path: '$.screens.about.children.body', key: 'words', value: { component: 'text', _text: 'About here' } }]);
        await writeElsewhere(page, Object.entries(parts).map(([key, value]) => ({ op: 'add', path: parent, key, value })));
        return parent;
    }
    /** Selects a part of the app by its locator with the Select tool; a button's inspector starts with When pressed */
    async function selectPart(page: Page, part: Locator): Promise<void> {
        if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').filter({ visible: true }).first().click();
        await expect(part).toBeVisible();
        const box = await part.boundingBox();
        expect(box).not.toBeNull();
        if (box !== null) await page.mouse.click(box.x + 4, box.y + box.height / 2);
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toBeVisible();
        await expect(panel().getByText('When pressed', { exact: true })).toBeVisible();
    }
    /** Selects a field of the app by its label; the inspector shows its Label */
    async function selectField(page: Page, label: string): Promise<void> {
        if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').filter({ visible: true }).first().click();
        const box = await editor.app.getByRole('textbox', { name: label, exact: true }).boundingBox();
        expect(box).not.toBeNull();
        if (box !== null) await page.mouse.click(box.x + 4, box.y + box.height / 2);
        await expect(panel().getByRole('textbox', { name: 'Label', exact: true })).toHaveValue(label);
    }
    const choice = (name: string): Locator => panel().getByRole('combobox', { name, exact: true });
    /** The Go to a screen of an action, by its place in its event's actions and the event's section */
    const goTo = (n = 1, event = 'When pressed'): Locator => choice(`Go to a screen, action ${n} of ${event}`);
    const anyGoTo = (): Locator => panel().getByRole('combobox', { name: /^Go to a screen, action/ });
    const moveUp = (): Locator => panel().getByRole('button', { name: /^Move action \d+ of .+ up$/ });
    const removes = (): Locator => panel().getByRole('button', { name: /^Remove action \d+ of / });
    const onOf = async (page: Page, path: string): Promise<unknown> => (await settingsOf(page, path))['on'];

    test('a button is given Go to a screen under When pressed, Undo takes it back, and pressed on the run page it shows that screen', async ({ page }) => {
        // Arrange: a button on the home screen, and a second screen
        const go = `${await withAbout(page, { go: { component: 'button', _title: 'Go' } })}.children.go`;
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        await expect(anyGoTo()).toHaveCount(0);

        // Act: Add… › Go to a screen; nothing is written until the screen is chosen
        await choice('Add…').selectOption({ label: 'Go to a screen' });
        await expect(goTo()).toHaveValue('_unset');
        expect(await onOf(page, go)).toBeUndefined();
        await goTo().selectOption({ label: 'Go to About' });

        // Assert: written as the node's on, and shown as the sentence with the screen chosen
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'navigate', target: 'about' } });
        await expect(goTo()).toHaveValue('about');
        await expect(choice('Add…')).toHaveValue('_unset');
        await expect(panel().getByRole('button', { name: 'Remove action 1 of When pressed', exact: true })).toBeVisible();

        // Undo takes the action back, and is then gone; the action is added again
        await panel().getByRole('button', { name: 'Undo: Go to a screen', exact: true }).click();
        await expect.poll(() => onOf(page, go)).toBeUndefined();
        await expect(anyGoTo()).toHaveCount(0);
        await expect(panel().getByRole('button', { name: /^Undo/ })).toBeHidden();
        await choice('Add…').selectOption({ label: 'Go to a screen' });
        await goTo().selectOption({ label: 'Go to About' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'navigate', target: 'about' } });

        // The app on its own: the press shows the other screen
        await page.goto(`/apps/${editor.appId}`);
        const app = page.locator('#alone');
        await app.getByRole('button', { name: 'Go', exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/apps/${editor.appId}/screens/about$`));
        await expect(app.getByText('About here', { exact: true })).toBeVisible();
    });

    test('actions are moved up, changed and removed, Undo brings one back, and one the sentences do not cover is a read-only line never rewritten', async ({ page }) => {
        // Arrange: a button whose press sets the text of One, which the form has no sentence for, and then goes to About
        const hide = { command: 'set', target: '#first._text', value: 'Hi' };
        const toAbout = { command: 'navigate', target: 'about' };
        const one = await pathOf(page, 'One');
        await writeElsewhere(page, [{ op: 'set', path: `${one}.@id`, value: 'first' }]);
        const go = `${await withAbout(page, { go: { component: 'button', _title: 'Go', on: { press: [hide, toAbout] } } })}.children.go`;
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));

        // Assert: the set is one line in words of its command and target; the navigate is the sentence with its screen
        await expect(panel().getByText('Does: set #first._text', { exact: true })).toBeVisible();
        await expect(goTo(2)).toHaveValue('about');
        await expect(moveUp()).toHaveAccessibleName('Move action 2 of When pressed up');
        await expect(moveUp()).toHaveCount(1);
        await expect(removes()).toHaveCount(2);

        // Act and Assert: Move up puts the navigate first; the line it passed is as it was written
        await moveUp().click();
        await expect.poll(() => onOf(page, go)).toEqual({ press: [toAbout, hide] });

        // The screen of the sentence is changed in place
        await goTo().selectOption({ label: 'Go to Home' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: [{ command: 'navigate', target: 'home' }, hide] });

        // Remove takes the first action away: one action is written as the command itself
        await removes().first().click();
        await expect.poll(() => onOf(page, go)).toEqual({ press: hide });
        await expect(anyGoTo()).toHaveCount(0);

        // Undo brings it back where it was
        await panel().getByRole('button', { name: 'Undo: Remove', exact: true }).click();
        await expect.poll(() => onOf(page, go)).toEqual({ press: [{ command: 'navigate', target: 'home' }, hide] });
        await expect(goTo()).toHaveValue('home');

        // Undo and Redo are actions with no field, written when chosen; Redo chosen while Undo is still written waits
        // for it and is added after it, from the part as read again
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => {
            release = resolve;
        });
        let writes = 0;
        await page.route(`**/edit/${editor.appId}/nodes`, async (route) => {
            if (route.request().method() === 'POST' && ++writes === 1) await held;
            await route.continue();
        });
        await choice('Add…').selectOption({ label: 'Undo' });
        await expect.poll(() => writes).toBe(1);
        await choice('Add…').selectOption({ label: 'Redo' });
        release();
        await expect.poll(() => onOf(page, go)).toEqual({ press: [{ command: 'navigate', target: 'home' }, hide, { command: 'undo' }, { command: 'redo' }] });
        await page.unroute(`**/edit/${editor.appId}/nodes`);
        await expect(panel().locator('ui-text').filter({ hasText: /^Undo$/ })).toBeVisible();
        await expect(panel().locator('ui-text').filter({ hasText: /^Redo$/ })).toBeVisible();
        await expect(choice('Add…')).toHaveValue('_unset');

        // Every action removed, the last first: the node keeps no on
        for (const left of [3, 2, 1, 0]) {
            await removes().last().click();
            await expect(removes()).toHaveCount(left);
        }
        await expect.poll(() => onOf(page, go)).toBeUndefined();
        expect((await settingsOf(page, one))['@id']).toBe('first');
    });

    test("a link's Screen is a choice of the app's screens, and another event gets a section from Add something that happens when", async ({ page }) => {
        // Arrange: a link and a field beside One, and a second screen
        const parent = await withAbout(page, { more: { component: 'link', _text: 'More' }, note: { component: 'textField', _label: 'Note' } });
        await select(page, 'More');

        // Act and Assert: the Screen property lists the screens by their titles, with Not set first
        const screen = choice('Screen');
        await expect(screen.locator('option')).toHaveText(['Not set', 'Home', 'About']);
        await expect(screen).toHaveValue('_unset');
        await screen.selectOption({ label: 'About' });
        await expect.poll(async () => (await settingsOf(page, `${parent}.children.more`))['screen']).toBe('about');
        await screen.selectOption({ label: 'Not set' });
        await expect.poll(async () => (await settingsOf(page, `${parent}.children.more`))['screen']).toBe('');

        // A field has no press: its events are offered in words under its properties, and one chosen opens its section
        await selectField(page, 'Note');
        await expect(panel().getByText('When pressed', { exact: true })).toHaveCount(0);
        const more = choice('Add something that happens when…');
        await expect(more.locator('option').filter({ hasText: 'it changes' })).toHaveCount(1);
        await more.selectOption({ label: 'it changes' });
        await expect(panel().getByText('When it changes', { exact: true })).toBeVisible();
        await expect(more.locator('option').filter({ hasText: 'it changes' })).toHaveCount(0);
        expect(await onOf(page, `${parent}.children.note`)).toBeUndefined();
        await choice('Add…').selectOption({ label: 'Go to a screen' });
        await goTo(1, 'When it changes').selectOption({ label: 'Go to About' });
        await expect.poll(() => onOf(page, `${parent}.children.note`)).toEqual({ change: { command: 'navigate', target: 'about' } });
    });

    /** Selects a part of the app by a locator inside it with the Select tool, whatever its events */
    async function selectIn(page: Page, part: Locator): Promise<void> {
        if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').filter({ visible: true }).first().click();
        await expect(part).toBeVisible();
        const box = await part.boundingBox();
        expect(box).not.toBeNull();
        if (box !== null) await page.mouse.click(box.x + 4, box.y + box.height / 2);
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toBeVisible();
    }

    test('events are offered in words that fit every component that has them, two events never in the same words, and any other through its name', async ({ page }) => {
        // Arrange: a table, whose select and activate are shared with menus and windows, and a paint field, which has change
        // and changed
        await withAbout(page, { sheet: { component: 'table', columns: { name: { _title: 'Name', field: 'name' } } }, sign: { component: 'paintField', _label: 'Sign here' } });
        const more = choice('Add something that happens when…');

        // Act
        await selectIn(page, editor.app.getByText('Name', { exact: true }));

        // Assert: the shared events in words for any component; one with no words of its own by its name in words
        await expect(more.locator('option')).toHaveText(['…', 'sort', 'something is chosen', 'it is opened', 'column resize', 'edit', 'filter', 'group toggle', 'export']);
        await more.selectOption({ label: 'something is chosen' });
        await expect(panel().getByText('When something is chosen', { exact: true })).toBeVisible();

        // Act and Assert: change and changed of one component are told apart. On a phone the paint field is under the
        // inspector's sheet, and the words do not depend on the size of the window
        if ((page.viewportSize()?.width ?? 1440) < 760) return;
        await selectIn(page,editor.app.getByText('Sign here', { exact: true }));
        await expect(more.locator('option')).toHaveText(['…', 'changed', 'it changes', 'a field is wrong', 'valid']);
    });

    test('the inspector lists what a part does first, then where it sits, its properties, the events it may add and its name last', async ({ page }) => {
        // Arrange: a named card, which has a press, other events and a place in the screen's layout
        await withAbout(page, { deck: { component: 'card', '@id': 'deck', _title: 'Deck' } });

        // Act
        await selectPart(page, editor.app.getByText('Deck', { exact: true }));

        // Assert: each comes below the one before it
        const marks = [
            panel().getByText('When pressed', { exact: true }),
            panel().getByText('Place in its parent', { exact: true }),
            panel().getByRole('textbox', { name: 'Title', exact: true }),
            choice('Add something that happens when…'),
            panel().getByText(/^Named deck/)
        ];
        const tops: number[] = [];
        for (const mark of marks) {
            await expect(mark).toHaveCount(1);
            tops.push((await mark.boundingBox())?.y ?? Number.NaN);
        }
        expect(tops.every((top, index) => index === 0 || top > (tops[index - 1] as number)), tops.join(' ')).toBe(true);
    });

    test('a refused Go to a screen or Screen is said in words, and the choice shows again what the part holds', async ({ page }) => {
        // Arrange: a button and a link beside One, and a second screen
        const parent = await withAbout(page, { go: { component: 'button', _title: 'Go' }, more: { component: 'link', _text: 'More' } });
        const go = `${parent}.children.go`;
        const refuse = async (code: string, statePath: string): Promise<void> => {
            await page.route(`**/edit/${editor.appId}/nodes`, (route) =>
                route.request().method() === 'POST' ? route.fulfill({ status: 400, json: { message: 'The change was refused.', errors: [{ code, message: 'refused', statePath }] } }) : route.continue()
            );
        };
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        await choice('Add…').selectOption({ label: 'Go to a screen' });

        // Act: the screen is gone by the time the write arrives
        await refuse('SUI-ROUTE-SCREEN', `${go}.on.press`);
        await goTo().selectOption({ label: 'Go to About' });

        // Assert: said in words; the choice waits for a screen again and nothing was written
        await expect(editor.editor.getByText('That screen is no longer there', { exact: true })).toBeVisible();
        await expect(goTo()).toHaveValue('_unset');
        expect(await onOf(page, go)).toBeUndefined();

        // Act and Assert: a refusal for a place elsewhere in the app names that place
        await page.unroute(`**/edit/${editor.appId}/nodes`);
        await refuse('SUI-ROUTE-SCREEN', '$.screens.about.children.back.on.press');
        await goTo().selectOption({ label: 'Go to Home' });
        await expect(editor.editor.getByText('Another part of the app goes to a screen that is not there: $.screens.about.children.back.on.press', { exact: true })).toBeVisible();

        // Act and Assert: a link's Screen refused for its params is said, and the choice shows the screen it holds
        await page.unroute(`**/edit/${editor.appId}/nodes`);
        await refuse('SUI-ROUTE-PARAMS', `${parent}.children.more.params`);
        await select(page, 'More');
        await choice('Screen').selectOption({ label: 'About' });
        await expect(editor.editor.getByText('That screen needs values the editor cannot give yet', { exact: true })).toBeVisible();
        await expect(choice('Screen')).toHaveValue('_unset');
        await page.unroute(`**/edit/${editor.appId}/nodes`);
    });

    test('on a phone When pressed shows in the sheet without scrolling, and the action added works when the app is used', async ({ page }) => {
        test.skip((page.viewportSize()?.width ?? 1440) >= 760, 'The inspector as a sheet, below 760px');
        // Arrange
        await withAbout(page, { go: { component: 'button', _title: 'Go' } });
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));

        // Assert: the section and its Add… are in the window as the sheet opens
        await expect(panel().getByText('When pressed', { exact: true })).toBeInViewport({ ratio: 1 });
        await expect(choice('Add…')).toBeInViewport({ ratio: 1 });

        // Act: Go to a screen › About, then the app is used and the button pressed
        await choice('Add…').selectOption({ label: 'Go to a screen' });
        await goTo().selectOption({ label: 'Go to About' });
        await expect(panel().getByRole('button', { name: 'Undo: Go to a screen', exact: true })).toBeVisible();
        await expect(editor.app.getByText('About here', { exact: true })).toHaveCount(0);
        // The live app follows the write through its sync: the press is made once the document it rendered has it
        await rendered(page, '"command":"navigate","target":"about"');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();

        // Assert
        await expect(editor.app.getByText('About here', { exact: true })).toBeVisible();
    });

    /** Waits until the live app has rendered the document with this text in it, so a press in it is made with what was written */
    async function rendered(page: Page, fragment: string): Promise<void> {
        await expect
            .poll(() =>
                page.evaluate((text) => {
                    const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { document: unknown; revision: number } | undefined } }).stateuiHost?.snapshot?.();
                    return shown !== undefined && document.body.dataset['revision'] === String(shown.revision) && JSON.stringify(shown.document).includes(text);
                }, fragment)
            )
            .toBe(true);
    }
    /** Switches the editor to Use the app */
    async function useTheApp(): Promise<void> {
        await editor.button('Use the app (V)').filter({ visible: true }).first().click();
        await expect.poll(() => editor.tool()).toBe('use');
    }
    /** Chooses the option of a choice whose words contain a text */
    async function chooseWith(field: Locator, text: string): Promise<void> {
        const option = field.locator('option').filter({ hasText: text });
        await expect(option).toHaveCount(1);
        await field.selectOption((await option.getAttribute('value')) as string);
    }
    /** A choice of an action's row by what it is (Where, Part, What…), its place and its event's section */
    const actField = (what: string, n = 1, event = 'When pressed'): Locator => choice(`${what}, action ${n} of ${event}`);

    test('Set a value writes a place chosen with a value that fits it and the value typed; Switch a value on or off flips a yes or no; both work when the app is used', async ({ page }) => {
        // Arrange: a button, a field with no name, a named switch and a number field beside One
        const parent = await withAbout(page, {
            go: { component: 'button', _title: 'Go' },
            who: { component: 'textField', _label: 'Name' },
            done: { component: 'switchField', '@id': 'done', _label: 'Done' },
            count: { component: 'numberField', _label: 'Count' }
        });
        const go = `${parent}.children.go`;
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        const before = await revisionNow(page);

        // Act: Add… › Set a value; nothing is written until Where is chosen
        await choice('Add…').selectOption({ label: 'Set a value' });
        await expect(panel().locator('ui-text').filter({ hasText: /^Set a value$/ })).toBeVisible();
        await expect(actField('Where')).toHaveValue('_unset');
        await actField('Where').selectOption({ label: 'Name › Value' });

        // Assert: written with an empty text in one write (Add… wrote nothing), and the field is named in the same write
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'set', target: '#name.value', value: '' } });
        expect(await revisionNow(page)).toBe(before + 1);
        expect((await settingsOf(page, `${parent}.children.who`))['@id']).toBe('name');
        const setTo = panel().getByRole('textbox', { name: 'Set to, action 1 of When pressed', exact: true });
        await expect(setTo).toBeVisible();
        // The action reads top to bottom: its sentence, Where, Set to, then its Remove, and Add… after it
        const tops = await Promise.all(
            [
                panel().locator('ui-text').filter({ hasText: /^Set a value$/ }),
                actField('Where'),
                setTo,
                panel().getByRole('button', { name: 'Remove action 1 of When pressed', exact: true }),
                choice('Add…')
            ].map(async (each) => (await each.boundingBox())?.y ?? Number.NaN)
        );
        expect(tops).toEqual([...tops].sort((a, b) => a - b));

        // Act and Assert: the value typed is written once typing pauses
        await setTo.fill('Ada');
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'set', target: '#name.value', value: 'Ada' } });

        // Act: Add… › Switch a value on or off offers only yes or no places
        await choice('Add…').selectOption({ label: 'Switch a value on or off' });
        await expect(actField('Where', 2).locator('option').filter({ hasText: 'Name › Value' })).toHaveCount(0);
        await actField('Where', 2).selectOption({ label: 'Done › Checked' });

        // Assert
        await expect.poll(() => onOf(page, go)).toEqual({ press: [{ command: 'set', target: '#name.value', value: 'Ada' }, { command: 'toggle', target: '#done.checked' }] });
        await expect(panel().locator('ui-text').filter({ hasText: /^Switch a value on or off$/ })).toBeVisible();
        await expect(actField('Where', 2)).toHaveValue(/^w[0-9]+$/);

        // Act and Assert: a number typed is written as a number (Count's Value takes a number or a text, so its Max)
        await choice('Add…').selectOption({ label: 'Set a value' });
        await actField('Where', 3).selectOption({ label: 'Count › Max' });
        const count = panel().getByRole('spinbutton', { name: 'Set to, action 3 of When pressed', exact: true });
        await count.fill('5');
        await expect.poll(() => (onOf(page, go) as Promise<{ press: unknown[] }>).then((on) => on.press[2])).toEqual({ command: 'set', target: '#count.max', value: 5 });

        // Act: the app is used and the button pressed
        await rendered(page, '"target":"#count.max","value":5');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();

        // Assert
        await expect(editor.app.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Ada');
        await expect(editor.app.getByRole('switch', { name: 'Done', exact: true })).toBeChecked();
        await expect(editor.app.getByRole('spinbutton', { name: 'Count', exact: true })).toHaveAttribute('aria-valuemax', '5');

        // Act: a text typed, then its Where changed before typing pauses; then another action's number typed
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        await panel().getByRole('textbox', { name: 'Set to, action 1 of When pressed', exact: true }).fill('Bob');
        await actField('Where').selectOption({ label: 'Done › Checked' });
        await expect.poll(() => (onOf(page, go) as Promise<{ press: unknown[] }>).then((on) => on.press[0])).toEqual({ command: 'set', target: '#done.checked', value: true });
        await panel().getByRole('spinbutton', { name: 'Set to, action 3 of When pressed', exact: true }).fill('7');

        // Assert: the text typed is written to no place, not the new one nor the number's
        await expect.poll(() => (onOf(page, go) as Promise<{ press: unknown[] }>).then((on) => on.press[2])).toEqual({ command: 'set', target: '#count.max', value: 7 });
        expect(await onOf(page, go)).toEqual({ press: [{ command: 'set', target: '#done.checked', value: true }, { command: 'toggle', target: '#done.checked' }, { command: 'set', target: '#count.max', value: 7 }] });

        // Act: pressed again
        await rendered(page, '"target":"#count.max","value":7');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();

        // Assert: set on, then switched off; the count's Max is 7
        await expect(editor.app.getByRole('spinbutton', { name: 'Count', exact: true })).toHaveAttribute('aria-valuemax', '7');
        await expect(editor.app.getByRole('switch', { name: 'Done', exact: true })).not.toBeChecked();
    });

    test('the editor logs no error to the console as it loads and while a Set a value text is typed and left', async ({ page }) => {
        // Arrange: a button and a field beside One, and every console error from the editor's load on
        const parent = await withAbout(page, {
            go: { component: 'button', _title: 'Go' },
            who: { component: 'textField', _label: 'Name' },
            done: { component: 'switchField', '@id': 'done', _label: 'Done' }
        });
        const errors: string[] = [];
        page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.text());
        });
        page.on('pageerror', (error) => errors.push(error.message));
        await page.reload();
        await editor.ready();
        await editor.closeLibrary();
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));

        // Act: Set a value on Name › Value, a text typed, then another action added while the text keeps the focus
        await choice('Add…').selectOption({ label: 'Set a value' });
        await actField('Where').selectOption({ label: 'Name › Value' });
        const setTo = panel().getByRole('textbox', { name: 'Set to, action 1 of When pressed', exact: true });
        await setTo.click();
        await setTo.pressSequentially('Ada');
        await expect.poll(() => onOf(page, `${parent}.children.go`)).toEqual({ press: { command: 'set', target: '#name.value', value: 'Ada' } });
        await choice('Add…').selectOption({ label: 'Switch a value on or off' });
        await expect(actField('Where', 2)).toBeVisible();
        await panel().getByText('When pressed', { exact: true }).click();

        // Assert
        await expect(setTo).toHaveValue('Ada');
        expect(errors).toEqual([]);
    });

    test('Show or hide a part names the part chosen, writes how it is shown, and the part hides and shows when the app is used', async ({ page }) => {
        // Arrange: a button and a text with no name beside One
        const parent = await withAbout(page, { go: { component: 'button', _title: 'Go' }, secret: { component: 'text', _text: 'Secret' } });
        const go = `${parent}.children.go`;
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));

        const before = await revisionNow(page);

        // Act: Add… › Show or hide a part, Hide it, then the part
        await choice('Add…').selectOption({ label: 'Show or hide a part' });
        await expect(actField('Show or hide')).toHaveValue('toggle');
        await actField('Show or hide').selectOption({ label: 'Hide it' });
        await chooseWith(actField('Part'), 'text · Secret');

        // Assert: hides the text in one write (nothing before the part), named in the same write
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'set', target: '#secret.hidden', value: true } });
        expect(await revisionNow(page)).toBe(before + 1);
        expect((await settingsOf(page, `${parent}.children.secret`))['@id']).toBe('secret');
        await expect(actField('Show or hide')).toHaveValue('hide');

        // Act and Assert: pressed in the app it hides the text
        await rendered(page, '"target":"#secret.hidden","value":true');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();
        await expect(editor.app.getByText('Secret', { exact: true })).toBeHidden();

        // Act and Assert: Show it writes it shown, and pressed in the app it shows the text again
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        await actField('Show or hide').selectOption({ label: 'Show it' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'set', target: '#secret.hidden', value: false } });
        await rendered(page, '"target":"#secret.hidden","value":false');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();
        await expect(editor.app.getByText('Secret', { exact: true })).toBeVisible();

        // Act and Assert: Show it or hide it in turn is a toggle
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        await actField('Show or hide').selectOption({ label: 'Show it or hide it in turn' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'toggle', target: '#secret.hidden' } });

        // Act: the app is used and the button pressed twice
        await rendered(page, '"command":"toggle","target":"#secret.hidden"');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();

        // Assert
        await expect(editor.app.getByText('Secret', { exact: true })).toBeHidden();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();
        await expect(editor.app.getByText('Secret', { exact: true })).toBeVisible();
    });

    test('Tell a part to… lists the parts with commands in words, writes the command chosen, keeps it when another part has it, and the field is emptied when the app is used', async ({ page }) => {
        // Arrange: a button and a field with no name holding a name
        const parent = await withAbout(page, { go: { component: 'button', _title: 'Go' }, who: { component: 'textField', _label: 'Name', value: 'Ada' } });
        const go = `${parent}.children.go`;
        // A toast region of the app node, named: a screen tells it by its path
        await writeElsewhere(page, [{ op: 'set', path: '$.app.toasts', value: { component: 'toastRegion', '@id': 'toasts', messages: { saved: { _text: 'Saved' } } } }]);
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        const before = await revisionNow(page);

        // Act: Add… › Tell a part to…; What waits for the part
        await choice('Add…').selectOption({ label: 'Tell a part to…' });
        await expect(actField('What')).toBeDisabled();
        await expect(actField('Part').locator('option').first()).toHaveText('Part…');
        await expect(actField('Part').locator('option').filter({ hasText: 'This part' })).toHaveCount(1);
        await chooseWith(actField('Part'), 'textField · Name');
        await expect(actField('What').locator('option')).toHaveText(['What…', 'check its fields', 'put it back as it was', 'put the cursor in it', 'empty it']);
        await actField('What').selectOption({ label: 'put the cursor in it' });

        // Assert: the field is told by its name, written with it in one write
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'focus', target: '#name' } });
        expect(await revisionNow(page)).toBe(before + 1);
        expect((await settingsOf(page, `${parent}.children.who`))['@id']).toBe('name');

        // Act and Assert: another command; then the button itself, which can take the focus too, keeps it
        await actField('What').selectOption({ label: 'empty it' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'clear', target: '#name' } });
        await actField('Part').selectOption({ label: 'This part' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'focus' } });
        await chooseWith(actField('Part'), 'textField · Name');
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'focus', target: '#name' } });
        await actField('What').selectOption({ label: 'empty it' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'clear', target: '#name' } });

        // Act: the app's toast region told to show, written with its first message
        await choice('Add…').selectOption({ label: 'Tell a part to…' });
        await chooseWith(actField('Part', 2), 'toastRegion');
        await actField('What', 2).selectOption({ label: 'show' });

        // Assert: by its path, with the only key it may show, and no Nothing to choose
        await expect.poll(() => onOf(page, go)).toEqual({ press: [{ command: 'clear', target: '#name' }, { command: 'show', target: '$.app.toasts', value: 'saved' }] });
        await expect(actField('Value', 2).locator('option')).toHaveText(['saved']);

        // Act: the app is used and the button pressed
        await rendered(page, '"command":"show","target":"$.app.toasts"');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();

        // Assert
        await expect(editor.app.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('');
        await expect(editor.app.getByText('Saved', { exact: true })).toBeVisible();
    });

    test('Tell a part to… offers the form around a button as The form around it, and a part linked to a switch is not set on its own change', async ({ page }) => {
        // Arrange: a form with a field and a button in its actions, and a switch linked to a named one
        const parent = await withAbout(page, {
            entry: { component: 'form', children: { who: { component: 'textField', _label: 'Name', required: true } }, actions: { component: 'button', _title: 'Send' } },
            done: { component: 'switchField', '@id': 'done', _label: 'Done' },
            mirror: { component: 'switchField', _label: 'Mirror', '<-checked': '#done.checked' }
        });
        await selectPart(page, editor.app.getByRole('button', { name: 'Send', exact: true }));

        // Act
        await choice('Add…').selectOption({ label: 'Tell a part to…' });
        await actField('Part').selectOption({ label: 'The form around it' });
        await actField('What').selectOption({ label: 'check its fields' });

        // Assert
        await expect.poll(() => onOf(page, `${parent}.children.entry.actions`)).toEqual({ press: { command: 'validate', target: '$parent' } });

        // Act and Assert: pressed in the app, the form checks its fields and the empty required one is marked
        await rendered(page, '"command":"validate","target":"$parent"');
        await useTheApp();
        await editor.app.getByRole('button', { name: 'Send', exact: true }).click();
        await expect(editor.app.getByRole('textbox', { name: 'Name', exact: true })).toHaveAttribute('aria-invalid', 'true');

        // Act and Assert: on its own change the mirror is offered no Where that sets what it links to
        if ((page.viewportSize()?.width ?? 1440) < 760) return;
        await selectIn(page, editor.app.getByText('Mirror', { exact: true }));
        await choice('Add something that happens when…').selectOption({ label: 'it changes' });
        await choice('Add…').selectOption({ label: 'Switch a value on or off' });
        const where = actField('Where', 1, 'When it changes');
        await expect(where.locator('option').filter({ hasText: 'Done › Checked' })).toHaveCount(0);
    });

    test("on a phone a text is linked to another part's value from the sheet, shows it, and Unlink brings its own text back", async ({ page }) => {
        test.skip((page.viewportSize()?.width ?? 1440) >= 760, 'The inspector as a sheet, below 760px');
        // Arrange: a named field holding a name, and a text beside it
        const parent = await withAbout(page, { name: { component: 'textField', '@id': 'name', _label: 'Name', value: 'Ada' }, echo: { component: 'text', _text: 'Echo' } });
        const echo = `${parent}.children.echo`;
        await select(page, 'Echo');

        // Act: Link beside Text, From: Parts of this screen, Field: Name › Value
        await panel().getByRole('button', { name: 'Link Text to state', exact: true }).click();
        await choice('From').selectOption({ label: 'Parts of this screen' });
        await choice('Field').selectOption({ label: 'Name › Value' });

        // Assert: the linked line says where the text reads from and that it is not translated; the app shows the name
        await expect(panel().getByText('Text: Name › Value', { exact: true })).toBeVisible();
        await expect(panel().getByText('A linked text is not translated', { exact: true })).toBeVisible();
        await expect(panel().getByRole('button', { name: 'Undo: Link Text to state', exact: true })).toBeVisible();
        expect(await settingsOf(page, echo)).toEqual({ component: 'text', '<-_text': '#name.value' });
        await expect(editor.app.getByText('Ada', { exact: true })).toBeVisible();

        // Act: Unlink
        await panel().getByRole('button', { name: 'Unlink', exact: true }).click();

        // Assert: the text it had comes back, in its own field
        await expect(panel().getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('Echo');
        expect(await settingsOf(page, echo)).toEqual({ component: 'text', _text: 'Echo' });
        await expect(editor.app.getByText('Echo', { exact: true })).toBeVisible();
    });

    test('the Link chooser takes the focus to From, then Field, Escape closes it keeping the selection, Undo takes a link back, and a linked text follows the field', async ({ page }) => {
        // Arrange: a named field holding a name, and a text beside it
        const parent = await withAbout(page, { name: { component: 'textField', '@id': 'name', _label: 'Name', value: 'Ada' }, echo: { component: 'text', _text: 'Echo' } });
        const echo = `${parent}.children.echo`;
        await select(page, 'Echo');
        const link = panel().getByRole('button', { name: 'Link Text to state', exact: true });

        // Act: Link opens the chooser
        await link.click();

        // Assert: From has the focus; Field is drawn before Cancel and waits for a group
        await expect(choice('From')).toBeFocused();
        await expect(choice('Field')).toBeDisabled();
        const fieldTop = (await choice('Field').boundingBox())?.y ?? Number.NaN;
        const cancelTop = (await panel().getByRole('button', { name: 'Cancel', exact: true }).boundingBox())?.y ?? Number.NaN;
        expect(fieldTop).toBeLessThan(cancelTop);

        // Act and Assert: Escape from From closes the chooser and keeps the part selected, with the focus on Link
        await page.keyboard.press('Escape');
        await expect(choice('From')).toHaveCount(0);
        await expect(panel().getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('Echo');
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toBeVisible();
        await expect(link).toBeFocused();

        // Act and Assert: a group chosen moves the focus to Field; the link written, Undo takes it back
        await link.click();
        await choice('From').selectOption({ label: 'Parts of this screen' });
        await expect(choice('Field')).toBeFocused();
        await choice('Field').selectOption({ label: 'Name › Value' });
        await expect(panel().getByText('Text: Name › Value', { exact: true })).toBeVisible();
        await panel().getByRole('button', { name: 'Undo: Link Text to state', exact: true }).click();
        await expect(panel().getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('Echo');
        expect(await settingsOf(page, echo)).toEqual({ component: 'text', _text: 'Echo' });

        // Linked again, the text follows what is typed into the field when the app is used
        if ((page.viewportSize()?.width ?? 1440) < 760) return;
        await link.click();
        await choice('From').selectOption({ label: 'Parts of this screen' });
        await choice('Field').selectOption({ label: 'Name › Value' });
        await expect(editor.app.getByText('Ada', { exact: true })).toBeVisible();
        await editor.button('Use the app (V)').filter({ visible: true }).first().click();
        await expect.poll(() => editor.tool()).toBe('use');
        await editor.app.getByRole('textbox', { name: 'Name', exact: true }).fill('Grace');
        await expect(editor.app.getByText('Grace', { exact: true })).toBeVisible();
    });

    test("Undo of a link puts back the text's translations the link dropped", async ({ page }) => {
        // Arrange: a named field, and a text beside it translated into German
        const parent = await withAbout(page, { name: { component: 'textField', '@id': 'name', _label: 'Name', value: 'Ada' }, echo: { component: 'text', _text: 'Echo' } });
        const echo = `${parent}.children.echo`;
        const translated = await page.request.post(`/edit/${editor.appId}/views/locale`, {
            data: { revision: await revisionNow(page), language: 'de', writes: [{ tree: 'home', op: 'set', path: `root${echo.slice('$.screens.home'.length)}._text`, value: 'Widerhall' }] },
            headers: { Origin: new URL(page.url()).origin }
        });
        expect(translated.status(), await translated.text()).toBe(200);
        const germanOf = async (): Promise<unknown> => ((await (await page.request.get(`/edit/${editor.appId}/node?path=${encodeURIComponent(echo)}`)).json()) as { translations: Record<string, Record<string, string>> | null }).translations?.['_text']?.['de'];
        await expect.poll(germanOf).toBe('Widerhall');
        await select(page, 'Echo');

        // Act: the text linked to the field drops its translation
        await panel().getByRole('button', { name: 'Link Text to state', exact: true }).click();
        await choice('From').selectOption({ label: 'Parts of this screen' });
        await choice('Field').selectOption({ label: 'Name › Value' });
        await expect(panel().getByText('Text: Name › Value', { exact: true })).toBeVisible();
        await expect.poll(germanOf).toBeUndefined();
        await panel().getByRole('button', { name: 'Undo: Link Text to state', exact: true }).click();

        // Assert: the text is its own again, with its German translation back
        await expect(panel().getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('Echo');
        await expect.poll(germanOf).toBe('Widerhall');
        expect(await settingsOf(page, echo)).toEqual({ component: 'text', _text: 'Echo' });
        await expect(panel().getByRole('textbox', { name: 'Text in German', exact: true })).toHaveValue('Widerhall');
        await expect(panel().getByRole('button', { name: 'Redo: Link Text to state', exact: true })).toBeVisible();
    });

    test('a property nothing in an app without data fits is told so, and Open Statenet shows the Statenet view', async ({ page }) => {
        // Arrange: a link in an app with no dataset: no record its Params could link to, and no list to link to the row
        // chosen in
        await withAbout(page, { more: { component: 'link', _text: 'More' } });
        await selectIn(page, editor.app.getByText('More', { exact: true }));
        await expect(panel().getByText('Params: not linked', { exact: true })).toBeVisible();

        // Act
        await panel().getByRole('button', { name: 'Link Params to state', exact: true }).click();

        // Assert: no data yet, with Open Statenet, and no list to link to the row chosen in
        await expect(panel().getByText('This app has no data yet. Make a dataset in Statenet.', { exact: true })).toBeVisible();
        await expect(panel().getByText('Place a list to link to the row chosen in it', { exact: true })).toBeVisible();
        await expect(panel().getByRole('button', { name: 'Open Statenet', exact: true })).toBeFocused();

        // Act and Assert
        await panel().getByRole('button', { name: 'Open Statenet', exact: true }).click();
        await expect(page.locator('body')).toHaveAttribute('data-view', 'statenet');
    });

    test("a list's Data section in an app without data says so, with Open Statenet, and its items are not among its properties", async ({ page }) => {
        // Arrange: an empty list in an app with no dataset
        await withAbout(page, { shelf: { component: 'list', _empty: 'Nothing here' } });

        // Act
        await selectIn(page, editor.app.getByText('Nothing here', { exact: true }));

        // Assert
        await expect(panel().getByText('Data', { exact: true })).toBeVisible();
        await expect(panel().getByText('This app has no data yet. Make a dataset in Statenet.', { exact: true })).toBeVisible();
        await expect(choice('Shows').locator('option')).toHaveText(['Nothing']);
        await expect(panel().getByRole('button', { name: 'Link Items to state', exact: true })).toHaveCount(0);

        // Act and Assert
        await panel().getByRole('button', { name: 'Open Statenet', exact: true }).click();
        await expect(page.locator('body')).toHaveAttribute('data-view', 'statenet');
    });

    test('a change after the app changed elsewhere is not written: the part is read again and the person is told in their words', async ({ page }) => {
        // Arrange: One is selected, then another writer changes the app before the page has read it again (the read
        // of the screens, which the page takes the app's revision from with each new document, does not get through)
        const two = await pathOf(page, 'Two');
        await select(page, 'One');
        await page.route('**/screens', (route) => (route.request().method() === 'GET' ? route.abort() : route.continue()));
        await writeElsewhere(page, [{ op: 'set', path: `${two}._text`, value: 'Deux' }]);
        await expect(editor.app.getByText('Deux', { exact: true })).toBeVisible();
        const text = panel().getByRole('textbox', { name: 'Text', exact: true });

        // Act
        await text.fill('Uno');
        await text.press('Enter');

        // Assert: said in words, nothing written, the field back at what the app holds
        await expect(editor.editor.getByText('This changed somewhere else. It was read again; try once more.', { exact: true })).toBeVisible();
        await expect(text).toHaveValue('One');
        await expect(editor.app.getByText('One', { exact: true })).toBeVisible();

        // Once more, and it is written
        await text.fill('Uno');
        await text.press('Enter');
        await expect(editor.app.getByText('Uno', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Deux', { exact: true })).toBeVisible();
    });

    test("Delete in the inspector removes the part from the app", async ({ page }) => {
        // Arrange
        await select(page, 'One');

        // Act
        await editor.editor.getByRole('tabpanel').getByRole('button', { name: 'Delete' }).click();

        // Assert: gone, the other part kept, nothing selected
        await expect(editor.app.getByText('One', { exact: true })).toHaveCount(0);
        await expect(editor.app.getByText('Two', { exact: true })).toBeVisible();
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toHaveCount(0);
    });

    test('the Delete key removes the selected part, and it stays removed', async ({ page }) => {
        // Arrange
        await select(page, 'Two');

        // Act
        await page.keyboard.press('Delete');

        // Assert
        await expect(editor.app.getByText('Two', { exact: true })).toHaveCount(0);
        await page.reload();
        await editor.ready();
        await expect(editor.app.getByText('One', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Two', { exact: true })).toHaveCount(0);
    });

    test('Alt+Up moves the selected part before the one above it, and Alt+Down back', async ({ page }) => {
        // Arrange
        await expect.poll(async () => (await yOf('Two')) - (await yOf('One'))).toBeGreaterThan(0);
        await select(page, 'Two');

        // Act and Assert
        await page.keyboard.press('Alt+ArrowUp');
        await expect.poll(async () => (await yOf('One')) - (await yOf('Two'))).toBeGreaterThan(0);
        await page.keyboard.press('Alt+ArrowDown');
        await expect.poll(async () => (await yOf('Two')) - (await yOf('One'))).toBeGreaterThan(0);
    });

    test('Add to chat puts the part in what the next request is about, and Clear empties it', async ({ page }) => {
        // Arrange
        await select(page, 'One');
        const about = editor.editor.getByText('About:', { exact: true });
        await expect(about).toBeHidden();

        // Act
        await editor.editor.getByRole('tabpanel').getByRole('button', { name: 'Add to chat' }).click();

        // Assert: said, and listed above the request
        await expect(editor.editor.getByText('Added to the chat: the agent sees it with your next request')).toBeVisible();
        await expect(about).toBeVisible();
        await editor.button('Close the inspector').click();
        await editor.button('Clear').click();
        await expect(about).toBeHidden();
    });

    test('a part added to the chat goes with the next request, and the list empties after', async ({ page }) => {
        // Arrange
        await select(page, 'Two');
        await editor.editor.getByRole('tabpanel').getByRole('button', { name: 'Add to chat' }).click();
        const about = editor.editor.getByText('About:', { exact: true });
        await expect(about).toBeVisible();
        const sent = page.waitForRequest((request) => request.url().endsWith('/turns') && request.method() === 'POST');

        // Act
        await editor.button('Close the inspector').click();
        await editor.button('Show the chat').click();
        await editor.ask('About two');

        // Assert
        const body = (await sent).postDataJSON() as { focus?: string[] };
        expect(body.focus).toHaveLength(1);
        expect(body.focus?.[0]).toContain('home');
        await expect(about).toBeHidden();
    });

    test('Escape lets go of the selection, and the inspector says how to select', async ({ page }) => {
        // Arrange
        await select(page, 'One');

        // Act
        await page.keyboard.press('Escape');

        // Assert
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toHaveCount(0);
        await expect(editor.editor.getByText('Press S, then click a part of the app to see its properties.')).toBeVisible();
    });

    test('a part of the screen just left is let go of, and the inspector says how to select', async ({ page }) => {
        // Arrange: One on the home screen selected, and a button beside it that goes to About
        test.skip((page.viewportSize()?.width ?? 1440) < 760, 'the Use tool is pressed from the desktop toolbar');
        await withAbout(page, { go: { component: 'button', _title: 'Go', on: { press: { command: 'navigate', target: 'about' } } } });
        await select(page, 'One');

        // Act: the app is used, and the button goes to About
        await editor.button('Use the app (V)').filter({ visible: true }).first().click();
        await expect.poll(() => editor.tool()).toBe('use');
        await editor.app.getByRole('button', { name: 'Go', exact: true }).click();
        await expect(editor.app.getByText('About here', { exact: true })).toBeVisible();

        // Assert: back on the Select tool, nothing of the home screen is selected any more
        await editor.button('Select a part of the app (S)').filter({ visible: true }).first().click();
        await expect.poll(() => editor.tool()).toBe('select');
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toHaveCount(0);
        await expect(editor.editor.getByText('Press S, then click a part of the app to see its properties.')).toBeVisible();
    });

    test('three Undos take three changes back, the line saying each next one, and Redo and Ctrl+Shift+Z make them again', async ({ page }) => {
        // Arrange: a button given Go to a screen, then an Undo action, then its first action removed
        const go = `${await withAbout(page, { go: { component: 'button', _title: 'Go' } })}.children.go`;
        await selectPart(page, editor.app.getByRole('button', { name: 'Go', exact: true }));
        await choice('Add…').selectOption({ label: 'Go to a screen' });
        await goTo().selectOption({ label: 'Go to About' });
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'navigate', target: 'about' } });
        await choice('Add…').selectOption({ label: 'Undo' });
        const both = { press: [{ command: 'navigate', target: 'about' }, { command: 'undo' }] };
        await expect.poll(() => onOf(page, go)).toEqual(both);
        await panel().getByRole('button', { name: 'Remove action 1 of When pressed', exact: true }).click();
        await expect.poll(async () => JSON.stringify(await onOf(page, go))).not.toContain('navigate');
        const undo = panel().getByRole('button', { name: /^Undo:/ });
        const redo = panel().getByRole('button', { name: /^Redo:/ });
        await expect(undo).toHaveAccessibleName('Undo: Remove');
        await expect(redo).toBeHidden();

        // Act and Assert: the first Undo brings the action back, and Redo says it would remove it again
        await undo.click();
        await expect.poll(() => onOf(page, go)).toEqual(both);
        await expect(undo).toHaveAccessibleName('Undo: Undo');
        await expect(redo).toHaveAccessibleName('Redo: Remove');

        // Ctrl+Z, with the focus on a button and not in a text field, is the second
        await page.keyboard.press('ControlOrMeta+z');
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'navigate', target: 'about' } });
        await expect(undo).toHaveAccessibleName('Undo: Go to a screen');
        await expect(redo).toHaveAccessibleName('Redo: Undo');

        // The third leaves nothing to undo
        await undo.click();
        await expect.poll(() => onOf(page, go)).toBeUndefined();
        await expect(undo).toBeHidden();
        await expect(redo).toHaveAccessibleName('Redo: Go to a screen');

        // Act and Assert: Redo, then Ctrl+Shift+Z, make the first two again
        await redo.click();
        await expect.poll(() => onOf(page, go)).toEqual({ press: { command: 'navigate', target: 'about' } });
        await expect(undo).toHaveAccessibleName('Undo: Go to a screen');
        await expect(redo).toHaveAccessibleName('Redo: Undo');
        await page.keyboard.press('ControlOrMeta+Shift+z');
        await expect.poll(() => onOf(page, go)).toEqual(both);
        await expect(redo).toHaveAccessibleName('Redo: Remove');

        // A write Undo cannot take back (a property typed) empties both
        await panel().getByRole('textbox', { name: 'Title', exact: true }).fill('Away');
        await expect.poll(async () => (await settingsOf(page, go))['_title']).toBe('Away');
        await expect(undo).toBeHidden();
        await expect(redo).toBeHidden();
    });
});

test.describe("The inspector's Data section", () => {
    let editor: EditorPage;
    let dataset: string;

    test.beforeEach(async ({ context, page }, info) => {
        // Arrange: alice's app on a dataset of her own, bound as menu, opened in the editor
        await signIn(context, 'alice');
        await page.goto('/');
        dataset = uniqueName(info, 'menu');
        await seedDataset({ user: 'alice', email: 'alice-data-section@example.test', dataset, records: { tea: { name: 'Tea', origin: 'China' }, coffee: { name: 'Coffee', origin: 'Brazil' } } });
        const appId = await seedDataApp({ user: 'alice', app: uniqueName(info, 'menu-app'), dataset, key: 'tea', field: 'name', value: 'Green tea' });
        editor = new EditorPage(page);
        await editor.goto(appId);
        await editor.closeLibrary();
    });

    const panel = (): Locator => editor.editor.getByRole('tabpanel');
    const choice = (name: string): Locator => panel().getByRole('combobox', { name, exact: true });
    const toggle = (name: string): Locator => panel().getByRole('switch', { name, exact: true });

    /** Adds parts to the home screen as another writer, at the revision the app is at */
    async function addParts(page: Page, parts: Record<string, Record<string, unknown>>): Promise<void> {
        const revision = ((await (await page.request.get(`/edit/${editor.appId}/screens`)).json()) as { revision: number }).revision;
        const response = await page.request.post(`/edit/${editor.appId}/nodes`, {
            data: { operations: Object.entries(parts).map(([key, value]) => ({ op: 'add', path: '$.screens.home', key, value })), revision },
            headers: { Origin: new URL(page.url()).origin }
        });
        expect(response.status(), await response.text()).toBe(200);
    }
    /** A node's settings as the server holds them */
    async function settingsOf(page: Page, path: string): Promise<Record<string, unknown>> {
        return ((await (await page.request.get(`/edit/${editor.appId}/node?path=${encodeURIComponent(path)}`)).json()) as { settings: Record<string, unknown> }).settings;
    }
    /** Selects a part of the app by a locator inside it with the Select tool */
    async function selectIn(page: Page, part: Locator): Promise<void> {
        if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').filter({ visible: true }).first().click();
        await expect(part).toBeVisible();
        const box = await part.boundingBox();
        expect(box).not.toBeNull();
        if (box !== null) await page.mouse.click(box.x + 4, box.y + box.height / 2);
        await expect(page.locator('.inspect-layer .overlay .box.selected')).toBeVisible();
    }

    test("a table's columns are switched on and off by field and titled, each written to the app", async ({ page }) => {
        // Arrange: a table of the menu showing its names
        await addParts(page, { prices: { component: 'table', '<-items': `$.data.menu`, columns: { name: { _title: 'Name', field: 'name' } } } });
        await selectIn(page, editor.app.getByText('Name', { exact: true }));

        // Assert: Shows the dataset, a switch per field, on for the column shown
        await expect(choice('Shows').locator('option:checked')).toHaveText(dataset);
        await expect(toggle('name')).toBeChecked();
        await expect(toggle('origin')).not.toBeChecked();
        await expect(panel().getByRole('textbox', { name: 'Title of name', exact: true })).toHaveValue('Name');

        // Act: origin turned on
        await toggle('origin').click();

        // Assert: the column shows in the app, with a title made from its field
        await expect(editor.app.getByText('Origin', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('China', { exact: true })).toBeVisible();
        await expect(panel().getByRole('button', { name: 'Undo: Column origin', exact: true })).toBeVisible();

        // Act: retitled
        const title = panel().getByRole('textbox', { name: 'Title of origin', exact: true });
        await expect(title).toHaveValue('Origin');
        await title.fill('Grown in');

        // Assert
        await expect(editor.app.getByText('Grown in', { exact: true })).toBeVisible();

        // Act: name turned off
        await toggle('name').click();

        // Assert: its column is gone (the app's heading still shows Tea), and the other kept
        await expect(editor.app.getByText('Coffee', { exact: true })).toHaveCount(0);
        await expect(editor.app.getByText('Grown in', { exact: true })).toBeVisible();
    });

    test("a list's row made of parts is kept, and Edit the row selects it as the Row, which cannot be deleted", async ({ page }) => {
        // Arrange: a list of the menu whose row is a card the agent made
        await addParts(page, { shelf: { component: 'list', '<-items': '$.data.menu', row: { component: 'card', '<-_title': '$row.name' } } });

        // Act
        await selectIn(page, editor.app.getByText('Coffee', { exact: true }));

        // Assert: a click on a row selects the list; its row is not one text, so it is never replaced
        await expect(choice('Shows').locator('option:checked')).toHaveText(dataset);
        await expect(panel().getByText('A row made of parts', { exact: true })).toBeVisible();
        await expect(choice('Each row shows')).toHaveCount(0);

        // Act
        await panel().getByRole('button', { name: 'Edit the row', exact: true }).click();

        // Assert: the row template is the selection, named Row in the breadcrumb, and has no Delete
        const crumbs = panel().getByRole('navigation', { name: 'Breadcrumb' }).getByRole('listitem');
        await expect(crumbs.last()).toHaveText('Row');
        await expect(panel().getByRole('button', { name: 'Delete' })).toBeHidden();
        await expect(panel().getByRole('button', { name: 'Link Title to state', exact: true })).toHaveCount(0);
        await expect(panel().getByText('Title: This row › name', { exact: true })).toBeVisible();
    });

    test("a row and a column that show a field the dataset lacks are said; Edit the row selects the row, the column's switch turns it off, and Undo puts it back where it was", async ({ page }) => {
        // Arrange: a list whose one-text row shows a price, and a table with a price column, on a menu that has no price
        await addParts(page, {
            shelf: { component: 'list', '<-items': '$.data.menu', row: { component: 'text', '<-_text': '$row.price' } },
            prices: { component: 'table', '<-items': '$.data.menu', columns: { price: { _title: 'Price', field: 'price' }, name: { _title: 'Name', field: 'name' } } }
        });
        const prices = '$.screens.home.children.prices';

        // Act
        await selectIn(page, editor.app.getByText('Price', { exact: true }));

        // Assert: the column is said, with its switch on and no title field
        await expect(panel().getByText(`${dataset} has no field price`, { exact: true })).toBeVisible();
        await expect(toggle('price')).toBeChecked();
        await expect(panel().getByRole('textbox', { name: 'Title of price', exact: true })).toHaveCount(0);
        await expect(panel().getByRole('textbox', { name: 'Title of name', exact: true })).toHaveValue('Name');

        // Act: the price column turned off
        await toggle('price').click();

        // Assert
        await expect(editor.app.getByText('Price', { exact: true })).toHaveCount(0);
        await expect(panel().getByText(`${dataset} has no field price`, { exact: true })).toHaveCount(0);
        await expect.poll(async () => Object.keys((await settingsOf(page, prices))['columns'] as object)).toEqual(['name']);

        // Act: Undo
        await panel().getByRole('button', { name: 'Undo: Column price', exact: true }).click();

        // Assert: the column is first again, as it was
        await expect(editor.app.getByText('Price', { exact: true })).toBeVisible();
        await expect.poll(async () => Object.keys((await settingsOf(page, prices))['columns'] as object)).toEqual(['price', 'name']);

        // Act: the list selected (its rows show nothing, so by the list itself)
        await selectIn(page, editor.app.locator('ui-list'));

        // Assert: the one-text row is said, and Each row shows offers the fields the menu has
        await expect(panel().getByText(`This row shows fields ${dataset} does not have`, { exact: true })).toBeVisible();
        await expect(choice('Each row shows').locator('option:checked')).toHaveText('price');

        // Act
        await panel().getByRole('button', { name: 'Edit the row', exact: true }).click();

        // Assert
        await expect(panel().getByRole('navigation', { name: 'Breadcrumb' }).getByRole('listitem').last()).toHaveText('Row');
    });

    test("a column's title typed is written when another Data choice or another selection follows at once", async ({ page }) => {
        // Arrange
        await addParts(page, { prices: { component: 'table', '<-items': '$.data.menu', columns: { name: { _title: 'Name', field: 'name' } } } });
        await selectIn(page, editor.app.getByText('Name', { exact: true }));
        const title = panel().getByRole('textbox', { name: 'Title of name', exact: true });

        // Act: typed, then origin switched on before the title is written
        await title.fill('Drink');
        await toggle('origin').click();

        // Assert: both are written, and the title field keeps what was typed
        await expect(editor.app.getByText('China', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Drink', { exact: true })).toBeVisible();
        await expect(title).toHaveValue('Drink');

        // Act: typed, then the table selected again straight away
        await title.fill('Beverage');
        await selectIn(page, editor.app.getByText('China', { exact: true }));

        // Assert
        await expect(editor.app.getByText('Beverage', { exact: true })).toBeVisible();
        await expect(title).toHaveValue('Beverage');
    });

    test('on a phone Save a record is made from the sheet: its form fits, Save this saves, and the field empties once the record is saved', async ({ page }) => {
        test.skip((page.viewportSize()?.width ?? 1440) >= 760, 'The inspector as a sheet, below 760px');
        // Arrange: a field labelled Name beside Change it
        await addParts(page, { dish: { component: 'textField', _label: 'Name' } });
        await selectIn(page, editor.app.getByRole('button', { name: 'Change it', exact: true }));

        // Act: Add… › Save a record; the dataset and the Name field for name are chosen already
        await choice('Add…').selectOption({ label: 'Save a record' });
        await expect(choice('Into').locator('option:checked')).toHaveText(dataset);
        await expect(choice('name from').locator('option:checked')).toHaveText('textField · Name');
        await expect(choice('origin from').locator('option:checked')).toHaveText('Nothing');
        const apply = panel().getByRole('button', { name: 'Save this', exact: true });
        await apply.scrollIntoViewIfNeeded();
        await expect(apply).toBeInViewport({ ratio: 1 });
        await apply.click();

        // Assert: the press reads as the save
        await expect(panel().getByRole('button', { name: `Save a record into ${dataset}`, exact: true })).toBeVisible();

        // Act: the app used, a name typed and Change it pressed, once the live app has the save
        await expect
            .poll(() =>
                page.evaluate(() => {
                    const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { document: unknown; revision: number } | undefined } }).stateuiHost?.snapshot?.();
                    return shown !== undefined && document.body.dataset['revision'] === String(shown.revision) && JSON.stringify(shown.document).includes('save-data');
                })
            )
            .toBe(true);
        await editor.button('Use the app (V)').filter({ visible: true }).first().click();
        await expect.poll(() => editor.tool()).toBe('use');
        const name = editor.app.getByRole('textbox', { name: 'Name', exact: true });
        await name.fill('Mate');
        await editor.app.getByRole('button', { name: 'Change it', exact: true }).click();

        // Assert: the field is emptied by the rule that runs once the record is saved
        await expect(name).toHaveValue('');
    });

    test('a text shows a computed value: the count of a dataset, then an expression, each written as a rule, and Remove takes the rule away once confirmed', async ({ page }) => {
        // Arrange: a text of its own beside the menu
        await addParts(page, { tally: { component: 'text', _text: 'Tally' } });
        await selectIn(page, editor.app.getByText('Tally', { exact: true }));

        // Act: Link beside Text, From: Shows a computed value, Field: the count of the menu
        await panel().getByRole('button', { name: 'Link Text to state', exact: true }).click();
        await choice('From').selectOption({ label: 'Shows a computed value' });
        await expect(choice('Field').locator('option')).toHaveText(['…', `Count of ${dataset}`, 'An expression…']);
        await choice('Field').selectOption({ label: `Count of ${dataset}` });

        // Assert: the line says what the text shows; the part is named and a rule sets its text, which the app shows
        await expect(panel().getByText(`Text: Count of ${dataset}`, { exact: true })).toBeVisible();
        expect(await settingsOf(page, '$.screens.home.children.tally')).toEqual({ component: 'text', _text: 'Tally', '@id': 'tally' });
        const logic = (await (await page.request.get(`/edit/${editor.appId}/views/logic`)).json()) as { units: { group: string; name: string; value: unknown }[] };
        expect(logic.units.find((unit) => unit.name === 'tallyText')?.value).toEqual({ when: { path: '$.data.menu' }, do: [{ command: 'set', target: '#tally._text', value: '{{ string(size($.data.menu)) }}' }] });
        await expect(editor.app.getByText('2', { exact: true })).toBeVisible();

        // Act: Change, An expression…, typed and shown
        await panel().getByRole('button', { name: 'Change', exact: true }).click();
        await choice('Field').selectOption({ label: 'An expression…' });
        await expect(panel().getByRole('textbox', { name: 'Expression', exact: true })).toBeFocused();
        const expression = panel().getByRole('textbox', { name: 'Expression', exact: true });
        await expression.fill('{{ size($.data.menu) }}');
        await panel().getByRole('button', { name: 'Show this', exact: true }).click();

        // Assert: what is wrong is said in full under the field, which is marked invalid and has the focus
        await expect(panel().getByText('Type the expression without {{ and }}', { exact: true })).toBeVisible();
        await expect(expression).toHaveAttribute('aria-invalid', 'true');
        await expect(expression).toBeFocused();

        // Act and Assert: no state read, an unknown function, data the app lacks, a field its records lack, unbalanced brackets, and an operator with nothing after it
        const problems: [string, string][] = [
            ['size(3)', "An expression must read the app’s state, such as size($.data.menu), from one place: $.data, $.app, $.screens or $.route"],
            ['length($.data.menu)', 'There is no function named length: use one such as size, sum, min, max, round or string'],
            ['size($.data.menus)', 'The app has no data at $.data.menus: check its name in Statenet'],
            ["count($.data.menu, 'nmae', 'Green tea')", `The records of ${dataset} have no field nmae: check its name in Statenet`],
            ['size($.data.menu)) * (1', 'The brackets of this expression do not pair up: each ( needs its ) and each [ its ]'],
            ['size($.data.menu) *', 'This expression cannot be read: check its brackets and operators']
        ];
        for (const [typed, said] of problems) {
            await expression.fill(typed);
            await panel().getByRole('button', { name: 'Show this', exact: true }).click();
            await expect(panel().getByText(said, { exact: true })).toBeVisible();
        }
        expect(((await (await page.request.get(`/edit/${editor.appId}/views/logic`)).json()) as { units: { name: string; value: unknown }[] }).units.find((unit) => unit.name === 'tallyText')?.value).toEqual({ when: { path: '$.data.menu' }, do: [{ command: 'set', target: '#tally._text', value: '{{ string(size($.data.menu)) }}' }] });

        // Act
        await expression.fill('size($.data.menu) * 10');
        await panel().getByRole('button', { name: 'Show this', exact: true }).click();

        // Assert: the same rule rewritten, read back as the expression, and the app shows its value
        await expect(panel().getByText('Text: the expression size($.data.menu) * 10', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('20', { exact: true })).toBeVisible();

        // Act: Remove, once the confirm naming the rule is accepted
        let asked = '';
        page.once('dialog', (dialog) => {
            asked = dialog.message();
            void dialog.accept();
        });
        await panel().getByRole('button', { name: 'Remove', exact: true }).click();

        // Assert: the text's own field is back with the focus on its Link button, and the app has no rule of it
        await expect(panel().getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('Tally');
        await expect(panel().getByRole('button', { name: 'Link Text to state', exact: true })).toBeFocused();
        expect(asked).toBe('Delete the rule tallyText?');
        const after = (await (await page.request.get(`/edit/${editor.appId}/views/logic`)).json()) as { units: { name: string }[] };
        expect(after.units.map((unit) => unit.name)).not.toContain('tallyText');
        expect(await settingsOf(page, '$.screens.home.children.tally')).toEqual({ component: 'text', _text: 'Tally', '@id': 'tally' });
    });

    test("a text in a list's row is offered no computed value, which a rule could not name", async ({ page }) => {
        // Arrange: a list of the menu whose row is a text of its own
        await addParts(page, { shelf: { component: 'list', '<-items': '$.data.menu', row: { component: 'text', _text: 'Each' } } });
        await selectIn(page, editor.app.getByText('Each', { exact: true }).first());
        await panel().getByRole('button', { name: 'Edit the row', exact: true }).click();

        // Act
        await panel().getByRole('button', { name: 'Link Text to state', exact: true }).click();

        // Assert: the row's own groups only
        await expect(choice('From')).toBeVisible();
        await expect(choice('From').locator('option', { hasText: 'Shows a computed value' })).toHaveCount(0);
    });

    test('a part whose key is columns keeps its crumbs below it', async ({ page }) => {
        // Arrange: a list placed under the key columns
        await addParts(page, { columns: { component: 'list', '<-items': '$.data.menu', row: { component: 'card', '<-_title': '$row.name' } } });
        await selectIn(page, editor.app.getByText('Coffee', { exact: true }));

        // Act
        await panel().getByRole('button', { name: 'Edit the row', exact: true }).click();

        // Assert: the list's own crumb and the Row
        await expect(panel().getByRole('navigation', { name: 'Breadcrumb' }).getByRole('listitem')).toHaveText(['home screen', 'columns', 'Row']);
    });
});
