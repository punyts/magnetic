import { M2_SPECS } from './registry.js';
import { m2TestServer } from './testing.js';
import type { M2TestServer } from './testing.js';

/** Each page of magnetic2 made the way an admin's draft is, then checked as a publish checks it */
describe("magnetic2's pages", () => {
    let server: M2TestServer;

    beforeAll(async () => {
        server = await m2TestServer(['alice']);
    }, 60_000);

    afterAll(async () => {
        await server.stop();
    });

    it.each(M2_SPECS.map((spec) => [spec.name, spec] as const))('should make %s so that it validates and keeps its contract', async (_, spec) => {
        // Act
        const gaps = await server.check(spec);

        // Assert
        expect(gaps).toEqual([]);
    }, 120_000);
});
