import type { Language } from '../../prefs/Preferences.js';

/** The locale numbers and dates are written in for a language: British English for English, as Your apps does */
export const localeOf = (language: Language): string => (language === 'en' ? 'en-GB' : language);

/** Dollars as the person reads them: whole dollars from ten up, cents below */
export function usd(language: Language, dollars: number): string {
    return new Intl.NumberFormat(localeOf(language), { style: 'currency', currency: 'USD', minimumFractionDigits: dollars >= 10 || Number.isInteger(dollars) ? 0 : 2, maximumFractionDigits: dollars >= 10 ? 0 : 2 }).format(dollars);
}

/** A day as the person reads it, such as 15 Nov */
export function day(language: Language, at: Date): string {
    return at.toLocaleDateString(localeOf(language), { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** A date with its year, such as 15 Nov 2026 */
export function date(language: Language, at: Date): string {
    return at.toLocaleDateString(localeOf(language), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
