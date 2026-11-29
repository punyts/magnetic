// Runs the Playwright suite in lanes side by side, each with its own server (e2e/server.mjs) on its own ports and its
// own schema of the test database, so the suite's one-worker rule holds inside each lane. The work is a queue of
// items, one spec file in one project each: every lane takes the next item when it finishes one, so the lanes end
// close together. Items run longest first by the times of earlier runs (e2e-timings.json, not committed); an item
// with no time yet goes first.
//   node e2e/shards.mjs [playwright args…]   (npm run e2e builds first, then runs this; the args choose the tests,
//                                            as for `playwright test`)
// MAGNETIC_E2E_SHARDS: how many lanes (default 4). MAGNETIC_E2E_PORT: the first lane's port (default 4390); lane n
// uses that + 10·(n−1), and each server takes four ports from its own. Each lane writes its Playwright output to
// e2e-logs/shard-n/playwright.log, its server and browser logs beside it; the report of all items is e2e-report.
import { spawn } from 'node:child_process';
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const lanes = Math.max(1, Number(process.env.MAGNETIC_E2E_SHARDS ?? 4));
const firstPort = Number(process.env.MAGNETIC_E2E_PORT ?? 4390);
const args = process.argv.slice(2);
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const TIMINGS = 'e2e-timings.json';
for (const folder of ['e2e-logs', 'e2e-results', 'e2e-report', 'e2e-blobs']) rmSync(folder, { recursive: true, force: true });

/** Runs the Playwright CLI; resolves with its exit code and its output, written to `out` as it comes when given */
function playwright(cliArgs, env, out) {
    return new Promise((resolve) => {
        const child = spawn(process.execPath, [cli, ...cliArgs], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
        let text = '';
        const take = (chunk) => {
            text += chunk;
            out?.write(chunk);
        };
        child.stdout.on('data', take);
        child.stderr.on('data', take);
        child.on('close', (code) => resolve({ code: code ?? 1, text }));
    });
}

// The items: each spec file of each project the args choose, as `--list` finds them (it starts no server)
const listed = await playwright(['test', '--list', '--reporter=json', ...args], { MAGNETIC_E2E_SERVER: 'external' });
const suites = (() => {
    try {
        return JSON.parse(listed.text.slice(listed.text.indexOf('{'))).suites ?? [];
    } catch {
        process.stderr.write(listed.text);
        process.exit(1);
    }
})();
const items = new Map();
const walk = (suite, file) => {
    for (const spec of suite.specs ?? []) for (const test of spec.tests) items.set(`${test.projectName} › ${file}`, { project: test.projectName, file });
    for (const inner of suite.suites ?? []) walk(inner, file);
};
for (const suite of suites) walk(suite, suite.file);
const timings = existsSync(TIMINGS) ? JSON.parse(readFileSync(TIMINGS, 'utf8')) : {};
const queue = [...items.entries()].sort(([a], [b]) => (timings[b] ?? Infinity) - (timings[a] ?? Infinity));
if (queue.length === 0) {
    process.stdout.write('No tests match.\n');
    process.exit(1);
}

/** Starts a lane's server and waits until it answers; it stops when its stdin ends */
async function startServer(port, logs) {
    const out = createWriteStream(`${logs}/server-output.log`);
    const child = spawn(process.execPath, ['e2e/server.mjs'], {
        env: { ...process.env, MAGNETIC_E2E_PORT: String(port), MAGNETIC_E2E_LOGS: logs, MAGNETIC_E2E_STOP_ON_STDIN: '1' },
        stdio: ['pipe', 'pipe', 'pipe']
    });
    child.stdout.pipe(out);
    child.stderr.pipe(out);
    const closed = new Promise((resolve) => child.on('close', resolve));
    const deadline = Date.now() + 60_000;
    for (;;) {
        if (child.exitCode !== null) throw new Error(`The server on ${port} stopped; see ${logs}/server-output.log`);
        const up = await fetch(`http://127.0.0.1:${port}/privacy`).then((response) => response.ok, () => false);
        if (up) break;
        if (Date.now() > deadline) throw new Error(`The server on ${port} did not answer in 60 s; see ${logs}/server-output.log`);
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return { stop: () => (child.stdin.end(), closed) };
}

const servers = [];
process.on('SIGINT', () => {
    for (const server of servers) void server.stop();
});

const started = Date.now();
const results = await Promise.all(
    Array.from({ length: Math.min(lanes, queue.length) }, async (_, index) => {
        const n = index + 1;
        const port = firstPort + 10 * index;
        const logs = `e2e-logs/shard-${n}`;
        mkdirSync(logs, { recursive: true });
        const out = createWriteStream(`${logs}/playwright.log`);
        const lane = { n, ran: 0, totals: {}, failures: [], failed: false, ms: 0 };
        let server;
        try {
            server = await startServer(port, logs);
        } catch (error) {
            out.end(String(error));
            return { ...lane, failed: true, failures: [String(error.message)] };
        }
        servers.push(server);
        const laneStart = Date.now();
        for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
            const [key, { project, file }] = next;
            const name = `${project}-${file.replace(/\.spec\.ts$/, '').replace(/[^\w-]+/g, '_')}`;
            const list = `e2e-logs/${name}.list`;
            writeFileSync(list, `[${project}] › ${file}\n`);
            out.write(`\n== ${key}\n`);
            const itemStart = Date.now();
            const run = await playwright(['test', '--test-list', list, ...args], { MAGNETIC_E2E_PORT: String(port), MAGNETIC_E2E_LOGS: logs, MAGNETIC_E2E_SERVER: 'external', MAGNETIC_E2E_ITEM: name }, out);
            timings[key] = Date.now() - itemStart;
            lane.ran += 1;
            // The list reporter's totals ("12 passed (3.1m)", "1 failed", …) and its failures ("1) [desktop] › …")
            for (const match of run.text.matchAll(/^\s+(\d+) (passed|failed|flaky|skipped|did not run|interrupted)/gm)) lane.totals[match[2]] = (lane.totals[match[2]] ?? 0) + Number(match[1]);
            for (const line of run.text.split('\n')) if (/^\s+\d+\) \[/.test(line) && !lane.failures.includes(line.trim())) lane.failures.push(line.trim());
            if (run.code !== 0) lane.failed = true;
        }
        lane.ms = Date.now() - laneStart;
        await server.stop();
        await new Promise((resolve) => out.end(resolve));
        return lane;
    })
);

writeFileSync(TIMINGS, `${JSON.stringify(timings, null, 4)}\n`);
// One report of every item, from the blob each run left in a folder of its own (a blob reporter empties its folder)
if (existsSync('e2e-blobs')) {
    mkdirSync('e2e-blobs/all', { recursive: true });
    for (const folder of readdirSync('e2e-blobs')) {
        const zip = `e2e-blobs/${folder}/${folder}.zip`;
        if (existsSync(zip)) copyFileSync(zip, `e2e-blobs/all/${folder}.zip`);
    }
    await playwright(['merge-reports', '--reporter', 'html', 'e2e-blobs/all'], { PLAYWRIGHT_HTML_OUTPUT_DIR: 'e2e-report', PLAYWRIGHT_HTML_OPEN: 'never' });
}

let failed = false;
for (const lane of results) {
    const totals = Object.entries(lane.totals).map(([what, count]) => `${count} ${what}`).join(', ');
    process.stdout.write(`shard ${lane.n}/${lanes}: ${lane.ran} items in ${(lane.ms / 60000).toFixed(1)} min, ${totals || 'no totals'}\n`);
    for (const failure of lane.failures) process.stdout.write(`  ${failure}\n`);
    if (lane.failed) failed = true;
}
process.stdout.write(`${lanes} shards in ${((Date.now() - started) / 60000).toFixed(1)} min; logs in e2e-logs/shard-n, the report in e2e-report\n`);
process.exit(failed ? 1 : 0);
