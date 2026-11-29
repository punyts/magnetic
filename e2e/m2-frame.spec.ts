import { expect as fixtureExpect, signIn, signInNew, test } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

test.describe("magnetic2's frame", () => {
    test.beforeEach(async ({ context }) => {
        await signIn(context, 'alice');
    });

    test('should show the person level in the frame, go up a level by the breadcrumb, and come back with Back', async ({ page }) => {
        // Arrange
        // The top bar's breadcrumb on a desktop, the phone's second row on a phone: the one in view
        const crumbs = page.getByRole('navigation', { name: 'Where you are' }).filter({ visible: true });
        await page.goto('/m2');
        await expect(crumbs).toContainText('You');
        await page.goto('/m2/orgs/me/data');

        // Act
        await crumbs.getByRole('link', { name: 'Your own apps' }).click();

        // Assert
        await expect(page).toHaveURL(/\/m2\/orgs\/me$/);
        await expect(crumbs).toContainText('Your own apps');
        await page.goBack();
        await expect(page).toHaveURL(/\/m2\/orgs\/me\/data$/);
    });

    test('should open the agent thread as an address of its own', async ({ page }) => {
        // Arrange
        await page.goto('/m2/orgs/me/new');

        // Act
        await page.goto('/m2/orgs/me/new?agent=thread');

        // Assert
        await expect(page.getByRole('button', { name: 'Close the thread' })).toBeVisible();
    });

    test('should hide the rail and shut the right panel, and keep both so after a reload', async ({ page }, info) => {
        test.skip(info.project.name === 'phone', 'on a phone the rail is a drawer and the panel stays below the list');
        // Arrange
        await signInNew(page, info, 'shutter');
        await page.goto('/m2');
        const rail = page.getByText('+ New org', { exact: true }).filter({ visible: true });
        await expect(rail).toBeVisible();

        // Act
        await page.getByRole('button', { name: 'Show or hide the menu' }).click();
        await page.getByRole('button', { name: 'Hide details' }).click();
        await expect(page.getByRole('button', { name: 'Show details' })).toBeVisible();
        await page.reload();

        // Assert
        await expect(page.getByRole('button', { name: 'Show details' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Hide details' })).toBeHidden();
        await expect(rail).toBeHidden();
        await page.getByRole('button', { name: 'Show details' }).click();
        await expect(page.getByRole('button', { name: 'Hide details' })).toBeVisible();
    });
});
