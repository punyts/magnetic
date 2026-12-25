// The texts of Magnetic's running app, busy and error pages, in English and each other language Magnetic speaks: the English is the
// pages' own text, and the other languages are written as each screen's locale (scripts/buildSystemSeed.mjs,
// `app.texts`). The privacy page is English only and has no table.

/** Each text by its key, in en, de, fr and es */
export const SMALL_PAGES_TEXTS = {
    'run.hint': {
        en: 'Press Ctrl+Shift+- (Cmd+Shift+- on a Mac) to edit this app',
        de: 'Drück Strg+Umschalt+- (Cmd+Umschalt+- auf dem Mac), um diese App zu bearbeiten',
        fr: 'Appuyez sur Ctrl+Maj+- (Cmd+Maj+- sur Mac) pour modifier cette app',
        es: 'Pulsa Ctrl+Mayús+- (Cmd+Mayús+- en Mac) para editar esta app'
    },
    'busy.title': { en: 'One moment', de: 'Einen Moment', fr: 'Un instant', es: 'Un momento' },
    'busy.text': {
        en: 'Magnetic is starting up. This page will load again in a few seconds.',
        de: 'Magnetic startet gerade. Diese Seite lädt in ein paar Sekunden neu.',
        fr: 'Magnetic démarre. Cette page se rechargera dans quelques secondes.',
        es: 'Magnetic se está iniciando. Esta página se volverá a cargar en unos segundos.'
    },
    'busy.again': { en: 'Try again', de: 'Erneut versuchen', fr: 'Réessayer', es: 'Reintentar' },
    'error.notFoundTitle': { en: 'This page is not here', de: 'Diese Seite gibt es nicht', fr: 'Cette page n’existe pas', es: 'Esta página no existe' },
    'error.notFoundText': {
        en: 'The address may be mistyped, or what it led to was moved or deleted.',
        de: 'Die Adresse ist vielleicht falsch geschrieben, oder was sie zeigte, wurde verschoben oder gelöscht.',
        fr: 'L’adresse est peut-être mal saisie, ou ce qu’elle désignait a été déplacé ou supprimé.',
        es: 'Puede que la dirección esté mal escrita, o que lo que mostraba se haya movido o eliminado.'
    },
    'error.refusedTitle': { en: 'You cannot open this page', de: 'Diese Seite kannst du nicht öffnen', fr: 'Vous ne pouvez pas ouvrir cette page', es: 'No puedes abrir esta página' },
    'error.refusedText': {
        en: 'Your account has no access to it. Ask whoever sent you the link to share it with you.',
        de: 'Dein Konto hat keinen Zugriff darauf. Bitte die Person, die dir den Link geschickt hat, ihn mit dir zu teilen.',
        fr: 'Votre compte n’y a pas accès. Demandez à la personne qui vous a envoyé le lien de le partager avec vous.',
        es: 'Tu cuenta no tiene acceso. Pide a quien te envió el enlace que lo comparta contigo.'
    },
    'error.failedTitle': { en: 'Something went wrong', de: 'Etwas ist schiefgelaufen', fr: 'Une erreur s’est produite', es: 'Algo salió mal' },
    'error.failedText': {
        en: 'Magnetic could not open this page. Try again in a moment.',
        de: 'Magnetic konnte diese Seite nicht öffnen. Versuche es gleich noch einmal.',
        fr: 'Magnetic n’a pas pu ouvrir cette page. Réessayez dans un instant.',
        es: 'Magnetic no pudo abrir esta página. Inténtalo de nuevo en un momento.'
    },
    'error.home': { en: 'Back to Magnetic', de: 'Zurück zu Magnetic', fr: 'Retour à Magnetic', es: 'Volver a Magnetic' }
};

/** The English of a text */
export function st(key) {
    const text = SMALL_PAGES_TEXTS[key];
    if (text === undefined) throw new Error(`No text ${key}`);
    return text.en;
}
