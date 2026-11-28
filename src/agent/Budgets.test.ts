import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TestDatabase } from '@punyts/stateui-pg/testing';
import { magneticTestDatabase } from '../testing/testDb.js';
import { Budgets, costOf } from './Budgets.js';

describe('Budgets', () => {
    let test: TestDatabase;
    let now: Date;
    const clock = (): Date => now;

    beforeEach(async () => {
        test = await magneticTestDatabase();
        now = new Date('2026-11-09T10:00:00Z');
    });

    afterEach(async () => {
        await test.drop();
    });

    it('should price a request by its tokens, cached ones included', () => {
        expect(costOf('claude-opus-5-5', { input_tokens: 1_000_000, output_tokens: 0 })).toBeCloseTo(4);
        expect(costOf('claude-sonnet-5-5', { input_tokens: 0, output_tokens: 1_000_000, cache_read_input_tokens: 1_000_000 })).toBeCloseTo(10.2);
        expect(costOf('claude-unknown', { input_tokens: 1_000_000, output_tokens: 0 })).toBeCloseTo(4);
    });

    it('should add $10 for every 1,000 web searches to the price of a request, and keep the count in the ledger', async () => {
        // Arrange
        const budgets = new Budgets(test.db, { dailyPerUser: 10, monthly: 100 }, clock);
        const usage = { input_tokens: 1_000_000, output_tokens: 0, server_tool_use: { web_search_requests: 3 } };

        // Act
        const dollars = costOf('claude-opus-5-5', usage);
        const noSearch = costOf('claude-opus-5-5', { ...usage, server_tool_use: null });
        await budgets.charge(U1, dollars, { model: 'claude-opus-5-5', usage });
        await budgets.charge(U2, noSearch, { model: 'claude-opus-5-5', usage: { input_tokens: 1, output_tokens: 1 } });

        // Assert
        expect(dollars).toBeCloseTo(4.03);
        expect(noSearch).toBeCloseTo(4);
        const rows = (await test.db.query('SELECT user_id, web_searches FROM agent_request ORDER BY id')).rows;
        expect(rows).toEqual([
            { user_id: U1, web_searches: 3 },
            { user_id: U2, web_searches: null }
        ]);
    });

    const U1 = '00000000-0000-4000-8000-0000000000a1';
    const U2 = '00000000-0000-4000-8000-0000000000a2';
    const U3 = '00000000-0000-4000-8000-0000000000a3';

    it("should refuse a user over the day's budget until the next UTC day", async () => {
        const budgets = new Budgets(test.db, { dailyPerUser: 1, monthly: 100 }, clock);
        expect(await budgets.check(U1)).toBeUndefined();
        await budgets.charge(U1, 0.6);
        expect(await budgets.check(U1)).toBeUndefined();
        await budgets.charge(U1, 0.6);
        expect(await budgets.check(U1)).toMatch(/today's agent budget/);
        expect(await budgets.check(U2)).toBeUndefined();
        now = new Date('2026-11-10T00:00:01Z');
        expect(await budgets.check(U1)).toBeUndefined();
    });

    it("should refuse everyone once the month's budget is spent, and keep it in the ledger", async () => {
        const budgets = new Budgets(test.db, { dailyPerUser: 10, monthly: 3 }, clock);
        await budgets.charge(U1, 2, { model: 'claude-haiku-5-5', usage: { input_tokens: 10, output_tokens: 5 } });
        await budgets.charge(U2, 1);
        expect(await budgets.check(U3)).toMatch(/budget for this month/);
        const again = new Budgets(test.db, { dailyPerUser: 10, monthly: 3 }, clock);
        expect(await again.spent(U1)).toEqual({ today: 2, total: 2, month: 3, bought: 0 });
        const rows = (await test.db.query('SELECT user_id, model, input_tokens, dollars FROM agent_request ORDER BY id')).rows;
        expect(rows).toEqual([
            { user_id: U1, model: 'claude-haiku-5-5', input_tokens: 10, dollars: 2 },
            { user_id: U2, model: null, input_tokens: null, dollars: 1 }
        ]);
    });

    it("should refuse a user who has spent their one-time allowance, whatever the day or month", async () => {
        const budgets = new Budgets(test.db, { perUserTotal: 5, monthly: 100 }, clock);
        await budgets.charge(U1, 3);
        now = new Date('2026-12-02T10:00:00Z');
        expect(await budgets.check(U1)).toBeUndefined();
        await budgets.charge(U1, 2.5);
        expect(await budgets.check(U1)).toContain('your $5 of agent use');
        expect(await budgets.check(U2)).toBeUndefined();
        now = new Date('2027-03-01T10:00:00Z');
        expect(await budgets.check(U1)).toContain('your $5 of agent use');
        expect(await budgets.spent(U1)).toEqual({ today: 0, total: 5.5, month: 0, bought: 0 });
    });

    it('should give the allowance only to the first people to sign in, and let the others buy agent use', async () => {
        // Arrange: three people, in the order they first signed in
        for (const [id, at] of [[U2, '2026-11-01T00:00:00Z'], [U1, '2026-11-02T00:00:00Z'], [U3, '2026-11-03T00:00:00Z']] as const) {
            await test.db.query('INSERT INTO app_user (id, name, created_at) VALUES ($1, $2, $3)', [id, id.slice(-2), at]);
        }
        const budgets = new Budgets(test.db, { perUserTotal: 5, allowanceUsers: 2, monthly: 100, canBuy: true }, clock);

        // Act + Assert
        expect(await budgets.allowanceOf(U2)).toBe(5);
        expect(await budgets.allowanceOf(U1)).toBe(5);
        expect(await budgets.allowanceOf(U3)).toBe(0);
        expect(await budgets.check(U1)).toBeUndefined();
        expect(await budgets.check(U3)).toBe('The free agent use of this beta went to its first 2 people. Add more under Agent use on Your apps. Everything else still works: your apps, editing by hand and sharing.');
        await test.db.query("INSERT INTO agent_credit (id, user_id, kind, dollars, provider, provider_ref) VALUES (gen_random_uuid(), $1, 'payment', 10, 'stripe', 'cs_1')", [U3]);
        expect(await budgets.check(U3)).toBeUndefined();
        expect(await new Budgets(test.db, { perUserTotal: 5, monthly: 100 }, clock).allowanceOf(U3)).toBe(5);
    });

    it('should count only this month toward the monthly budget', async () => {
        const budgets = new Budgets(test.db, { dailyPerUser: 10, monthly: 100 }, clock);
        await budgets.charge(U1, 1);
        now = new Date('2026-12-01T10:00:00Z');
        await budgets.charge(U1, 2);
        expect(await budgets.spent(U1)).toEqual({ today: 2, total: 3, month: 2, bought: 0 });
    });
});
