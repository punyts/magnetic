// The words of Magnetic's settings pages that are StateUI apps of the system seed (Agent use, Connections, Data and
// Requests), in English and each other language Magnetic speaks: the English is the page's own text, and the other
// languages are written as each screen's locale (scripts/buildSystemSeed.mjs, `app.texts`). What the server says
// (names, amounts, notices and refusals) it writes into the page's data in the person's language.

/** The billing page's words by key, in en, de, fr and es */
export const BILLING_TEXTS = {
    "billing.title": {
        "en": "Agent use",
        "de": "Agentennutzung",
        "fr": "Utilisation de l’agent",
        "es": "Uso del agente"
    },
    "billing.back": {
        "en": "Your apps",
        "de": "Deine Apps",
        "fr": "Vos applications",
        "es": "Tus aplicaciones"
    },
    "billing.intro": {
        "en": "The agent is the only part of Magnetic that costs money. Here you add agent use for your own apps; your orgs pay for the agent in theirs. Everything else stays free: your apps, editing by hand, sharing and data.",
        "de": "Der Agent ist der einzige Teil von Magnetic, der Geld kostet. Hier fügst du Agentennutzung für deine eigenen Apps hinzu; deine Organisationen bezahlen den Agenten in ihren. Alles andere bleibt kostenlos: deine Apps, Bearbeiten von Hand, Teilen und Daten.",
        "fr": "L’agent est la seule partie de Magnetic qui coûte de l’argent. Ici, vous ajoutez de l’utilisation de l’agent pour vos propres applications ; vos organisations paient l’agent dans les leurs. Tout le reste reste gratuit : vos applications, la modification à la main, le partage et les données.",
        "es": "El agente es la única parte de Magnetic que cuesta dinero. Aquí añades uso del agente para tus propias aplicaciones; tus organizaciones pagan el agente en las suyas. Todo lo demás sigue siendo gratis: tus aplicaciones, la edición a mano, compartir y los datos."
    },
    "billing.added": {
        "en": "Added",
        "de": "Hinzugefügt",
        "fr": "Ajouté",
        "es": "Añadido"
    },
    "billing.used": {
        "en": "Used",
        "de": "Verbraucht",
        "fr": "Utilisé",
        "es": "Usado"
    },
    "billing.left": {
        "en": "Left",
        "de": "Übrig",
        "fr": "Restant",
        "es": "Disponible"
    },
    "billing.add": {
        "en": "Add agent use",
        "de": "Agentennutzung hinzufügen",
        "fr": "Ajouter de l’utilisation de l’agent",
        "es": "Añadir uso del agente"
    },
    "billing.addHint": {
        "en": "You pay on Stripe's page: Magnetic never sees your card. Each dollar adds a dollar of agent use, spent at the prices of the models.",
        "de": "Du bezahlst auf der Seite von Stripe: Magnetic sieht deine Karte nie. Jeder Dollar fügt einen Dollar Agentennutzung hinzu, verbraucht zu den Preisen der Modelle.",
        "fr": "Vous payez sur la page de Stripe : Magnetic ne voit jamais votre carte. Chaque dollar ajoute un dollar d’utilisation de l’agent, dépensé aux prix des modèles.",
        "es": "Pagas en la página de Stripe: Magnetic nunca ve tu tarjeta. Cada dólar añade un dólar de uso del agente, gastado a los precios de los modelos."
    },
    "billing.unavailable": {
        "en": "Adding agent use is not available on this server.",
        "de": "Auf diesem Server kann keine Agentennutzung hinzugefügt werden.",
        "fr": "Ce serveur ne permet pas d’ajouter de l’utilisation de l’agent.",
        "es": "En este servidor no se puede añadir uso del agente."
    },
    "billing.history": {
        "en": "Payments",
        "de": "Zahlungen",
        "fr": "Paiements",
        "es": "Pagos"
    },
    "billing.none": {
        "en": "No payments yet.",
        "de": "Noch keine Zahlungen.",
        "fr": "Aucun paiement pour l’instant.",
        "es": "Aún no hay pagos."
    },
    "billing.column.date": {
        "en": "Date",
        "de": "Datum",
        "fr": "Date",
        "es": "Fecha"
    },
    "billing.column.what": {
        "en": "What",
        "de": "Was",
        "fr": "Quoi",
        "es": "Qué"
    },
    "billing.column.amount": {
        "en": "Amount",
        "de": "Betrag",
        "fr": "Montant",
        "es": "Importe"
    },
    "billing.checkAgain": {
        "en": "Check again",
        "de": "Erneut prüfen",
        "fr": "Vérifier à nouveau",
        "es": "Comprobar de nuevo"
    },
    "billing.packs": {
        "en": "Packs",
        "de": "Pakete",
        "fr": "Packs",
        "es": "Paquetes"
    },
    "billing.packsHint": {
        "en": "Packs from the library that are sold or leased. A pack bought is yours for good; a leased pack is yours while the lease runs. Once it is yours, ask the agent to take it into your workspace.",
        "de": "Pakete aus der Bibliothek, die verkauft oder vermietet werden. Ein gekauftes Paket gehört dir für immer, ein gemietetes, solange die Miete läuft. Sobald es dir gehört, bitte den Agenten, es in deinen Arbeitsbereich zu übernehmen.",
        "fr": "Les packs de la bibliothèque vendus ou loués. Un pack acheté est à vous pour de bon ; un pack loué l’est tant que la location court. Une fois qu’il est à vous, demandez à l’agent de le prendre dans votre espace de travail.",
        "es": "Paquetes de la biblioteca que se venden o se alquilan. Un paquete comprado es tuyo para siempre; uno alquilado, mientras dure el alquiler. Cuando sea tuyo, pide al agente que lo lleve a tu espacio de trabajo."
    },
    "billing.column.pack": {
        "en": "Pack",
        "de": "Paket",
        "fr": "Pack",
        "es": "Paquete"
    },
    "billing.column.price": {
        "en": "Price",
        "de": "Preis",
        "fr": "Prix",
        "es": "Precio"
    },
    "billing.column.status": {
        "en": "Status",
        "de": "Status",
        "fr": "Statut",
        "es": "Estado"
    }
};

/** The connections page's words by key, in en, de, fr and es */
export const CONNECTIONS_TEXTS = {
    "connections.title": {
        "en": "Connections",
        "de": "Verbindungen",
        "fr": "Connexions",
        "es": "Conexiones"
    },
    "connections.back": {
        "en": "Your apps",
        "de": "Deine Apps",
        "fr": "Vos applications",
        "es": "Tus aplicaciones"
    },
    "connections.intro": {
        "en": "Outside APIs the apps of a workspace can call. Their keys and secrets stay on the server: no app, page or agent ever sees them. An app calls only the endpoints named here, on the connection's own host.",
        "de": "Externe APIs, die die Apps eines Bereichs aufrufen können. Ihre Schlüssel und Geheimnisse bleiben auf dem Server: Keine App, keine Seite und kein Agent sieht sie je. Eine App ruft nur die hier genannten Endpunkte auf, auf dem Host der Verbindung.",
        "fr": "Les API externes que les applications d’un espace peuvent appeler. Leurs clés et secrets restent sur le serveur : aucune application, page ni agent ne les voit jamais. Une application n’appelle que les points d’accès nommés ici, sur l’hôte de la connexion.",
        "es": "Las API externas que pueden llamar las aplicaciones de un espacio. Sus claves y secretos se quedan en el servidor: ninguna aplicación, página ni agente los ve nunca. Una aplicación solo llama a los puntos de acceso nombrados aquí, en el host de la conexión."
    },
    "connections.makeTitle": {
        "en": "Make a connection",
        "de": "Eine Verbindung anlegen",
        "fr": "Créer une connexion",
        "es": "Crear una conexión"
    },
    "connections.name": {
        "en": "Name",
        "de": "Name",
        "fr": "Nom",
        "es": "Nombre"
    },
    "connections.baseUrl": {
        "en": "Base URL",
        "de": "Basis-URL",
        "fr": "URL de base",
        "es": "URL base"
    },
    "connections.secret": {
        "en": "Key or client secret",
        "de": "Schlüssel oder Client-Secret",
        "fr": "Clé ou secret client",
        "es": "Clave o secreto de cliente"
    },
    "connections.redirect": {
        "en": "For OAuth sign-in, register this redirect URI with the provider:",
        "de": "Für die OAuth-Anmeldung registriere diese Weiterleitungs-URI beim Anbieter:",
        "fr": "Pour la connexion OAuth, enregistrez cette URI de redirection auprès du fournisseur :",
        "es": "Para el inicio de sesión OAuth, registra esta URI de redirección en el proveedor:"
    },
    "connections.make": {
        "en": "Make the connection",
        "de": "Verbindung anlegen",
        "fr": "Créer la connexion",
        "es": "Crear la conexión"
    },
    "connections.signIn": {
        "en": "Sign-in",
        "de": "Anmeldung",
        "fr": "Authentification",
        "es": "Autenticación"
    },
    "connections.kind.none": {
        "en": "None",
        "de": "Keine",
        "fr": "Aucune",
        "es": "Ninguna"
    },
    "connections.kind.key": {
        "en": "A key",
        "de": "Ein Schlüssel",
        "fr": "Une clé",
        "es": "Una clave"
    },
    "connections.kind.oauthClient": {
        "en": "OAuth 2, client credentials",
        "de": "OAuth 2, Client-Credentials",
        "fr": "OAuth 2, identifiants client",
        "es": "OAuth 2, credenciales de cliente"
    },
    "connections.kind.oauthCode": {
        "en": "OAuth 2, someone signs in (Connect)",
        "de": "OAuth 2, jemand meldet sich an (Verbinden)",
        "fr": "OAuth 2, quelqu’un se connecte (Connecter)",
        "es": "OAuth 2, alguien inicia sesión (Conectar)"
    },
    "connections.forKey": {
        "en": "For a key",
        "de": "Für einen Schlüssel",
        "fr": "Pour une clé",
        "es": "Para una clave"
    },
    "connections.sentIn": {
        "en": "Sent in",
        "de": "Gesendet in",
        "fr": "Envoyée dans",
        "es": "Enviada en"
    },
    "connections.in.header": {
        "en": "a header",
        "de": "einem Header",
        "fr": "un en-tête",
        "es": "un encabezado"
    },
    "connections.in.query": {
        "en": "the query",
        "de": "der Query",
        "fr": "la requête",
        "es": "la consulta"
    },
    "connections.keyName": {
        "en": "Header or parameter name",
        "de": "Name des Headers oder Parameters",
        "fr": "Nom de l’en-tête ou du paramètre",
        "es": "Nombre del encabezado o parámetro"
    },
    "connections.keyPrefix": {
        "en": "Before the key",
        "de": "Vor dem Schlüssel",
        "fr": "Avant la clé",
        "es": "Antes de la clave"
    },
    "connections.forOauth": {
        "en": "For OAuth 2",
        "de": "Für OAuth 2",
        "fr": "Pour OAuth 2",
        "es": "Para OAuth 2"
    },
    "connections.clientId": {
        "en": "Client id",
        "de": "Client-ID",
        "fr": "Identifiant client",
        "es": "ID de cliente"
    },
    "connections.tokenUrl": {
        "en": "Token URL",
        "de": "Token-URL",
        "fr": "URL du jeton",
        "es": "URL del token"
    },
    "connections.authorizeUrl": {
        "en": "Sign-in URL (for Connect)",
        "de": "Anmelde-URL (für Verbinden)",
        "fr": "URL de connexion (pour Connecter)",
        "es": "URL de inicio de sesión (para Conectar)"
    },
    "connections.scope": {
        "en": "Scope",
        "de": "Scope",
        "fr": "Portée",
        "es": "Alcance"
    },
    "connections.keep": {
        "en": "Keep it",
        "de": "Behalten",
        "fr": "Garder",
        "es": "Guardar"
    },
    "connections.endpoints": {
        "en": "Endpoints",
        "de": "Endpunkte",
        "fr": "Points d’accès",
        "es": "Puntos de acceso"
    },
    "connections.noEndpoints": {
        "en": "No endpoints yet: an app can call only the endpoints named here.",
        "de": "Noch keine Endpunkte: Eine App kann nur die hier genannten Endpunkte aufrufen.",
        "fr": "Pas encore de point d’accès : une application ne peut appeler que les points d’accès nommés ici.",
        "es": "Aún no hay puntos de acceso: una aplicación solo puede llamar a los nombrados aquí."
    },
    "connections.column.name": {
        "en": "Name",
        "de": "Name",
        "fr": "Nom",
        "es": "Nombre"
    },
    "connections.column.call": {
        "en": "Call",
        "de": "Aufruf",
        "fr": "Appel",
        "es": "Llamada"
    },
    "connections.column.answers": {
        "en": "Answers",
        "de": "Antwortet",
        "fr": "Répond",
        "es": "Responde"
    },
    "connections.try": {
        "en": "Try",
        "de": "Testen",
        "fr": "Essayer",
        "es": "Probar"
    },
    "connections.remove": {
        "en": "Remove",
        "de": "Entfernen",
        "fr": "Retirer",
        "es": "Quitar"
    },
    "connections.addEndpoint": {
        "en": "Add an endpoint",
        "de": "Einen Endpunkt hinzufügen",
        "fr": "Ajouter un point d’accès",
        "es": "Añadir un punto de acceso"
    },
    "connections.method": {
        "en": "Method",
        "de": "Methode",
        "fr": "Méthode",
        "es": "Método"
    },
    "connections.path": {
        "en": "Path",
        "de": "Pfad",
        "fr": "Chemin",
        "es": "Ruta"
    },
    "connections.query": {
        "en": "Query, one per line",
        "de": "Query, einer pro Zeile",
        "fr": "Requête, une par ligne",
        "es": "Consulta, una por línea"
    },
    "connections.body": {
        "en": "JSON body (POST, PUT, PATCH)",
        "de": "JSON-Body (POST, PUT, PATCH)",
        "fr": "Corps JSON (POST, PUT, PATCH)",
        "es": "Cuerpo JSON (POST, PUT, PATCH)"
    },
    "connections.records": {
        "en": "Records at (a dotted path in the answer; empty for the whole answer)",
        "de": "Datensätze unter (ein Pfad mit Punkten in der Antwort; leer für die ganze Antwort)",
        "fr": "Enregistrements à (un chemin à points dans la réponse ; vide pour toute la réponse)",
        "es": "Registros en (una ruta con puntos en la respuesta; vacío para toda la respuesta)"
    },
    "connections.addTheEndpoint": {
        "en": "Add the endpoint",
        "de": "Endpunkt hinzufügen",
        "fr": "Ajouter le point d’accès",
        "es": "Añadir el punto de acceso"
    },
    "connections.change": {
        "en": "Change the address or sign-in",
        "de": "Adresse oder Anmeldung ändern",
        "fr": "Changer l’adresse ou l’authentification",
        "es": "Cambiar la dirección o la autenticación"
    },
    "connections.save": {
        "en": "Save",
        "de": "Speichern",
        "fr": "Enregistrer",
        "es": "Guardar"
    },
    "connections.delete": {
        "en": "Delete",
        "de": "Löschen",
        "fr": "Supprimer",
        "es": "Eliminar"
    },
    "connections.open": {
        "en": "Open",
        "de": "Öffnen",
        "fr": "Ouvrir",
        "es": "Abrir"
    },
    "connections.workspace": {
        "en": "Workspace",
        "de": "Arbeitsbereich",
        "fr": "Espace",
        "es": "Espacio"
    },
    "connections.endpoint": {
        "en": "Endpoint",
        "de": "Endpunkt",
        "fr": "Point d’accès",
        "es": "Endpoint"
    },
    "connections.params": {
        "en": "Params, such as city=oslo&units=metric",
        "de": "Parameter, etwa city=oslo&units=metric",
        "fr": "Paramètres, par exemple city=oslo&units=metric",
        "es": "Parámetros, por ejemplo city=oslo&units=metric"
    },
    "connections.tryTitle": {
        "en": "Try an endpoint",
        "de": "Einen Endpunkt testen",
        "fr": "Essayer un point d’accès",
        "es": "Probar un endpoint"
    },
    "connections.deleteTitle": {
        "en": "Delete the connection",
        "de": "Die Verbindung löschen",
        "fr": "Supprimer la connexion",
        "es": "Eliminar la conexión"
    },
    "connections.headers": {
        "en": "Headers, one Name: value a line; {secret.name} names a secret",
        "de": "Header, einer je Zeile als Name: Wert; {secret.name} nennt ein Secret",
        "fr": "En-têtes, un par ligne en Nom: valeur ; {secret.name} nomme un secret",
        "es": "Cabeceras, una por línea como Nombre: valor; {secret.name} nombra un secreto"
    },
    "connections.secretsTitle": {
        "en": "Named secrets",
        "de": "Benannte Secrets",
        "fr": "Secrets nommés",
        "es": "Secretos con nombre"
    },
    "connections.secretName": {
        "en": "Secret name",
        "de": "Name des Secrets",
        "fr": "Nom du secret",
        "es": "Nombre del secreto"
    },
    "connections.secretValue": {
        "en": "Value",
        "de": "Wert",
        "fr": "Valeur",
        "es": "Valor"
    },
    "connections.hooks": {
        "en": "Hooks",
        "de": "Hooks",
        "fr": "Hooks",
        "es": "Hooks"
    },
    "connections.noHooks": {
        "en": "No hooks yet.",
        "de": "Noch keine Hooks.",
        "fr": "Pas encore de hooks.",
        "es": "Aún no hay hooks."
    },
    "connections.column.url": {
        "en": "Address",
        "de": "Adresse",
        "fr": "Adresse",
        "es": "Dirección"
    },
    "connections.column.hook": {
        "en": "Checks and delivers",
        "de": "Prüft und liefert",
        "fr": "Vérifie et livre",
        "es": "Comprueba y entrega"
    },
    "connections.hook": {
        "en": "Hook",
        "de": "Hook",
        "fr": "Hook",
        "es": "Hook"
    },
    "connections.hookSecret": {
        "en": "Hook secret",
        "de": "Secret des Hooks",
        "fr": "Secret du hook",
        "es": "Secreto del hook"
    },
    "connections.addHook": {
        "en": "Add a hook",
        "de": "Einen Hook hinzufügen",
        "fr": "Ajouter un hook",
        "es": "Añadir un hook"
    },
    "connections.checkKind": {
        "en": "Check",
        "de": "Prüfung",
        "fr": "Vérification",
        "es": "Comprobación"
    },
    "connections.check.hmac": {
        "en": "HMAC signature",
        "de": "HMAC-Signatur",
        "fr": "Signature HMAC",
        "es": "Firma HMAC"
    },
    "connections.check.token": {
        "en": "Token",
        "de": "Token",
        "fr": "Jeton",
        "es": "Token"
    },
    "connections.check.adapter": {
        "en": "Provider adapter",
        "de": "Anbieter-Adapter",
        "fr": "Adaptateur du fournisseur",
        "es": "Adaptador del proveedor"
    },
    "connections.checkHeader": {
        "en": "Header",
        "de": "Header",
        "fr": "En-tête",
        "es": "Cabecera"
    },
    "connections.algorithm": {
        "en": "Algorithm",
        "de": "Algorithmus",
        "fr": "Algorithme",
        "es": "Algoritmo"
    },
    "connections.encoding": {
        "en": "Encoding",
        "de": "Kodierung",
        "fr": "Encodage",
        "es": "Codificación"
    },
    "connections.sigPrefix": {
        "en": "Signature prefix",
        "de": "Signatur-Präfix",
        "fr": "Préfixe de signature",
        "es": "Prefijo de la firma"
    },
    "connections.adapter": {
        "en": "Adapter",
        "de": "Adapter",
        "fr": "Adaptateur",
        "es": "Adaptador"
    },
    "connections.deliverKind": {
        "en": "Deliver",
        "de": "Liefern",
        "fr": "Livrer",
        "es": "Entregar"
    },
    "connections.deliver.dataset": {
        "en": "Into a dataset",
        "de": "In einen Datensatz",
        "fr": "Dans un jeu de données",
        "es": "En un conjunto de datos"
    },
    "connections.deliver.event": {
        "en": "As an event on an app",
        "de": "Als Ereignis an eine App",
        "fr": "Comme événement sur une app",
        "es": "Como evento en una app"
    },
    "connections.dataset": {
        "en": "Dataset",
        "de": "Datensatz",
        "fr": "Jeu de données",
        "es": "Conjunto de datos"
    },
    "connections.map": {
        "en": "Map, one field = expression a line",
        "de": "Abbildung, je Zeile Feld = Ausdruck",
        "fr": "Correspondance, une ligne champ = expression",
        "es": "Correspondencia, una línea campo = expresión"
    },
    "connections.hookKey": {
        "en": "Record key, an expression",
        "de": "Datensatzschlüssel, ein Ausdruck",
        "fr": "Clé de l’enregistrement, une expression",
        "es": "Clave del registro, una expresión"
    },
    "connections.app": {
        "en": "App",
        "de": "App",
        "fr": "App",
        "es": "App"
    },
    "connections.event": {
        "en": "Event",
        "de": "Ereignis",
        "fr": "Événement",
        "es": "Evento"
    },
    "connections.addTheHook": {
        "en": "Add the hook",
        "de": "Hook hinzufügen",
        "fr": "Ajouter le hook",
        "es": "Añadir el hook"
    },
    "connections.bodyKind": {
        "en": "Body as",
        "de": "Body als",
        "fr": "Corps en",
        "es": "Cuerpo como"
    },
    "connections.body.json": {
        "en": "JSON",
        "de": "JSON",
        "fr": "JSON",
        "es": "JSON"
    },
    "connections.body.form": {
        "en": "Form",
        "de": "Formular",
        "fr": "Formulaire",
        "es": "Formulario"
    },
    "connections.body.text": {
        "en": "Text",
        "de": "Text",
        "fr": "Texte",
        "es": "Texto"
    },
    "connections.answerKind": {
        "en": "Answer as",
        "de": "Antwort als",
        "fr": "Réponse en",
        "es": "Respuesta como"
    },
    "connections.answer.csv": {
        "en": "CSV",
        "de": "CSV",
        "fr": "CSV",
        "es": "CSV"
    },
    "connections.pageKind": {
        "en": "Pages",
        "de": "Seiten",
        "fr": "Pages",
        "es": "Páginas"
    },
    "connections.page.none": {
        "en": "One page",
        "de": "Eine Seite",
        "fr": "Une page",
        "es": "Una página"
    },
    "connections.page.cursor": {
        "en": "By cursor",
        "de": "Per Cursor",
        "fr": "Par curseur",
        "es": "Por cursor"
    },
    "connections.page.page": {
        "en": "By page number",
        "de": "Per Seitennummer",
        "fr": "Par numéro de page",
        "es": "Por número de página"
    },
    "connections.page.offset": {
        "en": "By offset",
        "de": "Per Offset",
        "fr": "Par décalage",
        "es": "Por desplazamiento"
    },
    "connections.page.link": {
        "en": "By Link header",
        "de": "Per Link-Header",
        "fr": "Par en-tête Link",
        "es": "Por cabecera Link"
    },
    "connections.pageParam": {
        "en": "Page parameter",
        "de": "Seitenparameter",
        "fr": "Paramètre de page",
        "es": "Parámetro de página"
    },
    "connections.pageNext": {
        "en": "Next cursor at",
        "de": "Nächster Cursor unter",
        "fr": "Curseur suivant à",
        "es": "Siguiente cursor en"
    },
    "connections.pageMax": {
        "en": "At most pages",
        "de": "Höchstens Seiten",
        "fr": "Pages au plus",
        "es": "Páginas como máximo"
    },
    "connections.forMe": {
        "en": "Just for me: only logic running for me uses it",
        "de": "Nur für mich: nur Logik, die für mich läuft, nutzt sie",
        "fr": "Seulement pour moi : seule la logique qui s’exécute pour moi l’utilise",
        "es": "Solo para mí: solo la lógica que se ejecuta para mí la usa"
    },
    "connections.templatesTitle": {
        "en": "Start from a template",
        "de": "Mit einer Vorlage beginnen",
        "fr": "Partir d’un modèle",
        "es": "Empezar con una plantilla"
    },
    "connections.template": {
        "en": "Template",
        "de": "Vorlage",
        "fr": "Modèle",
        "es": "Plantilla"
    },
    "connections.take": {
        "en": "Take it",
        "de": "Übernehmen",
        "fr": "La prendre",
        "es": "Tomarla"
    }
};

/** The data page's words by key, in en, de, fr and es */
export const DATA_TEXTS = {
    "data.title": {
        "en": "Data",
        "de": "Daten",
        "fr": "Données",
        "es": "Datos"
    },
    "data.back": {
        "en": "Your apps",
        "de": "Deine Apps",
        "fr": "Vos apps",
        "es": "Tus apps"
    },
    "data.intro": {
        "en": "Share a dataset with another person or org: their apps can read it, live, but never change it. You can stop sharing it at any time.",
        "de": "Teile einen Datensatz mit einer anderen Person oder Organisation: Ihre Apps können ihn live lesen, aber nie ändern. Du kannst das Teilen jederzeit beenden.",
        "fr": "Partagez un jeu de données avec une autre personne ou organisation : ses apps peuvent le lire, en direct, mais jamais le modifier. Vous pouvez arrêter de le partager à tout moment.",
        "es": "Comparte un conjunto de datos con otra persona u organización: sus apps pueden leerlo, en vivo, pero nunca cambiarlo. Puedes dejar de compartirlo en cualquier momento."
    },
    "data.ours": {
        "en": "This workspace's datasets",
        "de": "Die Datensätze dieses Arbeitsbereichs",
        "fr": "Les jeux de données de cet espace",
        "es": "Los conjuntos de datos de este espacio"
    },
    "data.sharedWith": {
        "en": "Shared with",
        "de": "Geteilt mit",
        "fr": "Partagé avec",
        "es": "Compartido con"
    },
    "data.notShared": {
        "en": "Not shared with anyone.",
        "de": "Mit niemandem geteilt.",
        "fr": "Partagé avec personne.",
        "es": "No compartido con nadie."
    },
    "data.stop": {
        "en": "Stop sharing",
        "de": "Nicht mehr teilen",
        "fr": "Arrêter le partage",
        "es": "Dejar de compartir"
    },
    "data.shareWith": {
        "en": "Share with (an email, or an org's short name)",
        "de": "Teilen mit (einer E-Mail oder dem Kurznamen einer Organisation)",
        "fr": "Partager avec (un e-mail, ou le nom court d’une organisation)",
        "es": "Compartir con (un correo, o el nombre corto de una organización)"
    },
    "data.share": {
        "en": "Share",
        "de": "Teilen",
        "fr": "Partager",
        "es": "Compartir"
    },
    "data.theirs": {
        "en": "Shared with this workspace",
        "de": "Mit diesem Arbeitsbereich geteilt",
        "fr": "Partagé avec cet espace",
        "es": "Compartido con este espacio"
    },
    "data.theirsIntro": {
        "en": "Ask the agent to use one in an app: it reads the records, and sees each change.",
        "de": "Bitte den Agenten, einen davon in einer App zu verwenden: Sie liest die Einträge und sieht jede Änderung.",
        "fr": "Demandez à l’agent d’en utiliser un dans une app : elle lit les enregistrements et voit chaque changement.",
        "es": "Pide al agente que use uno en una app: lee los registros y ve cada cambio."
    },
    "data.column.dataset": {
        "en": "Dataset",
        "de": "Datensatz",
        "fr": "Jeu de données",
        "es": "Conjunto de datos"
    },
    "data.column.owner": {
        "en": "Shared by",
        "de": "Geteilt von",
        "fr": "Partagé par",
        "es": "Compartido por"
    },
    "data.column.read": {
        "en": "How an app reads it",
        "de": "So liest eine App ihn",
        "fr": "Comment une app le lit",
        "es": "Cómo lo lee una app"
    },
    "data.users": {
        "en": "People using your apps",
        "de": "Personen, die deine Apps nutzen",
        "fr": "Les personnes qui utilisent vos apps",
        "es": "Las personas que usan tus apps"
    },
    "data.usersWrite": {
        "en": "Their changes are saved at once",
        "de": "Ihre Änderungen werden sofort gespeichert",
        "fr": "Leurs changements sont enregistrés tout de suite",
        "es": "Sus cambios se guardan al momento"
    },
    "data.usersRequest": {
        "en": "Their changes wait for your approval",
        "de": "Ihre Änderungen warten auf deine Zustimmung",
        "fr": "Leurs changements attendent votre accord",
        "es": "Sus cambios esperan tu aprobación"
    },
    "data.requestDays": {
        "en": "A change waits up to (days)",
        "de": "Eine Änderung wartet höchstens (Tage)",
        "fr": "Un changement attend au plus (jours)",
        "es": "Un cambio espera como mucho (días)"
    },
    "data.audit": {
        "en": "Keep a change log: who added, changed or deleted which record and field, and when",
        "de": "Ein Änderungsprotokoll führen: wer welchen Datensatz und welches Feld wann hinzugefügt, geändert oder gelöscht hat",
        "fr": "Tenir un journal des changements : qui a ajouté, changé ou supprimé quel enregistrement et quel champ, et quand",
        "es": "Llevar un registro de cambios: quién añadió, cambió o borró qué registro y qué campo, y cuándo"
    },
    "data.retention": {
        "en": "Keep change logs of this workspace for (days)",
        "de": "Änderungsprotokolle dieses Arbeitsbereichs aufbewahren (Tage)",
        "fr": "Garder les journaux des changements de cet espace (jours)",
        "es": "Guardar los registros de cambios de este espacio (días)"
    },
    "data.saveSetting": {
        "en": "Save",
        "de": "Speichern",
        "fr": "Enregistrer",
        "es": "Guardar"
    },
    "data.usersRead": {
        "en": "They only read it, and change what you allow below",
        "de": "Sie lesen ihn nur und ändern, was du unten erlaubst",
        "fr": "Ils le lisent seulement et changent ce que vous autorisez ci-dessous",
        "es": "Solo lo leen y cambian lo que permites abajo"
    },
    "data.rights": {
        "en": "Who may change what",
        "de": "Wer was ändern darf",
        "fr": "Qui peut changer quoi",
        "es": "Quién puede cambiar qué"
    },
    "data.rightsIntro": {
        "en": "Give a person, every member, a role or a group the right to change the dataset, one record or one field, or to ask to. Whoever adds a record may change it, unless their changes are saved at once.",
        "de": "Gib einer Person, allen Mitgliedern, einer Rolle oder einer Gruppe das Recht, den Datensatz, einen Eintrag oder ein Feld zu ändern oder eine Änderung zu erbitten. Wer einen Eintrag hinzufügt, darf ihn ändern, außer ihre Änderungen werden sofort gespeichert.",
        "fr": "Donnez à une personne, à tous les membres, à un rôle ou à un groupe le droit de changer le jeu de données, un enregistrement ou un champ, ou de demander un changement. Qui ajoute un enregistrement peut le changer, sauf si les changements sont enregistrés tout de suite.",
        "es": "Da a una persona, a todos los miembros, a un rol o a un grupo el derecho a cambiar el conjunto de datos, un registro o un campo, o a pedir un cambio. Quien añade un registro puede cambiarlo, salvo que los cambios se guarden al momento."
    },
    "data.who": {
        "en": "Who",
        "de": "Wer",
        "fr": "Qui",
        "es": "Quién"
    },
    "data.personEmail": {
        "en": "Their verified email",
        "de": "Ihre bestätigte E-Mail",
        "fr": "Son e-mail vérifié",
        "es": "Su email verificado"
    },
    "data.record": {
        "en": "Record key (empty: every record)",
        "de": "Schlüssel des Eintrags (leer: alle)",
        "fr": "Clé de l’enregistrement (vide : tous)",
        "es": "Clave del registro (vacía: todos)"
    },
    "data.field": {
        "en": "Field",
        "de": "Feld",
        "fr": "Champ",
        "es": "Campo"
    },
    "data.right": {
        "en": "Right",
        "de": "Recht",
        "fr": "Droit",
        "es": "Derecho"
    },
    "data.rightWrite": {
        "en": "Change",
        "de": "Ändern",
        "fr": "Changer",
        "es": "Cambiar"
    },
    "data.rightRequest": {
        "en": "Ask to change",
        "de": "Änderung erbitten",
        "fr": "Demander un changement",
        "es": "Pedir un cambio"
    },
    "data.give": {
        "en": "Give",
        "de": "Geben",
        "fr": "Donner",
        "es": "Dar"
    },
    "data.remove": {
        "en": "Take back",
        "de": "Zurücknehmen",
        "fr": "Retirer",
        "es": "Retirar"
    },
    "data.review": {
        "en": "Review them",
        "de": "Ansehen",
        "fr": "Les voir",
        "es": "Verlos"
    },
    "data.unavailable": {
        "en": "This server cannot share data: it has no signing key.",
        "de": "Dieser Server kann keine Daten teilen: Er hat keinen Signaturschlüssel.",
        "fr": "Ce serveur ne peut pas partager de données : il n’a pas de clé de signature.",
        "es": "Este servidor no puede compartir datos: no tiene clave de firma."
    },
    "data.open": {
        "en": "Open",
        "de": "Öffnen",
        "fr": "Ouvrir",
        "es": "Abrir"
    },
    "data.workspace": {
        "en": "Workspace",
        "de": "Arbeitsbereich",
        "fr": "Espace",
        "es": "Espacio"
    }
};

/** The requests page's words by key, in en, de, fr and es */
export const REQUESTS_TEXTS = {
    "requests.title": {
        "en": "Requests",
        "de": "Anfragen",
        "fr": "Demandes",
        "es": "Solicitudes"
    },
    "requests.back": {
        "en": "Your apps",
        "de": "Deine Apps",
        "fr": "Vos apps",
        "es": "Tus apps"
    },
    "requests.intro": {
        "en": "Changes people using your apps asked for. Nothing is saved until you approve it.",
        "de": "Änderungen, um die Personen gebeten haben, die deine Apps nutzen. Nichts wird gespeichert, bevor du zustimmst.",
        "fr": "Les changements demandés par les personnes qui utilisent vos apps. Rien n’est enregistré avant votre accord.",
        "es": "Los cambios que pidieron las personas que usan tus apps. Nada se guarda hasta que lo apruebes."
    },
    "requests.none": {
        "en": "No changes wait for your approval.",
        "de": "Keine Änderungen warten auf deine Zustimmung.",
        "fr": "Aucun changement n’attend votre accord.",
        "es": "Ningún cambio espera tu aprobación."
    },
    "requests.column.dataset": {
        "en": "Dataset",
        "de": "Datensatz",
        "fr": "Jeu de données",
        "es": "Conjunto de datos"
    },
    "requests.column.by": {
        "en": "Asked by",
        "de": "Angefragt von",
        "fr": "Demandé par",
        "es": "Pedido por"
    },
    "requests.column.at": {
        "en": "Asked",
        "de": "Angefragt",
        "fr": "Demandé",
        "es": "Pedido"
    },
    "requests.column.until": {
        "en": "Waits until",
        "de": "Wartet bis",
        "fr": "Attend jusqu’au",
        "es": "Espera hasta"
    },
    "requests.open": {
        "en": "Open",
        "de": "Öffnen",
        "fr": "Ouvrir",
        "es": "Abrir"
    },
    "requests.field": {
        "en": "Field",
        "de": "Feld",
        "fr": "Champ",
        "es": "Campo"
    },
    "requests.now": {
        "en": "Now",
        "de": "Jetzt",
        "fr": "Maintenant",
        "es": "Ahora"
    },
    "requests.asked": {
        "en": "Asked for",
        "de": "Angefragt",
        "fr": "Demandé",
        "es": "Pedido"
    },
    "requests.note": {
        "en": "A note for them (optional)",
        "de": "Eine Notiz für sie (optional)",
        "fr": "Une note pour eux (facultatif)",
        "es": "Una nota para ellos (opcional)"
    },
    "requests.approve": {
        "en": "Approve",
        "de": "Zustimmen",
        "fr": "Accepter",
        "es": "Aprobar"
    },
    "requests.reject": {
        "en": "Reject",
        "de": "Ablehnen",
        "fr": "Refuser",
        "es": "Rechazar"
    },
    "requests.change": {
        "en": "The change",
        "de": "Die Änderung",
        "fr": "Le changement",
        "es": "El cambio"
    }
};

/** The English of a text of a table */
export function textOf(table, key) {
    const text = table[key];
    if (text === undefined) throw new Error(`No text ${key}`);
    return text.en;
}
