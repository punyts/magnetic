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
    readonly languages: readonly string[];
    readonly trees: readonly { readonly tree: string; readonly title: string }[];
    readonly rows: readonly LocaleAnswerRow[];
    readonly linked: number;
    readonly stale: readonly unknown[];
}

/** What the person chose in the texts list: the language to translate into, where, Only missing, and how many rows show */
export interface LocaleChoice {
    readonly language: string;
    readonly where: string;
    readonly onlyMissing: boolean;
    readonly shown: number;
}

/**
 * The Locale view's page fields (src/locale/LocalePage.ts) from the read and the person's choices: the languages with how
 * many texts each has translated (the default marked Default), the choices of the texts list, the rows that show and
 * why none does, the stale and linked lines. The language to translate into is never the default: a choice of a
 * language the app no longer holds falls back to its first. A text with the component's own translation counts as
 * translated. `texts` are the page's texts (`T`), `nameOf` a language's name in the editor's language.
 *
 * It runs in the page script too (`LOCALE_FIELDS_JS`), so it uses nothing from outside itself
 */
export function localeFields(answer: LocaleAnswer, choice: LocaleChoice, texts: Readonly<Record<string, string>>, nameOf: (code: string) => string): Record<string, unknown> & { language: string; where: string } {
    const fill = (text: string, values: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (mark, name: string) => (values[name] === undefined ? mark : String(values[name])));
    const translated = (row: LocaleAnswerRow, code: string): boolean => (typeof row.values[code] === 'string' && row.values[code] !== '') || typeof row.library[code] === 'string';
    const languages = answer.languages.filter((code) => code !== answer.locale);
    const total = answer.rows.length;
    const named = (code: string): string => nameOf(code) + ' · ' + code;
    const languageRows = [
        { id: answer.locale, code: answer.locale, name: named(answer.locale), count: texts['views.locale.default'] ?? '', isDefault: true, notDefault: false, saved: true },
        ...languages.map((code) => ({
            id: code,
            code,
            name: named(code),
            count: fill(texts['views.locale.translated'] ?? '', { count: answer.rows.filter((row) => translated(row, code)).length, total }),
            isDefault: false,
            notDefault: true,
            saved: true
        }))
    ];
    const language = languages.includes(choice.language) ? choice.language : (languages[0] ?? '');
    const titles = new Map(answer.trees.map((tree) => [tree.tree, tree.tree === 'app' ? (texts['views.locale.appNode'] ?? '') : tree.title || tree.tree]));
    const whereOptions: Record<string, { _label: string }> = { all: { _label: texts['views.locale.all'] ?? '' } };
    for (const tree of answer.trees) whereOptions[tree.tree === 'app' ? 'app' : 'screen-' + tree.tree] = { _label: titles.get(tree.tree) ?? tree.tree };
    const where = Object.hasOwn(whereOptions, choice.where) ? choice.where : 'all';
    const matches = answer.rows.filter(
        (row) => (where === 'all' || where === (row.tree === 'app' ? 'app' : 'screen-' + row.tree)) && (!choice.onlyMissing || !translated(row, language))
    );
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
    const empty = total === 0 ? 'views.locale.noTexts' : languages.length === 0 ? 'views.locale.noLanguages' : choice.onlyMissing ? 'views.locale.allDone' : 'views.locale.noTexts';
    return {
        languages: languageRows,
        stale: fill(texts['views.locale.stale'] ?? '', { count: answer.stale.length }),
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
export const LOCALE_FIELDS_JS = `${localeFields.toString()}\n`;
