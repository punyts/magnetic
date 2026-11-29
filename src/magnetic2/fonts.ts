import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { ServerResponse } from 'node:http';

/**
 * The typefaces of magnetic2's theme (src/magnetic2/theme.ts), served by Magnetic itself so the page policy's
 * `font-src 'self'` allows them: Inter 400, 500 and 600 for words, Space Grotesk 500 and 600 for headings, latin only,
 * from `@fontsource/inter` and `@fontsource/space-grotesk`
 */
const FACES: readonly { readonly family: string; readonly weight: number; readonly file: string; readonly from: string }[] = [
    { family: 'Inter', weight: 400, file: 'inter-latin-400-normal.woff2', from: '@fontsource/inter' },
    { family: 'Inter', weight: 500, file: 'inter-latin-500-normal.woff2', from: '@fontsource/inter' },
    { family: 'Inter', weight: 600, file: 'inter-latin-600-normal.woff2', from: '@fontsource/inter' },
    { family: 'Space Grotesk', weight: 500, file: 'space-grotesk-latin-500-normal.woff2', from: '@fontsource/space-grotesk' },
    { family: 'Space Grotesk', weight: 600, file: 'space-grotesk-latin-600-normal.woff2', from: '@fontsource/space-grotesk' }
];

/** Where the faces' stylesheet is served; the page shell of every /m2 address links it */
export const M2_FONTS_CSS_PATH = '/m2/assets/fonts.css';

const FONT_PATH = /^\/m2\/assets\/fonts\/([a-z0-9-]{1,60}\.woff2)$/;

/** `/m2/assets/fonts.css`: each face declared once, `font-display: swap` */
export const M2_FONTS_CSS = FACES.map(
    (face) =>
        `@font-face { font-family: '${face.family}'; font-style: normal; font-weight: ${face.weight}; font-display: swap; src: url(/m2/assets/fonts/${face.file}) format('woff2'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }`
).join('\n');

const require = createRequire(import.meta.url);
const loaded = new Map<string, Buffer>();

/** A face's file, read once from its package */
function fontFile(file: string): Buffer | undefined {
    const face = FACES.find((each) => each.file === file);
    if (face === undefined) return undefined;
    let body = loaded.get(file);
    if (body === undefined) {
        body = readFileSync(require.resolve(`${face.from}/files/${file}`));
        loaded.set(file, body);
    }
    return body;
}

/** Answers `GET /m2/assets/fonts/<file>.woff2` for one of the faces; false for any other path */
export function sendM2Font(response: ServerResponse, path: string): boolean {
    const match = FONT_PATH.exec(path);
    if (match === null) return false;
    const body = fontFile(match[1] as string);
    if (body === undefined) return false;
    response.writeHead(200, { 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'font/woff2', 'Content-Length': String(body.length), 'Cache-Control': 'public, max-age=604800' });
    response.end(body);
    return true;
}
