import { expect as fixtureExpect, seedLocaleApp, signIn, test, uniqueName } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

/** Each project its own person: the owner's locale is one per person, and both projects change it */
const personOf = (project: string): string => (project === 'phone' ? 'dave' : 'carol');

test.describe("magnetic2's Locale board", () => {
    test('should list the translated texts of the apps by layer, every missing one under Missing only, and save a missing translation from the panel', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const app = uniqueName(info, 'shop');
        await seedLocaleApp({ user: person, app });
        await page.goto('/m2/orgs/me/locale');
        // The owner's board lists the texts some layer translates: the heading Orders (German), not Add order
        await expect(page.getByText('Bestellungen').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Add order').filter({ visible: true })).toHaveCount(0);
        await expect(page.getByText('All layers', { exact: true })).toBeVisible();

        // Act
        await page.getByText('Missing only').click();
        await expect(page).toHaveURL(/missing=true/);
        // The row, not its words: on a phone the row shows the text's kind, and its columns lie past its end
        await page.getByRole('option').filter({ hasText: 'Add order' }).first().click();

        // Assert
        await expect(page).toHaveURL(/sel=text%3At|sel=text:t/);
        await expect(page.getByText('Where it shows')).toBeVisible();
        await expect(page.getByText("Nearest wins: the app's text, then")).toBeVisible();
        await page.getByLabel('Deutsch').filter({ visible: true }).fill('Bestellung anlegen');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await page.getByText('Missing only').click();
        await expect(page.getByText('Bestellung anlegen').filter({ visible: true }).first()).toBeVisible();
    });

    test("should add a language from the top bar's Add a language", async ({ context, page }, info) => {
        test.skip(info.project.name === 'phone', 'the top bar keeps its actions off a phone');
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        await seedLocaleApp({ user: person, app: uniqueName(info, 'add') });
        await page.goto('/m2/orgs/me/locale');
        await expect(page.getByText('Bestellungen').filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByRole('button', { name: 'Add a language' }).click();
        await page.getByRole('combobox', { name: 'Language to add' }).selectOption({ label: 'Español' });
        await page.getByRole('button', { name: 'Add', exact: true }).click();
        await page.getByRole('button', { name: 'Add a language' }).click();

        // Assert
        await expect(page.getByText('Español', { exact: true }).filter({ visible: true }).first()).toBeVisible();
    });

    test("should show one app's texts at the app's Locale, with no app filter", async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const id = await seedLocaleApp({ user: person, app: uniqueName(info, 'one') });

        // Act
        await page.goto(`/m2/orgs/me/apps/${id}/locale`);

        // Assert
        await expect(page.getByText('Orders').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Every app', { exact: true })).toBeHidden();
    });
});
