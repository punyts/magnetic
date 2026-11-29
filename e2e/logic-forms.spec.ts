import type { Locator, Page } from '@playwright/test';
import { EditorPage, canvasPage, expect, signIn, test, uniqueName } from './fixtures.js';

/**
 * The Logic view's forms (docs/design/magnetic-editor-logic-forms.md, F1 to F5): a unit is made and edited as lines in
 * the side panel, saved through POST views/logic, and runs as its JSON would. Each test makes its own app through the
 * tools (a mock agent turn) and drives the app's state through the views routes, as the server runs its rules.
 */

test.describe('Logic as forms', () => {
    test.skip(({ viewport }) => (viewport?.width ?? 1440) < 760, 'The forms are driven at desktop size; the side panel is a sheet on a phone');

    let editor: EditorPage;
    let views: string;

    test.beforeEach(async ({ context, home }, info) => {
        await signIn(context, 'alice');
        await home.goto();
        editor = await home.makeApp(uniqueName(info, 'forms'));
        await editor.ask('Home words');
        await editor.button('Close the chat').click();
        views = `/edit/${editor.appId}/views`;
    });

    const logicPage = (page: Page): Locator => canvasPage(page, 'Logic');
    const side = (page: Page): Locator => page.getByRole('region', { name: 'Details' });
    const card = (page: Page, lane: 'Server' | 'Browser', unit: string): Locator => logicPage(page).getByRole('group', { name: lane, exact: true }).locator('ui-card').filter({ hasText: unit });

    async function pickLogic(page: Page): Promise<void> {
        await editor.editor.getByRole('radio', { name: 'Logic' }).click();
        await expect(page.locator('body')).toHaveAttribute('data-view', 'logic');
    }

    /** A new unit of a kind, opened at the side as an empty form */
    async function newUnit(page: Page, kind: 'Rule' | 'Machine' | 'Lookup table' | 'Compute', name: string): Promise<void> {
        await logicPage(page).getByRole('combobox', { name: 'Kind' }).selectOption({ label: kind });
        await logicPage(page).getByRole('textbox', { name: 'Its name' }).fill(name);
        await logicPage(page).getByRole('button', { name: 'New', exact: true }).click();
        await expect(side(page).getByRole('button', { name: 'Edit as JSON', exact: true })).toBeVisible();
    }

    /**
     * A control of the form: the list draws only the lines in view, so it is scrolled down a screen at a time until the
     * line is drawn
     */
    async function control(page: Page, found: Locator): Promise<Locator> {
        for (let step = 0; step < 20 && (await found.count()) === 0; step += 1) {
            await side(page).locator('ui-list').evaluate((list) => {
                const walk = (root: Element | ShadowRoot): void => {
                    for (const each of Array.from(root.querySelectorAll('*'))) {
                        if (each.scrollHeight > each.clientHeight + 1 && getComputedStyle(each).overflowY !== 'visible' && getComputedStyle(each).overflowY !== 'hidden') each.scrollTop += each.clientHeight;
                        if (each.shadowRoot) walk(each.shadowRoot);
                    }
                };
                walk(list.shadowRoot ?? list);
            });
            await page.waitForTimeout(50);
        }
        return found;
    }
    const choose = async (page: Page, name: string, label: string, which: 'first' | 'last' = 'first'): Promise<void> => {
        const all = side(page).getByRole('combobox', { name, exact: true });
        await (await control(page, which === 'first' ? all.first() : all.last())).selectOption({ label });
    };
    const fill = async (page: Page, name: string, value: string, which: 'first' | 'last' = 'first'): Promise<void> => {
        const all = side(page).getByRole('textbox', { name, exact: true });
        await (await control(page, which === 'first' ? all.first() : all.last())).fill(value);
    };
    const press = async (page: Page, name: string): Promise<void> => {
        await (await control(page, side(page).getByRole('button', { name, exact: true }).first())).click();
    };
    const save = async (page: Page): Promise<void> => {
        await side(page).getByRole('button', { name: 'Save', exact: true }).click();
    };

    /** Sets a value of the app's state on the server, where its rules run */
    async function setState(page: Page, path: string, value: unknown): Promise<number> {
        const answer = await page.request.post(`${views}/state`, { data: { path, value } });
        return answer.status();
    }
    async function state(page: Page, path: string): Promise<unknown> {
        const answer = await page.request.get(`${views}/state?path=${encodeURIComponent(path)}`);
        return ((await answer.json()) as { value: unknown }).value;
    }

    test('F1: a rule made by form runs when its value changes; Edit as JSON shows it and Back to the form returns; a query opens as JSON', async ({ page }) => {
        // Arrange
        await pickLogic(page);
        await newUnit(page, 'Rule', 'echo');

        // Act: When a value changes ($.data.picked), Set $.data.seen To the expression $value
        await choose(page, 'When', 'A value changes');
        await choose(page, 'Which value', 'A path typed');
        await fill(page, 'Path', '$.data.picked');
        await press(page, 'Add a sentence');
        await choose(page, 'Which value', 'A path typed', 'last');
        await fill(page, 'Path', '$.data.seen', 'last');
        await choose(page, 'To', 'Expression');
        await fill(page, 'Expression', '$value');
        await press(page, 'Edit as JSON');

        // Assert: the JSON the form writes, and the form again from it
        await expect(side(page).getByRole('textbox', { name: 'rules.echo' })).toHaveValue(/"target": "\$\.data\.seen"/);
        await press(page, 'Back to the form');
        await expect(side(page).getByRole('combobox', { name: 'When', exact: true })).toBeVisible();

        // Act: saved, then the value changed
        await save(page);
        await expect(card(page, 'Server', 'echo')).toBeVisible();
        expect(await setState(page, '$.data.picked', 'hello')).toBe(200);

        // Assert: the rule ran
        await expect.poll(() => state(page, '$.data.seen')).toBe('hello');

        // Act: a unit with a query, written through the route, opened
        const read = (await (await page.request.get(`${views}/logic`)).json()) as { revision: number };
        const made = await page.request.post(`${views}/logic`, { data: { unit: 'rules.finds', revision: read.revision, value: { when: { path: '$.data.picked' }, do: [{ command: 'query', from: '$.data.books', into: '$.data.found' }] } } });
        expect(made.status(), await made.text()).toBe(200);
        await page.reload();
        await pickLogic(page);
        await card(page, 'Server', 'finds').click();

        // Assert: its JSON, with the note naming what the form does not show
        await expect(side(page).getByRole('textbox', { name: 'rules.finds' })).toBeVisible();
        await expect(side(page)).toContainText('The form does not show');
    });

    test('F2: a guard made by form refuses a change, and its card has no browser lane', async ({ page }) => {
        // Arrange
        await pickLogic(page);
        expect(await setState(page, '$.data.count', '1')).toBe(200);
        await newUnit(page, 'Rule', 'noZero');

        // Act: When $.data.count changes and Is 0, Refuse saying why
        await choose(page, 'When', 'A value changes');
        await choose(page, 'Which value', 'A path typed');
        await fill(page, 'Path', '$.data.count');
        await choose(page, 'Add a condition', 'Is');
        await fill(page, 'Is', '0');
        await press(page, 'Add a sentence');
        await choose(page, 'Does', 'Refuse the change');
        await fill(page, 'Saying', 'The count is never zero');
        await save(page);

        // Assert: on the server only
        await expect(card(page, 'Server', 'noZero')).toBeVisible();
        await expect(card(page, 'Server', 'noZero').getByRole('button', { name: 'Move to the browser', exact: true })).toHaveCount(0);

        // Act and Assert: a change to 0 is refused, and the count stays
        await setState(page, '$.data.count', '0');
        await expect.poll(() => state(page, '$.data.count')).toBe('1');
    });

    test('F3: a machine of two transitions moves from idle to done and back', async ({ page }) => {
        // Arrange
        await pickLogic(page);
        await newUnit(page, 'Machine', 'flow');

        // Act: its state at $.data.status, starting in idle; idle → done and done → idle when $.data.go changes
        await choose(page, 'Holds its state at', 'A path typed');
        await fill(page, 'Path', '$.data.status');
        await fill(page, 'Starts in', 'idle');
        await press(page, 'Add a transition');
        await choose(page, 'When', 'A value changes');
        await choose(page, 'Which value', 'A path typed');
        await fill(page, 'Path', '$.data.go', 'last');
        await fill(page, 'To (left empty, it stays)', 'done');
        await press(page, 'Add a transition');
        await choose(page, 'From', 'done', 'last');
        await choose(page, 'When', 'A value changes', 'last');
        await choose(page, 'Which value', 'A path typed', 'last');
        await fill(page, 'Path', '$.data.go', 'last');
        await fill(page, 'To (left empty, it stays)', 'idle', 'last');
        await save(page);
        await expect(card(page, 'Server', 'flow')).toBeVisible();

        // Act and Assert
        await setState(page, '$.data.go', 1);
        await expect.poll(() => state(page, '$.data.status')).toBe('done');
        await setState(page, '$.data.go', 2);
        await expect.poll(() => state(page, '$.data.status')).toBe('idle');
    });

    test('F4: a table with a break gives the fee of two totals, and a gap on Save is said on its rows', async ({ page }) => {
        // Arrange
        await pickLogic(page);
        await newUnit(page, 'Lookup table', 'fees');

        // Act: one input, $.data.total in ranges broken at 50, one output $.data.fee, and one row under 50
        await press(page, 'Add an input');
        await choose(page, 'Reads', 'A path typed');
        await fill(page, 'Path', '$.data.total');
        await choose(page, 'What it is', 'Number ranges');
        await press(page, 'Add a break');
        await fill(page, 'Break', '50');
        await press(page, 'Add an output');
        await choose(page, 'Writes', 'A path typed');
        await fill(page, 'Path', '$.data.fee', 'last');
        await press(page, 'Add a row');
        // The row's first bucket, under 50 (the choice's first option is Choose…)
        await (await control(page, side(page).getByRole('combobox', { name: 'When input1', exact: true }).first())).selectOption({ index: 1 });
        await fill(page, 'Value', '5');
        await save(page);

        // Assert: refused, said on the rows: no row covers 50 and more
        await expect(side(page)).toContainText('Rows');
        await expect(card(page, 'Server', 'fees')).toHaveCount(0);

        // Act: a second row covers the rest
        await press(page, 'Add a row');
        await fill(page, 'Value', '0', 'last');
        await save(page);
        await expect(card(page, 'Server', 'fees')).toBeVisible();

        // Assert
        await setState(page, '$.data.total', 20);
        await expect.poll(() => state(page, '$.data.fee')).toBe('5');
        await setState(page, '$.data.total', 80);
        await expect.poll(() => state(page, '$.data.fee')).toBe('0');
    });

    test('F5: a compute naming a function the app has not installed opens as a form with its run as a typed path, and writes back unchanged', async ({ page }) => {
        // Arrange: the e2e server installs no functions, so the compute names one the agent would answer (Risk 6)
        const unit = { inputs: { total: '$.data.total' }, run: '$.functions.shop.fee', outputs: { fee: '$.data.fee' } };
        const read = (await (await page.request.get(`${views}/logic`)).json()) as { revision: number; functions: unknown[] };
        expect(Array.isArray(read.functions)).toBe(true);
        const made = await page.request.post(`${views}/logic`, { data: { unit: 'computes.fee', revision: read.revision, value: unit } });
        expect(made.status(), await made.text()).toBe(200);

        // Act
        await pickLogic(page);
        await card(page, 'Server', 'fee').click();

        // Assert: a form, whose JSON is the unit as written
        await expect(side(page).getByRole('button', { name: 'Edit as JSON', exact: true })).toBeVisible();
        await press(page, 'Edit as JSON');
        await expect(side(page).getByRole('textbox', { name: 'computes.fee' })).toHaveValue(JSON.stringify(unit, null, 2));
    });
});
