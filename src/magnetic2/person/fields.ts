import type { ModelOperations } from '../../pages/PageSpec.js';
import { field } from '../board/pages.js';

/** The type of a model field for a default value */
function typeOf(value: unknown): string {
    if (Array.isArray(value)) return 'array';
    if (value === null) return 'string';
    if (typeof value === 'object') return 'object';
    return typeof value;
}

/**
 * The fields of a page's record from what it holds when nothing is loaded: each key a field of that type with that
 * default. The same record is the sample an admin's draft starts with
 */
export function fieldsOf(defaults: Readonly<Record<string, unknown>>): ModelOperations {
    return Object.entries(defaults).map(([name, value]) => field(name, typeOf(value), value));
}
