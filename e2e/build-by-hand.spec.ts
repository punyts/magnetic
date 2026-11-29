import type { BrowserContext, Locator, Page } from '@playwright/test';
import { BOARD, EditorPage, HomePage, canvasPage, expect, signInNew, test, uniqueName } from './fixtures.js';

/**
 * A small "Reading list" app built with the editor's own controls alone, as a person would with a mouse and a
 * keyboard at desktop size: no request to the agent, and no call to the server but the ones the editor makes. Each
 * step is checked in the app, and the last test opens the app as a visitor sees it.
 *
 * The tests run in order on one page and one app. A step a person cannot do with the editor's controls today is a
 * `test.fixme` whose comment names what exists, what is missing and where it would go, so this file is the record of
 * what the editor can and cannot do by hand.
 */

const ACCENT = '#aa0055';
const ACCENT_RGB = 'rgb(170, 0, 85)';
const DARK_ACCENT = '#00cc88';
const DARK_ACCENT_RGB = 'rgb(0, 204, 136)';

test.describe('An app built by hand', () => {
    test.describe.configure({ mode: 'serial' });
    test.skip(({ viewport }) => (viewport?.width ?? 1440) < 760, 'Built at desktop size: on a phone the panels are sheets over the app, and a part is placed by a press on the sheet under them');

    let context: BrowserContext;
    let page: Page;
    let editor: EditorPage;
    /** A stem no other run uses: themes, models and datasets are the owner's, named once for all their apps */
    let stem: string;
    let appId: string;
    /** The dataset's name, and the name the app binds it under (camel-cased from it by the editor) */
    let dataset: string;
    let binding: string;

    test.beforeAll(async ({ browser }, info) => {
        // A person of their own: an empty workspace, and an editor no other test changed
        context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: info.project.use.viewport ?? null });
        page = await context.newPage();
        await signInNew(page, info, 'builder');
        stem = uniqueName(info, 'x').split('-').pop() as string;
        dataset = `books-${stem}`;
        binding = `books${stem.charAt(0).toUpperCase()}${stem.slice(1)}`;
    });

    test.afterAll(async () => {
        await context?.close();
    });

    // ---- What the steps use ---------------------------------------------------------------------------------------

    const inspector = (): Locator => editor.editor.getByRole('tabpanel');
    const field = (name: string): Locator => inspector().getByRole('textbox', { name, exact: true });
    const choice = (name: string): Locator => inspector().getByRole('combobox', { name, exact: true });
    const selection = (): Locator => page.locator('.inspect-layer .overlay .box.selected');
    /** The Screens panel: the innermost element of the editor that holds both its close button and its hint */
    const screensPanel = (): Locator => editor.editor.locator('*')
        .filter({ has: page.getByRole('button', { name: 'Close the screens', exact: true }) })
        .filter({ has: page.getByText('Press a screen, here or on the canvas, to work on it.') })
        .last();
    const side = (): Locator => page.getByRole('region', { name: 'Details' });
    const graph = (): Locator => canvasPage(page, 'Statenet');
    const card = (path: string): Locator => graph().locator(`[role="treeitem"][data-id="${path}"]`);
    const themePage = (): Locator => canvasPage(page, 'Theme');
    const logicPage = (): Locator => canvasPage(page, 'Logic');
    const localePage = (): Locator => canvasPage(page, 'Locale');
    /** A text's row in the Locale view: the innermost part of the page that holds the text and a translation field */
    const textRow = (base: string): Locator => localePage().locator('*')
        .filter({ has: page.getByText(base, { exact: true }) })
        .filter({ has: page.getByRole('textbox') })
        .last();

    async function pickView(name: 'Screens' | 'Statenet' | 'Theme' | 'Logic' | 'Locale'): Promise<void> {
        await editor.editor.getByRole('radio', { name }).click();
        await expect(page.locator('body')).toHaveAttribute('data-view', name.toLowerCase());
    }

    /**
     * A control of the side panel's logic form: its list draws only the lines in view, so the lists of the side panel
     * (the form's lines among them) are scrolled down a screen at a time until the line is drawn
     */
    async function formControl(control: Locator): Promise<Locator> {
        for (let step = 0; step < 20 && (await control.count()) === 0; step += 1) {
            await side().locator('ui-list').evaluateAll((lists) => {
                const walk = (root: Element | ShadowRoot): void => {
                    for (const each of Array.from(root.querySelectorAll('*'))) {
                        if (each.scrollHeight > each.clientHeight + 1 && getComputedStyle(each).overflowY !== 'visible' && getComputedStyle(each).overflowY !== 'hidden') each.scrollTop += each.clientHeight;
                        if (each.shadowRoot) walk(each.shadowRoot);
                    }
                };
                for (const list of lists) walk(list.shadowRoot ?? list);
            });
            await page.waitForTimeout(50);
        }
        return control;
    }

    /** Types a value into a field of the inspector and commits it with Enter */
    async function type(name: string, value: string): Promise<void> {
        await field(name).fill(value);
        await field(name).press('Enter');
    }

    /**
     * Places a component from the library: its card is pressed, the library (which lies over the app's left side) is
     * closed, and the app is clicked just under `below`, or at a point of the app when nothing is there yet. The part
     * placed is selected, and the inspector shows it
     */
    async function place(component: string, below: Locator | { x: number; y: number }): Promise<void> {
        await editor.openLibrary();
        await editor.librarySearch.fill(component);
        await editor.card(component).click();
        await expect.poll(() => editor.tool()).toBe('place');
        await editor.closeLibrary();
        if ('x' in below) await page.mouse.click(below.x, below.y);
        else {
            const box = (await below.boundingBox())!;
            await page.mouse.click(box.x + Math.min(box.width / 2, 200), box.y + box.height + 6);
        }
        await expect.poll(() => editor.tool()).toBe('select');
        await expect(selection()).toBeVisible();
        // The inspector is on the part placed, not still on the one selected before: its heading starts with the component
        await expect(inspector().getByText(new RegExp(`^${component.endsWith(' layout') ? 'panel' : component}\. `))).toBeVisible();
    }

    /** Selects a part of the app with the Select tool, by a click on it */
    async function select(part: Locator): Promise<void> {
        if ((await editor.tool()) !== 'select') await editor.button('Select a part of the app (S)').click();
        const box = (await part.boundingBox())!;
        await page.mouse.click(box.x + 4, box.y + box.height / 2);
        await expect(selection()).toBeVisible();
    }

    /** Waits until the board's live app has rendered the document with this text in it */
    async function rendered(text: string): Promise<void> {
        await expect
            .poll(() =>
                page.evaluate((fragment) => {
                    const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { document: unknown; revision: number } | undefined } }).stateuiHost?.snapshot?.();
                    return shown !== undefined && document.body.dataset['revision'] === String(shown.revision) && JSON.stringify(shown.document).includes(fragment);
                }, text)
            )
            .toBe(true);
    }

    const yOf = async (part: Locator): Promise<number> => (await part.boundingBox())?.y ?? Number.NaN;

    /** Chooses a card of Statenet as the keyboard does: the editor's panels may lie over it where the canvas shows it */
    async function open(path: string): Promise<void> {
        await card(path).evaluate((element) => (element as HTMLElement).focus({ preventScroll: true }));
        await page.keyboard.press('Space');
    }
    /** Presses a branch's + as the keyboard does */
    async function add(to: string): Promise<void> {
        await graph().getByRole('button', { name: `Add to ${to}`, exact: true }).evaluate((element) => (element as HTMLElement).focus({ preventScroll: true }));
        await page.keyboard.press('Enter');
    }

    /** A token's value cell in the Theme view's table, which draws only the rows in view: scrolled to, then brought into the window */
    async function tokenCell(label: string): Promise<Locator> {
        const cell = themePage().getByRole('textbox', { name: label, exact: true });
        for (let step = 0; step < 60 && (await cell.count()) === 0; step += 1) {
            await themePage().locator('ui-table').evaluate((table) => {
                const scrollers: Element[] = [];
                const walk = (root: Element | ShadowRoot): void => {
                    for (const each of Array.from(root.querySelectorAll('*'))) {
                        if (each.scrollHeight > each.clientHeight + 1 && getComputedStyle(each).overflowY !== 'hidden' && getComputedStyle(each).overflowY !== 'visible') scrollers.push(each);
                        if (each.shadowRoot) walk(each.shadowRoot);
                    }
                };
                walk(table.shadowRoot ?? table);
                for (const scroller of scrollers) scroller.scrollTop += scroller.clientHeight;
            });
            await page.waitForTimeout(50);
        }
        for (let step = 0; step < 5; step += 1) {
            await cell.scrollIntoViewIfNeeded();
            await page.waitForTimeout(100);
            const box = await cell.boundingBox();
            if (box && box.y >= 0 && box.y + box.height <= 900) break;
        }
        return cell;
    }

    /** Makes a theme of the app's own from a preset, under the name typed beside the preset */
    async function newTheme(name: string, preset: string): Promise<void> {
        const chosen = themePage().getByRole('combobox', { name: 'Theme', exact: true });
        await expect(async () => {
            if ((await chosen.inputValue({ timeout: 1000 }).catch(() => '')) !== name) {
                await themePage().getByRole('textbox', { name: 'The new theme’s name' }).fill(name);
                await themePage().getByRole('combobox', { name: 'Preset' }).selectOption({ label: preset });
                await themePage().getByRole('button', { name: 'New theme' }).click();
            }
            await expect(chosen).toHaveValue(name, { timeout: 3000 });
        }).toPass({ intervals: [500, 1000, 2000] });
    }

    const background = (part: Locator): Promise<string> => part.evaluate((element) => getComputedStyle(element).backgroundColor);

    // ---- Screens --------------------------------------------------------------------------------------------------

    test('Screens: the app is made, and parts from the library are placed, edited, moved and deleted', async () => {
        // Arrange: the app, from Your apps
        const home = new HomePage(page);
        await home.goto();
        editor = await home.makeApp(`Reading list ${stem}`);
        appId = editor.appId;
        // The blank app's hint lies over the middle of the canvas: closed, so a click there reaches the app
        await editor.button('Close this hint').click();
        const frame = (await editor.app.boundingBox())!;

        // Act: a column in the screen's body, then a heading, a field, a button, a list and a badge in it
        await place('column layout', { x: frame.x + frame.width * 0.6, y: frame.y + frame.height * 0.3 });
        await place('text', { x: frame.x + frame.width * 0.6, y: frame.y + frame.height * 0.3 });
        await type('Text', 'Reading list');
        await choice('Text role').selectOption('heading');
        const heading = editor.app.getByText('Reading list', { exact: true });
        await expect(heading).toBeVisible();

        await place('textField', heading);
        await type('Label', 'Title');
        await type('Placeholder', 'A book to read');
        // A look: the field's variant
        await choice('Variant').selectOption('soft');
        const title = editor.app.getByRole('textbox', { name: 'Title' });
        await expect(title).toHaveAttribute('placeholder', 'A book to read');
        // What the field keeps while it runs is no setting: Disabled is drawn, Touched and Dirty are not
        await expect(inspector().getByText('Disabled', { exact: true })).toBeVisible();
        await expect(inspector().getByText('Touched', { exact: true })).toHaveCount(0);
        await expect(inspector().getByText('Dirty', { exact: true })).toHaveCount(0);

        await place('button', editor.app.locator('ui-text-field'));
        await type('Title', 'Add book');
        const button = editor.app.getByRole('button', { name: 'Add book' });
        await expect(button).toBeVisible();

        await place('list', button);
        await type('Empty', 'No books yet');
        const list = editor.app.getByText('No books yet');
        await expect(list).toBeVisible();

        await place('badge', list);
        await type('Text', 'Spare');
        const badge = editor.app.getByText('Spare', { exact: true });
        await expect(badge).toBeVisible();

        // Assert: placed top to bottom in the order they were dropped
        expect(await yOf(title)).toBeGreaterThan(await yOf(heading));
        expect(await yOf(button)).toBeGreaterThan(await yOf(title));
        expect(await yOf(list)).toBeGreaterThan(await yOf(button));

        // Act and Assert: the button moved above the field with Alt+Up. The focus was in a field of the inspector: the
        // click on the app takes it out, so the keys go to the part
        await select(button);
        await expect(field('Title')).toHaveValue('Add book');
        await page.keyboard.press('Alt+ArrowUp');
        await expect.poll(async () => (await yOf(title)) - (await yOf(button))).toBeGreaterThan(0);

        // The badge deleted with the Delete key
        await select(badge);
        await expect(field('Text')).toHaveValue('Spare');
        await page.keyboard.press('Delete');
        await expect(badge).toHaveCount(0);

        // The look chosen is kept: read again when the field is selected
        await select(editor.app.locator('ui-text-field'));
        await expect(choice('Variant')).toHaveValue('soft');
    });

    test('Screens: a second screen is added and renamed, links lead between the two, and the home screen is chosen', async () => {
        // Act: a screen from the Screens panel, then a better name for it
        await editor.button('Screens (P)').click();
        const panel = screensPanel();
        const fresh = editor.editor.getByRole('textbox', { name: 'New screen', exact: true });
        await fresh.fill('extra');
        await fresh.press('Tab');
        await panel.getByRole('button', { name: 'Add', exact: true }).click();
        await expect(panel.getByText('Extra', { exact: true })).toBeVisible();
        const rename = editor.editor.getByRole('textbox', { name: 'Rename', exact: true });
        await expect(rename).toHaveValue('extra');
        await rename.fill('about');
        await rename.press('Tab');
        await panel.getByRole('button', { name: 'Rename', exact: true }).click();

        // Assert: its title follows its name
        await expect(panel.getByText('About', { exact: true })).toBeVisible();
        await expect(panel.getByText('Extra', { exact: true })).toHaveCount(0);
        await expect(page.locator(BOARD).getByRole('group', { name: 'About', exact: true })).toBeVisible();

        // Act: the new screen is the one worked on, and the live app shows it, not the home screen. A text on it, and a
        // link back to home
        await editor.button('Close the screens').click();
        await expect(editor.app.getByText('Reading list', { exact: true })).toBeHidden();
        const frame = (await editor.app.boundingBox())!;
        await place('text', { x: frame.x + frame.width * 0.6, y: frame.y + frame.height * 0.3 });
        await type('Text', 'About this list');
        const words = editor.app.getByText('About this list', { exact: true });
        await expect(words).toBeVisible();
        await place('link', words);
        await type('Text', 'Back to the list');
        await choice('Screen').selectOption('home');
        await expect(editor.app.getByText('Back to the list', { exact: true })).toBeVisible();

        // The home screen worked on again, with a link to the new one
        await editor.button('Screens (P)').click();
        await panel.getByText('Home', { exact: true }).click();
        await expect(page.locator(BOARD).getByRole('group', { name: 'Home', exact: true })).toBeVisible();
        await editor.button('Close the screens').click();
        await place('link', editor.app.getByText('No books yet'));
        await type('Text', 'About');
        await choice('Screen').selectOption('about');
        await expect(editor.app.getByText('About', { exact: true })).toBeVisible();

        // Act and Assert: the screen the app opens on is chosen, the new one and then home again
        await editor.button('Screens (P)').click();
        await panel.getByText('About', { exact: true }).click();
        await panel.getByRole('button', { name: 'Open on it', exact: true }).click();
        await expect(panel.getByText('The app opens on it', { exact: true })).toBeVisible();
        await panel.getByText('Home', { exact: true }).click();
        await panel.getByRole('button', { name: 'Open on it', exact: true }).click();
        await expect(panel.getByText('The app opens on it', { exact: true })).toBeVisible();
        await expect(panel.getByRole('button', { name: 'Open on it', exact: true })).toBeHidden();
        await editor.button('Close the screens').click();
    });

    test('Screens: a button leads to another screen when pressed', async () => {
        // Arrange: the button, whose inspector starts with what its press does
        const button = editor.app.getByRole('button', { name: 'Add book' });
        const heading = editor.app.getByText('Reading list', { exact: true });
        const about = editor.app.getByText('About this list', { exact: true });
        const goTo = choice('Go to a screen, action 1 of When pressed');
        const remove = (): Locator => inspector().getByRole('button', { name: 'Remove action 1 of When pressed', exact: true });
        const use = async (): Promise<void> => {
            await editor.button('Use the app (V)').click();
            await expect.poll(() => editor.tool()).toBe('use');
        };
        // Whether the live app rendered a document with a press that goes to About: it follows a write through its
        // sync, so a press is made only once the document it rendered (the body's revision) has the change or not
        const liveGoesToAbout = (): Promise<boolean | null> =>
            page.evaluate(() => {
                const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { document: unknown; revision: number } | undefined } }).stateuiHost?.snapshot?.();
                if (shown === undefined || document.body.dataset['revision'] !== String(shown.revision)) return null;
                return JSON.stringify(shown.document).includes('"command":"navigate","target":"about"');
            });
        await select(button);
        await expect(field('Title')).toHaveValue('Add book');
        await expect(inspector().getByText('When pressed', { exact: true })).toBeVisible();

        // Act: When pressed › Add… › Go to a screen, Screen: About
        await choice('Add…').selectOption({ label: 'Go to a screen' });
        await goTo.selectOption({ label: 'Go to About' });
        await expect(inspector().getByRole('button', { name: 'Undo: Go to a screen', exact: true })).toBeVisible();

        // Assert: used, the app shows About when the button is pressed, once the live app has the write
        await expect.poll(liveGoesToAbout).toBe(true);
        await use();
        await button.click();
        await expect(about).toBeVisible();
        await expect(heading).toBeHidden();

        // Act: back to the home screen through the Screens panel, and the action removed
        await editor.button('Screens (P)').click();
        await screensPanel().getByText('Home', { exact: true }).click();
        await expect(page.locator(BOARD).getByRole('group', { name: 'Home', exact: true })).toBeVisible();
        await editor.button('Close the screens').click();
        await expect(heading).toBeVisible();
        await select(button);
        await expect(goTo).toHaveValue('about');
        await remove().click();
        await expect(goTo).toHaveCount(0);
        await expect(inspector().getByRole('button', { name: 'Undo: Remove', exact: true })).toBeVisible();

        // Assert: the press now stays on Home once the live app rendered the document without the action
        await expect.poll(liveGoesToAbout).toBe(false);
        await use();
        await button.click();
        await expect(heading).toBeVisible();
        await expect(about).toBeHidden();

        // Undo brings the action back, and it is removed again: the button is left as the next steps find it
        await select(button);
        await inspector().getByRole('button', { name: 'Undo: Remove', exact: true }).click();
        await expect(goTo).toHaveValue('about');
        await expect(inspector().getByRole('button', { name: 'Undo: Go to a screen', exact: true })).toBeVisible();
        await expect(inspector().getByRole('button', { name: 'Redo: Remove', exact: true })).toBeVisible();
        await remove().click();
        await expect(goTo).toHaveCount(0);
        await expect(inspector().getByRole('button', { name: /^Redo/ })).toBeHidden();
        await expect(heading).toBeVisible();
    });

    // ---- Theme ----------------------------------------------------------------------------------------------------

    test('Theme: a theme is made from a preset, another made the default, and a token changed for all modes and for dark only', async () => {
        // Act: the app's first theme is its default; a second one is made the default with its button
        await pickView('Theme');
        await newTheme(`paper-${stem}`, 'Moody');
        const chosen = themePage().getByRole('combobox', { name: 'Theme', exact: true });
        await expect(chosen.locator('option:checked')).toHaveText(`★ paper-${stem}`);
        await newTheme(`ink-${stem}`, 'Clean');
        await expect(chosen.locator('option:checked')).toHaveText(`ink-${stem}`);
        await themePage().getByRole('button', { name: 'Make it the default' }).click();

        // Assert
        await expect(chosen.locator('option:checked')).toHaveText(`★ ink-${stem}`);
        await expect(themePage().getByRole('button', { name: 'Make it the default' })).toBeHidden();

        // Act: the accent for all modes
        const cell = (mode: string): Promise<Locator> => tokenCell(`color.accent.base ${mode}`);
        await (await cell('All modes')).fill(ACCENT);
        await (await cell('All modes')).blur();
        // Saved, and the page says which text is now hard to read on it: the dark mode's own text on the accent
        const notice = themePage().getByRole('alert');
        await expect(notice).toContainText('hard to read: dark: color.accent.on / color.accent.base');
        await notice.getByRole('button', { name: 'Close' }).click();
        await expect(await cell('All modes')).toHaveValue(ACCENT);

        // Assert: the app's button takes it
        await pickView('Screens');
        const button = editor.app.getByRole('button', { name: 'Add book' });
        await expect.poll(() => background(button)).toBe(ACCENT_RGB);

        // Act: the accent in dark alone
        await pickView('Theme');
        await (await cell('Dark')).fill(DARK_ACCENT);
        await (await cell('Dark')).blur();

        // Assert: dark has its own value, light keeps the one it showed, and high contrast, which the theme does not
        // write, stays as shipped
        await expect(await cell('Dark')).toHaveValue(DARK_ACCENT);
        await expect(await cell('Light')).toHaveValue(ACCENT);
        await expect(await cell('High contrast')).toHaveValue('');
        await expect(await cell('All modes')).toHaveValue('');
        await pickView('Screens');
        await expect.poll(() => background(button)).toBe(ACCENT_RGB);
    });

    // ---- Statenet -------------------------------------------------------------------------------------------------

    test('Statenet: a model with fields of three types, one removed, and a dataset of it with records added and edited, bound to the app', async () => {
        // Act: the model, with its first field, then its other fields in its panel
        const model = `book-${stem}`;
        await pickView('Statenet');
        await add('$.models');
        await expect(side().getByRole('heading', { name: 'New model' })).toBeVisible();
        await side().getByRole('textbox', { name: 'Name', exact: true }).fill(model);
        await side().getByRole('textbox', { name: 'Field name' }).fill('title');
        await side().getByRole('button', { name: 'Create' }).click();
        await expect(card(`$.models.${model}`)).toBeVisible();
        await open(`$.models.${model}`);
        await expect(side().getByRole('heading', { name: model })).toBeVisible();
        for (const [name, type] of [['pages', 'number'], ['read', 'boolean'], ['notes', 'string']] as const) {
            await side().getByRole('textbox', { name: 'Field name' }).fill(name);
            await side().getByRole('combobox', { name: 'Type', exact: true }).selectOption(type);
            await side().getByRole('button', { name: 'Add the field' }).click();
            await expect(side().getByRole('combobox', { name, exact: true })).toHaveValue(type);
        }

        // A field removed, once confirmed
        page.once('dialog', (dialog) => void dialog.accept());
        await side().getByRole('button', { name: 'Remove notes' }).click();
        await expect(side().getByRole('combobox', { name: 'notes', exact: true })).toHaveCount(0);
        await expect(side().getByRole('combobox', { name: 'pages', exact: true })).toHaveValue('number');

        // Act: a dataset of the model with its first record. The form has the fields the model has now
        await add('$.data');
        await expect(side().getByRole('heading', { name: 'New dataset' })).toBeVisible();
        await side().getByRole('textbox', { name: 'Name', exact: true }).fill(dataset);
        await side().getByRole('combobox', { name: 'Model' }).selectOption(model);
        await side().getByRole('textbox', { name: 'title', exact: true }).fill('Dune');
        await side().getByRole('textbox', { name: 'pages', exact: true }).fill('612');
        await side().getByRole('textbox', { name: 'read', exact: true }).fill('true');
        await expect(side().getByRole('textbox', { name: 'notes', exact: true })).toHaveCount(0);
        await side().getByRole('button', { name: 'Create' }).click();

        // Assert: the dataset's card, and the app binds it (uses.data) under a name made from the dataset's
        await expect(card(`$.data.${dataset}`)).toBeVisible();
        await expect(card(`$.data.${dataset}`)).not.toContainText('Not used by this app');
        await expect(graph().locator(`[role="treeitem"][data-id$=".uses.data.${binding}"]`)).toBeVisible();

        // Act: a second record, and the first one's title edited in place
        await open(`$.data.${dataset}`);
        await expect(side().getByRole('heading', { name: dataset })).toBeVisible();
        await expect(side().getByRole('textbox', { name: /^.+ title$/ })).toHaveValue('Dune');
        await expect(side().getByRole('textbox', { name: /^.+ pages$/ })).toHaveValue('612');
        // A record is called by its title, not the key the store made for it
        await expect(side().getByRole('textbox', { name: 'Dune title', exact: true })).toBeVisible();
        await expect(side().getByRole('button', { name: 'Remove Dune', exact: true })).toBeVisible();
        await side().getByRole('textbox', { name: 'title', exact: true }).fill('Emma');
        await side().getByRole('textbox', { name: 'pages', exact: true }).fill('474');
        await side().getByRole('button', { name: 'Add', exact: true }).click();
        const titles = side().getByRole('textbox', { name: /^.+ title$/ });
        await expect(titles).toHaveCount(2);
        await titles.first().fill('Dune Messiah');
        await titles.first().press('Tab');
        await expect(graph()).toContainText('Saved');

        // Assert: read again when the card is opened again
        await side().getByRole('button', { name: 'Close' }).click();
        await open(`$.data.${dataset}`);
        await expect(side().getByRole('textbox', { name: /^.+ title$/ }).first()).toHaveValue('Dune Messiah');
        await expect(side().getByRole('textbox', { name: /^.+ title$/ }).nth(1)).toHaveValue('Emma');
        await side().getByRole('button', { name: 'Close' }).click();
    });

    test("Statenet: the list's items and what each row shows are chosen in its Data section, and a row pressed fills the field linked to it", async () => {
        // Arrange: the list, whose items are chosen in its Data section and not among its properties
        const list = editor.app.locator('ui-list');
        await pickView('Screens');
        await select(editor.app.getByText('No books yet'));
        await expect(inspector().getByText('Data', { exact: true })).toBeVisible();
        await expect(inspector().getByText('Items: not linked', { exact: true })).toHaveCount(0);
        await expect(choice('Shows').locator('option:checked')).toHaveText('Nothing');

        // Act: Data › Shows the dataset, which gives the list a row of one text showing the first field
        await choice('Shows').selectOption({ label: dataset });

        // Assert: the rows show the records, and Each row shows says which field
        await expect(editor.app.getByText('Dune Messiah', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Emma', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('No books yet')).toHaveCount(0);
        await expect(choice('Each row shows').locator('option:checked')).toHaveText('title');
        await expect(inspector().getByRole('button', { name: 'Undo: Shows', exact: true })).toBeVisible();

        // Act: a field under the list, its Value linked to the title of the row chosen in it
        await place('textField', list);
        await type('Label', 'Selected title');
        const picked = editor.app.getByRole('textbox', { name: 'Selected title' });
        await expect(picked).toBeVisible();
        await inspector().getByRole('button', { name: 'Link Value to state', exact: true }).click();
        const from = choice('From');
        const selectedIn = await from.locator('option', { hasText: /^Selected in / }).getAttribute('value');
        await from.selectOption(selectedIn as string);
        await choice('Field').selectOption({ label: 'title' });

        // Assert: the linked line, empty until a row is chosen, and one step to take back
        await expect(inspector().getByText(/^Value: Selected in .+ › title$/)).toBeVisible();
        await expect(inspector().getByText('Empty until a row is chosen', { exact: true })).toBeVisible();
        await expect(inspector().getByRole('button', { name: 'Undo: Link Value to state', exact: true })).toBeVisible();
        await expect(picked).toHaveValue('');
        // The same write named the list and made it select one row, and the live app has both
        await expect
            .poll(() =>
                page.evaluate(() => {
                    const shown = (window as unknown as { stateuiHost?: { snapshot?: () => { document: unknown; revision: number } | undefined } }).stateuiHost?.snapshot?.();
                    if (shown === undefined || document.body.dataset['revision'] !== String(shown.revision)) return false;
                    const text = JSON.stringify(shown.document);
                    return text.includes('"selectable":"single"') && /"<-value":"#[\w-]+\.current\.title"/.test(text);
                })
            )
            .toBe(true);

        // Act and Assert: used, a row pressed fills the field; typed into, the field changes the row, and is typed back
        await editor.button('Use the app (V)').click();
        await expect.poll(() => editor.tool()).toBe('use');
        await editor.app.getByText('Emma', { exact: true }).click();
        await expect(picked).toHaveValue('Emma');
        await picked.fill('Emma Woodhouse');
        await expect(editor.app.getByText('Emma Woodhouse', { exact: true })).toBeVisible();
        await picked.fill('Emma');
        await expect(editor.app.getByText('Emma', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Emma Woodhouse', { exact: true })).toHaveCount(0);

        // Act and Assert: Unlink leaves a plain field, which is then deleted; the list keeps its dataset and its row
        await select(picked);
        await inspector().getByRole('button', { name: 'Unlink', exact: true }).click();
        await expect(field('Value')).toHaveValue('');
        await page.keyboard.press('Delete');
        await expect(picked).toHaveCount(0);
        await select(list);
        await expect(choice('Selectable')).toHaveValue('single');
        await expect(choice('Shows').locator('option:checked')).toHaveText(dataset);
        await expect(editor.app.getByText('Dune Messiah', { exact: true })).toBeVisible();
    });

    // ---- Logic ----------------------------------------------------------------------------------------------------

    test('Logic: a text shows the count of the records and another the sum of their pages, each following when one is added; another rule is moved to the browser and deleted', async () => {
        // Act: a text under the list, its Text showing a computed value: the count of the dataset
        await pickView('Screens');
        await place('text', editor.app.locator('ui-list'));
        await type('Text', 'Count');
        await inspector().getByRole('button', { name: 'Link Text to state', exact: true }).click();
        await choice('From').selectOption({ label: 'Shows a computed value' });
        await choice('Field').selectOption({ label: `Count of ${dataset}` });

        // Assert: the line says what the text shows, and the app shows the two records' count
        await expect(inspector().getByText(`Text: Count of ${dataset}`, { exact: true })).toBeVisible();
        await expect(editor.app.getByText('2', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Count', { exact: true })).toHaveCount(0);

        // Act: a second text under the count, showing the sum of the records' pages, a number field of the model
        await place('text', editor.app.getByText('2', { exact: true }));
        await type('Text', 'Total');
        await inspector().getByRole('button', { name: 'Link Text to state', exact: true }).click();
        await choice('From').selectOption({ label: 'Shows a computed value' });
        await choice('Field').selectOption({ label: `Sum of pages in ${dataset}` });

        // Assert: the app shows 612 + 474
        await expect(inspector().getByText(`Text: Sum of pages in ${dataset}`, { exact: true })).toBeVisible();
        await expect(editor.app.getByText('1086', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('Total', { exact: true })).toHaveCount(0);

        // Assert: the Logic view shows the rule the choice wrote under the name the part was given (text2), on the server, with what it reads and writes
        await pickView('Logic');
        const lane = (name: string, unit: string): Locator => logicPage().getByRole('group', { name, exact: true }).locator('ui-card').filter({ hasText: unit });
        await expect(lane('Server', 'text2Text')).toContainText(`$.data.${binding}`);
        await expect(lane('Server', 'text2Text')).toContainText('#text2._text');

        // Act: another rule, made with the side panel's form: when a value changes, set another to a value
        await logicPage().getByRole('combobox', { name: 'Kind' }).selectOption({ label: 'Rule' });
        await logicPage().getByRole('textbox', { name: 'Its name' }).fill('scratch');
        await logicPage().getByRole('button', { name: 'New', exact: true }).click();
        await (await formControl(side().getByRole('combobox', { name: 'When', exact: true }))).selectOption({ label: 'A value changes' });
        await (await formControl(side().getByRole('combobox', { name: 'Which value', exact: true }).first())).selectOption({ label: 'A path typed' });
        await (await formControl(side().getByRole('textbox', { name: 'Path', exact: true }).first())).fill('$.data.picked');
        await (await formControl(side().getByRole('button', { name: 'Add a sentence', exact: true }))).click();
        await (await formControl(side().getByRole('combobox', { name: 'Which value', exact: true }).last())).selectOption({ label: 'A path typed' });
        await (await formControl(side().getByRole('textbox', { name: 'Path', exact: true }).last())).fill('$.data.seen');
        await (await formControl(side().getByRole('textbox', { name: 'Value', exact: true }))).fill('yes');
        await side().getByRole('button', { name: 'Save', exact: true }).click();
        await expect(lane('Server', 'scratch')).toBeVisible();
        await expect(lane('Server', 'scratch')).toContainText('$.data.seen');

        // Act and Assert: it is moved to the browser, then deleted once confirmed
        await lane('Server', 'scratch').getByRole('button', { name: 'Move to the browser', exact: true }).click();
        await expect(lane('Browser', 'scratch')).toBeVisible();
        await expect(lane('Server', 'scratch')).toHaveCount(0);
        page.once('dialog', (dialog) => void dialog.accept());
        await lane('Browser', 'scratch').getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(lane('Browser', 'scratch')).toHaveCount(0);
        await expect(lane('Server', 'text2Text')).toBeVisible();

        // Act: a third record, added in Statenet
        await pickView('Statenet');
        await open(`$.data.${dataset}`);
        await side().getByRole('textbox', { name: 'title', exact: true }).fill('Middlemarch');
        await side().getByRole('textbox', { name: 'pages', exact: true }).fill('880');
        await side().getByRole('button', { name: 'Add', exact: true }).click();
        await expect(side().getByRole('textbox', { name: /^.+ title$/ })).toHaveCount(3);
        await side().getByRole('button', { name: 'Close' }).click();

        // Assert: the rules ran again, and the texts show the new count and the new sum
        await pickView('Screens');
        await expect(editor.app.getByText('3', { exact: true })).toBeVisible();
        await expect(editor.app.getByText('2', { exact: true })).toHaveCount(0);
        await expect(editor.app.getByText('1966', { exact: true })).toBeVisible();
    });

    test('Logic: pressing Add book saves the title typed as a record of the dataset', async () => {
        // Arrange: Add book, whose When pressed offers Save a record
        await pickView('Screens');
        const button = editor.app.getByRole('button', { name: 'Add book' });
        await select(button);
        await expect(field('Title')).toHaveValue('Add book');
        const sentence = inspector().getByRole('button', { name: `Save a record into ${dataset}`, exact: true });

        // Act: Add… › Save a record. The dataset, the Title field for title and the names are chosen already; pages is a
        // number the model does not need, so it is left out and said
        await choice('Add…').selectOption({ label: 'Save a record' });
        await expect(choice('Into').locator('option:checked')).toHaveText(dataset);
        await expect(choice('title from').locator('option:checked')).toHaveText('textField · Title');
        await expect(choice('read from').locator('option:checked')).toHaveText('Nothing');
        await expect(inspector().getByText('pages is left out: an optional number is not saved from a field', { exact: true })).toBeVisible();
        await expect(choice('Then go to').locator('option:checked')).toHaveText('Stay here');
        await expect(inspector().getByRole('textbox', { name: /^Name of button/ })).toHaveValue('addBook');
        await expect(inspector().getByRole('textbox', { name: 'Name of textField · Title', exact: true })).toHaveValue(/^title/);
        await inspector().getByRole('button', { name: 'Save this', exact: true }).click();

        // Assert: the press now reads as the save, and Add… no longer offers a second one
        await expect(sentence).toBeVisible();
        await expect(choice('Add…').locator('option', { hasText: 'Save a record' })).toHaveCount(0);

        // Assert: the Logic view shows both rules, the first as what runs when the button is pressed
        await pickView('Logic');
        const lane = (unit: string): Locator => logicPage().getByRole('group', { name: 'Server', exact: true }).locator('ui-card').filter({ hasText: unit });
        await expect(lane('addBookPressed')).toContainText('Runs when addBook is pressed');
        await expect(lane('addBookSaved')).toBeVisible();

        // Act: the app as a visitor runs it, a title typed and Add book pressed
        const visitor = await context.newPage();
        try {
            await visitor.goto(`/apps/${appId}`);
            const app = visitor.locator('#alone');
            const title = app.getByRole('textbox', { name: 'Title' });
            await title.fill('Persuasion');
            await app.getByRole('button', { name: 'Add book' }).click();

            // Assert: the record is a row of the list, and the field is emptied once it is saved
            await expect(app.locator('ui-list').getByText('Persuasion', { exact: true })).toBeVisible();
            await expect(title).toHaveValue('');
        } finally {
            await visitor.close();
        }

        // Act and Assert: the sentence reopens the form with what it saved, and Cancel leaves it as it was
        await pickView('Screens');
        await select(button);
        await sentence.click();
        await expect(choice('Into').locator('option:checked')).toHaveText(dataset);
        await expect(choice('title from').locator('option:checked')).toHaveText('textField · Title');
        await expect(choice('Then go to').locator('option:checked')).toHaveText('Stay here');
        await expect(inspector().getByRole('textbox', { name: /^Name of / })).toHaveCount(0);
        await inspector().getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(sentence).toBeVisible();

        // Act: the save reopened, its clear turned off and Then go to: About, and Save this
        await sentence.click();
        await inspector().getByRole('switch', { name: 'Then clear the fields', exact: true }).click();
        await choice('Then go to').selectOption({ label: 'About' });
        await inspector().getByRole('button', { name: 'Save this', exact: true }).click();

        // Assert: still one save, and the Logic view shows the result rule rewritten under its own name
        await expect(sentence).toBeVisible();
        await pickView('Logic');
        await expect(lane('addBookPressed')).toContainText('Runs when addBook is pressed');
        await expect(lane('addBookSaved')).toContainText('navigate about');
        await expect(lane('addBookSaved')).not.toContainText('#title');
        await expect(lane('addBookSaved2')).toHaveCount(0);

        // Act: the save removed from its line once the confirm naming both rules is accepted
        await pickView('Screens');
        await select(button);
        let asked = '';
        page.once('dialog', (dialog) => {
            asked = dialog.message();
            void dialog.accept();
        });
        await inspector().getByRole('button', { name: 'Remove addBookPressed', exact: true }).click();

        // Assert: the line is gone, Add… offers Save a record again, and the Logic view lists neither rule
        await expect(sentence).toHaveCount(0);
        expect(asked).toBe('Delete the rules addBookPressed, addBookSaved?');
        await expect(choice('Add…').locator('option', { hasText: 'Save a record' })).toHaveCount(1);
        await pickView('Logic');
        await expect(lane('addBookPressed')).toHaveCount(0);
        await expect(lane('addBookSaved')).toHaveCount(0);

        // Act: the save made again as at first, for the steps after this one
        await pickView('Screens');
        await select(button);
        await choice('Add…').selectOption({ label: 'Save a record' });
        await inspector().getByRole('button', { name: 'Save this', exact: true }).click();

        // Assert: the free names are the first ones again
        await expect(sentence).toBeVisible();
        await pickView('Logic');
        await expect(lane('addBookSaved')).toContainText('#title');
        await pickView('Screens');
    });

    // ---- Locale ---------------------------------------------------------------------------------------------------

    test('Locale: a second language is added, a label translated, and the app shown in it', async () => {
        // Arrange: the Locale view, the default language first
        await pickView('Locale');
        await expect(localePage().getByText('English · en')).toBeVisible();
        await expect(localePage().getByText('Default', { exact: true })).toBeVisible();

        // Act: German added from Add a language
        await localePage().getByRole('combobox', { name: 'Add a language' }).selectOption({ label: 'German' });
        await localePage().getByRole('button', { name: 'Add', exact: true }).click();

        // Assert: held by the page until its first translation, and picked to translate into
        await expect(localePage().getByText('German · de')).toBeVisible();
        await expect(localePage().getByText('Saved with its first translation')).toBeVisible();
        await expect(localePage().getByRole('combobox', { name: 'Translate into' })).toHaveValue('de');

        // Act: the label Add book translated in its row, and the field left
        const translation = textRow('Add book').getByRole('textbox', { name: / in German$/ });
        await translation.fill('Buch hinzufügen');
        await translation.press('Tab');

        // Assert: German is the app's, with its count: the label and the texts the components translate themselves
        // (Toggle section, Show password…), not every text
        const count = localePage().getByText(/^\d+ of \d+ translated$/);
        await expect(count).toBeVisible();
        const [done, total] = ((await count.textContent()) ?? '').match(/\d+/g)!.map(Number);
        expect(done).toBeGreaterThan(1);
        expect(done).toBeLessThan(total!);
        await expect(localePage().getByText('Saved with its first translation')).toHaveCount(0);

        // Act and Assert: Only missing hides it, and shows it again once off
        const onlyMissing = localePage().getByRole('checkbox', { name: 'Only missing' });
        await onlyMissing.click();
        await expect(localePage().getByText('Add book', { exact: true })).toHaveCount(0);
        await onlyMissing.click();
        await expect(translation).toHaveValue('Buch hinzufügen');

        // Act: Show the app in › German › Show on the board
        await localePage().getByRole('combobox', { name: 'Show the app in' }).selectOption({ label: 'German' });
        await localePage().getByRole('button', { name: 'Show on the board', exact: true }).click();

        // Assert: the Screens view, the board's app in German, and the line at its top
        await expect(page.locator('body')).toHaveAttribute('data-view', 'screens');
        await expect(editor.app.getByRole('button', { name: 'Buch hinzufügen' })).toBeVisible();
        await expect(editor.editor.getByText('Shown in German', { exact: true })).toBeVisible();

        // Act: Back to English
        await editor.editor.getByRole('button', { name: 'Back to English', exact: true }).click();

        // Assert: the label in English again, and the line gone
        await expect(editor.app.getByRole('button', { name: 'Add book' })).toBeVisible();
        await expect(editor.app.getByRole('button', { name: 'Buch hinzufügen' })).toHaveCount(0);
        await expect(editor.editor.getByText('Shown in German', { exact: true })).toBeHidden();

        // Act: Open the run page, German still chosen in Show the app in
        await pickView('Locale');
        await expect(localePage().getByRole('combobox', { name: 'Show the app in' })).toHaveValue('de');
        const opened = context.waitForEvent('page');
        await localePage().getByRole('button', { name: 'Open the run page', exact: true }).click();
        const run = await opened;

        // Assert: the app on its own page, in German
        try {
            // The tab opens blank within the press and goes to the run page once the translations waiting are saved
            await run.waitForURL((url) => url.pathname === `/apps/${appId}` && url.search === '?locale=de');
            await expect(run.locator('#alone').getByRole('button', { name: 'Buch hinzufügen' })).toBeVisible();
        } finally {
            await run.close();
        }

        // Act: the label selected on the board
        await pickView('Screens');
        const addBook = editor.app.getByRole('button', { name: 'Add book', exact: true });
        await select(addBook);

        // Assert: under its Title, the Translations, whose German field holds the translation made in the Locale view
        await expect(field('Title')).toHaveValue('Add book');
        await expect(inspector().getByText('Translations', { exact: true })).toBeVisible();
        await expect(field('Title in German')).toHaveValue('Buch hinzufügen');

        // Act: the German changed there
        await type('Title in German', 'Ein Buch hinzufügen');
        await rendered('Ein Buch hinzufügen');

        // Assert: the Locale view shows it
        await pickView('Locale');
        await expect(textRow('Add book').getByRole('textbox', { name: / in German$/ })).toHaveValue('Ein Buch hinzufügen');

        // Act: the board shown in German, and the label selected there
        await localePage().getByRole('button', { name: 'Show on the board', exact: true }).click();
        await expect(page.locator('body')).toHaveAttribute('data-view', 'screens');
        const inGerman = editor.app.getByRole('button', { name: 'Ein Buch hinzufügen', exact: true });
        await expect(inGerman).toBeVisible();
        await select(inGerman);

        // Assert: the label's own field says it holds English, the board's German beside it
        await expect(field('Title (English)')).toHaveValue('Add book');
        await expect(field('Title in German')).toHaveValue('Ein Buch hinzufügen');

        // Act: back to English, and French added in the Locale view
        await editor.editor.getByRole('button', { name: 'Back to English', exact: true }).click();
        await expect(addBook).toBeVisible();
        await expect(field('Title')).toHaveValue('Add book');
        await pickView('Locale');
        await localePage().getByRole('combobox', { name: 'Add a language' }).selectOption({ label: 'French' });
        await localePage().getByRole('button', { name: 'Add', exact: true }).click();
        await expect(localePage().getByText('French · fr')).toBeVisible();
        await expect(localePage().getByText('Saved with its first translation')).toBeVisible();

        // Act: before any French translation, the label's French field in the inspector
        await pickView('Screens');
        await select(addBook);
        await expect(field('Title in French')).toHaveValue('');
        await type('Title in French', 'Ajouter un livre');
        await rendered('Ajouter un livre');

        // Assert: French is the app's, with the label translated
        await pickView('Locale');
        await expect(localePage().getByText('French · fr')).toBeVisible();
        await expect(localePage().getByText('Saved with its first translation')).toHaveCount(0);
        await localePage().getByRole('button', { name: 'Translate into French', exact: true }).click();
        await expect(textRow('Add book').getByRole('textbox', { name: / in French$/ })).toHaveValue('Ajouter un livre');
        await pickView('Screens');
    });

    // ---- The app, as a visitor sees it ----------------------------------------------------------------------------

    test('the app runs as it was built: its parts in order, its links between the screens, and its theme in light and in dark', async ({ browser }, info) => {
        // Act: the app on its own, at the screen it opens on
        await page.goto(`/apps/${appId}`);
        const app = page.locator('#alone');

        // Assert: the heading, then the button moved above the field, then the list; the badge deleted is not there
        const heading = app.getByText('Reading list', { exact: true });
        const button = app.getByRole('button', { name: 'Add book' });
        const title = app.getByRole('textbox', { name: 'Title' });
        await expect(heading).toBeVisible();
        await expect(title).toHaveAttribute('placeholder', 'A book to read');
        // The list shows the dataset's records, in the order they were added
        const rows = app.locator('ui-list');
        await expect(rows.getByText(/^(Dune Messiah|Emma|Middlemarch|Persuasion)$/)).toHaveText(['Dune Messiah', 'Emma', 'Middlemarch', 'Persuasion']);
        await expect(app.getByText('No books yet')).toHaveCount(0);
        // The text under the list shows the count of the records, Persuasion's included
        await expect(app.getByText('4', { exact: true })).toBeVisible();
        await expect(app.getByText('Spare', { exact: true })).toHaveCount(0);
        expect(await yOf(button)).toBeGreaterThan(await yOf(heading));
        expect(await yOf(title)).toBeGreaterThan(await yOf(button));
        // The default theme's accent, as set for all modes
        expect(await background(button)).toBe(ACCENT_RGB);

        // Act and Assert: the links lead to the other screen and back
        await app.getByText('About', { exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/apps/${appId}/screens/about$`));
        await expect(app.getByText('About this list', { exact: true })).toBeVisible();
        await expect(heading).toBeHidden();
        await app.getByText('Back to the list', { exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/apps/${appId}/screens/home$`));
        await expect(heading).toBeVisible();

        // Act: a fifth book added on the run page
        await title.fill('Sense and Sensibility');
        await button.click();

        // Assert: the count follows the new record, here and once the page is loaded again
        await expect(rows.getByText('Sense and Sensibility', { exact: true })).toBeVisible();
        await expect(app.getByText('5', { exact: true })).toBeVisible();
        await expect(app.getByText('4', { exact: true })).toHaveCount(0);
        await page.reload();
        await expect(app.getByText('5', { exact: true })).toBeVisible();
        await expect(app.getByText('4', { exact: true })).toHaveCount(0);

        // A visitor whose system is dark sees the accent set for dark alone
        const dark = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: info.project.use.viewport ?? null, colorScheme: 'dark', storageState: await context.storageState() });
        try {
            const night = await dark.newPage();
            await night.goto(`/apps/${appId}/screens/home`);
            const inDark = night.locator('#alone').getByRole('button', { name: 'Add book' });
            await expect(inDark).toBeVisible();
            await expect.poll(() => background(inDark)).toBe(DARK_ACCENT_RGB);
        } finally {
            await dark.close();
        }
    });
});
