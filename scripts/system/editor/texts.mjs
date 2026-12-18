// The texts of the boards of apps and the editor's pages (the editor and the views on its canvas), in en, de, fr and
// es: the English is the pages' own text, and the other languages are written as each screen's locale
// (scripts/buildSystemSeed.mjs).

/** Each text by its key */
export const EDITOR_TEXTS = {
    "views.fieldRequired": {
        "en": "Required",
        "de": "Pflichtfeld",
        "fr": "Obligatoire",
        "es": "Obligatorio"
    },
    "apps.board": {
        "en": "The apps of a workspace",
        "de": "Die Apps eines Arbeitsbereichs",
        "fr": "Les applications d’un espace",
        "es": "Las aplicaciones de un espacio"
    },
    "apps.canvas": {
        "en": "The apps canvas",
        "de": "Die Arbeitsfläche der Apps",
        "fr": "La toile des applications",
        "es": "El lienzo de las aplicaciones"
    },
    "apps.none": {
        "en": "No apps here yet.",
        "de": "Hier gibt es noch keine Apps.",
        "fr": "Aucune application ici pour l’instant.",
        "es": "Aún no hay aplicaciones aquí."
    },
    "blocks.components": {
        "en": "Components",
        "de": "Komponenten",
        "fr": "Composants",
        "es": "Componentes"
    },
    "blocks.data": {
        "en": "Data",
        "de": "Daten",
        "fr": "Données",
        "es": "Datos"
    },
    "blocks.layer": {
        "en": "Kind of block",
        "de": "Art des Bausteins",
        "fr": "Type de bloc",
        "es": "Tipo de bloque"
    },
    "placing.cancel": {
        "en": "Cancel",
        "de": "Abbrechen",
        "fr": "Annuler",
        "es": "Cancelar"
    },
    "blocks.logic": {
        "en": "Logic",
        "de": "Logik",
        "fr": "Logique",
        "es": "Lógica"
    },
    "blocks.screens": {
        "en": "Screens",
        "de": "Bildschirme",
        "fr": "Écrans",
        "es": "Pantallas"
    },
    "blocks.themes": {
        "en": "Themes",
        "de": "Themes",
        "fr": "Thèmes",
        "es": "Temas"
    },
    "chat.about": {
        "en": "About:",
        "de": "Zu:",
        "fr": "À propos de :",
        "es": "Sobre:"
    },
    "chat.budgetRing": {
        "en": "Agent use",
        "de": "Agentennutzung",
        "fr": "Utilisation de l’agent",
        "es": "Uso del agente"
    },
    "chat.clear": {
        "en": "Clear",
        "de": "Leeren",
        "fr": "Effacer",
        "es": "Borrar"
    },
    "chat.empty": {
        "en": "Describe the app you want, or a change to this one. Turn on Layout, Data or the others at the left to show the agent those parts first.",
        "de": "Beschreib die App, die du willst, oder eine Änderung an dieser. Schalte links Layout, Daten oder die anderen ein, um dem Agenten diese Teile zuerst zu zeigen.",
        "fr": "Décrivez l’application que vous voulez, ou une modification de celle-ci. Activez Mise en page, Données ou les autres à gauche pour montrer d’abord ces parties à l’agent.",
        "es": "Describe la aplicación que quieres, o un cambio en esta. Activa Diseño, Datos o los demás a la izquierda para mostrarle primero esas partes al agente."
    },
    "chat.view": {
        "en": "What the view shown tells the agent",
        "de": "Was die gezeigte Ansicht dem Agenten mitteilt",
        "fr": "Ce que la vue affichée dit à l’agent",
        "es": "Lo que la vista mostrada le dice al agente"
    },
    "connectionsPanel.close": {
        "en": "Close the connections",
        "de": "Verbindungen schließen",
        "fr": "Fermer les connexions",
        "es": "Cerrar las conexiones"
    },
    "connectionsPanel.hint": {
        "en": "The outside APIs this app can call. Press an endpoint to ask the agent to show what it answers.",
        "de": "Die externen APIs, die diese App aufrufen kann. Drück einen Endpunkt, um den Agenten zu bitten, seine Antwort zu zeigen.",
        "fr": "Les API externes que cette application peut appeler. Appuyez sur un point d’accès pour demander à l’agent de montrer sa réponse.",
        "es": "Las API externas que puede llamar esta aplicación. Pulsa un punto de acceso para pedir al agente que muestre lo que responde."
    },
    "connectionsPanel.manage": {
        "en": "Manage connections",
        "de": "Verbindungen verwalten",
        "fr": "Gérer les connexions",
        "es": "Gestionar las conexiones"
    },
    "connectionsPanel.open": {
        "en": "Connections (C)",
        "de": "Verbindungen (C)",
        "fr": "Connexions (C)",
        "es": "Conexiones (C)"
    },
    "connectionsPanel.title": {
        "en": "Connections",
        "de": "Verbindungen",
        "fr": "Connexions",
        "es": "Conexiones"
    },
    "editor.close": {
        "en": "Close",
        "de": "Schließen",
        "fr": "Fermer",
        "es": "Cerrar"
    },
    "editor.title": {
        "en": "Editor",
        "de": "Editor",
        "fr": "Éditeur",
        "es": "Editor"
    },
    "feedback.kind": {
        "en": "What is it?",
        "de": "Was ist es?",
        "fr": "De quoi s’agit-il ?",
        "es": "¿Qué es?"
    },
    "feedback.kind.bug": {
        "en": "A bug",
        "de": "Ein Fehler",
        "fr": "Un bug",
        "es": "Un error"
    },
    "feedback.kind.comment": {
        "en": "A comment",
        "de": "Ein Kommentar",
        "fr": "Un commentaire",
        "es": "Un comentario"
    },
    "feedback.kind.feature": {
        "en": "A feature request",
        "de": "Ein Funktionswunsch",
        "fr": "Une demande de fonctionnalité",
        "es": "Una petición de función"
    },
    "feedback.note": {
        "en": "It goes to the people who run Magnetic, with the app's name, the frame size and your browser.",
        "de": "Es geht an die Betreiber von Magnetic, mit dem Namen der App, der Rahmengröße und deinem Browser.",
        "fr": "Il est envoyé aux personnes qui gèrent Magnetic, avec le nom de l’application, la taille du cadre et votre navigateur.",
        "es": "Llega a quienes gestionan Magnetic, con el nombre de la aplicación, el tamaño del marco y tu navegador."
    },
    "feedback.open": {
        "en": "Report a bug or send feedback",
        "de": "Fehler melden oder Feedback senden",
        "fr": "Signaler un bug ou envoyer un avis",
        "es": "Informar de un error o enviar comentarios"
    },
    "feedback.placeholder": {
        "en": "What you did, what you expected, and what happened instead",
        "de": "Was du getan hast, was du erwartet hast und was stattdessen passiert ist",
        "fr": "Ce que vous avez fait, ce que vous attendiez et ce qui s’est passé à la place",
        "es": "Qué hiciste, qué esperabas y qué pasó en su lugar"
    },
    "feedback.send": {
        "en": "Send feedback",
        "de": "Feedback senden",
        "fr": "Envoyer l’avis",
        "es": "Enviar comentarios"
    },
    "feedback.text": {
        "en": "Tell us",
        "de": "Erzähl uns davon",
        "fr": "Dites-nous",
        "es": "Cuéntanos"
    },
    "feedback.title": {
        "en": "Send feedback",
        "de": "Feedback senden",
        "fr": "Envoyer un avis",
        "es": "Enviar comentarios"
    },
    "inspect.ask": {
        "en": "Ask the agent about it",
        "de": "Den Agenten danach fragen",
        "fr": "Demander à l’agent",
        "es": "Preguntar al agente"
    },
    "inspector.addToChat": {
        "en": "Add to chat",
        "de": "Zum Chat hinzufügen",
        "fr": "Ajouter au chat",
        "es": "Añadir al chat"
    },
    "inspector.all": {
        "en": "All",
        "de": "Alle",
        "fr": "Toutes",
        "es": "Todas"
    },
    "inspector.cat.content": {
        "en": "Content",
        "de": "Inhalt",
        "fr": "Contenu",
        "es": "Contenido"
    },
    "inspector.cat.conversation": {
        "en": "Conversation",
        "de": "Unterhaltung",
        "fr": "Conversation",
        "es": "Conversación"
    },
    "inspector.cat.data": {
        "en": "Data",
        "de": "Daten",
        "fr": "Données",
        "es": "Datos"
    },
    "inspector.cat.feedback": {
        "en": "Feedback",
        "de": "Rückmeldung",
        "fr": "Retours",
        "es": "Avisos"
    },
    "inspector.cat.forms": {
        "en": "Forms",
        "de": "Formulare",
        "fr": "Formulaires",
        "es": "Formularios"
    },
    "inspector.cat.graphics": {
        "en": "Graphics",
        "de": "Grafik",
        "fr": "Graphismes",
        "es": "Gráficos"
    },
    "inspector.cat.layout": {
        "en": "Layout",
        "de": "Layout",
        "fr": "Mise en page",
        "es": "Diseño"
    },
    "inspector.cat.navigation": {
        "en": "Navigation",
        "de": "Navigation",
        "fr": "Navigation",
        "es": "Navegación"
    },
    "inspector.cat.overlays": {
        "en": "Overlays",
        "de": "Überlagerungen",
        "fr": "Superpositions",
        "es": "Superposiciones"
    },
    "inspector.category": {
        "en": "Category",
        "de": "Kategorie",
        "fr": "Catégorie",
        "es": "Categoría"
    },
    "inspector.changes": {
        "en": "Changes",
        "de": "Änderungen",
        "fr": "Modifications",
        "es": "Cambios"
    },
    "inspector.delete": {
        "en": "Delete",
        "de": "Löschen",
        "fr": "Supprimer",
        "es": "Eliminar"
    },
    "inspector.find": {
        "en": "Find a block",
        "de": "Baustein suchen",
        "fr": "Trouver un bloc",
        "es": "Buscar un bloque"
    },
    "inspector.noChanges": {
        "en": "Use the app to see its state change here.",
        "de": "Benutz die App, um hier ihre Zustandsänderungen zu sehen.",
        "fr": "Utilisez l’application pour voir son état changer ici.",
        "es": "Usa la aplicación para ver aquí cómo cambia su estado."
    },
    "inspector.noMatch": {
        "en": "No component matches.",
        "de": "Keine Komponente passt.",
        "fr": "Aucun composant ne correspond.",
        "es": "Ningún componente coincide."
    },
    "inspector.pick": {
        "en": "Drag a component onto the app, or press it and click where it goes.",
        "de": "Zieh eine Komponente auf die App, oder drück sie und klick dorthin, wo sie hinkommt.",
        "fr": "Faites glisser un composant sur l’application, ou appuyez dessus et cliquez là où il va.",
        "es": "Arrastra un componente a la aplicación, o púlsalo y haz clic donde va."
    },
    "inspector.properties": {
        "en": "Properties",
        "de": "Eigenschaften",
        "fr": "Propriétés",
        "es": "Propiedades"
    },
    "inspector.state": {
        "en": "State",
        "de": "Zustand",
        "fr": "État",
        "es": "Estado"
    },
    "library.close": {
        "en": "Close the blocks",
        "de": "Bausteine schließen",
        "fr": "Fermer les blocs",
        "es": "Cerrar los bloques"
    },
    "library.open": {
        "en": "Blocks (A)",
        "de": "Bausteine (A)",
        "fr": "Blocs (A)",
        "es": "Bloques (A)"
    },
    "library.title": {
        "en": "Blocks",
        "de": "Bausteine",
        "fr": "Blocs",
        "es": "Bloques"
    },
    "prefs.dark": {
        "en": "Dark",
        "de": "Dunkel",
        "fr": "Sombre",
        "es": "Oscuro"
    },
    "prefs.language": {
        "en": "Language",
        "de": "Sprache",
        "fr": "Langue",
        "es": "Idioma"
    },
    "prefs.light": {
        "en": "Light",
        "de": "Hell",
        "fr": "Clair",
        "es": "Claro"
    },
    "prefs.mode": {
        "en": "Appearance",
        "de": "Darstellung",
        "fr": "Apparence",
        "es": "Apariencia"
    },
    "prefs.motion": {
        "en": "Motion",
        "de": "Bewegung",
        "fr": "Animations",
        "es": "Movimiento"
    },
    "prefs.reduced": {
        "en": "Reduced",
        "de": "Reduziert",
        "fr": "Réduites",
        "es": "Reducido"
    },
    "prefs.full": {
        "en": "Full",
        "de": "Voll",
        "fr": "Complètes",
        "es": "Completo"
    },
    "prefs.inUse": {
        "en": "This device uses a persona: what it sets wins over these settings.",
        "de": "Dieses Gerät nutzt eine Persona: Was sie festlegt, gilt vor diesen Einstellungen.",
        "fr": "Cet appareil utilise une persona : ce qu’elle définit l’emporte sur ces réglages.",
        "es": "Este dispositivo usa una persona: lo que define prevalece sobre estos ajustes."
    },
    "personas.device": {
        "en": "This device uses",
        "de": "Dieses Gerät nutzt",
        "fr": "Cet appareil utilise",
        "es": "Este dispositivo usa"
    },
    "mounts.open": {
        "en": "Layers and mounts",
        "de": "Ebenen und Einbindungen",
        "fr": "Couches et montages",
        "es": "Capas y montajes"
    },
    "branch.title": {
        "en": "Share part of your state with a person",
        "de": "Einen Teil Ihres Zustands mit einer Person teilen",
        "fr": "Partager une partie de votre état avec une personne",
        "es": "Compartir parte de su estado con una persona"
    },
    "branch.note": {
        "en": "What you set in this app, from the path down, shows to the person when they mount it on their Mounts sheet. Read and write lets them change it in your state.",
        "de": "Was Sie in dieser App ab dem Pfad abwärts festlegen, sieht die Person, wenn sie es in ihrem Blatt Ebenen und Einbindungen einbindet. Mit Lesen und schreiben kann sie es in Ihrem Zustand ändern.",
        "fr": "Ce que vous réglez dans cette app, à partir du chemin, apparaît à la personne quand elle le monte depuis sa feuille Couches et montages. Lecture et écriture lui permet de le modifier dans votre état.",
        "es": "Lo que usted fija en esta app, desde la ruta hacia abajo, lo ve la persona cuando lo monta en su hoja Capas y montajes. Lectura y escritura le permite cambiarlo en su estado."
    },
    "branch.noPeople": {
        "en": "A branch is shared with the other people of the app’s org. There is no one to choose.",
        "de": "Ein Zweig wird mit den anderen Personen der Organisation der App geteilt. Es gibt niemanden zur Auswahl.",
        "fr": "Une branche se partage avec les autres personnes de l’organisation de l’app. Il n’y a personne à choisir.",
        "es": "Una rama se comparte con las demás personas de la organización de la app. No hay nadie para elegir."
    },
    "branch.person": {
        "en": "Person",
        "de": "Person",
        "fr": "Personne",
        "es": "Persona"
    },
    "branch.path": {
        "en": "Path",
        "de": "Pfad",
        "fr": "Chemin",
        "es": "Ruta"
    },
    "branch.right": {
        "en": "They can",
        "de": "Die Person kann",
        "fr": "Elle peut",
        "es": "Puede"
    },
    "branch.read": {
        "en": "Read",
        "de": "Lesen",
        "fr": "Lire",
        "es": "Leer"
    },
    "branch.write": {
        "en": "Read and write",
        "de": "Lesen und schreiben",
        "fr": "Lire et écrire",
        "es": "Leer y escribir"
    },
    "branch.share": {
        "en": "Share the branch",
        "de": "Zweig teilen",
        "fr": "Partager la branche",
        "es": "Compartir la rama"
    },
    "branch.none": {
        "en": "No branches shared yet.",
        "de": "Noch keine Zweige geteilt.",
        "fr": "Aucune branche partagée pour l’instant.",
        "es": "Todavía no hay ramas compartidas."
    },
    "branch.revoke": {
        "en": "Revoke",
        "de": "Widerrufen",
        "fr": "Révoquer",
        "es": "Revocar"
    },
    "branch.tab": {
        "en": "People",
        "de": "Personen",
        "fr": "Personnes",
        "es": "Personas"
    },
    "screens.cancel": {
        "en": "Cancel",
        "de": "Abbrechen",
        "fr": "Annuler",
        "es": "Cancelar"
    },
    "screens.earlier": {
        "en": "Move earlier",
        "de": "Nach vorn",
        "fr": "Avancer",
        "es": "Mover antes"
    },
    "screens.later": {
        "en": "Move later",
        "de": "Nach hinten",
        "fr": "Reculer",
        "es": "Mover después"
    },
    "screens.nameLabel": {
        "en": "Name",
        "de": "Name",
        "fr": "Nom",
        "es": "Nombre"
    },
    "screens.save": {
        "en": "Save",
        "de": "Speichern",
        "fr": "Enregistrer",
        "es": "Guardar"
    },
    "screens.titleLabel": {
        "en": "Title",
        "de": "Titel",
        "fr": "Titre",
        "es": "Título"
    },
    "share.linksTab": {
        "en": "Links",
        "de": "Links",
        "fr": "Liens",
        "es": "Enlaces"
    },
    "mounts.title": {
        "en": "Layers and mounts",
        "de": "Ebenen und Einbindungen",
        "fr": "Couches et montages",
        "es": "Capas y montajes"
    },
    "mounts.note": {
        "en": "Your state of this app is laid over these layers, lowest first. A branch someone shares with you goes on top once you mount it.",
        "de": "Ihr Stand dieser App liegt über diesen Ebenen, die unterste zuerst. Ein Zweig, den jemand mit Ihnen teilt, kommt obenauf, sobald Sie ihn einbinden.",
        "fr": "Votre état de cette app est posé sur ces couches, la plus basse d’abord. Une branche qu’on partage avec vous passe dessus une fois montée.",
        "es": "Su estado de esta app se coloca sobre estas capas, la más baja primero. Una rama que alguien comparte con usted va encima en cuanto la monta."
    },
    "mounts.up": {
        "en": "Move up",
        "de": "Nach oben",
        "fr": "Vers le haut",
        "es": "Subir"
    },
    "mounts.down": {
        "en": "Move down",
        "de": "Nach unten",
        "fr": "Vers le bas",
        "es": "Bajar"
    },
    "mounts.remove": {
        "en": "Remove",
        "de": "Entfernen",
        "fr": "Retirer",
        "es": "Quitar"
    },
    "mounts.shared": {
        "en": "Shared with you",
        "de": "Mit Ihnen geteilt",
        "fr": "Partagé avec vous",
        "es": "Compartido con usted"
    },
    "mounts.noneShared": {
        "en": "Nothing of this app is shared with you yet.",
        "de": "Von dieser App ist noch nichts mit Ihnen geteilt.",
        "fr": "Rien de cette app n’est encore partagé avec vous.",
        "es": "Todavía no se ha compartido nada de esta app con usted."
    },
    "mounts.add": {
        "en": "Mount",
        "de": "Einbinden",
        "fr": "Monter",
        "es": "Montar"
    },
    "prefs.open": {
        "en": "Appearance and language",
        "de": "Darstellung und Sprache",
        "fr": "Apparence et langue",
        "es": "Apariencia e idioma"
    },
    "prefs.system": {
        "en": "Match the system",
        "de": "Wie das System",
        "fr": "Comme le système",
        "es": "Como el sistema"
    },
    "prefs.title": {
        "en": "Appearance and language",
        "de": "Darstellung und Sprache",
        "fr": "Apparence et langue",
        "es": "Apariencia e idioma"
    },
    "screens.add": {
        "en": "Add",
        "de": "Hinzufügen",
        "fr": "Ajouter",
        "es": "Añadir"
    },
    "screens.addFirst": {
        "en": "Add a screen",
        "de": "Eine Seite hinzufügen",
        "fr": "Ajouter un écran",
        "es": "Añadir una pantalla"
    },
    "screens.board": {
        "en": "The screens of the app",
        "de": "Die Seiten der App",
        "fr": "Les écrans de l’application",
        "es": "Las pantallas de la aplicación"
    },
    "screens.canvas": {
        "en": "The screens canvas",
        "de": "Die Arbeitsfläche der Seiten",
        "fr": "La toile des écrans",
        "es": "El lienzo de las pantallas"
    },
    "screens.close": {
        "en": "Close the screens",
        "de": "Seiten schließen",
        "fr": "Fermer les écrans",
        "es": "Cerrar las pantallas"
    },
    "screens.columns": {
        "en": "Screens in a row",
        "de": "Seiten pro Reihe",
        "fr": "Écrans par rangée",
        "es": "Pantallas por fila"
    },
    "screens.copy": {
        "en": "Copy",
        "de": "Kopieren",
        "fr": "Copier",
        "es": "Copiar"
    },
    "screens.delete": {
        "en": "Delete",
        "de": "Löschen",
        "fr": "Supprimer",
        "es": "Eliminar"
    },
    "screens.isHome": {
        "en": "The app opens on it",
        "de": "Die App öffnet sich damit",
        "fr": "L’application s’ouvre dessus",
        "es": "La aplicación se abre en ella"
    },
    "screens.makeHome": {
        "en": "Open on it",
        "de": "Damit öffnen",
        "fr": "Ouvrir dessus",
        "es": "Abrir en ella"
    },
    "screens.new": {
        "en": "New screen",
        "de": "Neue Seite",
        "fr": "Nouvel écran",
        "es": "Nueva pantalla"
    },
    "screens.newPlaceholder": {
        "en": "Such as settings",
        "de": "Zum Beispiel einstellungen",
        "fr": "Par exemple reglages",
        "es": "Por ejemplo ajustes"
    },
    "screens.open": {
        "en": "Screens (P)",
        "de": "Seiten (P)",
        "fr": "Écrans (P)",
        "es": "Pantallas (P)"
    },
    "screens.pick": {
        "en": "Press a screen, here or on the canvas, to work on it.",
        "de": "Drück eine Seite, hier oder auf der Fläche, um daran zu arbeiten.",
        "fr": "Appuyez sur un écran, ici ou sur la toile, pour y travailler.",
        "es": "Pulsa una pantalla, aquí o en el lienzo, para trabajar en ella."
    },
    "screens.rename": {
        "en": "Rename",
        "de": "Umbenennen",
        "fr": "Renommer",
        "es": "Renombrar"
    },
    "screens.this": {
        "en": "This screen",
        "de": "Diese Seite",
        "fr": "Cet écran",
        "es": "Esta pantalla"
    },
    "screens.title": {
        "en": "Screens",
        "de": "Seiten",
        "fr": "Écrans",
        "es": "Pantallas"
    },
    "share.copy": {
        "en": "Copy",
        "de": "Kopieren",
        "fr": "Copier",
        "es": "Copiar"
    },
    "share.none": {
        "en": "No links yet.",
        "de": "Noch keine Links.",
        "fr": "Aucun lien pour l’instant.",
        "es": "Todavía no hay enlaces."
    },
    "share.revoke": {
        "en": "Revoke",
        "de": "Widerrufen",
        "fr": "Révoquer",
        "es": "Revocar"
    },
    "sharedPanel.close": {
        "en": "Close the shared data",
        "de": "Geteilte Daten schließen",
        "fr": "Fermer les données partagées",
        "es": "Cerrar los datos compartidos"
    },
    "sharedPanel.hint": {
        "en": "Datasets other people and orgs shared with this workspace, read only. Press one to ask the agent to show it in this app.",
        "de": "Datensätze, die andere Personen und Organisationen mit diesem Bereich geteilt haben, nur zum Lesen. Drück einen, um den Agenten zu bitten, ihn in dieser App zu zeigen.",
        "fr": "Les jeux de données que d’autres personnes et organisations ont partagés avec cet espace, en lecture seule. Appuyez sur l’un d’eux pour demander à l’agent de l’afficher dans cette application.",
        "es": "Los conjuntos de datos que otras personas y organizaciones compartieron con este espacio, solo lectura. Pulsa uno para pedir al agente que lo muestre en esta aplicación."
    },
    "sharedPanel.manage": {
        "en": "Manage data",
        "de": "Daten verwalten",
        "fr": "Gérer les données",
        "es": "Gestionar los datos"
    },
    "sharedPanel.open": {
        "en": "Shared data (D)",
        "de": "Geteilte Daten (D)",
        "fr": "Données partagées (D)",
        "es": "Datos compartidos (D)"
    },
    "sharedPanel.title": {
        "en": "Shared data",
        "de": "Geteilte Daten",
        "fr": "Données partagées",
        "es": "Datos compartidos"
    },
    "shell.activity": {
        "en": "Activity",
        "de": "Aktivität",
        "fr": "Activité",
        "es": "Actividad"
    },
    "shell.allApps": {
        "en": "All your apps",
        "de": "Alle deine Apps",
        "fr": "Toutes vos applications",
        "es": "Todas tus aplicaciones"
    },
    "shell.blankClose": {
        "en": "Close this hint",
        "de": "Diesen Hinweis schließen",
        "fr": "Fermer cette aide",
        "es": "Cerrar esta ayuda"
    },
    "shell.blankText": {
        "en": "Tell the agent what to build in the box below: what the app is for, what it keeps, and what people do with it. Or start from an idea:",
        "de": "Sag dem Agenten im Feld unten, was er bauen soll: wofür die App ist, was sie speichert und was man damit macht. Oder fang mit einer Idee an:",
        "fr": "Dites à l’agent quoi construire dans le champ ci-dessous : à quoi sert l’application, ce qu’elle garde et ce qu’on en fait. Ou partez d’une idée :",
        "es": "Dile al agente qué construir en el cuadro de abajo: para qué es la aplicación, qué guarda y qué hace la gente con ella. O empieza con una idea:"
    },
    "shell.blankTitle": {
        "en": "This app is blank",
        "de": "Diese App ist leer",
        "fr": "Cette application est vide",
        "es": "Esta aplicación está vacía"
    },
    "shell.chat": {
        "en": "Chat",
        "de": "Chat",
        "fr": "Discussion",
        "es": "Chat"
    },
    "shell.closeChat": {
        "en": "Close the chat",
        "de": "Chat schließen",
        "fr": "Fermer la discussion",
        "es": "Cerrar el chat"
    },
    "shell.closeInspector": {
        "en": "Close the inspector",
        "de": "Inspektor schließen",
        "fr": "Fermer l’inspecteur",
        "es": "Cerrar el inspector"
    },
    "shell.continue": {
        "en": "Continue",
        "de": "Weiter",
        "fr": "Continuer",
        "es": "Continuar"
    },
    "shell.fitKey": {
        "en": "Fit the app (1)",
        "de": "App einpassen (1)",
        "fr": "Ajuster l’application (1)",
        "es": "Ajustar la aplicación (1)"
    },
    "shell.frameDimensions": {
        "en": "Screen size",
        "de": "Bildschirmgröße",
        "fr": "Taille d’écran",
        "es": "Tamaño de pantalla"
    },
    "shell.frameSize": {
        "en": "Device",
        "de": "Gerät",
        "fr": "Appareil",
        "es": "Dispositivo"
    },
    "shell.idea1": {
        "en": "A reading list: each book with a title, an author and a status, and a filter by status",
        "de": "Eine Leseliste: jedes Buch mit Titel, Autor und Status, und ein Filter nach Status",
        "fr": "Une liste de lecture : chaque livre avec un titre, un auteur et un statut, et un filtre par statut",
        "es": "Una lista de lectura: cada libro con un título, un autor y un estado, y un filtro por estado"
    },
    "shell.idea2": {
        "en": "A habit tracker: a few daily habits to tick off, and a streak for each",
        "de": "Ein Gewohnheits-Tracker: ein paar tägliche Gewohnheiten zum Abhaken, mit einer Serie für jede",
        "fr": "Un suivi d’habitudes : quelques habitudes quotidiennes à cocher, et une série pour chacune",
        "es": "Un registro de hábitos: unos cuantos hábitos diarios para marcar, y una racha para cada uno"
    },
    "shell.idea3": {
        "en": "A booking form for a small studio: name, email, a date and a time slot, and a thank-you screen",
        "de": "Ein Buchungsformular für ein kleines Studio: Name, E-Mail, ein Datum und ein Zeitfenster, und eine Dankesseite",
        "fr": "Un formulaire de réservation pour un petit studio : nom, e-mail, une date et un créneau, et un écran de remerciement",
        "es": "Un formulario de reservas para un pequeño estudio: nombre, correo, una fecha y una franja horaria, y una pantalla de agradecimiento"
    },
    "shell.inspector": {
        "en": "Inspector",
        "de": "Inspektor",
        "fr": "Inspecteur",
        "es": "Inspector"
    },
    "shell.keepOpen": {
        "en": "Keep open",
        "de": "Offen lassen",
        "fr": "Garder ouvert",
        "es": "Mantener abierto"
    },
    "shell.layer.boxes": {
        "en": "Boxes",
        "de": "Boxen",
        "fr": "Boîtes",
        "es": "Cajas"
    },
    "shell.layer.data": {
        "en": "Data",
        "de": "Daten",
        "fr": "Données",
        "es": "Datos"
    },
    "shell.layer.layout": {
        "en": "Layout",
        "de": "Layout",
        "fr": "Mise en page",
        "es": "Diseño"
    },
    "shell.layer.logic": {
        "en": "Logic",
        "de": "Logik",
        "fr": "Logique",
        "es": "Lógica"
    },
    "shell.layers": {
        "en": "Layers",
        "de": "Ebenen",
        "fr": "Calques",
        "es": "Capas"
    },
    "shell.levels": {
        "en": "Where you are",
        "de": "Wo du bist",
        "fr": "Où vous êtes",
        "es": "Dónde estás"
    },
    "shell.makeLink": {
        "en": "Make link",
        "de": "Link erstellen",
        "fr": "Créer le lien",
        "es": "Crear enlace"
    },
    "shell.model": {
        "en": "Model",
        "de": "Modell",
        "fr": "Modèle",
        "es": "Modelo"
    },
    "shell.moveKey": {
        "en": "Move the canvas (H, or hold Space)",
        "de": "Die Fläche verschieben (H, oder Leertaste halten)",
        "fr": "Déplacer le canevas (H, ou maintenir Espace)",
        "es": "Mover el lienzo (H, o mantén pulsado Espacio)"
    },
    "shell.open": {
        "en": "Open",
        "de": "Öffnen",
        "fr": "Ouvrir",
        "es": "Abrir"
    },
    "shell.orgOpen": {
        "en": "Everyone in the org may open and use it",
        "de": "Alle in der Organisation dürfen sie öffnen und benutzen",
        "fr": "Tous les membres de l’organisation peuvent l’ouvrir et l’utiliser",
        "es": "Todos en la organización pueden abrirla y usarla"
    },
    "shell.teamDefaults": {
        "en": "Edit the team defaults",
        "de": "Team-Vorgaben bearbeiten",
        "fr": "Modifier les valeurs par défaut de l’équipe",
        "es": "Editar los valores predeterminados del equipo"
    },
    "shell.teamDefaultsNote": {
        "en": "In this mode what you change in the app becomes every member's starting value. Members keep what they changed themselves.",
        "de": "In diesem Modus wird, was du in der App änderst, zum Startwert aller Mitglieder. Was Mitglieder selbst geändert haben, bleibt.",
        "fr": "Dans ce mode, ce que vous changez dans l’app devient la valeur de départ de chaque membre. Les membres gardent ce qu’ils ont changé eux-mêmes.",
        "es": "En este modo, lo que cambias en la app pasa a ser el valor inicial de cada miembro. Los miembros conservan lo que cambiaron ellos mismos."
    },
    "shell.placeholder": {
        "en": "What shall we build?",
        "de": "Was sollen wir bauen?",
        "fr": "Que construisons-nous ?",
        "es": "¿Qué construimos?"
    },
    "shell.request": {
        "en": "Your request",
        "de": "Deine Anfrage",
        "fr": "Votre demande",
        "es": "Tu petición"
    },
    "shell.right.remix": {
        "en": "copy it, to change their copy",
        "de": "sie kopieren, um die Kopie zu ändern",
        "fr": "la copier, pour modifier leur copie",
        "es": "copiarla, para cambiar su copia"
    },
    "shell.right.use": {
        "en": "use it, with their own data",
        "de": "sie benutzen, mit eigenen Daten",
        "fr": "l’utiliser, avec leurs propres données",
        "es": "usarla, con sus propios datos"
    },
    "shell.right.view": {
        "en": "look at it, live and read only",
        "de": "sie ansehen, live und nur lesend",
        "fr": "la regarder, en direct et en lecture seule",
        "es": "verla, en directo y solo lectura"
    },
    "shell.selectKey": {
        "en": "Select a part of the app (S)",
        "de": "Einen Teil der App auswählen (S)",
        "fr": "Sélectionner une partie de l’application (S)",
        "es": "Seleccionar una parte de la aplicación (S)"
    },
    "shell.send": {
        "en": "Send",
        "de": "Senden",
        "fr": "Envoyer",
        "es": "Enviar"
    },
    "shell.share": {
        "en": "Share",
        "de": "Teilen",
        "fr": "Partager",
        "es": "Compartir"
    },
    "shell.shareCan": {
        "en": "People with the link can",
        "de": "Wer den Link hat, kann",
        "fr": "Les personnes ayant le lien peuvent",
        "es": "Quienes tengan el enlace pueden"
    },
    "shell.shareNote": {
        "en": "Everyone signs in to open a link. Revoking a link takes the app back from everyone who opened it, and their browsers delete what they kept of it. A remix is a copy: revoking stops new remixes, but the copies already made belong to the people who made them. A use link calls the outside APIs the app calls with your connections.",
        "de": "Zum Öffnen eines Links meldet sich jeder an. Ein widerrufener Link nimmt die App allen wieder weg, die ihn geöffnet haben, und ihre Browser löschen, was sie davon behalten haben. Ein Remix ist eine Kopie: Widerrufen verhindert neue Remixe, aber die schon erstellten Kopien gehören denen, die sie erstellt haben. Ein Link zum Benutzen ruft die externen APIs der App mit deinen Verbindungen auf.",
        "fr": "Tout le monde se connecte pour ouvrir un lien. Révoquer un lien retire l’application à tous ceux qui l’ont ouvert, et leurs navigateurs effacent ce qu’ils en avaient gardé. Un remix est une copie : révoquer empêche de nouveaux remix, mais les copies déjà faites appartiennent à ceux qui les ont faites. Un lien d’utilisation appelle les API externes de l’application avec vos connexions.",
        "es": "Todo el mundo inicia sesión para abrir un enlace. Revocar un enlace retira la aplicación a todos los que lo abrieron, y sus navegadores borran lo que guardaron de ella. Una remezcla es una copia: revocar impide nuevas remezclas, pero las copias ya hechas pertenecen a quienes las hicieron. Un enlace de uso llama a las API externas de la aplicación con tus conexiones."
    },
    "shell.shareThis": {
        "en": "Share this app",
        "de": "Diese App teilen",
        "fr": "Partager cette application",
        "es": "Compartir esta aplicación"
    },
    "shell.showChatBar": {
        "en": "Show the chat bar",
        "de": "Chatleiste zeigen",
        "fr": "Afficher la barre de discussion",
        "es": "Mostrar la barra del chat"
    },
    "shell.stowChatBar": {
        "en": "Hide the chat bar",
        "de": "Chatleiste ausblenden",
        "fr": "Masquer la barre de discussion",
        "es": "Ocultar la barra del chat"
    },
    "shell.showChat": {
        "en": "Show the chat",
        "de": "Chat zeigen",
        "fr": "Afficher la discussion",
        "es": "Mostrar el chat"
    },
    "shell.size.desktop": {
        "en": "Desktop",
        "de": "Desktop",
        "fr": "Ordinateur",
        "es": "Escritorio"
    },
    "shell.size.phone": {
        "en": "Phone",
        "de": "Telefon",
        "fr": "Téléphone",
        "es": "Teléfono"
    },
    "shell.size.tablet": {
        "en": "Tablet",
        "de": "Tablet",
        "fr": "Tablette",
        "es": "Tableta"
    },
    "shell.stop": {
        "en": "Stop",
        "de": "Stopp",
        "fr": "Arrêter",
        "es": "Detener"
    },
    "shell.turn": {
        "en": "Turn the frame: landscape or portrait",
        "de": "Rahmen drehen: Quer- oder Hochformat",
        "fr": "Tourner le cadre : paysage ou portrait",
        "es": "Girar el marco: horizontal o vertical"
    },
    "shell.useKey": {
        "en": "Use the app (V)",
        "de": "Die App benutzen (V)",
        "fr": "Utiliser l’application (V)",
        "es": "Usar la aplicación (V)"
    },
    "shell.view": {
        "en": "View",
        "de": "Ansicht",
        "fr": "Vue",
        "es": "Vista"
    },
    "shell.view.locale": {
        "en": "Locale",
        "de": "Sprachen",
        "fr": "Langues",
        "es": "Idiomas"
    },
    "shell.view.logic": {
        "en": "Logic",
        "de": "Logik",
        "fr": "Logique",
        "es": "Lógica"
    },
    "shell.view.screens": {
        "en": "Screens",
        "de": "Seiten",
        "fr": "Écrans",
        "es": "Pantallas"
    },
    "shell.view.statenet": {
        "en": "Statenet",
        "de": "Statenet",
        "fr": "Statenet",
        "es": "Statenet"
    },
    "shell.view.theme": {
        "en": "Theme",
        "de": "Design",
        "fr": "Thème",
        "es": "Tema"
    },
    "shell.zoomInKey": {
        "en": "Zoom in (+)",
        "de": "Vergrößern (+)",
        "fr": "Zoomer (+)",
        "es": "Acercar (+)"
    },
    "shell.zoomOutKey": {
        "en": "Zoom out (-)",
        "de": "Verkleinern (-)",
        "fr": "Dézoomer (-)",
        "es": "Alejar (-)"
    },
    "statenet.canvas": {
        "en": "The Statenet canvas",
        "de": "Die Statenet-Arbeitsfläche",
        "fr": "Le canevas Statenet",
        "es": "El lienzo de Statenet"
    },
    "views.addTheme": {
        "en": "Add a theme…",
        "de": "Design hinzufügen…",
        "fr": "Ajouter un thème…",
        "es": "Añadir un tema…"
    },
    "views.allModes": {
        "en": "All modes",
        "de": "Alle Modi",
        "fr": "Tous les modes",
        "es": "Todos los modos"
    },
    "views.backToGraph": {
        "en": "← Statenet",
        "de": "← Statenet",
        "fr": "← Statenet",
        "es": "← Statenet"
    },
    "views.baseUrl": {
        "en": "Base URL",
        "de": "Basis-URL",
        "fr": "URL de base",
        "es": "URL base"
    },
    "views.cloneForApp": {
        "en": "Clone for this app",
        "de": "Für diese App kopieren",
        "fr": "Copier pour cette app",
        "es": "Copiar para esta app"
    },
    "views.cloneName": {
        "en": "The new theme’s name",
        "de": "Name des neuen Designs",
        "fr": "Le nom du nouveau thème",
        "es": "El nombre del tema nuevo"
    },
    "views.close": {
        "en": "Close",
        "de": "Schließen",
        "fr": "Fermer",
        "es": "Cerrar"
    },
    "views.connect": {
        "en": "Connect",
        "de": "Verbinden",
        "fr": "Connecter",
        "es": "Conectar"
    },
    "views.delete": {
        "en": "Delete",
        "de": "Löschen",
        "fr": "Supprimer",
        "es": "Eliminar"
    },
    "views.editForAll": {
        "en": "Edit for all",
        "de": "Für alle bearbeiten",
        "fr": "Modifier pour toutes",
        "es": "Editar para todas"
    },
    "views.editTheme": {
        "en": "Edit in the Theme view",
        "de": "In der Design-Ansicht bearbeiten",
        "fr": "Modifier dans la vue Thème",
        "es": "Editar en la vista Tema"
    },
    "views.endpointName": {
        "en": "Name",
        "de": "Name",
        "fr": "Nom",
        "es": "Nombre"
    },
    "views.endpointPath": {
        "en": "Path",
        "de": "Pfad",
        "fr": "Chemin",
        "es": "Ruta"
    },
    "views.endpoints": {
        "en": "Endpoints",
        "de": "Endpunkte",
        "fr": "Points d’accès",
        "es": "Puntos de acceso"
    },
    "views.fn.inputs": {
        "en": "Inputs",
        "de": "Eingaben",
        "fr": "Entrées",
        "es": "Entradas"
    },
    "views.fn.outputs": {
        "en": "Outputs",
        "de": "Ausgaben",
        "fr": "Sorties",
        "es": "Salidas"
    },
    "views.handlers": {
        "en": "Handlers on the screens",
        "de": "Handler auf den Seiten",
        "fr": "Gestionnaires des écrans",
        "es": "Manejadores de las pantallas"
    },
    "views.handlersNote": {
        "en": "What a press, a change or a submit does. They run in the browser.",
        "de": "Was ein Drücken, eine Änderung oder ein Absenden tut. Sie laufen im Browser.",
        "fr": "Ce que fait un appui, un changement ou un envoi. Ils s’exécutent dans le navigateur.",
        "es": "Lo que hace una pulsación, un cambio o un envío. Se ejecutan en el navegador."
    },
    "views.keep": {
        "en": "Keep it",
        "de": "Speichern",
        "fr": "Le garder",
        "es": "Guardarlo"
    },
    "views.kind.field": {
        "en": "Field",
        "de": "Feld",
        "fr": "Champ",
        "es": "Campo"
    },
    "views.kind.record": {
        "en": "Record",
        "de": "Eintrag",
        "fr": "Enregistrement",
        "es": "Registro"
    },
    "views.lane.browser": {
        "en": "Runs in each person’s browser: at once, with nothing to wait for.",
        "de": "Läuft im Browser jeder Person: sofort, ohne Warten.",
        "fr": "S’exécute dans le navigateur de chacun : tout de suite, sans attendre.",
        "es": "Se ejecuta en el navegador de cada persona: al instante, sin esperas."
    },
    "views.lane.server": {
        "en": "Runs on the server: kept, trusted and shared by everyone.",
        "de": "Läuft auf dem Server: gespeichert, vertrauenswürdig und für alle gleich.",
        "fr": "S’exécute sur le serveur : gardé, sûr et commun à tous.",
        "es": "Se ejecuta en el servidor: guardado, fiable y común a todos."
    },
    "views.locale.add": {
        "en": "Add a language",
        "de": "Sprache hinzufügen",
        "fr": "Ajouter une langue",
        "es": "Añadir un idioma"
    },
    "views.locale.addButton": {
        "en": "Add",
        "de": "Hinzufügen",
        "fr": "Ajouter",
        "es": "Añadir"
    },
    "views.locale.into": {
        "en": "Translate into",
        "de": "Übersetzen nach",
        "fr": "Traduire en",
        "es": "Traducir a"
    },
    "views.locale.languages": {
        "en": "Languages",
        "de": "Sprachen",
        "fr": "Langues",
        "es": "Idiomas"
    },
    "views.locale.makeDefault": {
        "en": "Make it the default language",
        "de": "Zur Standardsprache machen",
        "fr": "En faire la langue par défaut",
        "es": "Hacerlo el idioma predeterminado"
    },
    "views.locale.more": {
        "en": "Show more",
        "de": "Mehr zeigen",
        "fr": "Afficher plus",
        "es": "Mostrar más"
    },
    "views.locale.onlyMissing": {
        "en": "Only missing",
        "de": "Nur fehlende",
        "fr": "Seulement les manquants",
        "es": "Solo los que faltan"
    },
    "views.locale.openRun": {
        "en": "Open the run page",
        "de": "Laufende App öffnen",
        "fr": "Ouvrir la page de l’app",
        "es": "Abrir la página de la app"
    },
    "views.locale.other": {
        "en": "Another code",
        "de": "Anderer Code",
        "fr": "Autre code",
        "es": "Otro código"
    },
    "views.locale.otherHint": {
        "en": "A code such as pt-BR",
        "de": "Ein Code wie pt-BR",
        "fr": "Un code comme pt-BR",
        "es": "Un código como pt-BR"
    },
    "views.locale.removeStale": {
        "en": "Remove them",
        "de": "Entfernen",
        "fr": "Les retirer",
        "es": "Quitarlas"
    },
    "views.locale.showBoard": {
        "en": "Show on the board",
        "de": "Auf der Arbeitsfläche zeigen",
        "fr": "Afficher sur la toile",
        "es": "Mostrar en el lienzo"
    },
    "views.locale.showIn": {
        "en": "Show the app in",
        "de": "App zeigen auf",
        "fr": "Afficher l’app en",
        "es": "Mostrar la app en"
    },
    "views.locale.texts": {
        "en": "Texts",
        "de": "Texte",
        "fr": "Textes",
        "es": "Textos"
    },
    "views.locale.where": {
        "en": "Where",
        "de": "Wo",
        "fr": "Où",
        "es": "Dónde"
    },
    "views.locale.writtenIn": {
        "en": "The app’s texts are written in",
        "de": "Die Texte der App sind geschrieben auf",
        "fr": "Les textes de l’app sont écrits en",
        "es": "Los textos de la app están escritos en"
    },
    "views.logic.backToForm": {
        "en": "Back to the form",
        "de": "Zurück zum Formular",
        "fr": "Revenir au formulaire",
        "es": "Volver al formulario"
    },
    "views.logic.editJson": {
        "en": "Edit as JSON",
        "de": "Als JSON bearbeiten",
        "fr": "Modifier en JSON",
        "es": "Editar como JSON"
    },
    "views.makeDefault": {
        "en": "Make it the default",
        "de": "Zum Standard machen",
        "fr": "En faire le thème par défaut",
        "es": "Hacerlo el predeterminado"
    },
    "views.mode.contrast": {
        "en": "High contrast",
        "de": "Hoher Kontrast",
        "fr": "Contraste élevé",
        "es": "Alto contraste"
    },
    "views.mode.dark": {
        "en": "Dark",
        "de": "Dunkel",
        "fr": "Sombre",
        "es": "Oscuro"
    },
    "views.mode.light": {
        "en": "Light",
        "de": "Hell",
        "fr": "Clair",
        "es": "Claro"
    },
    "views.moveToBrowser": {
        "en": "Move to the browser",
        "de": "In den Browser verschieben",
        "fr": "Passer au navigateur",
        "es": "Pasar al navegador"
    },
    "views.moveToServer": {
        "en": "Move to the server",
        "de": "Auf den Server verschieben",
        "fr": "Passer au serveur",
        "es": "Pasar al servidor"
    },
    "views.newSecret": {
        "en": "A new secret",
        "de": "Ein neues Geheimnis",
        "fr": "Un nouveau secret",
        "es": "Un secreto nuevo"
    },
    "views.newTheme": {
        "en": "New theme",
        "de": "Neues Design",
        "fr": "Nouveau thème",
        "es": "Tema nuevo"
    },
    "views.newUnit": {
        "en": "New",
        "de": "Neu",
        "fr": "Nouveau",
        "es": "Nueva"
    },
    "views.noTheme": {
        "en": "This app has no theme yet. Make one with New theme.",
        "de": "Diese App hat noch kein Design. Leg eines mit Neues Design an.",
        "fr": "Cette app n’a pas encore de thème. Créez-en un avec Nouveau thème.",
        "es": "Esta app aún no tiene tema. Crea uno con Tema nuevo."
    },
    "views.noUnits": {
        "en": "The app has no logic yet.",
        "de": "Die App hat noch keine Logik.",
        "fr": "L’app n’a pas encore de logique.",
        "es": "La app aún no tiene lógica."
    },
    "views.openApp": {
        "en": "Open this app",
        "de": "Diese App öffnen",
        "fr": "Ouvrir cette app",
        "es": "Abrir esta app"
    },
    "views.openConnections": {
        "en": "Open Connections",
        "de": "Verbindungen öffnen",
        "fr": "Ouvrir Connexions",
        "es": "Abrir Conexiones"
    },
    "views.openLogic": {
        "en": "Open in the Logic view",
        "de": "In der Logik-Ansicht öffnen",
        "fr": "Ouvrir dans la vue Logique",
        "es": "Abrir en la vista Lógica"
    },
    "views.preset": {
        "en": "Preset",
        "de": "Vorlage",
        "fr": "Modèle",
        "es": "Plantilla"
    },
    "views.removeTheme": {
        "en": "Remove from the app",
        "de": "Aus der App entfernen",
        "fr": "Retirer de l’app",
        "es": "Quitar de la app"
    },
    "views.runs.browser": {
        "en": "Browser",
        "de": "Browser",
        "fr": "Navigateur",
        "es": "Navegador"
    },
    "views.runs.server": {
        "en": "Server",
        "de": "Server",
        "fr": "Serveur",
        "es": "Servidor"
    },
    "views.save": {
        "en": "Save",
        "de": "Speichern",
        "fr": "Enregistrer",
        "es": "Guardar"
    },
    "views.side": {
        "en": "Details",
        "de": "Details",
        "fr": "Détails",
        "es": "Detalles"
    },
    "views.specimenButton": {
        "en": "Button",
        "de": "Schaltfläche",
        "fr": "Bouton",
        "es": "Botón"
    },
    "views.specimenText": {
        "en": "The quick brown fox jumps over the lazy dog.",
        "de": "Franz jagt im komplett verwahrlosten Taxi quer durch Bayern.",
        "fr": "Portez ce vieux whisky au juge blond qui fume.",
        "es": "El veloz murciélago hindú comía feliz cardillo y kiwi."
    },
    "views.token": {
        "en": "Token",
        "de": "Token",
        "fr": "Jeton",
        "es": "Token"
    },
    "views.try": {
        "en": "Try",
        "de": "Testen",
        "fr": "Essayer",
        "es": "Probar"
    },
    "views.unit.compute": {
        "en": "Compute",
        "de": "Berechnung",
        "fr": "Calcul",
        "es": "Cálculo"
    },
    "views.unit.effect": {
        "en": "Effect",
        "de": "Effekt",
        "fr": "Effet",
        "es": "Efecto"
    },
    "views.unit.machine": {
        "en": "Machine",
        "de": "Automat",
        "fr": "Automate",
        "es": "Máquina"
    },
    "views.unit.rule": {
        "en": "Rule",
        "de": "Regel",
        "fr": "Règle",
        "es": "Regla"
    },
    "views.unit.table": {
        "en": "Table",
        "de": "Tabelle",
        "fr": "Table",
        "es": "Tabla"
    },
    "views.unitKind": {
        "en": "Kind",
        "de": "Art",
        "fr": "Sorte",
        "es": "Tipo"
    },
    "views.unitName": {
        "en": "Its name",
        "de": "Ihr Name",
        "fr": "Son nom",
        "es": "Su nombre"
    },
    "views.useInApp": {
        "en": "Use in this app",
        "de": "In dieser App nutzen",
        "fr": "Utiliser dans cette app",
        "es": "Usar en esta app"
    },
    "views.value": {
        "en": "Value",
        "de": "Wert",
        "fr": "Valeur",
        "es": "Valor"
    },
    "code.mode": {
        "en": "Mode",
        "de": "Modus",
        "fr": "Mode",
        "es": "Modo"
    },
    "code.preview": {
        "en": "Preview",
        "de": "Vorschau",
        "fr": "Aperçu",
        "es": "Vista previa"
    },
    "code.code": {
        "en": "Code",
        "de": "Code",
        "fr": "Code",
        "es": "Código"
    },
    "code.part": {
        "en": "Part",
        "de": "Teil",
        "fr": "Partie",
        "es": "Parte"
    },
    "code.shown": {
        "en": "Shown",
        "de": "Anzeige",
        "fr": "Affichage",
        "es": "Mostrar"
    },
    "code.stored": {
        "en": "Stored",
        "de": "Gespeichert",
        "fr": "Enregistré",
        "es": "Guardado"
    },
    "code.expanded": {
        "en": "Expanded",
        "de": "Erweitert",
        "fr": "Développé",
        "es": "Expandido"
    },
    "code.format": {
        "en": "Format",
        "de": "Formatieren",
        "fr": "Mettre en forme",
        "es": "Formatear"
    },
    "code.reload": {
        "en": "Reload",
        "de": "Neu laden",
        "fr": "Recharger",
        "es": "Recargar"
    },
    "code.save": {
        "en": "Save",
        "de": "Speichern",
        "fr": "Enregistrer",
        "es": "Guardar"
    },
    "code.editor": {
        "en": "JSON of the part",
        "de": "JSON des Teils",
        "fr": "JSON de la partie",
        "es": "JSON de la parte"
    },
    "views.facet.palette": {
        "en": "Colors",
        "de": "Farben",
        "fr": "Couleurs",
        "es": "Colores"
    },
    "views.facet.typography": {
        "en": "Type",
        "de": "Schrift",
        "fr": "Typographie",
        "es": "Tipografía"
    },
    "views.facet.spacing": {
        "en": "Spacing",
        "de": "Abstände",
        "fr": "Espacements",
        "es": "Espaciado"
    },
    "views.facet.shape": {
        "en": "Shape",
        "de": "Formen",
        "fr": "Formes",
        "es": "Formas"
    },
    "views.facet.elevation": {
        "en": "Shadows",
        "de": "Schatten",
        "fr": "Ombres",
        "es": "Sombras"
    },
    "views.facet.motion": {
        "en": "Motion",
        "de": "Bewegung",
        "fr": "Animation",
        "es": "Movimiento"
    },
    "views.facet.diagram": {
        "en": "Shape colors",
        "de": "Formfarben",
        "fr": "Couleurs des formes",
        "es": "Colores de las formas"
    }
};
