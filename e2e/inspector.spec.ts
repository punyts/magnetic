import type { Locator, Page } from '@playwright/test';
import { EditorPage, expect, signIn, test, uniqueName } from './fixtures.js';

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
});
