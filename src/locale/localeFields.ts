/** One text of `GET views/locale` as the page script reads it */
export interface LocaleAnswerRow {
    readonly tree: string;
    readonly path: string;
    readonly part: string;
    readonly base: string;
    readonly values: Readonly<Record<string, string>>;
    readonly library: Readonly<Record<string, string>>;
}

/** What the page script reads of `GET views/locale` */
export interface LocaleAnswer {
    readonly locale: string;
    /** Whether the app names its default language: when it does not, its texts are taken to be in `en` */
    readonly localeSet: boolean;
    readonly languages: readonly string[];
    readonly trees: readonly { readonly tree: string; readonly title: string }[];
    readonly rows: readonly LocaleAnswerRow[];
    readonly linked: number;
    /** Each stale path with how many translations it holds */
    readonly stale: readonly { readonly count: number }[];
}

/**
 * What the person chose: the language to translate into, where, Only missing and how many rows show; the languages they
 * added that the app does not hold yet (each is saved with its first translation) and Add a language's choice; and the
 * languages Add a language offers (`LOCALE_LANGUAGES`)
 */
export interface LocaleChoice {
    readonly language: string;
    readonly where: string;
    readonly onlyMissing: boolean;
    readonly shown: number;
    readonly added: readonly string[];
    readonly newLanguage: string;
    readonly offered: readonly string[];
}

/**
 * The language Add a language adds: the code chosen, or the one typed when Another code (`other`) is chosen, trimmed.
 * Refused, by the key of the text that says why, when it is not a language code (`pattern`, LANGUAGE_CODE's source) or
 * is the app's default; nothing when none is chosen or typed. A language the app or the page already holds is added
 * again, which only picks it to translate into.
 *
 * It runs in the page script too (`LOCALE_FIELDS_JS`), so it uses nothing from outside itself
 */
export function languageToAdd(chosen: string, typed: string, locale: string, pattern: string): { readonly code: string } | { readonly refused: string } | undefined {
    const code = chosen === 'other' ? typed.trim() : chosen;
    if (code === '') return undefined;
    if (!new RegExp(pattern).test(code)) return { refused: 'views.locale.codeShape' };
    if (code === locale) return { refused: 'views.locale.isDefault' };
    return { code };
}

/**
 * The Locale view's page fields (src/locale/LocalePage.ts) from the read and the person's choices: the languages with how
 * many texts each has translated (the default marked Default, a language the person added and the app does not hold yet
 * marked as saved with its first translation), Add a language's choices (the languages offered, less the default and
 * those held, and Another code, keyed `other`), the default language's choices (the default, named as not set while
 * the app names none, then the languages added and offered, less those that hold translations), the choices of the texts list, the rows that show and why none does
 * (for the whole app, or for the place Where names), the stale and linked lines. Each language but the default has a
 * Translate and a Remove button named with the language. The language to translate into is never the default: a
 * choice of a language neither the app nor the person holds falls back to the first. A text with the component's own translation
 * counts as translated. `texts` are the page's texts (`T`), `nameOf` a language's name in the editor's language.
 *
 * It runs in the page script too (`LOCALE_FIELDS_JS`), so it uses nothing from outside itself
 */
export function localeFields(answer: LocaleAnswer, choice: LocaleChoice, texts: Readonly<Record<string, string>>, nameOf: (code: string) => string): Record<string, unknown> & { language: string; where: string } {
    const fill = (text: string, values: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (mark, name: string) => (values[name] === undefined ? mark : String(values[name])));
    const translated = (row: LocaleAnswerRow, code: string): boolean => (typeof row.values[code] === 'string' && row.values[code] !== '') || typeof row.library[code] === 'string';
    const saved = answer.languages.filter((code) => code !== answer.locale);
    const languages = [...saved, ...choice.added.filter((code, index) => code !== answer.locale && !saved.includes(code) && choice.added.indexOf(code) === index)];
    const total = answer.rows.length;
    const named = (code: string): string => nameOf(code) + ' · ' + code;
    const languageRows = [
        { id: answer.locale, code: answer.locale, name: named(answer.locale), count: texts['views.locale.default'] ?? '', translate: '', remove: '', isDefault: true, notDefault: false, saved: true },
        ...languages.map((code) => ({
            id: code,
            code,
            name: named(code),
            count: saved.includes(code) ? fill(texts['views.locale.translated'] ?? '', { count: answer.rows.filter((row) => translated(row, code)).length, total }) : (texts['views.locale.unsaved'] ?? ''),
            translate: fill(texts['views.locale.translateInto'] ?? '', { language: nameOf(code) }),
            remove: fill(texts['views.locale.removeNamed'] ?? '', { language: nameOf(code) }),
            isDefault: false,
            notDefault: true,
            saved: saved.includes(code)
        }))
    ];
    const addOptions: Record<string, { _label: string }> = {};
    for (const code of choice.offered) if (code !== answer.locale && !languages.includes(code)) addOptions[code] = { _label: nameOf(code) };
    addOptions['other'] = { _label: texts['views.locale.other'] ?? '' };
    const newLanguage = Object.hasOwn(addOptions, choice.newLanguage) ? choice.newLanguage : '';
    // The default language: the one the app has (not set while it names none), the languages the person added and the ones
    // offered, none that holds translations
    const defaultOptions: Record<string, { _label: string }> = {
        [answer.locale]: { _label: answer.localeSet ? nameOf(answer.locale) : fill(texts['views.locale.notSet'] ?? '', { name: nameOf(answer.locale) }) }
    };
    for (const code of [...choice.added, ...choice.offered]) if (!Object.hasOwn(defaultOptions, code) && !saved.includes(code)) defaultOptions[code] = { _label: nameOf(code) };
    const language = languages.includes(choice.language) ? choice.language : (languages[0] ?? '');
    const titles = new Map(answer.trees.map((tree) => [tree.tree, tree.tree === 'app' ? (texts['views.locale.appNode'] ?? '') : tree.title || tree.tree]));
    const whereOptions: Record<string, { _label: string }> = { all: { _label: texts['views.locale.all'] ?? '' } };
    for (const tree of answer.trees) whereOptions[tree.tree === 'app' ? 'app' : 'screen-' + tree.tree] = { _label: titles.get(tree.tree) ?? tree.tree };
    const where = Object.hasOwn(whereOptions, choice.where) ? choice.where : 'all';
    const here = answer.rows.filter((row) => where === 'all' || where === (row.tree === 'app' ? 'app' : 'screen-' + row.tree));
    const matches = here.filter((row) => !choice.onlyMissing || !translated(row, language));
    const showing = language === '' ? [] : matches.slice(0, choice.shown);
    const rows = showing.map((row) => {
        const at = titles.get(row.tree) ?? row.tree;
        return {
            id: row.tree + ':' + row.path,
            where: at,
            part: row.part,
            base: row.base,
            value: row.values[language] ?? '',
            label: fill(texts['views.locale.translationOf'] ?? '', { part: row.part, language: nameOf(language) }),
            placeholder: row.library[language] ?? '',
            shown: fill(texts['views.locale.row'] ?? '', { where: at, part: row.part })
        };
    });
    const empty =
        total === 0
            ? 'views.locale.noTexts'
            : languages.length === 0
              ? 'views.locale.noLanguages'
              : here.length === 0
                ? 'views.locale.noTextsHere'
                : where === 'all'
                  ? 'views.locale.allDone'
                  : 'views.locale.allDoneHere';
    return {
        languages: languageRows,
        addOptions,
        newLanguage,
        noOther: newLanguage !== 'other',
        defaultLanguage: answer.locale,
        defaultOptions,
        stale: fill(texts['views.locale.stale'] ?? '', { count: answer.stale.reduce((sum, path) => sum + path.count, 0) }),
        noStale: answer.stale.length === 0,
        language,
        languageOptions: Object.fromEntries(languages.map((code) => [code, { _label: nameOf(code) }])),
        where,
        whereOptions,
        onlyMissing: choice.onlyMissing,
        rows,
        hasRows: rows.length > 0,
        noRows: rows.length === 0,
        empty: rows.length > 0 ? '' : (texts[empty] ?? ''),
        noMore: language === '' || matches.length <= choice.shown,
        linked: fill(texts['views.locale.linked'] ?? '', { count: answer.linked }),
        noLinked: answer.linked === 0
    };
}

/** `localeFields` in the page script */
export const LOCALE_FIELDS_JS = `${localeFields.toString()}\n${languageToAdd.toString()}\n`;
