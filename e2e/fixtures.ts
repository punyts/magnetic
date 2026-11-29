import { appendFileSync, mkdirSync } from 'node:fs';
import { expect, test as base } from '@playwright/test';
import type { BrowserContext, FrameLocator, Locator, Page, TestInfo } from '@playwright/test';

/**
 * Page objects for the suite. Magnetic's pages are StateUI apps run in the page itself:
 * - the sign-in and link pages: `#page-app`; Your apps: `.home-app` in `body.home`, with its notices in `#notice`;
 * - the editor: `#editor` (Magnetic's editor, an app of its own). Its canvas pages lie under its panels: the screens
 *   board (`BOARD`), where the person's app runs too (the live screen is `ui-embedded-app[live]`, the one app
 *   mounted; the other cards show their screens' names), and Statenet, Theme and Logic (`canvasPage`).
 * An app another person shared is the one page left in a frame from the runtime origin (`AppPage`).
 * The org settings, shared links and privacy pages are plain HTML.
 */

/** One of the editor's canvas pages, by its title: the page's region inside its embeddedApp on the editor's stage */
export const canvasPage = (page: Page, title: string): Locator => page.locator(`#editor .stateui-panel[role="region"][aria-label="${title}"]`);
/** The screens board: the editor's canvas page that holds a card for each screen of the app */
export const BOARD = '#editor .stateui-panel[role="region"][aria-label="The screens of the app"]';

const CONTROL = `http://127.0.0.1:${Number(process.env['MAGNETIC_E2E_PORT'] ?? 4390) + 2}`;

/** A name no other test, or the other project's run of this one, uses */
export function uniqueName(info: TestInfo, stem: string): string {
    return `${stem}-${info.project.name}-${Date.now().toString(36)}`;
}

/** Signs a dev user in on the context: the cookie is shared with its pages */
export async function signIn(context: BrowserContext, user: string): Promise<void> {
    const response = await context.request.post('/signin/dev', { form: { user, next: '/' }, maxRedirects: 0 });
    expect(response.status(), `dev sign-in of ${user}`).toBeLessThan(400);
}

/** Who the mock provider signs in next */
export async function mockPerson(person: { sub: string; name: string; email: string; email_verified?: boolean }): Promise<void> {
    const response = await fetch(`${CONTROL}/person`, { method: 'POST', body: JSON.stringify({ email_verified: true, ...person }) });
    expect(response.status).toBe(204);
}

/**
 * Signs a person of their own in on the page through the mock provider, with a verified email: someone no other test
 * knows, whose choices (language, appearance, editor) no other test sees. Answers their name and email
 */
export async function signInNew(page: Page, info: TestInfo, stem: string): Promise<{ name: string; email: string }> {
    const id = uniqueName(info, stem);
    const person = { name: `${stem[0]!.toUpperCase()}${stem.slice(1)} ${id.slice(id.lastIndexOf('-') + 1)}`, email: `${id}@example.test` };
    await mockPerson({ sub: id, ...person });
    await page.goto('/auth/mock');
    await page.waitForURL((url) => url.pathname === '/');
    return person;
}

/** Gives a dev user who signed in a verified email and a dataset of their own, as the agent would make it */
export async function seedDataset(seed: { user: string; email: string; dataset: string; records: Record<string, Record<string, string>> }): Promise<void> {
    const response = await fetch(`${CONTROL}/dataset`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, await response.text()).toBe(204);
}

/**
 * Makes a dev user an app on one of their datasets (seedDataset), bound as $.data.menu: a heading shows the record
 * `key`'s `field` and the button "Change it" sets it to `value`. Answers the app's id
 */
export async function seedDataApp(seed: { user: string; app: string; dataset: string; key: string; field: string; value: string }): Promise<string> {
    const response = await fetch(`${CONTROL}/data-app`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, response.status === 200 ? '' : await response.text()).toBe(200);
    return ((await response.json()) as { id: string }).id;
}

/**
 * Makes a dev user an app with texts on its app node and two screens: the home screen's heading "Orders" and the app's
 * title "Shop" are translated into German, "Add order" and the field "Customer" are not, a text is linked to data, and
 * the screen cart has the heading "Cart". Answers the app's id
 */
export async function seedLocaleApp(seed: { user: string; app: string }): Promise<string> {
    const response = await fetch(`${CONTROL}/locale-app`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, response.status === 200 ? '' : await response.text()).toBe(200);
    return ((await response.json()) as { id: string }).id;
}

/**
 * Makes a dev user an app written in German with no translations and no default language named: the heading
 * "Bestellungen" and a search box left at the component's own texts. Answers the app's id
 */
export async function seedLocalePlain(seed: { user: string; app: string }): Promise<string> {
    const response = await fetch(`${CONTROL}/locale-plain`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, response.status === 200 ? '' : await response.text()).toBe(200);
    return ((await response.json()) as { id: string }).id;
}

/**
 * Gives a Locale seed's app (seedLocaleApp) translations whose texts are gone, as a library change under the stored app
 * leaves them: two German ones on the app node and a French one on the screen cart
 */
export async function seedLocaleStale(seed: { user: string; app: string }): Promise<void> {
    const response = await fetch(`${CONTROL}/locale-stale`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, await response.text()).toBe(204);
}

/** The agent gives a Locale seed's app a toast message on its app node, translates it into German and removes it */
export async function seedLocaleToast(seed: { user: string; app: string }): Promise<void> {
    const response = await fetch(`${CONTROL}/locale-toast`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, await response.text()).toBe(204);
}

/** Gives a dev user's app a logic module working on one of their datasets (seedDataset), as the agent would make it */
export async function seedModule(seed: { user: string; app: string; module: string; dataset: string }): Promise<void> {
    const response = await fetch(`${CONTROL}/module`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, await response.text()).toBe(204);
}

/**
 * Makes a dev user shared parts (POST /parts on the e2e server): a theme and a logic module with an order machine, used
 * by two apps, "Orders desk" and "Field log". Answers the apps' ids and the parts' names
 */
export async function seedParts(seed: { user: string; stem: string }): Promise<{ desk: string; field: string; theme: string; module: string }> {
    const response = await fetch(`${CONTROL}/parts`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, response.status === 200 ? '' : await response.text()).toBe(200);
    return (await response.json()) as { desk: string; field: string; theme: string; module: string };
}

/**
 * Gives a dev user's app a person binding, as the agent would make it: a model of the fields ({ name: type }), bound as
 * $.data.<binding>, where each person keeps their own records
 */
export async function seedPersonData(seed: { user: string; app: string; binding: string; fields: Record<string, string> }): Promise<void> {
    const response = await fetch(`${CONTROL}/person-data`, { method: 'POST', body: JSON.stringify(seed) });
    expect(response.status, await response.text()).toBe(204);
}

/** A dev user changes a node of their own copy of the editor (path below its home screen), as they would in the editor */
export async function changeEditor(change: { user: string; path: string; value: unknown }): Promise<void> {
    const response = await fetch(`${CONTROL}/editor-node`, { method: 'POST', body: JSON.stringify(change) });
    expect(response.status, await response.text()).toBe(204);
}

/** The stand-in Stripe refunds a checkout session's payment, so far `cents` in all */
export async function refundCheckout(session: string, cents: number): Promise<void> {
    const answer = await fetch(`${CONTROL}/refund`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session, cents }) });
    expect(answer.status, await answer.text()).toBe(204);
}

/** The invites the test server has "emailed", oldest first */
export async function mailSent(): Promise<Array<{ to: string; orgName: string; inviterName: string; role: string; link: string }>> {
    return (await (await fetch(`${CONTROL}/mail`)).json()) as Array<{ to: string; orgName: string; inviterName: string; role: string; link: string }>;
}

/** Gives a dev user who signed in a verified email (dev users have none) */
export async function verifyEmail(user: string, email: string): Promise<void> {
    const response = await fetch(`${CONTROL}/verify`, { method: 'POST', body: JSON.stringify({ user, email }) });
    if (!response.ok) throw new Error(await response.text());
}

/** Verifies a domain for an org, as its DNS record would */
export async function verifyDomain(orgId: string, domain: string): Promise<void> {
    const response = await fetch(`${CONTROL}/domain`, { method: 'POST', body: JSON.stringify({ orgId, domain }) });
    if (!response.ok) throw new Error(await response.text());
}

/** A dev user who signed in spends agent use, as the agent's turns would */
export async function spend(user: string, dollars: number): Promise<void> {
    const response = await fetch(`${CONTROL}/spend`, { method: 'POST', body: JSON.stringify({ user, dollars }) });
    if (!response.ok) throw new Error(await response.text());
}

/** The feedback the test server has emailed to its operator, oldest first */
export async function feedbackSent(): Promise<Array<{ to: string; kind: string; text: string; fromName: string; appName?: string; context: Record<string, string> }>> {
    return (await (await fetch(`${CONTROL}/feedback-mail`)).json()) as Array<{ to: string; kind: string; text: string; fromName: string; appName?: string; context: Record<string, string> }>;
}

/** The sign-in page */
export class SignInPage {
    readonly app: Locator;
    constructor(readonly page: Page) {
        this.app = page.locator('#page-app');
    }
    async goto(): Promise<void> {
        await this.page.goto('/signin');
    }
    button(name: string): Locator {
        return this.app.getByRole('button', { name });
    }
}

/** Your apps */
export class HomePage {
    readonly app: Locator;
    constructor(readonly page: Page) {
        this.app = page.locator('body.home .home-app');
    }
    get notice(): Locator {
        return this.page.locator('#notice');
    }
    /** Opens Your apps on its Apps tab: the page keeps the tab last shown */
    async goto(): Promise<void> {
        await this.page.goto('/');
        await this.openTab('Apps');
        await expect(this.makeButton).toBeVisible();
    }
    /** One of the tabs: Apps, Orgs, Usage or Profile */
    tab(name: string): Locator {
        return this.app.getByRole('tab', { name, exact: true });
    }
    async openTab(name: string): Promise<void> {
        await this.tab(name).click();
        await expect(this.tab(name)).toHaveAttribute('aria-selected', 'true');
    }
    get nameField(): Locator {
        return this.app.getByPlaceholder('Such as Reading list');
    }
    get makeButton(): Locator {
        return this.app.getByRole('button', { name: 'Make', exact: true });
    }
    /** An app's card, by the start of its name: a card that opens its app */
    card(name: string): Locator {
        return this.app.getByRole('button', { name: new RegExp(`^${name}`) });
    }
    /** The tile of an app, whether or not it opens: a share waiting for an answer does not */
    tile(name: string): Locator {
        return this.app.locator('ui-card', { hasText: name });
    }
    /** Makes an app and waits for its editor */
    async makeApp(name: string): Promise<EditorPage> {
        await this.nameField.fill(name);
        await this.makeButton.click();
        await this.page.waitForURL(/\/edit\/[0-9a-f-]+$/);
        const editor = new EditorPage(this.page);
        await editor.ready();
        return editor;
    }
}

/** The editor at /edit/<id>, and the app at /apps/<id> under it */
export class EditorPage {
    /** Magnetic's editor: the panels, the rail, the chat bar, and the canvas pages under them (the board names the screens too) */
    readonly editor: Locator;
    /** The person's app on the board: the live screen's card, the app mounted in the page */
    readonly app: Locator;
    constructor(readonly page: Page) {
        this.editor = page.locator('#editor');
        this.app = page.locator(`${BOARD} ui-embedded-app[live]`);
    }
    get appId(): string {
        // /edit/<id> or /apps/<id>, with /screens/<name> after it once the screen changed
        return new URL(this.page.url()).pathname.split('/')[2] as string;
    }
    async goto(appId: string): Promise<void> {
        await this.page.goto(`/edit/${appId}`);
        await this.ready();
    }
    async ready(): Promise<void> {
        await expect(this.request).toBeVisible();
        await expect(this.page.locator('body')).not.toHaveAttribute('data-status', 'loading');
    }
    button(name: string | RegExp): Locator {
        return this.editor.getByRole('button', { name, exact: typeof name === 'string' });
    }
    get request(): Locator {
        return this.editor.getByPlaceholder('What shall we build?');
    }
    /**
     * Sends a request to the agent and waits for the turn to end. The scripted agent of this suite adds the request as
     * a text on the first screen, so the turn has ended once the text shows and Stop has gone
     */
    async ask(text: string): Promise<void> {
        await this.request.fill(text);
        await this.button('Send').click();
        await expect(this.app.getByText(text, { exact: true })).toBeVisible({ timeout: 30_000 });
        await expect(this.button('Stop')).toBeHidden({ timeout: 30_000 });
    }
    /** The frame's device: Desktop, Tablet or Phone */
    get sizeSelect(): Locator {
        return this.editor.getByRole('combobox').filter({ hasText: 'Desktop' });
    }
    /** The frame's size among the common sizes of its device */
    get screenSizeSelect(): Locator {
        return this.editor.getByRole('combobox', { name: 'Screen size' });
    }
    /** The live screen's size, "W × H", in its card's head */
    get artboardSize(): Locator {
        return this.page.locator(BOARD).getByText(/^\s*\d+\s*×\s*\d+\s*$/);
    }
    get zoomButton(): Locator {
        return this.button(/^\d+%$/);
    }
    /** The component library beside the rail */
    get librarySearch(): Locator {
        return this.editor.getByPlaceholder('Find a component');
    }
    /** A component's card in the library, by its name */
    card(name: string): Locator {
        return this.editor.getByText(name, { exact: true }).first();
    }
    /** Shows the library if it is not showing (it starts hidden on a phone) */
    async openLibrary(): Promise<void> {
        if (!(await this.librarySearch.isVisible())) await this.button('Components (A)').click();
        await expect(this.librarySearch).toBeVisible();
    }
    /** Hides the library if it is showing: on a wide window it opens over the app's left side */
    async closeLibrary(): Promise<void> {
        if (await this.librarySearch.isVisible()) await this.button('Close the components').click();
        await expect(this.librarySearch).toBeHidden();
    }
    /** The tool the page is on: use, move, select or place */
    tool(): Promise<unknown> {
        return this.page.evaluate('window.magneticShell.tool()');
    }
}

/**
 * An app open on its own at /apps/<id>, as a person given it sees it: with no editor, its frame is the page's only
 * runtime frame
 */
export class AppPage {
    readonly app: FrameLocator;
    constructor(readonly page: Page) {
        this.app = page.frameLocator('iframe').last();
    }
}

const LOGS = process.env['MAGNETIC_E2E_LOGS'] ?? 'e2e-logs';
/** The categories the pages report to their console (localStorage['punyts.report']): MAGNETIC_E2E_REPORT, info, error and stack by default */
const PAGE_REPORT = process.env['MAGNETIC_E2E_REPORT'] ?? 'info,error,stack';

/** Marks a test's start or end in the server's log */
async function mark(phase: 'start' | 'end', title: string): Promise<void> {
    await fetch(`${CONTROL}/mark`, { method: 'POST', body: JSON.stringify({ phase, title }) }).catch(() => undefined);
}

export const test = base.extend<{ home: HomePage; signInPage: SignInPage; reportLogs: void }>({
    /**
     * Every test: the pages report the categories to their console, which goes to e2e-logs/browser.log under the test's
     * title, and the server's log marks where the test starts and ends
     */
    reportLogs: [async ({ context }, use, info) => {
        const title = `[${info.project.name}] ${info.titlePath.slice(1).join(' > ')}`;
        const lines: string[] = [];
        await context.addInitScript((categories) => {
            try {
                localStorage.setItem('punyts.report', categories);
            } catch {
                // a page whose storage is closed (an opaque origin) reports nothing
            }
        }, PAGE_REPORT);
        const listen = (page: Page): void => {
            page.on('console', (message) => lines.push(`${message.type()}\t${page.url().replace(/\?.*$/, '')}\t${message.text()}`));
        };
        context.pages().forEach(listen);
        context.on('page', listen);
        await mark('start', title);
        const started = Date.now();
        await use();
        await mark('end', title);
        mkdirSync(LOGS, { recursive: true });
        appendFileSync(`${LOGS}/browser.log`, `=== ${title} (${Date.now() - started} ms, ${info.status})\n${lines.join('\n')}${lines.length ? '\n' : ''}`);
    }, { auto: true }],
    home: async ({ page }, use) => use(new HomePage(page)),
    signInPage: async ({ page }, use) => use(new SignInPage(page))
});
export { expect };
