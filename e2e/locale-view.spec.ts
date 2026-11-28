import type { Page } from '@playwright/test';
import { EditorPage, canvasPage, expect, seedLocaleApp, signIn, test, uniqueName } from './fixtures.js';

const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 1440) < 760;

/** The note on the seeded screen cart (e2e/server.mjs): a text longer than a line */
const NOTE = 'Orders placed before noon leave the warehouse the same day. Orders placed later leave the next working day, and every order can be changed or cancelled until it leaves. A changed order keeps its place in the queue, a cancelled one is refunded within three working days, and the customer is told by mail at each step of the way.';

/** Picks a view with the selector: a segmented control at a wide window, a menu below 760px */
async function pickView(editor: EditorPage, page: Page, name: 'Screens' | 'Locale'): Promise<void> {
    if (isPhone(page)) await editor.editor.getByRole('combobox', { name: 'View' }).selectOption({ label: name });
    else await editor.editor.getByRole('radio', { name }).click();
    await expect(page.locator('body')).toHaveAttribute('data-view', name.toLowerCase());
}

test.describe('The Locale view', () => {
    let editor: EditorPage;

    test.beforeEach(async ({ context, page }, info) => {
        // Arrange: alice's app with texts on its app node and two screens, two of them translated into German and one into French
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
        await expect(localePage.getByText('2 of 6 translated')).toBeVisible();
        await expect(localePage.getByText('French · fr')).toBeVisible();
        await expect(localePage.getByText('1 of 6 translated')).toBeVisible();
        // Every text, German picked to translate into: where it is, the text and its translation, read only
        await expect(localePage.getByRole('combobox', { name: 'Translate into' })).toHaveValue('de');
        await expect(localePage.getByText('Home · title')).toBeVisible();
        await expect(translation('title')).toHaveValue('Bestellungen');
        await expect(translation('title')).not.toBeEditable();
        await expect(translation('root')).toHaveValue('Laden');
        await expect(translation('add')).toHaveValue('');
        await expect(localePage.getByText('Cart · heading')).toBeVisible();
        await expect(localePage.getByText('Linked texts follow their data and are not translated here: 1')).toBeVisible();
        await expect(localePage.getByText('Translations of texts that are gone')).toBeHidden();
        // A text longer than a line shows whole, on several lines, with its translation below it
        const note = localePage.getByText(NOTE, { exact: true });
        await expect(note).toBeVisible();
        const noteBox = await note.boundingBox();
        const lineBox = await localePage.getByText('Orders', { exact: true }).boundingBox();
        const fieldBox = await translation('note').boundingBox();
        expect(noteBox && lineBox && fieldBox).toBeTruthy();
        expect(noteBox!.height).toBeGreaterThan(lineBox!.height * 1.5);
        expect(fieldBox!.y).toBeGreaterThanOrEqual(noteBox!.y + noteBox!.height - 1);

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

    test('says why no text shows: every text of the app node itself is translated', async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByRole('textbox', { name: 'title in German', exact: true })).toHaveValue('Bestellungen');

        // Act: the app node holds one text, translated; only the missing ones of it
        await localePage.getByRole('combobox', { name: 'Where' }).selectOption({ label: 'The app itself' });
        await localePage.getByRole('checkbox', { name: 'Only missing' }).click();

        // Assert: said of that place, not of the whole app, whose screens still miss German texts
        await expect(localePage.getByText('Every text here is translated')).toBeVisible();
        await expect(localePage.getByRole('textbox', { name: 'root in German', exact: true })).toHaveCount(0);
    });

    test("picks the language to translate into with a language's Translate and with Translate into", async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        const into = localePage.getByRole('combobox', { name: 'Translate into' });
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByRole('textbox', { name: 'title in German', exact: true })).toHaveValue('Bestellungen');

        // Act: French's Translate
        await localePage.getByRole('button', { name: 'Translate into French', exact: true }).click();

        // Assert: every row in French, with the French translations
        await expect(into).toHaveValue('fr');
        await expect(localePage.getByRole('textbox', { name: 'heading in French', exact: true })).toHaveValue('Panier');
        await expect(localePage.getByRole('textbox', { name: 'title in French', exact: true })).toHaveValue('');
        await expect(localePage.getByRole('textbox', { name: 'title in German', exact: true })).toHaveCount(0);

        // Act: German again, through Translate into
        await into.selectOption({ label: 'German' });

        // Assert
        await expect(into).toHaveValue('de');
        await expect(localePage.getByRole('textbox', { name: 'title in German', exact: true })).toHaveValue('Bestellungen');
        await expect(localePage.getByRole('textbox', { name: 'heading in French', exact: true })).toHaveCount(0);
    });
});
