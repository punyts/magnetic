import type { Page } from '@playwright/test';
import { EditorPage, canvasPage, expect, seedLocaleApp, signIn, test, uniqueName } from './fixtures.js';

const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 1440) < 760;

/** Picks a view with the selector: a segmented control at a wide window, a menu below 760px */
async function pickView(editor: EditorPage, page: Page, name: 'Screens' | 'Locale'): Promise<void> {
    if (isPhone(page)) await editor.editor.getByRole('combobox', { name: 'View' }).selectOption({ label: name });
    else await editor.editor.getByRole('radio', { name }).click();
    await expect(page.locator('body')).toHaveAttribute('data-view', name.toLowerCase());
}

test.describe('The Locale view', () => {
    let editor: EditorPage;

    test.beforeEach(async ({ context, page }, info) => {
        // Arrange: alice's app with texts on its app node and two screens, two of them translated into German
        await signIn(context, 'alice');
        await page.goto('/');
        const appId = await seedLocaleApp({ user: 'alice', app: uniqueName(info, 'shop') });
        editor = new EditorPage(page);
        await editor.goto(appId);
        await editor.closeLibrary();
    });

    test('shows every language with how much of the app it translates, and every text with its translation, filtered by where and to the missing ones', async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        const translation = (part: string) => localePage.getByRole('textbox', { name: `${part} in German`, exact: true });

        // Act
        await pickView(editor, page, 'Locale');

        // Assert: the default language first, marked Default, then German with its count
        await expect(localePage.getByText('English · en')).toBeVisible();
        await expect(localePage.getByText('Default', { exact: true })).toBeVisible();
        await expect(localePage.getByText('German · de')).toBeVisible();
        await expect(localePage.getByText('2 of 5 translated')).toBeVisible();
        // Every text, German picked to translate into: where it is, the text and its translation, read only
        await expect(localePage.getByRole('combobox', { name: 'Translate into' })).toHaveValue('de');
        await expect(localePage.getByText('Home · title')).toBeVisible();
        await expect(translation('title')).toHaveValue('Bestellungen');
        await expect(translation('title')).not.toBeEditable();
        await expect(translation('root')).toHaveValue('Laden');
        await expect(translation('add')).toHaveValue('');
        await expect(localePage.getByText('Cart · heading')).toBeVisible();
        await expect(localePage.getByText('1 linked texts follow their data and are not translated here')).toBeVisible();
        await expect(localePage.getByText('translations name texts that are gone')).toBeHidden();

        // Act: only the missing ones
        await localePage.getByRole('checkbox', { name: 'Only missing' }).click();

        // Assert
        await expect(translation('title')).toHaveCount(0);
        await expect(translation('root')).toHaveCount(0);
        await expect(translation('add')).toBeVisible();
        await expect(translation('customer')).toBeVisible();

        // Act: only the screen cart
        await localePage.getByRole('combobox', { name: 'Where' }).selectOption({ label: 'Cart' });

        // Assert
        await expect(translation('heading')).toBeVisible();
        await expect(translation('add')).toHaveCount(0);

        // Assert: on a phone the choices are stacked, each as wide as the page; at a wide window they share a line
        const into = await localePage.getByRole('combobox', { name: 'Translate into' }).boundingBox();
        const where = await localePage.getByRole('combobox', { name: 'Where' }).boundingBox();
        expect(into && where).toBeTruthy();
        if (isPhone(page)) {
            expect(where!.y).toBeGreaterThan(into!.y + into!.height - 1);
            expect(Math.abs(where!.width - into!.width)).toBeLessThan(2);
        } else expect(Math.abs(where!.y - into!.y)).toBeLessThan(2);
    });

    test('says why no text shows: every text of the screen is translated', async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByRole('textbox', { name: 'title in German', exact: true })).toHaveValue('Bestellungen');

        // Act: the app node holds one text, translated; only the missing ones of it
        await localePage.getByRole('combobox', { name: 'Where' }).selectOption({ label: 'Every screen (the app)' });
        await localePage.getByRole('checkbox', { name: 'Only missing' }).click();

        // Assert
        await expect(localePage.getByText('Every text is translated')).toBeVisible();
        await expect(localePage.getByRole('textbox', { name: 'root in German', exact: true })).toHaveCount(0);
    });
});
