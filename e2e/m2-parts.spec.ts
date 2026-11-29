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
        await page.getByRole('button', { name: /Accent/ }).filter({ visible: true }).first().click();
        await page.getByText('Dark', { exact: true }).filter({ visible: true }).last().click();
        await page.getByLabel('Value').filter({ visible: true }).first().fill('#4cc2b5');
        await page.getByLabel('Value').filter({ visible: true }).first().press('Enter');

        // Assert
        await expect(page.getByText('changes not saved')).toBeVisible();
        await expect(page.getByRole('button', { name: /^Save to \d+ apps$/ })).toBeVisible();
        await page.getByRole('button', { name: /^Save to \d+ apps$/ }).click();
        await expect(page.getByText('changes not saved')).toBeHidden();
        await page.reload();
        await page.getByRole('button', { name: /Accent/ }).filter({ visible: true }).first().click();
        await page.getByText('Dark', { exact: true }).filter({ visible: true }).last().click();
        await expect(page.getByLabel('Value').filter({ visible: true }).first()).toHaveValue('#4cc2b5');
    });

    test('should copy a shared theme for one app, leaving the other on the theme', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const parts = await seedParts({ user: person, stem: uniqueName(info, 'pc') });
        await page.goto(`/m2/orgs/me/themes/${parts.theme}`);
        await expect(page.getByText('Field log').filter({ visible: true }).first()).toBeVisible();

        // Act
        // A phone shows the theme alone, without the apps beside it, so it opens an app's card by its address
        if (info.project.name === 'phone') await page.goto(`/m2/orgs/me/themes/${parts.theme}?sel=app:${parts.field}`);
        else await page.getByRole('button', { name: /Field log/ }).filter({ visible: true }).first().click();
        await expect(page).toHaveURL(/sel=app/);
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
        await page.locator('svg text').getByText('packing', { exact: true }).click();

        // Assert
        await expect(page).toHaveURL(/sel=step%3Astatus%3A1|sel=step:status:1/);
        await expect(page.getByText('Started from')).toBeVisible();
        await expect(page.getByText('Pack', { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await page.getByRole('button', { name: /^Try on an? / }).click();
        await expect(page.getByText('Tried on').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Packed.', { exact: true }).or(page.getByText('Packed', { exact: true })).filter({ visible: true }).first()).toBeVisible();
    });
});
