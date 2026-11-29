import { expect as fixtureExpect, signIn, test } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

test.describe("magnetic2's frame", () => {
    test.beforeEach(async ({ context }) => {
        await signIn(context, 'alice');
    });

    test('should show the person level in the frame, go to their own apps from the rail, and come back with Back', async ({ page }) => {
        // Arrange
        await page.goto('/m2');
        await expect(page.getByRole('navigation', { name: 'Where you are' })).toContainText('alice');

        // Act
        await page.getByRole('button', { name: 'Your own apps' }).filter({ visible: true }).first().click();

        // Assert
        await expect(page).toHaveURL(/\/m2\/orgs\/me$/);
        await expect(page.getByRole('navigation', { name: 'Where you are' })).toContainText('Your own apps');
        await page.goBack();
        await expect(page).toHaveURL(/\/m2$/);
    });

    test('should open the agent thread as an address of its own', async ({ page }) => {
        // Arrange
        await page.goto('/m2/orgs/me/new');

        // Act
        await page.goto('/m2/orgs/me/new?agent=thread');

        // Assert
        await expect(page.getByRole('button', { name: 'Close the thread' })).toBeVisible();
    });
});
