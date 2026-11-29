import type { LocaleInfo, LocaleRow } from '../../locale/localeInfo.js';
import { boardRecord, localeBoard, revisionKey } from './board.js';
import type { BoardApp, BoardContext, BoardFilters } from './board.js';
import { changedLocale } from './ownerLocales.js';

type Json = Record<string, unknown>;

const row = (part: string, base: string, extra: Partial<LocaleRow> = {}): LocaleRow => ({ tree: 'home', path: `root.children.${part}._text`, node: `$.screens.home.root.children.${part}`, part, component: 'text', property: '_text', base, values: {}, library: {}, ...extra });

const app = (id: string, name: string, rows: readonly LocaleRow[], canEdit = true): BoardApp => ({
    id,
    name,
    revision: 3,
    canEdit,
    info: { locale: 'en', localeSet: false, languages: [], library: ['de'], trees: [{ tree: 'home', title: 'Home' }], rows, linked: 0, stale: [] } as LocaleInfo
});

const context: BoardContext = { ownerName: 'Northwind', ownerRevision: 4, canEditOwner: true, appOfPage: '', nameOf: (code) => `<${code}>`, offered: ['de', 'fr'] };
const filters = (extra: Partial<BoardFilters> = {}): BoardFilters => ({ app: '', layer: 'all', missing: false, language: '', selected: '', ...extra });

describe("the Locale board's record", () => {
    it("should put each text in its layer: the app's own, the owner's by its words, and the component's", () => {
        // Arrange
        const owner = { languages: ['de'], texts: [{ source: 'Save', values: { de: 'Sichern' } }] };
        const orders = app('a1', 'Orders', [row('title', 'Orders', { values: { de: 'Bestellungen' } }), row('save', 'Save', { component: 'button', property: '_title' }), row('send', 'Send', { component: 'button', property: '_title', library: { de: 'Senden' } })]);
        const visits = app('a2', 'Visits', [row('save', 'Save', { component: 'button', property: '_title' })]);

        // Act
        const board = localeBoard(owner, [orders, visits]);

        // Assert
        const bySource = new Map(board.texts.map((text) => [text.source, text]));
        expect(bySource.get('Orders')).toMatchObject({ layer: 'app', seen: { de: 'Bestellungen' } });
        expect(bySource.get('Save')).toMatchObject({ layer: 'owner', seen: { de: 'Sichern' }, apps: [{ id: 'a1', name: 'Orders' }, { id: 'a2', name: 'Visits' }] });
        expect(bySource.get('Send')).toMatchObject({ layer: 'component', component: 'button', seen: { de: 'Senden' }, changed: false });
        expect(board.languages).toEqual(['de']);
    });

    it('should filter by layer, app and missing only, and count what each language has translated', () => {
        // Arrange
        const owner = { languages: ['de', 'fr'], texts: [{ source: 'Save', values: { de: 'Sichern' } }] };
        const board = localeBoard(owner, [app('a1', 'Orders', [row('title', 'Orders'), row('save', 'Save')]), app('a2', 'Visits', [row('head', 'Visits')])]);

        // Act
        const all = boardRecord(board, filters({ language: 'de' }), context);
        const missing = boardRecord(board, filters({ language: 'de', missing: true }), context);
        const owners = boardRecord(board, filters({ layer: 'owner' }), context);
        const oneApp = boardRecord(board, filters({ app: 'a2', missing: true }), context);
        const appPage = boardRecord(board, filters({ app: 'a1' }), { ...context, appOfPage: 'a1' });

        // Assert
        // The owner's board lists the texts some layer translates; Missing only and an app's Locale list the rest too
        expect((all['rows'] as Json[]).map((each) => each['source'])).toEqual(['Save']);
        expect((appPage['rows'] as Json[]).map((each) => each['source'])).toEqual(['Orders', 'Save']);
        expect(all['languages']).toEqual([
            { id: 'de', name: '<de>', percent: 33, missing: 2, noRemove: false },
            { id: 'fr', name: '<fr>', percent: 0, missing: 3, noRemove: false }
        ]);
        // Missing only keeps a text missing in any language: Save has German but no French
        expect((missing['rows'] as Json[]).map((each) => each['source'])).toEqual(['Orders', 'Visits', 'Save']);
        expect(all).toMatchObject({ missingCount: 3, lang1: { id: 'de', name: '<de>', percent: 33 }, lang2: { id: 'fr', name: '<fr>', percent: 0 } });
        expect((owners['rows'] as Json[]).map((each) => each['source'])).toEqual(['Save']);
        expect((oneApp['rows'] as Json[]).map((each) => each['source'])).toEqual(['Visits']);
        expect(all).toMatchObject({ language: 'de', addOptions: [], revisions: { owner: 4, apps: { [revisionKey('a1')]: 3, [revisionKey('a2')]: 3 } } });
    });

    it("should give an owner's text used by two apps the save bar, and an app's text Save, and Share when another app shows its words", () => {
        // Arrange
        const owner = { languages: ['de'], texts: [{ source: 'Save', values: {} }] };
        const board = localeBoard(owner, [app('a1', 'Orders', [row('title', 'Orders'), row('save', 'Save'), row('intro', 'Every order')]), app('a2', 'Visits', [row('save', 'Save'), row('title', 'Orders')])]);
        const onlyId = board.texts.find((text) => text.source === 'Every order')?.id ?? '';
        const saveId = board.texts.find((text) => text.source === 'Save')?.id ?? '';
        const ordersId = board.texts.find((text) => text.source === 'Orders')?.id ?? '';

        // Act
        const shared = boardRecord(board, filters({ selected: saveId }), context)['panel'] as Json;
        const own = boardRecord(board, filters({ selected: ordersId }), context)['panel'] as Json;
        const member = boardRecord(board, filters({ selected: saveId }), { ...context, canEditOwner: false })['panel'] as Json;
        const only = boardRecord(board, filters({ selected: onlyId }), context)['panel'] as Json;

        // Assert
        expect(shared).toMatchObject({ some: true, uses: 2, usesMany: true, layerName: 'Northwind', noSaveHere: true, save: { noSave: false, uses: 2 }, v1: '', miss1: true, has1: false, readonly: false });
        expect(shared['focus']).toEqual(['$.screens.home.root.children.save']);
        expect(own).toMatchObject({ layerName: 'Orders', noSaveHere: false, noShare: false, noOnly: true, save: { noSave: true }, places: [{ app: 'Orders', screen: 'Home', part: 'title' }] });
        expect(only).toMatchObject({ noSaveHere: false, noShare: true, noOnly: false });
        expect(member).toMatchObject({ noEdit: true, save: { noSave: true }, readonly: true });
    });
});

describe("the Locale board's component texts", () => {
    it("should show an owner's text that changes a component's text as the component's row, marked changed, and no owner row", () => {
        // Arrange
        const owner = { languages: ['de'], texts: [{ source: 'Nothing here', values: { de: 'Hier ist nichts' } }] };
        const orders = app('a1', 'Orders', [row('list', 'Nothing here', { component: 'table', property: '_empty', library: { de: 'Keine Daten' } })]);

        // Act
        const board = localeBoard(owner, [orders]);

        // Assert
        expect(board.texts.map((text) => [text.layer, text.source, text.changed])).toEqual([['component', 'Nothing here', true]]);
        expect(board.texts[0]?.seen).toEqual({ de: 'Hier ist nichts' });
    });
});

describe("an owner's locale", () => {
    it('should set a text, add the languages it uses, drop empty translations, and remove a language from every text', () => {
        // Arrange
        const start = { languages: ['de'], texts: [{ source: 'Save', values: { de: 'Sichern' } }] };

        // Act
        const set = changedLocale(start, { op: 'setText', source: 'Save', values: { fr: 'Enregistrer', de: '' } });
        const removed = changedLocale(set, { op: 'removeLanguage', language: 'fr' });
        const added = changedLocale(removed, { op: 'addLanguage', language: 'es' });

        // Assert
        expect(set).toEqual({ languages: ['de', 'fr'], texts: [{ source: 'Save', values: { fr: 'Enregistrer' } }] });
        expect(removed).toEqual({ languages: ['de'], texts: [{ source: 'Save', values: {} }] });
        expect(added.languages).toEqual(['de', 'es']);
    });
});
