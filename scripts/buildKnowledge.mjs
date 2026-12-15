// Builds Magnetic's knowledge corpus (docs/design/magnetic-knowledge.md) into knowledge/: chunks.json, the passages of
// the workspace's research and catalog (scripts/knowledge/chunks.mjs), and vectors/<kind>.json, each passage's vector
// from the local model statenet-server embeds with (all-MiniLM-L6-v2), keyed by the hash of its text. A vector already
// in the files is kept; only new or changed passages are embedded. Run it with `npm run knowledge:build` after
// `npm run build` in the workspace and after the research changes; `-- --research <dir>` builds from another research
// folder. Embedding needs the model's runtime, which the workspace leaves optional:
// `npm install --no-save --workspaces=false @huggingface/transformers@4.3.2` at the root.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { knowledgeHash, localEmbedder } from '@punyts/stateui-pg';
import { chunksFileText, knowledgeChunks, vectorsFileText } from './knowledge/chunks.mjs';

/** The corpus folder statenet-server reads from the product (`--product ../magnetic`) */
export const KNOWLEDGE_DIR = resolve(import.meta.dirname, '..', 'knowledge');

// `-- --research <dir>` reads another research folder, such as the committed files while the working tree is mid-change
const at = process.argv.indexOf('--research');
const chunks = knowledgeChunks(at === -1 ? undefined : resolve(process.argv[at + 1]));
mkdirSync(join(KNOWLEDGE_DIR, 'vectors'), { recursive: true });
writeFileSync(join(KNOWLEDGE_DIR, 'chunks.json'), chunksFileText(chunks));
process.stderr.write(`knowledge: ${chunks.length} passages\n`);

const embedder = localEmbedder();
/** The vectors already made by this model, by hash */
const known = new Map();
for (const name of readdirSync(join(KNOWLEDGE_DIR, 'vectors')).filter((file) => file.endsWith('.json'))) {
    const file = JSON.parse(readFileSync(join(KNOWLEDGE_DIR, 'vectors', name), 'utf8'));
    if (file.model !== embedder.model || file.dimensions !== embedder.dimensions) continue;
    for (const [hash, vector] of Object.entries(file.vectors)) known.set(hash, vector);
}
const missing = [...new Map(chunks.map((chunk) => [knowledgeHash(chunk), chunk])).entries()].filter(([hash]) => !known.has(hash));
process.stderr.write(`knowledge: ${known.size} vectors kept, ${missing.length} to embed\n`);
const encode = (vector) => Buffer.from(new Float32Array(vector).buffer).toString('base64');
for (let start = 0; start < missing.length; start += 64) {
    const slice = missing.slice(start, start + 64);
    const vectors = await embedder.embed(
        slice.map(([, chunk]) => `${chunk.title}\n${chunk.text}`),
        'document'
    );
    slice.forEach(([hash], index) => known.set(hash, encode(vectors[index])));
    if ((start / 64) % 20 === 0) process.stderr.write(`knowledge: embedded ${Math.min(start + 64, missing.length)} of ${missing.length}\n`);
}

// One file per kind, each holding only its current passages' vectors, so no file nears a host's size limit
const byKind = new Map();
for (const chunk of chunks) {
    const hash = knowledgeHash(chunk);
    const vectors = byKind.get(chunk.kind) ?? {};
    vectors[hash] = known.get(hash);
    byKind.set(chunk.kind, vectors);
}
for (const name of readdirSync(join(KNOWLEDGE_DIR, 'vectors'))) rmSync(join(KNOWLEDGE_DIR, 'vectors', name));
for (const [kind, vectors] of byKind) writeFileSync(join(KNOWLEDGE_DIR, 'vectors', `${kind}.json`), vectorsFileText(embedder.model, embedder.dimensions, vectors));
process.stderr.write(`knowledge: wrote ${byKind.size} vector files\n`);
