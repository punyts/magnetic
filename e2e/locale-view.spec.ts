import type { Locator, Page } from '@playwright/test';
import { EditorPage, canvasPage, expect, seedLocaleApp, seedLocalePlain, seedLocaleStale, seedLocaleToast, signIn, test, uniqueName } from './fixtures.js';

const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 1440) < 760;

/**
 * The translation field of one text in the Locale view's list, found by the text it translates: the texts of one part
 * share the field's name (a text field's label and its default texts, or `root` for the app node's title and each
 * screen's panel's Toggle section)
 */
const translationOf = (localePage: Locator, part: string, language: string, base: string): Locator =>
    localePage.getByRole('gridcell').filter({ has: localePage.page().getByText(base, { exact: true }) }).getByRole('textbox', { name: `${part} in ${language}`, exact: true });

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
    let appId: string;
    let appName: string;

    test.beforeEach(async ({ context, page }, info) => {
        // Arrange: alice's app with texts on its app node and two screens, two of them translated into German and one into French
        await signIn(context, 'alice');
        await page.goto('/');
        appName = uniqueName(info, 'shop');
        appId = await seedLocaleApp({ user: 'alice', app: appName });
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
        await expect(localePage.getByText('16 of 20 translated')).toBeVisible();
        await expect(localePage.getByText('French · fr')).toBeVisible();
        await expect(localePage.getByText('15 of 20 translated')).toBeVisible();
        // Every text, German picked to translate into: where it is, the text and its translation
        await expect(localePage.getByRole('combobox', { name: 'Translate into' })).toHaveValue('de');
        await expect(localePage.getByText('Home · title')).toBeVisible();
        await expect(translation('title')).toHaveValue('Bestellungen');
        await expect(translation('title')).toBeEditable();
        await expect(translationOf(localePage, 'root', 'German', 'Shop')).toHaveValue('Laden');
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

    test('translates a text in the list, saved once it is left, and keeps it after a reload', async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        const add = localePage.getByRole('textbox', { name: 'add in German', exact: true });
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('16 of 20 translated')).toBeVisible();
        const sent: number[] = [];
        page.on('request', (request) => { if (request.url().endsWith('/views/locale') && request.method() === 'POST') sent.push(Date.now()); });

        // Act: typed, then left
        await add.fill('Bestellung hinzufügen');
        const left = Date.now();
        await add.press('Tab');

        // Assert: saved, so German counts one more; read again, it is the app's
        await expect(localePage.getByText('17 of 20 translated')).toBeVisible();
        // Sent as the field was left, not after the 600ms pause in typing
        expect(sent.length).toBeGreaterThan(0);
        expect(sent[0]! - left).toBeLessThan(400);
        await editor.goto(appId);
        await pickView(editor, page, 'Locale');
        await expect(canvasPage(page, 'Locale').getByRole('textbox', { name: 'add in German', exact: true })).toHaveValue('Bestellung hinzufügen');

        // Act: cleared, the translation is removed
        const again = canvasPage(page, 'Locale').getByRole('textbox', { name: 'add in German', exact: true });
        await again.fill('');
        await again.press('Tab');

        // Assert
        await expect(canvasPage(page, 'Locale').getByText('16 of 20 translated')).toBeVisible();
    });

    test('adds a language from the list and one by another code, each saved with its first translation, and refuses a code of another shape', async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('German · de')).toBeVisible();

        // Act: Italian from the list
        await localePage.getByRole('combobox', { name: 'Add a language' }).selectOption({ label: 'Italian' });
        await localePage.getByRole('button', { name: 'Add', exact: true }).click();

        // Assert: held by the page, picked to translate into, and gone from the choices to add
        await expect(localePage.getByText('Italian · it')).toBeVisible();
        await expect(localePage.getByText('Saved with its first translation')).toBeVisible();
        await expect(localePage.getByRole('combobox', { name: 'Translate into' })).toHaveValue('it');
        await expect(localePage.getByRole('combobox', { name: 'Add a language' }).locator('option', { hasText: 'Italian' })).toHaveCount(0);

        // Act: its first translation
        const title = localePage.getByRole('textbox', { name: 'title in Italian', exact: true });
        await title.fill('Ordini');
        await title.press('Tab');

        // Assert: Italian is the app's now, and Show the app in offers it without the view being drawn again
        await expect(localePage.getByText('1 of 20 translated')).toBeVisible();
        await expect(localePage.getByText('15 of 20 translated')).toBeVisible();
        await expect(localePage.getByText('Saved with its first translation')).toHaveCount(0);
        await expect(localePage.getByRole('combobox', { name: 'Show the app in' }).locator('option', { hasText: /^Italian$/ })).toHaveCount(1);

        // Act: another code, first one that is not a language code
        await localePage.getByRole('combobox', { name: 'Add a language' }).selectOption({ label: 'Another code' });
        const other = localePage.getByRole('textbox', { name: 'Another code' });
        await other.fill('Portuguese');
        await localePage.getByRole('button', { name: 'Add', exact: true }).click();

        // Assert
        await expect(localePage.getByText('A language code has 2 or 3 letters, then parts such as -BR')).toBeVisible();

        // Act: a code
        await other.fill('pt-BR');
        await localePage.getByRole('button', { name: 'Add', exact: true }).click();

        // Assert: held until its first translation; Remove takes a held language away without asking
        await expect(localePage.getByText(/ · pt-BR$/)).toBeVisible();
        await expect(localePage.getByRole('combobox', { name: 'Translate into' })).toHaveValue('pt-BR');
        await localePage.getByRole('button', { name: /^Remove .*Portuguese/ }).click();
        await expect(localePage.getByText(/ · pt-BR$/)).toHaveCount(0);
        await expect(localePage.getByText('Italian · it')).toBeVisible();

        // Act: the language saved in this page shown on the board, with no reload of the page
        await localePage.getByRole('combobox', { name: 'Show the app in' }).selectOption({ label: 'Italian' });
        await localePage.getByRole('button', { name: 'Show on the board', exact: true }).click();

        // Assert
        await expect(editor.app.getByText('Ordini', { exact: true })).toBeVisible();
        await expect(editor.editor.getByText('Shown in Italian', { exact: true })).toBeVisible();
    });

    test('removes a language with translations on two screens and the app node after the confirm', async ({ page }) => {
        // Arrange: German typed on the screen cart too and Remove pressed right after, so the translation, saved as its
        // field is left, puts German on two screens and the app node before the confirm counts it
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('16 of 20 translated')).toBeVisible();
        const heading = localePage.getByRole('textbox', { name: 'heading in German', exact: true });
        await heading.fill('Warenkorb');
        let asked = '';
        page.once('dialog', (dialog) => {
            asked = dialog.message();
            void dialog.accept();
        });

        // Act
        await localePage.getByRole('button', { name: 'Remove German', exact: true }).click();

        // Assert: asked with its name and count, then gone from the app's languages, also when read again
        await expect(localePage.getByText('German · de')).toHaveCount(0);
        expect(asked).toBe('Remove German and its 3 translations?');
        await expect(localePage.getByRole('combobox', { name: 'Translate into' })).toHaveValue('fr');
        await editor.goto(appId);
        await pickView(editor, page, 'Locale');
        await expect(canvasPage(page, 'Locale').getByText('French · fr')).toBeVisible();
        await expect(canvasPage(page, 'Locale').getByText('German · de')).toHaveCount(0);
    });

    test('drops a translation still waiting for its pause in the language removed, so it does not add the language back', async ({ page }) => {
        // Arrange: German typed and not left; Remove German pressed without the field losing focus
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('16 of 20 translated')).toBeVisible();
        const heading = localePage.getByRole('textbox', { name: 'heading in German', exact: true });
        await heading.fill('Warenkorb');
        let asked = '';
        page.once('dialog', (dialog) => {
            asked = dialog.message();
            void dialog.accept();
        });

        // Act
        await localePage.getByRole('button', { name: 'Remove German', exact: true }).dispatchEvent('click');
        await expect(localePage.getByText('German · de')).toHaveCount(0);
        // A French translation saved after it: the page's writes go one at a time, so any German one would have gone first
        await expect(localePage.getByRole('combobox', { name: 'Translate into' })).toHaveValue('fr');
        const title = localePage.getByRole('textbox', { name: 'title in French', exact: true });
        const saved = page.waitForResponse((response) => response.url().endsWith('/views/locale') && response.request().method() === 'POST');
        await title.fill('Commandes');
        await title.press('Tab');
        expect((await saved).status()).toBe(200);
        await editor.goto(appId);
        await pickView(editor, page, 'Locale');

        // Assert: asked with the translations the app held, and German is gone for good
        expect(asked).toBe('Remove German and its 2 translations?');
        await expect(canvasPage(page, 'Locale').getByText('French · fr')).toBeVisible();
        await expect(canvasPage(page, 'Locale').getByText('German · de')).toHaveCount(0);
    });

    test('keeps a translation typed when the rows are drawn in another language before its pause', async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        const into = localePage.getByRole('combobox', { name: 'Translate into' });
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('16 of 20 translated')).toBeVisible();
        const add = localePage.getByRole('textbox', { name: 'add in German', exact: true });
        await add.fill('Bestellung hinzufügen');

        // Act: French's Translate, the field not left, then German again
        await localePage.getByRole('button', { name: 'Translate into French', exact: true }).dispatchEvent('click');
        await expect(into).toHaveValue('fr');
        await into.selectOption({ label: 'German' });

        // Assert: saved and shown, also when read again
        await expect(localePage.getByText('17 of 20 translated')).toBeVisible();
        await expect(localePage.getByRole('textbox', { name: 'add in German', exact: true })).toHaveValue('Bestellung hinzufügen');
        await editor.goto(appId);
        await pickView(editor, page, 'Locale');
        await expect(canvasPage(page, 'Locale').getByRole('textbox', { name: 'add in German', exact: true })).toHaveValue('Bestellung hinzufügen');
    });

    test('sends a translation refused for a conflict once more at the revision read again', async ({ page }) => {
        // Arrange: the first translation write answers a conflict, as when the agent wrote the app first
        let refused = 0;
        const route = (url: URL): boolean => url.pathname.endsWith('/views/locale');
        await page.route(route, async (handled) => {
            if (handled.request().method() === 'POST' && refused === 0) {
                refused++;
                await handled.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: 'The app changed since it was read.' }) });
                return;
            }
            await handled.continue();
        });
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('16 of 20 translated')).toBeVisible();
        const add = localePage.getByRole('textbox', { name: 'add in German', exact: true });

        // Act
        await add.fill('Bestellung hinzufügen');
        await add.press('Tab');

        // Assert: refused once, then saved
        await expect(localePage.getByText('17 of 20 translated')).toBeVisible();
        await expect(add).toHaveValue('Bestellung hinzufügen');
        expect(refused).toBe(1);
        await page.unroute(route);
        await editor.goto(appId);
        await pickView(editor, page, 'Locale');
        await expect(canvasPage(page, 'Locale').getByRole('textbox', { name: 'add in German', exact: true })).toHaveValue('Bestellung hinzufügen');
    });

    test("stacks a language's buttons and Add a language on a phone, each a 44px touch target, and lines them up at a wide window", async ({ page }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('French · fr')).toBeVisible();

        // Act
        const name = await localePage.getByText('French · fr').boundingBox();
        const translate = await localePage.getByRole('button', { name: 'Translate into French', exact: true }).boundingBox();
        const remove = await localePage.getByRole('button', { name: 'Remove French', exact: true }).boundingBox();
        const choice = await localePage.getByRole('combobox', { name: 'Add a language' }).boundingBox();
        const add = await localePage.getByRole('button', { name: 'Add', exact: true }).boundingBox();

        // Assert
        expect(name && translate && remove && choice && add).toBeTruthy();
        if (isPhone(page)) {
            // A line each, starting at one edge, none cut off by its row: the next control starts below Remove
            expect(translate!.y).toBeGreaterThanOrEqual(name!.y + name!.height - 1);
            expect(remove!.y).toBeGreaterThanOrEqual(translate!.y + translate!.height - 1);
            expect(Math.abs(remove!.x - translate!.x)).toBeLessThan(2);
            expect(choice!.y).toBeGreaterThanOrEqual(remove!.y + remove!.height - 1);
            expect(add!.y).toBeGreaterThanOrEqual(choice!.y + choice!.height - 1);
            for (const box of [translate!, remove!, add!]) expect(box.height).toBeGreaterThanOrEqual(44);
        } else {
            expect(Math.abs(remove!.y - translate!.y)).toBeLessThan(2);
            expect(remove!.x).toBeGreaterThan(translate!.x + translate!.width - 1);
            expect(Math.abs(add!.y + add!.height - (choice!.y + choice!.height))).toBeLessThan(2);
        }
    });

    test('saves a translation after the agent removed a translated part of the app node', async ({ page }) => {
        // Arrange: the agent made a toast message on the app node, translated it and removed it
        await seedLocaleToast({ user: 'alice', app: appName });
        await editor.goto(appId);
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('21 of 25 translated')).toBeVisible();

        // Act
        const add = localePage.getByRole('textbox', { name: 'add in German', exact: true });
        await add.fill('Bestellung hinzufügen');
        await add.press('Tab');

        // Assert
        await expect(localePage.getByText('22 of 25 translated')).toBeVisible();
    });

    test('shows the translations whose texts are gone, removes them, and then saves a translation in that tree', async ({ page }) => {
        // Arrange: three translations of texts that are gone, two German on the app node and one French on the screen cart
        await seedLocaleStale({ user: 'alice', app: appName });
        // The runtime refuses a document with a stale overlay path, so the board does not show the app until they go
        await page.goto('/edit/' + appId);
        await expect(editor.request).toBeVisible();
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('Translations of texts that are gone: 3')).toBeVisible();

        // Act
        await localePage.getByRole('button', { name: 'Remove them', exact: true }).click();

        // Assert: gone from the view, and the board shows the app again
        await expect(localePage.getByText('Translations of texts that are gone')).toBeHidden();
        await pickView(editor, page, 'Screens');
        await expect(page.locator('body')).not.toHaveAttribute('data-status', 'loading');
        await expect(editor.app.getByRole('button', { name: 'Add order', exact: true })).toBeVisible();
        await pickView(editor, page, 'Locale');

        // Act: a translation of the app node's title, in the tree that held German ones
        const root = translationOf(localePage, 'root', 'German', 'Shop');
        const saved = page.waitForResponse((response) => response.url().endsWith('/views/locale') && response.request().method() === 'POST');
        await root.fill('Geschäft');
        await root.press('Tab');
        expect((await saved).status()).toBe(200);
        await editor.goto(appId);
        await pickView(editor, page, 'Locale');

        // Assert
        await expect(translationOf(canvasPage(page, 'Locale'), 'root', 'German', 'Shop')).toHaveValue('Geschäft');
        await expect(canvasPage(page, 'Locale').getByText('Translations of texts that are gone')).toBeHidden();
    });

    test('says in words, with the path, that translations whose texts are gone keep a language from being made the default', async ({ page }) => {
        // Arrange
        await seedLocaleStale({ user: 'alice', app: appName });
        await page.goto('/edit/' + appId);
        await expect(editor.request).toBeVisible();
        const localePage = canvasPage(page, 'Locale');
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('Translations of texts that are gone: 3')).toBeVisible();
        const writtenIn = localePage.getByRole('combobox', { name: 'The app’s texts are written in' });
        const refused = page.waitForResponse((response) => response.url().endsWith('/views/locale') && response.request().method() === 'POST');

        // Act
        await writtenIn.selectOption({ label: 'Spanish' });
        await localePage.getByRole('button', { name: 'Make it the default language', exact: true }).click();

        // Assert: refused for a path that is gone, said in the person's words with the path, and the choice shows English again
        expect((await refused).status()).toBe(400);
        await expect(localePage.getByText(/^A translation names a text that is gone: \$\./)).toBeVisible();
        await expect(writtenIn).toHaveValue('en');
        await expect(localePage.getByText('English · en')).toBeVisible();
    });

    test('shows the app in another language on the board, with the line in the chat bar and the way back, and opens the run page in it', async ({ page, context }) => {
        // Arrange
        const localePage = canvasPage(page, 'Locale');
        const showIn = localePage.getByRole('combobox', { name: 'Show the app in' });
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('16 of 20 translated')).toBeVisible();

        // Assert: the default, the app's languages, and a library language the app lacks as built-in texts only
        await expect(showIn).toHaveValue('en');
        await expect(showIn.locator('option')).toHaveText(['English', 'German', 'French', 'Spanish (built-in texts only)']);

        // Act
        await showIn.selectOption({ label: 'German' });
        await localePage.getByRole('button', { name: 'Show on the board', exact: true }).click();

        // Assert: the Screens view, the app's heading in German, and the line in the chat bar, inside the window
        await expect(page.locator('body')).toHaveAttribute('data-view', 'screens');
        await expect(editor.app.getByText('Bestellungen', { exact: true })).toBeVisible();
        const line = editor.editor.getByText('Shown in German', { exact: true });
        const back = editor.editor.getByRole('button', { name: 'Back to English', exact: true });
        await expect(line).toBeVisible();
        const lineBox = await line.boundingBox();
        const backBox = await back.boundingBox();
        const width = page.viewportSize()?.width ?? 1440;
        expect(lineBox && backBox).toBeTruthy();
        expect(backBox!.x + backBox!.width).toBeLessThanOrEqual(width);
        if (isPhone(page)) expect(backBox!.height).toBeGreaterThanOrEqual(44);
        if (!isPhone(page)) {
            // At a narrow desktop window, with the library and the inspector open, nothing lies over the line
            await page.setViewportSize({ width: 1024, height: 768 });
            await editor.openLibrary();
            await page.evaluate('window.magneticShell.showInspector(true)');
            await expect(editor.button('Close the inspector')).toBeVisible();
            await line.hover({ trial: true });
            await back.click({ trial: true });
            await page.evaluate('window.magneticShell.showInspector(false)');
            await editor.closeLibrary();
            await page.setViewportSize({ width: 1440, height: 900 });
        }

        // Act and Assert: the line goes with the Screens view and comes back with it
        await pickView(editor, page, 'Locale');
        await expect(line).toBeHidden();
        await pickView(editor, page, 'Screens');
        await expect(line).toBeVisible();

        // Act: a translation saved while the board shows German, so the live app loads the new revision
        await pickView(editor, page, 'Locale');
        const add = localePage.getByRole('textbox', { name: 'add in German', exact: true });
        await add.fill('Bestellung hinzufügen');
        await add.press('Tab');
        await expect(localePage.getByText('17 of 20 translated')).toBeVisible();
        await pickView(editor, page, 'Screens');

        // Assert: the board still in German, with the new translation, under the same line
        await expect(editor.app.getByRole('button', { name: 'Bestellung hinzufügen', exact: true })).toBeVisible();
        await expect(editor.app.getByText('Bestellungen', { exact: true })).toBeVisible();
        await expect(line).toBeVisible();

        // Act: Back to English
        await back.click();

        // Assert: the heading in English, and the line gone
        await expect(editor.app.getByText('Orders', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Bestellungen', { exact: true })).toHaveCount(0);
        await expect(line).toBeHidden();

        // Act: Open the run page in German pressed straight after typing a translation, whose save is held back
        await pickView(editor, page, 'Locale');
        await expect(showIn).toHaveValue('de');
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => { release = resolve; });
        await page.route('**/views/locale', async (route) => {
            if (route.request().method() === 'POST') await held;
            await route.continue();
        });
        await translationOf(localePage, 'customer', 'German', 'Customer').fill('Kunde');
        const opened = context.waitForEvent('page');
        await localePage.getByRole('button', { name: 'Open the run page', exact: true }).click();

        // Assert: the tab opens within the press, before the save answers, and goes to the run page once it has
        const run = await opened;
        try {
            release();
            await run.waitForURL((url) => url.pathname === '/apps/' + appId && url.search === '?locale=de');
            await expect(run.locator('#alone').getByText('Bestellungen', { exact: true })).toBeVisible();
        } finally {
            await run.close();
            await page.unroute('**/views/locale');
        }

        // Act: a library language shown on the board, then made the app's default
        await showIn.selectOption({ label: 'Spanish (built-in texts only)' });
        await localePage.getByRole('button', { name: 'Show on the board', exact: true }).click();
        const spanish = editor.editor.getByText('Shown in Spanish', { exact: true });
        await expect(spanish).toBeVisible();
        await pickView(editor, page, 'Locale');
        await localePage.getByRole('combobox', { name: 'The app’s texts are written in' }).selectOption({ label: 'Spanish' });
        await localePage.getByRole('button', { name: 'Make it the default language', exact: true }).click();
        await expect(localePage.getByText('Spanish · es')).toBeVisible();
        await pickView(editor, page, 'Screens');

        // Assert: the board shows the app in its default, so no line says otherwise
        await expect(spanish).toBeHidden();
        await expect(editor.editor.getByRole('button', { name: 'Back to English', exact: true })).toBeHidden();
    });

    test('says the language the board shows when the editor is opened from a run page in another language, and Back leaves the address', async ({ page }) => {
        test.skip(isPhone(page), 'the chord that zooms out is a desktop key');
        // Arrange: the run page in German. Zooming out is a page load, and Playwright's Chromium never shows a page reached
        // by a cross-document view transition, so this test asks for reduced motion, which loads it without one
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/apps/' + appId + '?locale=de');
        await expect(page.locator('#alone').getByText('Bestellungen', { exact: true })).toBeVisible();

        // Act: out to the editor
        await page.keyboard.press('Control+Shift+Minus');

        // Assert: the board in German, and the line says so
        await expect(page).toHaveURL((url) => url.pathname === '/edit/' + appId && url.search === '?locale=de');
        await expect(editor.app.getByText('Bestellungen', { exact: true })).toBeVisible();
        await expect(editor.editor.getByText('Shown in German', { exact: true })).toBeVisible();

        // Act
        await editor.editor.getByRole('button', { name: 'Back to English', exact: true }).click();

        // Assert: English, and the address without the language, so a reload shows English too
        await expect(editor.app.getByText('Orders', { exact: true })).toBeVisible();
        await expect(page).toHaveURL((url) => url.pathname === '/edit/' + appId && url.search === '');
        await expect(editor.editor.getByText('Shown in German', { exact: true })).toBeHidden();
    });

    test("says the language the board shows a person whose Magnetic language is not the app's, and starts Show the app in on it", async ({ browser }) => {
        // Arrange: carol, who chose no language, in a browser that speaks German, so the editor and its board are in
        // German, with an app of her own written in English
        const german = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: test.info().project.use.viewport ?? null, locale: 'de-DE' });
        try {
            await signIn(german, 'carol');
            const appId = await seedLocaleApp({ user: 'carol', app: uniqueName(test.info(), 'sprache') });
            const page = await german.newPage();
            const deEditor = new EditorPage(page);
            // The board by its live app: its region is named in the editor's language
            const board = page.locator('#editor ui-embedded-app[live]');
            const pick = async (name: string): Promise<void> => {
                if (isPhone(page)) await deEditor.editor.getByRole('combobox', { name: 'Ansicht' }).selectOption({ label: name });
                else await deEditor.editor.getByRole('radio', { name }).click();
            };

            // Act
            await page.goto('/edit/' + appId);

            // Assert: the board in German with the line saying so, and Show the app in on German
            await expect(board.getByRole('heading', { name: 'Bestellungen', exact: true })).toBeVisible();
            await expect(deEditor.editor.getByText('Gezeigt auf Deutsch', { exact: true })).toBeVisible();
            await pick('Sprachen');
            await expect(canvasPage(page, 'Sprachen').getByRole('combobox', { name: 'App zeigen auf' })).toHaveValue('de');
            await pick('Seiten');

            // Act
            await deEditor.editor.getByRole('button', { name: 'Zurück auf Englisch', exact: true }).click();

            // Assert
            await expect(board.getByRole('heading', { name: 'Orders', exact: true })).toBeVisible();
            await expect(deEditor.editor.getByText('Gezeigt auf Deutsch', { exact: true })).toBeHidden();
        } finally {
            await german.close();
        }
    });

    test("translates a text in the inspector's Translations, a field per language under it, with the language the board shows first", async ({ page }) => {
        // Arrange
        const panel = editor.editor.getByRole('tabpanel');
        const field = (name: string) => panel.getByRole('textbox', { name, exact: true });
        const localePage = canvasPage(page, 'Locale');
        /** Selects the part that shows a text with the Select tool: on a phone the inspector is a sheet */
        const select = async (text: string): Promise<void> => {
            if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').filter({ visible: true }).first().click();
            const part = editor.app.getByText(text, { exact: true });
            await expect(part).toBeVisible();
            const box = (await part.boundingBox())!;
            await page.mouse.click(box.x + 4, box.y + box.height / 2);
            await expect(page.locator('.inspect-layer .overlay .box.selected')).toBeVisible();
        };

        // Act: the heading selected
        await select('Orders');

        // Assert: its text, then the Translations, a field per language with the app's translation
        await expect(field('Text')).toHaveValue('Orders');
        await expect(panel.getByText('Translations', { exact: true })).toBeVisible();
        await expect(field('Text in German')).toHaveValue('Bestellungen');
        await expect(field('Text in French')).toHaveValue('');
        const fieldBox = await field('Text in French').boundingBox();
        const width = page.viewportSize()?.width ?? 1440;
        expect(fieldBox).toBeTruthy();
        expect(fieldBox!.x + fieldBox!.width).toBeLessThanOrEqual(width);

        // Act: French typed there
        await field('Text in French').fill('Commandes');
        await field('Text in French').press('Enter');
        await expect
            .poll(() =>
                page.evaluate(() => {
                    const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { document: unknown; revision: number } | undefined } }).stateuiHost?.snapshot?.();
                    return shown !== undefined && document.body.dataset['revision'] === String(shown.revision) && JSON.stringify(shown.document).includes('Commandes');
                })
            )
            .toBe(true);

        // Assert: the Locale view counts it and shows it in the list
        await pickView(editor, page, 'Locale');
        await expect(localePage.getByText('16 of 20 translated')).toHaveCount(2);
        await localePage.getByRole('button', { name: 'Translate into French', exact: true }).click();
        await expect(localePage.getByRole('textbox', { name: 'title in French', exact: true })).toHaveValue('Commandes');

        // Act: the board shown in French, and the heading selected there
        await localePage.getByRole('combobox', { name: 'Show the app in' }).selectOption({ label: 'French' });
        await localePage.getByRole('button', { name: 'Show on the board', exact: true }).click();
        await expect(page.locator('body')).toHaveAttribute('data-view', 'screens');
        await select('Commandes');

        // Assert: the text's own field says it holds English, and French comes first
        await expect(field('Text (English)')).toHaveValue('Orders');
        const languages = panel.getByRole('textbox', { name: /^Text in (German|French)$/ });
        await expect(languages).toHaveCount(2);
        await expect(languages.first()).toHaveAccessibleName('Text in French');
        await expect(languages.first()).toHaveValue('Commandes');
    });

    test("shows an inspector translation a conflict refused as the app holds it, keeps one the server did not get as typed, and writes a clear typed while it is saved", async ({ page }) => {
        // Arrange
        const panel = editor.editor.getByRole('tabpanel');
        const french = panel.getByRole('textbox', { name: 'Text in French', exact: true });
        const route = `**/edit/${appId}/views/locale`;
        /** Whether the live app is at the page's revision and its document does not hold the text */
        const settledWithout = (text: string): Promise<boolean> =>
            page.evaluate((text) => {
                const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { document: unknown; revision: number } | undefined } }).stateuiHost?.snapshot?.();
                return shown !== undefined && document.body.dataset['revision'] === String(shown.revision) && !JSON.stringify(shown.document).includes(text);
            }, text);
        if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').filter({ visible: true }).first().click();
        const heading = editor.app.getByText('Orders', { exact: true });
        await expect(heading).toBeVisible();
        const box = (await heading.boundingBox())!;
        await page.mouse.click(box.x + 4, box.y + box.height / 2);
        await expect(french).toHaveValue('');

        // Act: French typed, and its save answered with a conflict
        await page.route(route, (handled) => (handled.request().method() === 'POST' ? handled.fulfill({ status: 409, contentType: 'application/json', body: '{}' }) : handled.continue()));
        await french.fill('Commandes');
        await french.press('Enter');

        // Assert: the status says so, and the field shows what the app holds
        await expect(editor.editor.getByText('This changed somewhere else. It was read again; try once more.', { exact: true })).toBeVisible();
        await expect(french).toHaveValue('');
        await page.unroute(route);

        // Act: French typed, and the server not reached
        await page.route(route, (handled) => (handled.request().method() === 'POST' ? handled.abort() : handled.continue()));
        await french.fill('Commandes');
        await french.press('Enter');

        // Assert: the status says it was not saved, and the field keeps the text
        await expect(editor.editor.getByText('The translation was not saved: the server could not be reached.', { exact: true })).toBeVisible();
        await expect(french).toHaveValue('Commandes');
        await page.unroute(route);

        // Act: French typed, then cleared while its save is held back
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => { release = resolve; });
        let posts = 0;
        await page.route(route, async (handled) => {
            if (handled.request().method() === 'POST' && ++posts === 1) await held;
            await handled.continue();
        });
        try {
            await french.fill('Bonjour');
            await french.press('Enter');
            await expect.poll(() => posts).toBe(1);
            await french.fill('');
            await french.press('Enter');
            release();

            // Assert: the clear is written after the save, and the app holds no French for the heading
            await expect.poll(() => posts).toBe(2);
            await expect.poll(() => settledWithout('Bonjour')).toBe(true);
            await expect(french).toHaveValue('');
        } finally {
            release();
            await page.unroute(route);
        }
        expect(await settledWithout('Commandes')).toBe(true);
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

test.describe("The Locale view's default language", () => {
    test('names the language an app with no translations is written in, which its run page shows a visitor who prefers English, built-in texts included', async ({ context, page }, info) => {
        // Arrange: alice's app written in German, with no translations and no default language named
        await signIn(context, 'alice');
        await page.goto('/');
        const appId = await seedLocalePlain({ user: 'alice', app: uniqueName(info, 'laden') });
        const editor = new EditorPage(page);
        await editor.goto(appId);
        await editor.closeLibrary();
        const localePage = canvasPage(page, 'Locale');
        const writtenIn = localePage.getByRole('combobox', { name: 'The app’s texts are written in' });
        await pickView(editor, page, 'Locale');
        await expect(writtenIn).toHaveValue('en');
        await expect(writtenIn.locator('option:checked')).toHaveText('English (not set)');
        const defaults: string[] = [];
        page.on('request', (request) => {
            if (!request.url().endsWith('/views/locale') || request.method() !== 'POST') return;
            const sent = request.postDataJSON() as { default?: string };
            if (typeof sent.default === 'string') defaults.push(sent.default);
        });
        const makeDefault = localePage.getByRole('button', { name: 'Make it the default language', exact: true });

        // Act: English, which the app does not name yet, made the default as it is chosen
        await makeDefault.click();

        // Assert: named now
        await expect(writtenIn.locator('option:checked')).toHaveText('English');
        expect(defaults).toEqual(['en']);

        // Act: the keyboard moves through the choices, then German is chosen, without adding it first, and made the default
        await writtenIn.focus();
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await expect(writtenIn).not.toHaveValue('en');
        await writtenIn.selectOption({ label: 'German' });
        await makeDefault.click();

        // Assert: German is the Default row and the only one; it is neither added nor translated into
        await expect(localePage.getByText('German · de')).toBeVisible();
        await expect(localePage.getByText('English · en')).toHaveCount(0);
        await expect(localePage.getByText('Default', { exact: true })).toBeVisible();
        await expect(writtenIn).toHaveValue('de');
        await expect(writtenIn.locator('option:checked')).toHaveText('German');
        await expect(localePage.getByRole('combobox', { name: 'Add a language' }).locator('option', { hasText: /^German$/ })).toHaveCount(0);
        await expect(localePage.getByRole('combobox', { name: 'Add a language' }).locator('option', { hasText: /^English$/ })).toHaveCount(1);
        await expect(localePage.getByRole('combobox', { name: 'Translate into' }).locator('option', { hasText: /^German$/ })).toHaveCount(0);
        await expect(localePage.getByText('Add a language to translate the app’s texts')).toBeVisible();
        // Moving through the choices saved nothing: one write for English, one for German
        expect(defaults).toEqual(['en', 'de']);
        // Kept by the app: read again, German is the default
        await editor.goto(appId);
        await pickView(editor, page, 'Locale');
        await expect(canvasPage(page, 'Locale').getByRole('combobox', { name: 'The app’s texts are written in' })).toHaveValue('de');

        // Act: the run page, in alice's browser, which asks for English
        await page.goto(`/apps/${appId}`);
        const app = page.locator('#alone');

        // Assert: the app's own texts, and the search box's built-in placeholder, in German
        await expect(page.locator('body')).toHaveAttribute('data-locale', 'en');
        await expect(app.getByText('Bestellungen', { exact: true })).toBeVisible();
        await expect(app.locator('input[placeholder="Suchen"]')).toBeVisible();
        await expect(app.locator('input[placeholder="Search"]')).toHaveCount(0);
    });

    test('makes a language added on the page the default, which leaves Translate into and the languages list', async ({ context, page }, info) => {
        // Arrange: alice's app with no translations, French added from Add a language and so held by the page
        await signIn(context, 'alice');
        await page.goto('/');
        const appId = await seedLocalePlain({ user: 'alice', app: uniqueName(info, 'laden') });
        const editor = new EditorPage(page);
        await editor.goto(appId);
        await editor.closeLibrary();
        const localePage = canvasPage(page, 'Locale');
        const into = localePage.getByRole('combobox', { name: 'Translate into' });
        const writtenIn = localePage.getByRole('combobox', { name: 'The app’s texts are written in' });
        await pickView(editor, page, 'Locale');
        await localePage.getByRole('combobox', { name: 'Add a language' }).selectOption({ label: 'French' });
        await localePage.getByRole('button', { name: 'Add', exact: true }).click();
        await expect(into).toHaveValue('fr');
        await expect(localePage.getByText('French · fr')).toBeVisible();
        await expect(localePage.getByText('Saved with its first translation')).toBeVisible();

        // Act
        await writtenIn.selectOption({ label: 'French' });
        await localePage.getByRole('button', { name: 'Make it the default language', exact: true }).click();

        // Assert: French is the Default row, no longer held by the page nor translated into; English is gone with it
        await expect(localePage.getByText('Default', { exact: true })).toBeVisible();
        await expect(writtenIn).toHaveValue('fr');
        await expect(localePage.getByText('French · fr')).toBeVisible();
        await expect(localePage.getByText('English · en')).toHaveCount(0);
        await expect(localePage.getByText('Saved with its first translation')).toHaveCount(0);
        await expect(into.locator('option', { hasText: /^French$/ })).toHaveCount(0);
        await expect(localePage.getByText('Add a language to translate the app’s texts')).toBeVisible();
    });
});
