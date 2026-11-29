import { expect as fixtureExpect, signIn, test } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

test.describe("magnetic2's org board, New app and Data", () => {
    test.beforeEach(async ({ context }) => {
        await signIn(context, 'alice');
    });

    test('should show the own board with its branches and the panel of the person’s own apps', async ({ page }) => {
        // Act
        await page.goto('/m2/orgs/me');

        // Assert
        await expect(page.getByText('Your own apps', { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Defaults for new apps')).toBeVisible();
        await expect(page.getByText('Themes and logic').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByRole('button', { name: 'Invite people' })).toBeHidden();
    });

    test('should make an app by hand from a starter and open it, then find it selected on the board', async ({ page }) => {
        // Arrange
        const name = `Visits ${Date.now().toString(36)}`;
        await page.goto('/m2/orgs/me/new');
        await expect(page.getByText('Make an app')).toBeVisible();

        // Act
        await page.getByLabel('Name').fill(name);
        await page.getByLabel('What should it do?').fill('Plan visits to customers');
        await page.getByText('Side menu').click();
        await page.getByRole('button', { name: 'Make it by hand' }).click();

        // Assert
        await expect(page).toHaveURL(/\/m2\/orgs\/me\/apps\/[^/?]+$/);
        const appId = new URL(page.url()).pathname.split('/').pop() as string;
        await page.goto(`/m2/orgs/me?sel=app:${appId}`);
        await expect(page.getByRole('heading', { name: name.toLowerCase().replace(' ', '-') }).filter({ visible: true }).first()).toBeVisible();
        await page.getByRole('button', { name: 'Open', exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/m2/orgs/me/apps/${appId}$`));
    });

    test("should show Data's branches and the summary of the person's data with the way to connections", async ({ page }) => {
        // Act
        await page.goto('/m2/orgs/me/data');

        // Assert
        await expect(page.getByText('Datasets').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Connections').filter({ visible: true }).first()).toBeVisible();
        await page.getByRole('button', { name: 'Manage connections' }).click();
        await expect(page).toHaveURL(/\/settings\/connections$/);
    });
});
