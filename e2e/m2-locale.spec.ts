import { expect as fixtureExpect, seedLocaleApp, signIn, test, uniqueName } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

/** Each project its own person: the owner's locale is one per person, and both projects change it */
const personOf = (project: string): string => (project === 'phone' ? 'dave' : 'carol');

test.describe("magnetic2's Locale board", () => {
    test('should list every text of the apps by layer, add a language, and save a text from the panel', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const app = uniqueName(info, 'shop');
        await seedLocaleApp({ user: person, app });
        await page.goto('/m2/orgs/me/locale');
        await expect(page.getByText('Every text of the apps in every language')).toBeVisible();
        await expect(page.getByText('Add order').filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByRole('combobox', { name: 'Translation shown in' }).selectOption({ label: 'German' });
        await page.getByText('Missing only').click();
        await expect(page).toHaveURL(/missing=true/);
        await page.getByText('Add order').filter({ visible: true }).first().click();

        // Assert
        await expect(page).toHaveURL(/sel=text%3At|sel=text:t/);
        await expect(page.getByText('Where it shows')).toBeVisible();
        await expect(page.getByText("Nearest wins: the app's text, then the owner's, then the component's.")).toBeVisible();
        await page.getByLabel('German').fill('Bestellung anlegen');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await page.getByText('Missing only').click();
        await expect(page.getByText('Bestellung anlegen').filter({ visible: true }).first()).toBeVisible();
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
