import type { Locator, Page } from '@playwright/test';
import { BOARD, EditorPage, expect, signIn, test, uniqueName } from './fixtures.js';

/** The live app's frame on the board, a group named by its screen's title */
const liveFrame = (page: Page, title: string): Locator => page.locator(BOARD).getByRole('group', { name: title, exact: true });
/** The Screens panel: the innermost element of the editor that holds both its close button and its hint */
const panel = (editor: EditorPage): Locator => editor.editor.locator('*')
    .filter({ has: editor.page.getByRole('button', { name: 'Close the screens', exact: true }) })
    .filter({ has: editor.page.getByText('Press a screen, here or on the canvas, to work on it.') })
    .last();

/** Adds a screen through the editor's own route, as the Screens panel does */
async function addScreen(page: Page, appId: string, name: string): Promise<void> {
    const { revision } = (await (await page.request.get(`/edit/${appId}/screens`)).json()) as { revision: number };
    const answer = await page.request.post(`/edit/${appId}/screens`, { headers: { Origin: new URL(page.url()).origin }, data: { action: 'add', name, revision } });
    expect(answer.ok()).toBe(true);
}

test.describe('The address', () => {
    let editor: EditorPage;
    let appId: string;

    test.beforeEach(async ({ context, home, page }, info) => {
        test.skip((page.viewportSize()?.width ?? 1440) < 760, 'The board of screens is a wide-window view');
        await signIn(context, 'alice');
        await home.goto();
        editor = await home.makeApp(uniqueName(info, 'address'));
        appId = editor.appId;
        await addScreen(page, appId, 'about');
    });

    test('should open on the screen the address names, and go back to the screen before one chosen', async ({ page }) => {
        // Arrange
        await page.goto(`/edit/${appId}/screens/about`);
        await editor.ready();
        await expect(liveFrame(page, 'About')).toBeVisible();

        // Act: the panel opens (an entry), Home is chosen (another), then Back twice
        await editor.button('Screens (P)').click();
        await panel(editor).getByText('Home', { exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/home\\?open=screens$`));
        await page.goBack();
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/about\\?open=screens$`));
        await page.goBack();

        // Assert
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/about$`));
        await expect(liveFrame(page, 'About')).toBeVisible();
    });

    test('should stay on the screen a button or a link of the app leads to when it is pressed in the editor, and go back to the one before', async ({ page }) => {
        // Arrange: a button and a link on the home screen that lead to About, and a text there
        const { revision } = (await (await page.request.get(`/edit/${appId}/screens`)).json()) as { revision: number };
        const write = async (at: number, operations: unknown[]): Promise<void> => {
            const answer = await page.request.post(`/edit/${appId}/nodes`, { headers: { Origin: new URL(page.url()).origin }, data: { operations, revision: at } });
            expect(answer.status(), await answer.text()).toBe(200);
        };
        await write(revision, [{ op: 'add', path: '$.screens.about.children.body', key: 'words', value: { component: 'text', _text: 'About here' } }]);
        await write(revision + 1, [
            { op: 'add', path: '$.screens.home.children.body', key: 'go', value: { component: 'button', _title: 'Go', on: { press: { command: 'navigate', target: 'about' } } } },
            { op: 'add', path: '$.screens.home.children.body', key: 'more', value: { component: 'link', _text: 'More', screen: 'about' } }
        ]);
        // The blank app's hint lies over the middle of the canvas, where the other screen's card is pressed later
        await editor.button('Close this hint').click();
        const go = editor.app.getByRole('button', { name: 'Go', exact: true });
        await expect(go).toBeVisible();
        await expect(editor.app.getByText('About here', { exact: true })).toHaveCount(0);

        // Act: the app is used, and its button pressed
        await go.click();

        // Assert: the live app is on About and stays there; the press is not taken as one on the card it left
        await expect(liveFrame(page, 'About')).toBeVisible();
        await expect(editor.app.getByText('About here', { exact: true })).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/about$`));
        // Once the click has been handled and the live app has rendered the document it holds (two frames on, at its
        // revision), it is still on About: a press taken by the card it left would have chosen Home by then
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        new Promise<boolean>((resolve) => {
                            requestAnimationFrame(() =>
                                requestAnimationFrame(() => {
                                    const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { revision: number } | undefined } }).stateuiHost?.snapshot?.();
                                    resolve(shown !== undefined && document.body.dataset['revision'] === String(shown.revision));
                                })
                            );
                        })
                )
            )
            .toBe(true);
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/about$`));
        await expect(liveFrame(page, 'About')).toBeVisible();

        // Back is the home screen; the link leads to About as the button did; and a press on a card still chooses it
        await page.goBack();
        await expect(liveFrame(page, 'Home')).toBeVisible();
        await editor.app.getByText('More', { exact: true }).click();
        await expect(editor.app.getByText('About here', { exact: true })).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/about$`));
        await page.locator(`${BOARD} ui-embedded-app:not([live])`).first().click();
        await expect(go).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/home$`));
    });

    test('should name an open sheet in the address, close it on Back and open it from a link', async ({ page }) => {
        // Arrange
        const sheet = editor.editor.getByText('Share this app', { exact: true });

        // Act
        await editor.button('Share').click();
        await expect(page).toHaveURL(/\?open=share$/);
        await page.goBack();

        // Assert
        await expect(sheet).toBeHidden();
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}$`));
        await page.goto(`/edit/${appId}?open=share`);
        await editor.ready();
        await expect(sheet).toBeVisible();
    });

    test('should zoom into the running app on the screen worked on, with nothing over it, and out again to the editor on that screen, each an entry Back undoes', async ({ page }) => {
        // Arrange: each zoom is a page load, and Playwright's Chromium (149) never shows a page reached by a cross-document
        // view transition (Chrome 158 does), so this test asks for reduced motion, which loads the pages without one
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(`/edit/${appId}/screens/about`);
        await editor.ready();
        await expect(liveFrame(page, 'About')).toBeVisible();

        // Act
        await page.keyboard.press('Control+Shift+Equal');
        await expect(page).toHaveURL(new RegExp(`/apps/${appId}/screens/about$`));
        // The running app is all there is: no bar over it, its frame at the top of the window
        await expect(page.getByRole('navigation', { name: 'Where you are' })).toHaveCount(0);
        expect(await page.evaluate(() => document.getElementById('alone')?.getBoundingClientRect().top)).toBe(0);
        await page.keyboard.press('Control+Shift+Minus');
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/about$`));
        await page.goBack();

        // Assert
        await expect(page).toHaveURL(new RegExp(`/apps/${appId}/screens/about$`));
        await expect(page.locator('body')).not.toHaveClass(/(^| )editing( |$)/);
        await page.goBack();
        await expect(page).toHaveURL(new RegExp(`/edit/${appId}/screens/about$`));
        await expect(liveFrame(page, 'About')).toBeVisible();
    });

    test('should zoom out of the editor to the board of its workspace\'s apps', async ({ page }) => {
        // Arrange
        await page.goto(`/edit/${appId}`);
        await editor.ready();

        // Act
        await page.locator(BOARD).click({ position: { x: 5, y: 5 } });
        await page.keyboard.press('Control+Shift+Minus');

        // Assert
        await expect(page).toHaveURL(new RegExp(`/orgs/me\\?app=${appId}$`));
    });
});
