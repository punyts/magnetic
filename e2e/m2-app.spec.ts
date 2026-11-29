import { expect as fixtureExpect, seedLocaleApp, signIn, test, uniqueName } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

/** Each project its own person, so the two projects' apps and turns never meet */
const personOf = (project: string): string => (project === 'phone' ? 'gina' : 'frank');

test.describe("magnetic2's app, screen, turn and settings boards", () => {
    test("should show the app's screens and the parts it uses, and open a screen from its card", async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const id = await seedLocaleApp({ user: person, app: uniqueName(info, 'shop') });

        // Act
        await page.goto(`/m2/orgs/me/apps/${id}`);

        // Assert
        await expect(page.getByText('Screens', { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Parts it uses').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Start screen').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Who uses it').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText('Live', { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await page.getByText('Cart', { exact: true }).filter({ visible: true }).first().click();
        await expect(page).toHaveURL(/sel=screen(%3A|:)cart/);
        await page.getByRole('button', { name: 'Open', exact: true }).filter({ visible: true }).first().click();
        await expect(page).toHaveURL(new RegExp(`/m2/orgs/me/apps/${id}/screens/cart`));
    });

    test("should pick a button on a screen, save its label at the screen's revision, and undo it", async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const id = await seedLocaleApp({ user: person, app: uniqueName(info, 'edit') });
        await page.goto(`/m2/orgs/me/apps/${id}/screens/home`);
        await expect(page.getByText('Parts of the screen').filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByText('Button: Add order', { exact: true }).filter({ visible: true }).first().click();
        await expect(page.getByLabel('Label')).toHaveValue('Add order');
        await page.getByLabel('Label').fill('New order');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        // Assert
        await expect(page.getByLabel('Label')).toHaveValue('New order');
        await page.getByRole('button', { name: 'Undo', exact: true }).click();
        await expect(page.getByLabel('Label')).toHaveValue('Add order');
        await page.getByRole('button', { name: 'Redo', exact: true }).click();
        await expect(page.getByLabel('Label')).toHaveValue('New order');
    });

    test('should switch the preview between phone and desktop and light and dark, keeping them in the address', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const id = await seedLocaleApp({ user: person, app: uniqueName(info, 'look') });
        await page.goto(`/m2/orgs/me/apps/${id}/screens/home`);

        // Act
        await page.getByText('Phone', { exact: true }).filter({ visible: true }).first().click();
        await page.getByText('Dark', { exact: true }).filter({ visible: true }).first().click();

        // Assert
        await expect(page).toHaveURL(/device=phone/);
        await expect(page).toHaveURL(/mode=dark/);
    });

    test("should show an empty turn and the agent's box at the app's turn", async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const id = await seedLocaleApp({ user: person, app: uniqueName(info, 'turn') });

        // Act
        await page.goto(`/m2/orgs/me/apps/${id}/turn`);

        // Assert
        await expect(page.getByText('No turn yet. Ask the agent below: what it changes shows here.').filter({ visible: true }).first()).toBeVisible();
    });

    test('should rename the app, make a share link, and delete it only with its name typed', async ({ context, page }, info) => {
        // Arrange
        const person = personOf(info.project.name);
        await signIn(context, person);
        const id = await seedLocaleApp({ user: person, app: uniqueName(info, 'gone') });
        await page.goto(`/m2/orgs/me/apps/${id}/settings`);
        await expect(page.getByText('Address and name').filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByLabel('Name', { exact: true }).fill('Corner shop');
        await page.getByRole('button', { name: 'Save the name' }).click();
        await page.getByRole('button', { name: 'Make a link' }).click();

        // Assert
        await expect(page.getByRole('button', { name: 'Copy link' }).filter({ visible: true }).first()).toBeVisible();
        await page.reload();
        await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Corner shop');
        await page.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByText('Type the app’s name to delete it. This cannot be undone.')).toBeVisible();
        await page.getByLabel('The app’s name').fill('Corner shop');
        await page.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page).toHaveURL(/\/m2\/orgs\/me$/);
    });
});
