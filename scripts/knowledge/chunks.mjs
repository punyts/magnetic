// The passages of Magnetic's knowledge corpus (docs/design/magnetic-knowledge.md), made from the workspace's research:
// each `docs/research/*.md` split at its headings (`design-*.md`, design practice, of kind design; the rest research) (a long table one passage per row) and every entry of
// `docs/research/catalog.json` as one passage, with the titles of what it links to in place of their ids. The guide's
// topics are not here: statenet-server adds them from its own build. The same sources always give the same passages.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** The workspace's research folder, beside this repo */
export const RESEARCH_DIR = resolve(import.meta.dirname, '..', '..', '..', 'docs', 'research');

/** A passage's text is about this long at most: the model reads about a thousand characters, full text all of it */
const MAX_CHARS = 1500;
/** A catalog passage names at most this many linked entries */
const MAX_LINKS = 30;

/** Sections that only list where the research came from */
const SKIPPED_SECTIONS = new Set(['sources', 'references']);

const slug = (text) =>
    text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60) || 'section';

/** Markdown to plain text: links to their words, no emphasis or code marks */
const plain = (text) =>
    text
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/`/g, '')
        .replace(/\*\*/g, '')
        .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1$2')
        .trim();

const cellsOf = (line) => {
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
    return cells.map((cell) => plain(cell.trim()));
};

/** Splits a text at sentence ends into pieces of at most `MAX_CHARS` */
function pieces(text) {
    if (text.length <= MAX_CHARS) return [text];
    const out = [];
    let current = '';
    for (const sentence of text.split(/(?<=[.;:])\s+/)) {
        if (current !== '' && current.length + sentence.length + 1 > MAX_CHARS) {
            out.push(current);
            current = '';
        }
        current = current === '' ? sentence : `${current} ${sentence}`;
    }
    // A short tail joins the piece before it
    if (current !== '' && current.length < 200 && out.length > 0) out[out.length - 1] = `${out[out.length - 1]} ${current}`;
    else if (current !== '') out.push(current);
    return out;
}

/** The passages of one research file */
export function researchChunks(file, text) {
    const stem = file.replace(/\.md$/, '');
    /** Design practice (`design-*.md`) is its own kind, so a search can narrow to it */
    const kind = stem.startsWith('design-') ? 'design' : 'research';
    const chunks = [];
    const used = new Set();
    let docTitle = stem;
    const headings = [];
    let lines = [];
    const flush = () => {
        const section = lines;
        lines = [];
        if (headings.some((heading) => SKIPPED_SECTIONS.has(heading.text.toLowerCase()))) return;
        const path = headings.map((heading) => heading.text);
        const title = [docTitle, ...path].join(' › ');
        const base = `research/${stem}/${path.length === 0 ? 'intro' : slug(path.join(' '))}`;
        let n = 0;
        const add = (chunkTitle, chunkText) => {
            if (chunkText.trim() === '') return;
            let id = `${base}/${++n}`;
            while (used.has(id)) id = `${base}/${++n}`;
            used.add(id);
            chunks.push({ id, kind, source: `research/${file}`, title: chunkTitle, text: chunkText });
        };
        // Blocks: a table (its lines together) or a paragraph (lines up to a blank line)
        const blocks = [];
        for (const line of section) {
            const isTable = line.trimStart().startsWith('|');
            const last = blocks[blocks.length - 1];
            if (line.trim() === '') {
                if (last !== undefined) last.closed = true;
            } else if (last !== undefined && !last.closed && last.table === isTable) last.lines.push(line);
            else blocks.push({ table: isTable, lines: [line], closed: false });
        }
        let text = '';
        const flushText = () => {
            for (const piece of pieces(text)) add(title, piece);
            text = '';
        };
        for (const block of blocks) {
            const raw = block.lines.join('\n');
            if (block.table && raw.length > MAX_CHARS && block.lines.length > 2) {
                flushText();
                const header = cellsOf(block.lines[0]);
                for (const line of block.lines.slice(1)) {
                    const cells = cellsOf(line);
                    if (cells.every((cell) => /^:?-+:?$/.test(cell) || cell === '')) continue;
                    const fields = cells.map((cell, index) => (cell === '' ? undefined : `${header[index] ?? `column ${index + 1}`}: ${cell}`)).filter((field) => field !== undefined);
                    for (const piece of pieces(fields.join('\n'))) add(`${title} › ${cells[0] || cells[1] || 'row'}`, piece);
                }
                continue;
            }
            const paragraph = block.table ? raw.split('\n').map((line) => line.trim()).join('\n') : plain(block.lines.map((line) => line.trim()).join(' '));
            if (text !== '' && text.length + paragraph.length + 2 > MAX_CHARS) flushText();
            text = text === '' ? paragraph : `${text}\n\n${paragraph}`;
        }
        flushText();
    };
    for (const line of text.split(/\r?\n/)) {
        const heading = /^(#{1,6})\s+(.*)$/.exec(line);
        if (heading === null) {
            lines.push(line);
            continue;
        }
        flush();
        const level = heading[1].length;
        const words = plain(heading[2]);
        if (level === 1) {
            docTitle = words;
            headings.length = 0;
            continue;
        }
        while (headings.length > 0 && headings[headings.length - 1].level >= level) headings.pop();
        headings.push({ level, text: words });
    }
    flush();
    return chunks;
}

/** The kind of passage each catalog collection's entries are */
const CATALOG_KINDS = { industries: 'industry', verticals: 'vertical', businesses: 'business', apps: 'app', screens: 'screen', components: 'component', models: 'model' };

const sentence = (...parts) => parts.filter((part) => typeof part === 'string' && part.trim() !== '').join('. ');
const listOf = (label, names) => {
    const unique = [...new Set(names.filter((name) => typeof name === 'string' && name !== ''))];
    if (unique.length === 0) return '';
    const shown = unique.slice(0, MAX_LINKS).join('; ');
    return `${label}: ${shown}${unique.length > MAX_LINKS ? `; and ${unique.length - MAX_LINKS} more` : ''}`;
};

/** The passages of the catalog: one per entry */
export function catalogChunks(catalog) {
    const nameOf = (entry) => entry.name ?? entry.title ?? entry.key;
    const byRef = new Map();
    for (const collection of Object.keys(CATALOG_KINDS)) for (const entry of Object.values(catalog[collection] ?? {})) byRef.set(entry.ref, entry);
    const names = (refs) => (refs ?? []).map((ref) => byRef.get(ref)).filter((entry) => entry !== undefined).map(nameOf);
    // What links to each app: the businesses that run it and its screens
    const businessesOf = new Map();
    for (const business of Object.values(catalog.businesses ?? {})) for (const ref of business.apps ?? []) businessesOf.set(ref, [...(businessesOf.get(ref) ?? []), nameOf(business)]);
    const screensOf = new Map();
    for (const screen of Object.values(catalog.screens ?? {})) for (const ref of screen.apps ?? []) screensOf.set(ref, [...(screensOf.get(ref) ?? []), nameOf(screen)]);
    const textOf = {
        industry: (entry) => sentence(`Industry: ${entry.name}`, entry.info, entry.line2, entry.line3, listOf('Apps', names(entry.apps))),
        vertical: (entry) => sentence(`Vertical: ${entry.name}`, entry.info, entry.line2, listOf('Industries', names(entry.inds)), listOf('Apps', names(entry.apps))),
        business: (entry) => sentence('Business', entry.info, entry.line2, entry.line3, entry.traits, listOf('Industry', names(entry.inds)), listOf('Vertical', names(entry.vert)), listOf('Apps', names(entry.apps))),
        app: (entry) =>
            sentence(entry.kindLabel ?? 'App', entry.line1?.toLowerCase() === (entry.kindLabel ?? '').toLowerCase() ? undefined : entry.line1, entry.line2, entry.line3, listOf('Screens', screensOf.get(entry.ref) ?? []), listOf('Businesses that run it', businessesOf.get(entry.ref) ?? [])),
        screen: (entry) =>
            sentence(
                `Screen (${entry.line1})`,
                entry.part === undefined ? `status ${entry.status ?? 'unknown'}` : `library part ${entry.part}, status ${entry.status ?? 'unknown'}`,
                entry.line2,
                listOf('What it is in each app', Object.entries(entry.uses ?? {}).map(([app, use]) => `${app}: ${use}`)),
                listOf('Components', names(entry.comps)),
                listOf('Apps', names(entry.apps))
            ),
        component: (entry) => sentence(`Component ${entry.name} (${entry.line1})`, entry.line2, entry.line3, listOf('Apps', names(entry.apps))),
        model: (entry) => sentence(`Model ${entry.line1}`, `status ${entry.status ?? 'unknown'}`, entry.line2, listOf('Apps', names(entry.apps)))
    };
    const chunks = [];
    for (const [collection, kind] of Object.entries(CATALOG_KINDS)) {
        for (const entry of Object.values(catalog[collection] ?? {})) {
            const text = textOf[kind](entry).replace(/\s+/g, ' ').trim();
            const title = kind === 'model' ? `${entry.title} (${entry.line1})` : nameOf(entry);
            chunks.push({ id: `catalog/${entry.key}`, kind, source: 'research/catalog.json', title, text: pieces(text)[0] });
        }
    }
    return chunks;
}

/** Every passage of the corpus, research first (files by name), then the catalog */
export function knowledgeChunks(dir = RESEARCH_DIR) {
    const files = readdirSync(dir)
        .filter((name) => name.endsWith('.md'))
        .sort();
    const chunks = [...files.flatMap((file) => researchChunks(file, readFileSync(join(dir, file), 'utf8'))), ...catalogChunks(JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')))];
    const ids = new Set();
    for (const chunk of chunks) {
        if (ids.has(chunk.id)) throw new Error(`Two knowledge passages have the id ${chunk.id}`);
        ids.add(chunk.id);
    }
    return chunks;
}

/** A corpus file as the build writes it: a JSON array, one passage per line, so a change shows as lines */
export const chunksFileText = (chunks) => `[\n${chunks.map((chunk) => JSON.stringify(chunk)).join(',\n')}\n]\n`;

/** A vectors file as the build writes it: `KnownEmbeddingsFile`, one vector per line, sorted by hash */
export const vectorsFileText = (model, dimensions, vectors) => {
    const entries = Object.entries(vectors).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{"model":${JSON.stringify(model)},"dimensions":${dimensions},"vectors":{\n${entries.map(([hash, vector]) => `${JSON.stringify(hash)}:${JSON.stringify(vector)}`).join(',\n')}\n}}\n`;
};
