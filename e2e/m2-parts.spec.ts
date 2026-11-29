import { expect as fixtureExpect, seedParts, signIn, test, uniqueName } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

/** Each project its own person, so the two runs do not share parts */
const personOf = (project: string): string => (project === 'phone' ? 'bob' : 'alice');

test.describe("magnetic2's shared parts", () => {
    test('should show a theme beside the apps that use it, change a colour for dark mode only, and save it to both apps', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const parts = await seedParts({ user: person, stem: uniqueName(info, 'pt') });
        await page.goto(`/m2/orgs/me/themes/${parts.theme}`);
        await expect(page.getByText('Orders desk').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Field log').filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByText('Dark', { exact: true }).last().click();
        await page.getByLabel('accent.base').filter({ visible: true }).first().fill('#4cc2b5');
        await page.getByLabel('accent.base').filter({ visible: true }).first().press('Enter');

        // Assert
        await expect(page.getByText('changes not saved')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save to every app' })).toBeVisible();
        await page.getByRole('button', { name: 'Save to every app' }).click();
        await expect(page.getByText('changes not saved')).toBeHidden();
        await page.reload();
        await page.getByText('Dark', { exact: true }).last().click();
        await expect(page.getByLabel('accent.base').filter({ visible: true }).first()).toHaveValue('#4cc2b5');
    });

    test('should copy a shared theme for one app, leaving the other on the theme', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const parts = await seedParts({ user: person, stem: uniqueName(info, 'pc') });
        await page.goto(`/m2/orgs/me/themes/${parts.theme}`);
        await expect(page.getByText('Field log').filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByRole('combobox', { name: 'The app to copy it for' }).selectOption({ label: 'Field log' });
        await page.getByRole('button', { name: 'Copy for one app' }).click();

        // Assert
        await expect(page).toHaveURL(new RegExp(`/m2/orgs/me/themes/${parts.theme}-`));
        await expect(page.getByText('Field log').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Orders desk')).toHaveCount(0);
    });

    test('should draw a machine, open a step in the panel with where it starts, and try it on an order', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const parts = await seedParts({ user: person, stem: uniqueName(info, 'pl') });
        await page.goto(`/m2/orgs/me/logic/${parts.module}`);
        await expect(page.getByText('packing').filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByText('packing').filter({ visible: true }).first().click();

        // Assert
        await expect(page).toHaveURL(/sel=step%3Astatus%3A1|sel=step:status:1/);
        await expect(page.getByText('Started from')).toBeVisible();
        await expect(page.getByText('Pack', { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await page.getByRole('button', { name: 'Try it' }).click();
        await expect(page.getByText('Tried on').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('packed', { exact: true }).filter({ visible: true }).first()).toBeVisible();
    });
});
