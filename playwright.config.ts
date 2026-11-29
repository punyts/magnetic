import { defineConfig } from '@playwright/test';

/**
 * Magnetic's whole UI, as a person uses it (docs/design/magnetic-m8.md, N1). `npm run e2e` builds and runs it; the
 * suite starts its own server (e2e/server.mjs) on a fresh schema of the test database, with dev users, the mock
 * provider and the scripted agent. Each spec runs at desktop size and at a phone's.
 */
const port = Number(process.env['MAGNETIC_E2E_PORT'] ?? 4390);
/** Set by `e2e/shards.mjs` for each shard it runs: the shard's results and report go to a folder of its own */
const shard = process.env['MAGNETIC_E2E_SHARD'];
const own = (folder: string): string => (shard === undefined ? folder : `${folder}/shard-${shard}`);

export default defineConfig({
    testDir: './e2e',
    testMatch: '**/*.spec.ts',
    timeout: 60_000,
    expect: { timeout: 10_000 },
    fullyParallel: false,
    workers: 1,
    retries: 0,
    reporter: [['list'], ['html', { open: 'never', outputFolder: own('e2e-report') }]],
    outputDir: own('e2e-results'),
    use: {
        baseURL: `http://127.0.0.1:${port}`,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure'
    },
    projects: [
        { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
        { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 } }
    ],
    webServer: {
        command: 'node e2e/server.mjs',
        url: `http://127.0.0.1:${port}/privacy`,
        // A shard always starts its own server: one left on its port would serve an old dist
        reuseExistingServer: !process.env['CI'] && shard === undefined,
        timeout: 60_000,
        stderr: 'pipe'
    }
});
