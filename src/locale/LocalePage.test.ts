import type { PreviewBrowser } from '@punyts/stateui-mcp';
import type { TestDatabase } from '@punyts/stateui-pg/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hearingIds } from '../http/raised.js';
import { contractGaps } from '../pages/PageSpec.js';
import { startMagnetic } from '../server/startMagnetic.js';
import type { RunningMagnetic } from '../server/startMagnetic.js';
import { magneticTestDatabase } from '../testing/testDb.js';
import { LOCALE, LOCALE_HEARING } from './LocalePage.js';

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
        expect(home.root['children']['languages']).toMatchObject({ component: 'list', '<-items': '$.data.locale.languages' });
        // A text's rows grow with it: one column, the text whole on as many lines as it needs
        expect(home.root['children']['rows']).toMatchObject({ component: 'recordGrid', '<-records': '$.data.locale.rows', theme: { recordgrid: { itemmin: '100%' } } });
        expect(home.root['children']['rows']['row']['children']['base']).toEqual({ component: 'text', '<-_text': '$row.base' });
        // Each Translate is named with its language
        expect(home.root['children']['languages']['row']['children']['translate']).toMatchObject({ '<-_title': '$row.translate' });
        expect(home.root['children']['choices']['layout']).toMatchObject({ type: 'row', collapseBelow: 'sm' });
    }, 60_000);
});
