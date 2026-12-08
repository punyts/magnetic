// The texts of Magnetic's beta, busy and error pages, in English and each other language Magnetic speaks: the English is the
// pages' own text, and the other languages are written as each screen's locale (scripts/buildSystemSeed.mjs,
// `app.texts`). The privacy page is English only and has no table.

/** Each text by its key, in en, de, fr and es */
export const SMALL_PAGES_TEXTS = {
    'beta.in': { en: 'You are in the beta', de: 'Du bist in der Beta', fr: 'Vous êtes dans la bêta', es: 'Estás en la beta' },
    'beta.inText': {
        en: 'You have {amount} of agent use, on us. Make an app on Your apps and ask the agent to build it.',
        de: 'Du hast {amount} Agentennutzung, auf uns. Lege unter Deine Apps eine App an und lass den Agenten sie bauen.',
        fr: 'Vous avez {amount} d’utilisation de l’agent, offerts. Créez une app dans Vos apps et demandez à l’agent de la construire.',
        es: 'Tienes {amount} de uso del agente, por nuestra cuenta. Crea una app en Tus apps y pide al agente que la construya.'
    },
    'beta.inTextNoAmount': {
        en: 'Make an app on Your apps and ask the agent to build it.',
        de: 'Lege unter Deine Apps eine App an und lass den Agenten sie bauen.',
        fr: 'Créez une app dans Vos apps et demandez à l’agent de la construire.',
        es: 'Crea una app en Tus apps y pide al agente que la construya.'
    },
    'beta.run': {
        en: 'You run the beta org. Your own agent use does not come from its places.',
        de: 'Du betreust die Beta-Organisation. Deine eigene Agentennutzung kommt nicht aus ihren Plätzen.',
        fr: 'Vous gérez l’organisation de la bêta. Votre propre utilisation de l’agent ne vient pas de ses places.',
        es: 'Llevas la organización de la beta. Tu propio uso del agente no sale de sus plazas.'
    },
    'beta.full': { en: 'The beta is full', de: 'Die Beta ist voll', fr: 'La bêta est complète', es: 'La beta está completa' },
    'beta.fullText': {
        en: 'It has reached its {places} people. We’ll contact you when we run the next beta test.',
        de: 'Sie hat ihre {places} Personen erreicht. Wir melden uns, wenn wir den nächsten Betatest starten.',
        fr: 'Elle a atteint ses {places} personnes. Nous vous contacterons lors du prochain test bêta.',
        es: 'Ya tiene sus {places} personas. Te avisaremos cuando hagamos la próxima prueba beta.'
    },
    'beta.feedback': {
        en: 'Tell us what you find with the bug button at the top of the editor.',
        de: 'Sag uns, was dir auffällt, mit dem Käfer-Knopf oben im Editor.',
        fr: 'Dites-nous ce que vous trouvez avec le bouton insecte en haut de l’éditeur.',
        es: 'Cuéntanos lo que encuentres con el botón del insecto arriba en el editor.'
    },
    'beta.apps': { en: 'Your apps', de: 'Deine Apps', fr: 'Vos apps', es: 'Tus apps' },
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
