import type { Page } from '@playwright/test';
import { expect as fixtureExpect, signIn, test, verifyDomain } from './fixtures.js';

/** A magnetic2 page's version is made on its first request, which takes longer than the suite's usual wait */
const expect = fixtureExpect.configure({ timeout: 30_000 });

/** Makes an org from /settings/orgs and answers its id */
async function makeOrg(page: Page, stem: string): Promise<string> {
    const slug = `${stem}-${Date.now().toString(36)}`;
    await page.goto('/settings/orgs');
    await page.getByLabel('Name', { exact: true }).fill(`Org ${slug}`);
    await page.getByLabel(/^Short name/).fill(slug);
    await page.getByRole('button', { name: 'Make', exact: true }).click();
    await page.waitForURL(/\/settings\/orgs\/[0-9a-f-]+$/);
    return new URL(page.url()).pathname.split('/').pop() as string;
}

test.describe("magnetic2's person pages", () => {
    test.beforeEach(async ({ context }) => {
        await signIn(context, 'alice');
    });

    test("should show You with the person's agent use, and their profile when they are selected", async ({ page }) => {
        // Act
        await page.goto('/m2');

        // Assert
        await expect(page.getByRole('button', { name: 'Buy agent use' })).toBeVisible();
        await page.goto('/m2?sel=person');
        await expect(page.getByRole('heading', { name: 'alice' }).filter({ visible: true }).first()).toBeVisible();
    });

    test("should show Your data with the person's instances", async ({ page }) => {
        // Act
        await page.goto('/m2/data');

        // Assert
        await expect(page.getByText('Your data').filter({ visible: true }).first()).toBeVisible();
    });

    test("should invite someone from an org's People page and show the open invite", async ({ page }) => {
        // Arrange
        const orgId = await makeOrg(page, 'people');
        await page.goto(`/m2/orgs/${orgId}/people?panel=invite`);

        // Act
        await page.getByLabel('Email').fill(`someone-${Date.now().toString(36)}@example.test`);
        await page.getByRole('button', { name: 'Send invite' }).click();

        // Assert
        await expect(page.getByText('The invite is made.')).toBeVisible();
        await expect(page.getByText('Invited').filter({ visible: true }).first()).toBeVisible();
    });

    test("should set an org's monthly limit on Plan and billing", async ({ page }) => {
        // Arrange
        const orgId = await makeOrg(page, 'plan');
        await page.goto(`/m2/orgs/${orgId}/plan?panel=limit`);

        // Act
        await page.getByRole('spinbutton', { name: 'Dollars a month' }).fill('25');
        await page.getByRole('button', { name: 'Save' }).click();

        // Assert
        await expect(page.getByText('Monthly limit').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText("The org has no monthly limit: each person's own limit still holds.")).toBeHidden();
    });

    test('should turn SCIM on from Sign-in and domains once a domain is verified, and show the token once', async ({ page }) => {
        // Arrange
        const orgId = await makeOrg(page, 'signin');
        await verifyDomain(orgId, `signin-${Date.now().toString(36)}.test`);
        await page.goto(`/m2/orgs/${orgId}/sign-in`);
        await expect(page.getByText('verified', { exact: true }).filter({ visible: true }).first()).toBeVisible();

        // Act
        await page.getByRole('button', { name: 'Make a SCIM token' }).click();

        // Assert
        await expect(page.getByText('Copy it now: it is shown once.')).toBeVisible();
        await page.reload();
        await expect(page.getByText('Copy it now: it is shown once.')).toBeHidden();
    });
});
