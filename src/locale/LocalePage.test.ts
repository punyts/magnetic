import type { PreviewBrowser } from '@punyts/stateui-mcp';
import type { TestDatabase } from '@punyts/statenet-pg/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hearingIds } from '../http/raised.js';
import { contractGaps } from '../pages/PageSpec.js';
import { startMagnetic } from '../server/startMagnetic.js';
import type { RunningMagnetic } from '../server/startMagnetic.js';
import { magneticTestDatabase } from '../testing/testDb.js';
import { LOCALE, LOCALE_HEARING, LOCALE_TOUCH_SIZES } from './LocalePage.js';

const silent = { info: () => undefined, warn: () => undefined, error: () => undefined, debug: () => undefined } as never;
const noBrowser = { open: async () => ({ rendered: false }), rendered: async () => [], screenshot: async () => ({}), interact: async () => ({}), closePage: async () => undefined, close: async () => undefined } as unknown as PreviewBrowser;

/** Every `@id` in a tree */
function idsOf(value: unknown, into: Set<string> = new Set()): Set<string> {
    if (Array.isArray(value)) for (const item of value) idsOf(item, into);
    else if (typeof value === 'object' && value !== null) {
        const record = value as Record<string, unknown>;
        if (typeof record['@id'] === 'string') into.add(record['@id']);
        for (const inner of Object.values(record)) idsOf(inner, into);
    }
    return into;
}

describe("The Locale view's page", () => {
    let magnetic: RunningMagnetic;
    let test: TestDatabase;
    let alice: string;

    beforeAll(async () => {
        test = await magneticTestDatabase();
        magnetic = await startMagnetic({ database: test.db, host: '127.0.0.1', port: 0, report: silent, devUsers: ['alice'], starter: 'none', browser: noBrowser });
        const response = await fetch(`${magnetic.origin}/signin/dev`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ user: 'alice' }).toString(), redirect: 'manual' });
        alice = (response.headers.get('set-cookie') ?? '').split(';')[0] as string;
    }, 60_000);

    afterAll(async () => {
        await magnetic.stop();
        await test.drop();
    });

    it('should serve a signed-in person the languages and the texts, in every language, with every node id of its contract, whole texts and named Translate buttons', async () => {
        // Act
        const anonymous = await fetch(`${magnetic.origin}/assets/locale.json`);
        const served = await fetch(`${magnetic.origin}/assets/locale.json`, { headers: { Cookie: alice } });
        const body = (await served.json()) as { document: { screens: { home: { root: Record<string, any>; locales?: Record<string, unknown> } } } };

        // Assert
        expect(anonymous.status).toBe(401);
        expect(served.status).toBe(200);
        const home = body.document.screens.home;
        expect(Object.keys(home.locales ?? {}).sort()).toEqual(['de', 'es', 'fr']);
        expect(contractGaps(LOCALE, body.document)).toEqual([]);
        const ids = idsOf(home.root);
        for (const id of hearingIds(LOCALE_HEARING)) expect(ids.has(id), id).toBe(true);
        expect(home.root['children']['languages']).toMatchObject({ component: 'recordGrid', '<-records': '$.data.locale.languages', theme: { recordgrid: { itemmin: '100%' } } });
        // A text's rows grow with it: one column, the text whole on as many lines as it needs
        expect(home.root['children']['rows']).toMatchObject({ component: 'recordGrid', '<-records': '$.data.locale.rows', theme: { recordgrid: { itemmin: '100%' } } });
        expect(home.root['children']['rows']['row']['children']['base']).toEqual({ component: 'text', '<-_text': '$row.base' });
        // Each Translate is named with its language
        expect(home.root['children']['languages']['row']['children']['actions']['children']['translate']).toMatchObject({ '<-_title': '$row.translate' });
        expect(home.root['children']['choices']['layout']).toMatchObject({ type: 'row', collapseBelow: 'sm' });
    }, 60_000);

    it('should let a person translate in the list, add and remove a language and remove the stale translations, each control stacked on a phone', async () => {
        // Act
        const served = await fetch(`${magnetic.origin}/assets/locale.json`, { headers: { Cookie: alice } });
        const root = ((await served.json()) as { document: { screens: { home: { root: Record<string, any> } } } }).document.screens.home.root;
        const children = root['children'];

        // Assert: a translation is a field of its row, heard with the row, no longer read only
        expect(children['rows']['row']['children']['value']).toEqual({ component: 'textField', titlePosition: 'hidden', '<-value': '$row.value', '<-_label': '$row.label', '<-_placeholder': '$row.placeholder', '@id': 'translationValue' });
        expect(LOCALE_HEARING['translationValue.change']).toEqual({ name: 'translation', from: 'row', merge: 'value' });
        // Each language but the default has Remove, named with the language, beside Translate; on a phone each is a line
        expect(children['languages']['row']['children']['actions']['children']['remove']).toMatchObject({ component: 'button', '<-_title': '$row.remove', '@id': 'languageRemove' });
        expect(children['languages']['row']['layout']).toMatchObject({ type: 'row', collapseBelow: 'sm' });
        expect(children['languages']['row']['children']['actions']['layout']).toMatchObject({ type: 'row', collapseBelow: 'sm' });
        // Add a language: the choice, Another code hidden until it is chosen, and Add, stacked on a phone
        expect(children['add']['layout']).toMatchObject({ type: 'row', collapseBelow: 'sm' });
        expect(children['add']['children']['newLanguage']).toMatchObject({ component: 'selectField', _label: 'Add a language', '<-options': '$.data.locale.addOptions', '@id': 'newLanguage' });
        expect(children['add']['children']['otherLanguage']).toMatchObject({ component: 'textField', _label: 'Another code', _placeholder: 'A code such as pt-BR', '@id': 'otherLanguage' });
        expect(LOCALE.own['$.data.locale.noOther']).toEqual(['otherLanguage.hidden']);
        expect(children['add']['children']['addLanguage']).toMatchObject({ component: 'button', _title: 'Add', '@id': 'addLanguage' });
        // The stale line above the languages, with Remove them
        const order = Object.keys(children);
        expect(order.indexOf('staleLine')).toBeLessThan(order.indexOf('languages'));
        expect(children['staleLine']).toMatchObject({ layout: { collapseBelow: 'sm' } });
        expect(LOCALE.own['$.data.locale.noStale']).toEqual(['staleLinePart.hidden']);
        expect(children['staleLine']['children']['removeStale']).toMatchObject({ component: 'button', _title: 'Remove them', '@id': 'removeStale' });
        // Below 760px every control of the page is a 44px touch target, the small buttons too
        expect(root['theme']).toEqual({ size: LOCALE_TOUCH_SIZES });
        expect(LOCALE_TOUCH_SIZES.control.sm).toContain('44px');
        expect(LOCALE_TOUCH_SIZES.control.md).toContain('44px');
    }, 60_000);

    it('should let a person choose the language the app is written in and make it the default with a button, below Add a language and above the texts, in every language', async () => {
        // Act
        const served = await fetch(`${magnetic.origin}/assets/locale.json`, { headers: { Cookie: alice } });
        const home = ((await served.json()) as { document: { screens: { home: { root: Record<string, any>; locales: Record<string, Record<string, any>> } } } }).document.screens.home;
        const children = home.root['children'];

        // Assert: the choice only shows the language chosen; Make it the default language saves it; one line, stacked on a phone
        expect(children['writtenIn']['layout']).toMatchObject({ type: 'row', collapseBelow: 'sm' });
        expect(children['writtenIn']['children']['defaultLanguage']).toEqual({ component: 'selectField', _label: 'The app’s texts are written in', placement: { grow: 1 }, '<-options': '$.data.locale.defaultOptions', '<-value': '$.data.locale.defaultLanguage', '@id': 'defaultLanguage' });
        expect(children['writtenIn']['children']['setDefault']).toEqual({ component: 'button', variant: 'outline', _title: 'Make it the default language', '@id': 'setDefault' });
        expect(LOCALE_HEARING['defaultLanguage.change']).toEqual({ name: 'chooseDefault' });
        expect(LOCALE_HEARING['setDefault.press']).toEqual({ name: 'setDefault' });
        const order = Object.keys(children);
        expect(order.indexOf('add')).toBeLessThan(order.indexOf('writtenIn'));
        expect(order.indexOf('writtenIn')).toBeLessThan(order.indexOf('textsTitle'));
        expect(home.locales['de']).toMatchObject({ children: { writtenIn: { children: { defaultLanguage: { _label: 'Die Texte der App sind geschrieben auf' }, setDefault: { _title: 'Zur Standardsprache machen' } } } } });
        expect(home.locales['fr']).toMatchObject({ children: { writtenIn: { children: { defaultLanguage: { _label: 'Les textes de l’app sont écrits en' }, setDefault: { _title: 'En faire la langue par défaut' } } } } });
        expect(home.locales['es']).toMatchObject({ children: { writtenIn: { children: { defaultLanguage: { _label: 'Los textos de la app están escritos en' }, setDefault: { _title: 'Hacerlo el idioma predeterminado' } } } } });
    }, 60_000);

    it('should end with Show the app in, its choice, Show on the board and Open the run page, stacked on a phone, with no address in the page, in every language', async () => {
        // Act
        const served = await fetch(`${magnetic.origin}/assets/locale.json`, { headers: { Cookie: alice } });
        const home = ((await served.json()) as { document: { screens: { home: { root: Record<string, any>; locales: Record<string, Record<string, any>> } } } }).document.screens.home;
        const children = home.root['children'];

        // Assert
        const order = Object.keys(children);
        expect(order[order.length - 1]).toBe('showIn');
        expect(children['showIn']['layout']).toMatchObject({ type: 'row', collapseBelow: 'sm' });
        expect(children['showIn']['children']['previewLanguage']).toEqual({ component: 'selectField', _label: 'Show the app in', placement: { grow: 1 }, '<-options': '$.data.locale.previewOptions', '<-value': '$.data.locale.preview', '@id': 'previewLanguage' });
        expect(children['showIn']['children']['previewBoard']).toEqual({ component: 'button', variant: 'outline', _title: 'Show on the board', '@id': 'previewBoard' });
        expect(children['showIn']['children']['previewRun']).toEqual({ component: 'button', variant: 'outline', _title: 'Open the run page', '@id': 'previewRun' });
        expect(JSON.stringify(children['showIn'])).not.toContain('/apps/');
        expect(LOCALE_HEARING['previewLanguage.change']).toEqual({ name: 'choosePreview', keep: '$.data.locale.preview' });
        expect(LOCALE_HEARING['previewBoard.press']).toEqual({ name: 'previewBoard' });
        expect(LOCALE_HEARING['previewRun.press']).toEqual({ name: 'previewRun' });
        expect(home.locales['de']).toMatchObject({ children: { showIn: { children: { previewLanguage: { _label: 'App zeigen auf' }, previewBoard: { _title: 'Auf der Arbeitsfläche zeigen' }, previewRun: { _title: 'Laufende App öffnen' } } } } });
        expect(home.locales['fr']).toMatchObject({ children: { showIn: { children: { previewLanguage: { _label: 'Afficher l’app en' }, previewBoard: { _title: 'Afficher sur la toile' }, previewRun: { _title: 'Ouvrir la page de l’app' } } } } });
        expect(home.locales['es']).toMatchObject({ children: { showIn: { children: { previewLanguage: { _label: 'Mostrar la app en' }, previewBoard: { _title: 'Mostrar en el lienzo' }, previewRun: { _title: 'Abrir la página de la app' } } } } });
    }, 60_000);
});
