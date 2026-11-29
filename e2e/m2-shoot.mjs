// Screenshots of magnetic2 (/m2) with the artboards' sample content, to compare with docs/design/boards/*.dc.html.
//   node e2e/m2-shoot.mjs <port> <out-dir> [screen...] [--phone] [--keep]
// Starts Magnetic from dist on <port> (its runtime on <port> + 100) with a schema of its own in the test database, so
// several runs on different ports never meet; loads the sample (e2e/m2-sample.ts), signs in as Avery (dark, English)
// and saves each screen's page at its artboard's size: S1 ... S16 at 1440x900, Phone and Phone2 at 390x844, as
// <out-dir>/<screen>.png. Screens default to all of them. --phone also shoots the S screens at 390x844
// (<screen>-phone.png). --keep leaves the server running (and prints its address and Avery's cookie) until Ctrl+C.
// Only S13 has the sample's waiting share and invite; payments run through a Stripe that is never called.
// The schema is dropped when it stops. Needs Node 23.6 or later (it imports the TypeScript sample as it is).
// M2_SHOOT_DEBUG=1 logs the page's console and loads; M2_SHOOT_RECTS='<selector>' logs the box, padding, font and
// colours of every element matching it (through shadow roots), to measure a shot against an artboard's source.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { startMagnetic, MockAgentModel } from '../dist/index.js';
import { magneticTestDatabase } from '../dist/testing/testDb.js';
import { M2_SAMPLE_BUDGETS, M2_SAMPLE_PAYMENTS, M2_SAMPLE_PROFILES, M2_SAMPLE_USERS, seedM2Sample, setM2SampleWaiting } from './m2-sample.ts';

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith('--')));
const [portText, outDir, ...named] = args.filter((arg) => !arg.startsWith('--'));
const port = Number(portText);
if (!Number.isInteger(port) || port <= 0 || outDir === undefined) {
    process.stderr.write('Usage: node e2e/m2-shoot.mjs <port> <out-dir> [S1 ... S16 Phone Phone2] [--phone] [--keep]\n');
    process.exit(2);
}
const SCREENS = [...Array.from({ length: 16 }, (_, index) => `S${index + 1}`), 'Phone', 'Phone2'];
const screens = named.length === 0 ? SCREENS : named;
for (const screen of screens) if (!SCREENS.includes(screen)) throw new Error(`No artboard ${screen}: ${SCREENS.join(', ')}`);
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

const silent = { info: () => undefined, warn: () => undefined, error: (message, fields) => process.stderr.write(`[magnetic] ${message} ${JSON.stringify(fields ?? {})}\n`), debug: () => undefined };
const test = await magneticTestDatabase();
let magnetic;
let browser;
const stop = async () => {
    await browser?.close().catch(() => undefined);
    await magnetic?.stop().catch(() => undefined);
    await test.drop().catch(() => undefined);
};
process.on('SIGINT', () => void stop().finally(() => process.exit(130)));
try {
    magnetic = await startMagnetic({
        database: test.db,
        host: '127.0.0.1',
        port,
        runtimePort: port + 100,
        report: silent,
        devUsers: M2_SAMPLE_USERS,
        devProfiles: M2_SAMPLE_PROFILES,
        starter: 'none',
        agent: { model: new MockAgentModel(), budgets: M2_SAMPLE_BUDGETS },
        payments: M2_SAMPLE_PAYMENTS
    });
    const sample = await seedM2Sample(magnetic, test.db);
    const origin = magnetic.origin;
    const signIn = await fetch(`${origin}/signin/dev`, { method: 'POST', redirect: 'manual', headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ user: 'avery', next: '/m2' }).toString() });
    const cookie = (signIn.headers.get('set-cookie') ?? '').split(';')[0];
    if (!cookie.includes('=')) throw new Error(`Dev sign-in of avery answered ${signIn.status}`);
    const [name, value] = [cookie.slice(0, cookie.indexOf('=')), cookie.slice(cookie.indexOf('=') + 1)];
    mkdirSync(outDir, { recursive: true });
    browser = await chromium.launch();
    const shoot = async (screen, size, file) => {
        // Only S13 shows what waits for Avery (Kim's share, Harbor Co's invite); every other screen shows her with none
        await setM2SampleWaiting(test.db, sample, screen === 'S13');
        const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, ...(size === PHONE && { isMobile: true, hasTouch: true }), colorScheme: 'dark' });
        await context.addCookies([{ name, value, url: origin }]);
        const page = await context.newPage();
        page.on('pageerror', (error) => process.stderr.write(`${screen}: ${error.message}\n`));
        if (process.env['M2_SHOOT_DEBUG']) {
            page.on('console', (message) => process.stderr.write(`${screen} console: ${message.text()}\n`));
            page.on('framenavigated', (frame) => process.stderr.write(`${screen} navigated: ${frame.url()}\n`));
        }
        // A page may load again a few times (page versions made on first sight): the shot waits until no load came for
        // 2 seconds, then for the board page in the frame's embeddedApp, its data and the fonts, and tries again when a
        // late load takes the page away
        let loaded = Date.now();
        page.on('load', () => { loaded = Date.now(); });
        await page.goto(`${origin}${sample.urls[screen]}`, { waitUntil: 'load' });
        for (let attempt = 0; ; attempt += 1) {
            try {
                while (Date.now() - loaded < 2_000) await page.waitForTimeout(250);
                await page.waitForFunction(() => document.querySelector('ui-embedded-app ui-panel, ui-embedded-app .stateui-panel') !== null, undefined, { timeout: 15_000 }).catch(() => undefined);
                await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
                await page.evaluate(() => document.fonts.ready);
                await page.waitForTimeout(300);
                break;
            } catch (error) {
                if (attempt >= 5) throw error;
                await page.waitForLoadState('load');
            }
        }
        if (process.env['M2_SHOOT_RECTS']) {
            const rects = await page.evaluate((selector) => {
                const all = [];
                const walk = (root) => { for (const element of root.querySelectorAll('*')) { if (element.matches(selector)) all.push(element); if (element.shadowRoot) walk(element.shadowRoot); } };
                walk(document);
                return all.slice(0, 40).map((element) => { const box = element.getBoundingClientRect(); const style = getComputedStyle(element); return `${element.tagName.toLowerCase()}${element.className ? '.' + String(element.className).split(' ')[0] : ''} ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} pad=${style.padding} font=${style.fontSize}/${style.lineHeight} ${style.fontFamily.slice(0, 20)} color=${style.color} bg=${style.backgroundColor}`; });
            }, process.env['M2_SHOOT_RECTS']);
            process.stderr.write(`${screen} rects:\n  ${rects.join('\n  ')}\n`);
        }
        const path = resolve(outDir, file);
        await page.screenshot({ path });
        process.stdout.write(`${path}  ${sample.urls[screen]}\n`);
        await context.close();
    };
    for (const screen of screens) {
        await shoot(screen, screen.startsWith('Phone') ? PHONE : DESKTOP, `${screen}.png`);
        if (flags.has('--phone') && screen.startsWith('S')) await shoot(screen, PHONE, `${screen}-phone.png`);
    }
    if (flags.has('--keep')) {
        process.stdout.write(`Serving ${origin} (schema ${test.schema}); Avery's cookie: ${cookie}\nAddresses: ${JSON.stringify(sample.urls, null, 1)}\nCtrl+C stops it.\n`);
        await browser.close();
        browser = undefined;
        await new Promise(() => undefined);
    }
} catch (error) {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
} finally {
    if (!flags.has('--keep') || process.exitCode === 1) await stop();
}
