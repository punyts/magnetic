// Runs the Playwright suite as shards side by side, each with its own server (e2e/server.mjs) on its own ports and
// its own schema of the test database, so the suite's one-worker rule holds inside each shard.
//   node e2e/shards.mjs [playwright args…]   (npm run e2e builds first, then runs this)
// MAGNETIC_E2E_SHARDS: how many (default 4). MAGNETIC_E2E_PORT: the first shard's port (default 4390); shard n uses
// that + 10·(n−1), and each server takes four ports from its own. Each shard writes its output to
// e2e-logs/shard-n/playwright.log, its server and browser logs beside it, and its report to e2e-report/shard-n.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, createWriteStream } from 'node:fs';
import { createRequire } from 'node:module';

const shards = Math.max(1, Number(process.env.MAGNETIC_E2E_SHARDS ?? 4));
const firstPort = Number(process.env.MAGNETIC_E2E_PORT ?? 4390);
const args = process.argv.slice(2);
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
for (const folder of ['e2e-logs', 'e2e-results', 'e2e-report']) rmSync(folder, { recursive: true, force: true });

const started = Date.now();
const runs = Array.from({ length: shards }, (_, index) => {
    const n = index + 1;
    const logs = `e2e-logs/shard-${n}`;
    mkdirSync(logs, { recursive: true });
    const out = createWriteStream(`${logs}/playwright.log`);
    const child = spawn(process.execPath, [cli, 'test', `--shard=${n}/${shards}`, ...args], {
        env: { ...process.env, MAGNETIC_E2E_SHARD: String(n), MAGNETIC_E2E_PORT: String(firstPort + 10 * index), MAGNETIC_E2E_LOGS: logs },
        stdio: ['ignore', 'pipe', 'pipe']
    });
    child.stdout.pipe(out, { end: false });
    child.stderr.pipe(out, { end: false });
    return new Promise((resolve) => child.on('close', (code) => out.end(() => resolve({ n, code: code ?? 1, logs }))));
});

const results = await Promise.all(runs);
let failed = false;
for (const { n, code, logs } of results) {
    const text = readFileSync(`${logs}/playwright.log`, 'utf8');
    // The list reporter's totals ("12 passed (3.1m)", "1 failed", "2 flaky", "3 skipped") and its failures ("[desktop] › …")
    const totals = text.split('\n').filter((line) => /^\s+\d+ (passed|failed|flaky|skipped|did not run|interrupted)/.test(line)).map((line) => line.trim());
    const failures = [...new Set(text.split('\n').filter((line) => /^\s+\d+\) \[/.test(line)).map((line) => line.trim()))];
    process.stdout.write(`shard ${n}/${shards} (exit ${code}): ${totals.join(', ') || 'no totals; see ' + logs + '/playwright.log'}\n`);
    for (const failure of failures) process.stdout.write(`  ${failure}\n`);
    if (code !== 0) failed = true;
}
process.stdout.write(`${shards} shards in ${((Date.now() - started) / 60000).toFixed(1)} min; logs in e2e-logs/shard-n, reports in e2e-report/shard-n\n`);
process.exit(failed ? 1 : 0);
