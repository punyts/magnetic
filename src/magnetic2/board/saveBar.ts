import type { Hearing } from '../../http/raised.js';
import type { ModelOperations } from '../../pages/PageSpec.js';
import { m2En } from '../texts.js';
import { countFlags, countWord } from './words.js';

type Json = Record<string, unknown>;

/**
 * The save bar of a shared part (Theme S5, Logic S6, a shared data set S9): a part more than one app uses is changed
 * for all of them ("Save to every app") or copied for one app first ("Copy for one app", with the app picked). It reads
 * `<base>.save`, a record of the page's data:
 *
 * - `uses` (how many apps use the part) with `usesOne` / `usesMany` (`countFlags('uses', n)`), and `apps`, the options
 *   of the app to copy for (`{ <key>: { id, name } }`, keys never integer-like), `copyFor` the id picked;
 * - `noSave`: true hides the bar (a part only one app uses saves with the page's own button).
 *
 * The page hears `<prefix>All.press` as `saveAll` and `<prefix>Copy.press` as `saveCopy` with the picked app's id.
 * Both are the existing checked writes at the page's revision: the page script posts them with the revision it read
 */
export function saveBar(base: string, prefix = 'save'): Json {
    const save = `${base}.save`;
    return {
        component: 'card',
        padding: 'md',
        theme: { color: { surface: { raised: '{color.info.soft}' }, border: { base: '{color.info.base}' } } },
        '<-hidden': `${save}.noSave`,
        layout: { type: 'column', gap: 'sm' },
        children: {
            uses: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    usedBy: { component: 'text', textRole: 'caption', _text: m2En('m2.board.usedBy') },
                    count: { component: 'text', textRole: 'caption', '<-_text': `${save}.uses` },
                    words: countWord(save, 'uses', m2En('m2.board.app'), m2En('m2.board.apps'), { textRole: 'caption' })
                }
            },
            note: { component: 'text', textRole: 'caption', muted: true, _text: m2En('m2.board.sharedNote') },
            all: { component: 'button', variant: 'solid', _title: m2En('m2.board.saveAll'), '@id': `${prefix}All` },
            copy: {
                component: 'panel',
                padding: 'none',
                layout: { type: 'row', gap: 'sm', align: 'center' },
                children: {
                    app: { component: 'select', _label: m2En('m2.board.copyApp'), optionValue: 'id', optionLabel: 'name', '<-options': `${save}.apps`, '<-value': `${save}.copyFor`, '@id': `${prefix}App` },
                    button: { component: 'button', variant: 'outline', _title: m2En('m2.board.copyFor'), '@id': `${prefix}Copy` }
                }
            }
        }
    };
}

/** What the page hears of its save bar */
export function saveBarHearing(base: string, prefix = 'save'): Hearing {
    return {
        [`${prefix}App.change`]: { keep: `${base}.save.copyFor` },
        [`${prefix}All.press`]: { name: 'saveAll' },
        [`${prefix}Copy.press`]: { name: 'saveCopy', from: `${base}.save.copyFor` }
    };
}

/** The model field of the save bar, in the page's model */
export function saveBarField(): ModelOperations[number] {
    return { op: 'set', field: 'save', type: 'object', default: { uses: 0, usesOne: false, usesMany: true, apps: {}, copyFor: '', noSave: true } };
}

/** The save bar's record for a part `uses` apps use, with the apps to copy for */
export function saveBarRecord(uses: number, apps: readonly { readonly id: string; readonly name: string }[]): Json {
    return { uses, ...countFlags('uses', uses), apps: Object.fromEntries(apps.map((app, index) => [`a${index}`, app])), copyFor: apps[0]?.id ?? '', noSave: uses < 2 };
}
