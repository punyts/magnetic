import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { knowledgeHash, LOCAL_MODEL } from '@punyts/stateui-pg';
import { chunksFileText, knowledgeChunks } from '../scripts/knowledge/chunks.mjs';

const KNOWLEDGE_DIR = resolve(import.meta.dirname, '..', 'knowledge');

interface Chunk {
    readonly id: string;
    readonly kind: string;
    readonly title: string;
    readonly text: string;
}

describe('the knowledge corpus', () => {
    it('should be the build of the research (run npm run knowledge:build after it changes)', () => {
        // Arrange
        const built = chunksFileText(knowledgeChunks());

        // Act
        const committed = readFileSync(join(KNOWLEDGE_DIR, 'chunks.json'), 'utf8').replace(/\r\n/g, '\n');

        // Assert
        expect(committed === built).toBe(true);
    }, 60_000);

    it('should ship a vector of the local model for every passage, in the file of its kind, and no other', () => {
        // Arrange
        const chunks = JSON.parse(readFileSync(join(KNOWLEDGE_DIR, 'chunks.json'), 'utf8')) as Chunk[];
        const files = new Map(
            readdirSync(join(KNOWLEDGE_DIR, 'vectors')).map((name) => [name.replace(/\.json$/, ''), JSON.parse(readFileSync(join(KNOWLEDGE_DIR, 'vectors', name), 'utf8')) as { model: string; dimensions: number; vectors: Record<string, string> }])
        );

        // Act
        const expected = new Map<string, Set<string>>();
        for (const chunk of chunks) expected.set(chunk.kind, (expected.get(chunk.kind) ?? new Set()).add(knowledgeHash(chunk)));

        // Assert
        expect([...files.keys()].sort()).toEqual([...expected.keys()].sort());
        for (const [kind, hashes] of expected) {
            const file = files.get(kind);
            expect(file?.model, kind).toBe(LOCAL_MODEL);
            expect(file?.dimensions, kind).toBe(384);
            expect(Object.keys(file?.vectors ?? {}).sort(), kind).toEqual([...hashes].sort());
        }
    }, 60_000);
});
