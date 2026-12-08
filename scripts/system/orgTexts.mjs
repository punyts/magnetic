// The words of the org pages (magnetic-orgs, magnetic-org, magnetic-support, magnetic-invite, magnetic-shared) in each
// language Magnetic speaks: the English is the pages' own text; the server fills the {name} values of the texts it
// writes into the pages' data (statenet's src/edge/http/orgText.ts).

/** Each text by its key, in en, de, fr and es */
export const ORG_TEXTS = {
    "orgs.pageTitle": {
        "en": "Orgs · Magnetic",
        "de": "Organisationen · Magnetic",
        "fr": "Organisations · Magnetic",
        "es": "Organizaciones · Magnetic"
    },
    "orgs.title": {
        "en": "Your orgs",
        "de": "Deine Organisationen",
        "fr": "Vos organisations",
        "es": "Tus organizaciones"
    },
    "orgs.intro": {
        "en": "An org is a company or a team. Its members share its apps, as far as their role and each app's access allow.",
        "de": "Eine Organisation ist eine Firma oder ein Team. Ihre Mitglieder teilen ihre Apps, so weit ihre Rolle und der Zugriff jeder App es erlauben.",
        "fr": "Une organisation est une entreprise ou une équipe. Ses membres partagent ses applications, dans la mesure où leur rôle et l’accès de chaque application le permettent.",
        "es": "Una organización es una empresa o un equipo. Sus miembros comparten sus aplicaciones, en la medida en que lo permiten su rol y el acceso de cada aplicación."
    },
    "orgs.none": {
        "en": "You are not in an org yet.",
        "de": "Du bist noch in keiner Organisation.",
        "fr": "Vous n’êtes encore dans aucune organisation.",
        "es": "Todavía no estás en ninguna organización."
    },
    "orgs.makeTitle": {
        "en": "Make an org",
        "de": "Eine Organisation erstellen",
        "fr": "Créer une organisation",
        "es": "Crear una organización"
    },
    "orgs.name": {
        "en": "Name",
        "de": "Name",
        "fr": "Nom",
        "es": "Nombre"
    },
    "orgs.slug": {
        "en": "Short name: lower-case letters, digits and dashes",
        "de": "Kurzname: Kleinbuchstaben, Ziffern und Bindestriche",
        "fr": "Nom court : lettres minuscules, chiffres et tirets",
        "es": "Nombre corto: minúsculas, dígitos y guiones"
    },
    "orgs.make": {
        "en": "Make",
        "de": "Erstellen",
        "fr": "Créer",
        "es": "Crear"
    },
    "orgs.back": {
        "en": "Your apps",
        "de": "Deine Apps",
        "fr": "Vos applications",
        "es": "Tus aplicaciones"
    },
    "orgs.all": {
        "en": "All orgs",
        "de": "Alle Organisationen",
        "fr": "Toutes les organisations",
        "es": "Todas las organizaciones"
    },
    "orgs.yourRole": {
        "en": "You are {role} here.",
        "de": "Du bist hier {role}.",
        "fr": "Vous êtes {role} ici.",
        "es": "Aquí eres {role}."
    },
    "orgs.done": {
        "en": "Saved.",
        "de": "Gespeichert.",
        "fr": "Enregistré.",
        "es": "Guardado."
    },
    "orgs.save": {
        "en": "Save",
        "de": "Speichern",
        "fr": "Enregistrer",
        "es": "Guardar"
    },
    "orgs.remove": {
        "en": "Remove",
        "de": "Entfernen",
        "fr": "Retirer",
        "es": "Quitar"
    },
    "orgs.role": {
        "en": "Role",
        "de": "Rolle",
        "fr": "Rôle",
        "es": "Rol"
    },
    "orgs.role.owner": {
        "en": "an owner",
        "de": "Inhaber",
        "fr": "propriétaire",
        "es": "propietario"
    },
    "orgs.role.admin": {
        "en": "an admin",
        "de": "Admin",
        "fr": "administrateur",
        "es": "administrador"
    },
    "orgs.role.builder": {
        "en": "a builder",
        "de": "Builder",
        "fr": "créateur",
        "es": "creador"
    },
    "orgs.role.member": {
        "en": "a member",
        "de": "Mitglied",
        "fr": "membre",
        "es": "miembro"
    },
    "orgs.roleName.owner": {
        "en": "Owner",
        "de": "Inhaber",
        "fr": "Propriétaire",
        "es": "Propietario"
    },
    "orgs.roleName.admin": {
        "en": "Admin",
        "de": "Admin",
        "fr": "Administrateur",
        "es": "Administrador"
    },
    "orgs.roleName.builder": {
        "en": "Builder",
        "de": "Builder",
        "fr": "Créateur",
        "es": "Creador"
    },
    "orgs.roleName.member": {
        "en": "Member",
        "de": "Mitglied",
        "fr": "Membre",
        "es": "Miembro"
    },
    "orgs.perm.manage": {
        "en": "Manage",
        "de": "Verwalten",
        "fr": "Gérer",
        "es": "Gestionar"
    },
    "orgs.perm.edit": {
        "en": "Edit",
        "de": "Bearbeiten",
        "fr": "Modifier",
        "es": "Editar"
    },
    "orgs.perm.use": {
        "en": "Use",
        "de": "Benutzen",
        "fr": "Utiliser",
        "es": "Usar"
    },
    "orgs.perm.view": {
        "en": "View",
        "de": "Ansehen",
        "fr": "Consulter",
        "es": "Ver"
    },
    "orgs.membersTitle": {
        "en": "Members",
        "de": "Mitglieder",
        "fr": "Membres",
        "es": "Miembros"
    },
    "orgs.membersText": {
        "en": "Owners do everything. Admins manage people, groups, invites and every app. Builders make apps. Members use the apps they are given.",
        "de": "Inhaber dürfen alles. Admins verwalten Personen, Gruppen, Einladungen und jede App. Builder erstellen Apps. Mitglieder benutzen die Apps, die sie bekommen.",
        "fr": "Les propriétaires peuvent tout faire. Les administrateurs gèrent les personnes, les groupes, les invitations et chaque application. Les créateurs créent des applications. Les membres utilisent les applications qu’on leur donne.",
        "es": "Los propietarios lo pueden todo. Los administradores gestionan personas, grupos, invitaciones y todas las aplicaciones. Los creadores crean aplicaciones. Los miembros usan las aplicaciones que se les dan."
    },
    "orgs.leave": {
        "en": "Leave the org",
        "de": "Organisation verlassen",
        "fr": "Quitter l’organisation",
        "es": "Salir de la organización"
    },
    "orgs.groupsTitle": {
        "en": "Groups",
        "de": "Gruppen",
        "fr": "Groupes",
        "es": "Grupos"
    },
    "orgs.groupsText": {
        "en": "Give an app to a group, and it follows people as they join and leave the group.",
        "de": "Gib einer Gruppe eine App, und der Zugriff folgt den Personen, wenn sie der Gruppe beitreten oder sie verlassen.",
        "fr": "Donnez une application à un groupe : l’accès suit les personnes quand elles rejoignent ou quittent le groupe.",
        "es": "Da una aplicación a un grupo y el acceso sigue a las personas cuando entran en el grupo o salen de él."
    },
    "orgs.noGroups": {
        "en": "No groups yet.",
        "de": "Noch keine Gruppen.",
        "fr": "Aucun groupe pour l’instant.",
        "es": "Todavía no hay grupos."
    },
    "orgs.noMembersInGroup": {
        "en": "Nobody yet.",
        "de": "Noch niemand.",
        "fr": "Personne pour l’instant.",
        "es": "Todavía nadie."
    },
    "orgs.groupName": {
        "en": "Group name",
        "de": "Name der Gruppe",
        "fr": "Nom du groupe",
        "es": "Nombre del grupo"
    },
    "orgs.makeGroup": {
        "en": "Make the group",
        "de": "Gruppe erstellen",
        "fr": "Créer le groupe",
        "es": "Crear el grupo"
    },
    "orgs.addToGroup": {
        "en": "Add",
        "de": "Hinzufügen",
        "fr": "Ajouter",
        "es": "Añadir"
    },
    "orgs.person": {
        "en": "Person",
        "de": "Person",
        "fr": "Personne",
        "es": "Persona"
    },
    "orgs.invitesTitle": {
        "en": "Invite someone",
        "de": "Jemanden einladen",
        "fr": "Inviter quelqu’un",
        "es": "Invitar a alguien"
    },
    "orgs.invitesText": {
        "en": "The link works once, within 7 days. Whoever opens it joins as this email address, so send it only to that address.",
        "de": "Der Link funktioniert einmal, innerhalb von 7 Tagen. Wer ihn öffnet, tritt mit dieser E-Mail-Adresse bei; schick ihn also nur an diese Adresse.",
        "fr": "Le lien fonctionne une fois, dans les 7 jours. Qui l’ouvre rejoint avec cette adresse e-mail : envoyez-le seulement à cette adresse.",
        "es": "El enlace funciona una vez, durante 7 días. Quien lo abra se une con este correo, así que envíalo solo a esa dirección."
    },
    "orgs.email": {
        "en": "Email",
        "de": "E-Mail",
        "fr": "E-mail",
        "es": "Correo"
    },
    "orgs.inviteGroups": {
        "en": "Groups to join",
        "de": "Gruppen, denen die Person beitritt",
        "fr": "Groupes à rejoindre",
        "es": "Grupos a los que se une"
    },
    "orgs.invite": {
        "en": "Make the invite link",
        "de": "Einladungslink erstellen",
        "fr": "Créer le lien d’invitation",
        "es": "Crear el enlace de invitación"
    },
    "orgs.inviteLink": {
        "en": "Send this link to {email}. It is shown only now:",
        "de": "Schick diesen Link an {email}. Er wird nur jetzt angezeigt:",
        "fr": "Envoyez ce lien à {email}. Il n’est affiché que maintenant :",
        "es": "Envía este enlace a {email}. Solo se muestra ahora:"
    },
    "orgs.inviteSent": {
        "en": "The invite was emailed to {email}. Its link, in case they need it, is shown only now:",
        "de": "Die Einladung wurde an {email} geschickt. Ihr Link, falls er gebraucht wird, wird nur jetzt angezeigt:",
        "fr": "L’invitation a été envoyée à {email}. Son lien, au besoin, n’est affiché que maintenant :",
        "es": "La invitación se envió a {email}. Su enlace, por si lo necesita, solo se muestra ahora:"
    },
    "orgs.inviteWaits": {
        "en": "If they already use Magnetic, the invite also waits on their Your apps.",
        "de": "Wenn die Person Magnetic schon nutzt, wartet die Einladung auch unter ihren Apps.",
        "fr": "Si la personne utilise déjà Magnetic, l’invitation l’attend aussi dans ses applications.",
        "es": "Si ya usa Magnetic, la invitación también le espera en sus aplicaciones."
    },
    "orgs.makeApp": {
        "en": "Make an app in the org",
        "de": "Eine App in der Organisation erstellen",
        "fr": "Créer une application dans l’organisation",
        "es": "Crear una aplicación en la organización"
    },
    "orgs.appPlaceholder": {
        "en": "Such as Stock count",
        "de": "Zum Beispiel Inventur",
        "fr": "Par exemple Inventaire",
        "es": "Por ejemplo Inventario"
    },
    "orgs.moveIn": {
        "en": "Bring in one of your apps",
        "de": "Eine deiner Apps hereinholen",
        "fr": "Apporter une de vos applications",
        "es": "Traer una de tus aplicaciones"
    },
    "orgs.moveButton": {
        "en": "Move it in",
        "de": "Hereinholen",
        "fr": "La déplacer ici",
        "es": "Traerla"
    },
    "orgs.moveText": {
        "en": "It moves with its data, files and chat and keeps its address. It is then the org's, not in your own apps.",
        "de": "Sie zieht mit ihren Daten, Dateien und dem Chat um und behält ihre Adresse. Danach gehört sie der Organisation, nicht mehr zu deinen Apps.",
        "fr": "Elle part avec ses données, ses fichiers et sa conversation, et garde son adresse. Elle appartient ensuite à l’organisation, plus à vos applications.",
        "es": "Se mueve con sus datos, archivos y chat, y conserva su dirección. Después es de la organización, ya no está entre tus aplicaciones."
    },
    "orgs.inviteTitle": {
        "en": "Join {org}",
        "de": "{org} beitreten",
        "fr": "Rejoindre {org}",
        "es": "Unirte a {org}"
    },
    "orgs.inviteText": {
        "en": "You are invited to join {org} as {role}, with the email {email}.",
        "de": "Du bist eingeladen, {org} als {role} beizutreten, mit der E-Mail-Adresse {email}.",
        "fr": "Vous êtes invité à rejoindre {org} en tant que {role}, avec l’adresse {email}.",
        "es": "Te han invitado a unirte a {org} como {role}, con el correo {email}."
    },
    "orgs.accept": {
        "en": "Join",
        "de": "Beitreten",
        "fr": "Rejoindre",
        "es": "Unirme"
    },
    "orgs.inviteGone": {
        "en": "This invite does not work",
        "de": "Diese Einladung funktioniert nicht",
        "fr": "Cette invitation ne fonctionne pas",
        "es": "Esta invitación no funciona"
    },
    "orgs.inviteFrom": {
        "en": "From {name}.",
        "de": "Von {name}.",
        "fr": "De {name}.",
        "es": "De {name}."
    },
    "orgs.inviteName": {
        "en": "Your name",
        "de": "Dein Name",
        "fr": "Votre nom",
        "es": "Tu nombre"
    },
    "orgs.inviteConfirms": {
        "en": "The invite came to this address, so joining confirms it and signs you in with it. To sign in again later, enter the address on the sign-in page and open the link we email you.",
        "de": "Die Einladung kam an diese Adresse, also bestätigt der Beitritt sie und meldet dich mit ihr an. Um dich später wieder anzumelden, gib die Adresse auf der Anmeldeseite ein und öffne den Link, den wir dir schicken.",
        "fr": "L’invitation est arrivée à cette adresse : la rejoindre la confirme et vous connecte avec elle. Pour vous reconnecter plus tard, saisissez l’adresse sur la page de connexion et ouvrez le lien que nous vous envoyons.",
        "es": "La invitación llegó a esta dirección, así que unirte la confirma e inicia tu sesión con ella. Para volver a entrar más tarde, escribe la dirección en la página de inicio de sesión y abre el enlace que te enviamos."
    },
    "orgs.inviteSignedIn": {
        "en": "You are signed in with this address.",
        "de": "Du bist mit dieser Adresse angemeldet.",
        "fr": "Vous êtes connecté avec cette adresse.",
        "es": "Has iniciado sesión con esta dirección."
    },
    "orgs.policyTitle": {
        "en": "Policies",
        "de": "Richtlinien",
        "fr": "Règles",
        "es": "Políticas"
    },
    "orgs.sections": {
        "en": "Sections of the org",
        "de": "Bereiche der Organisation",
        "fr": "Sections de l’organisation",
        "es": "Secciones de la organización"
    },
    "orgs.section.people": {
        "en": "People",
        "de": "Personen",
        "fr": "Personnes",
        "es": "Personas"
    },
    "orgs.section.signin": {
        "en": "Domains and sign-in",
        "de": "Domains und Anmeldung",
        "fr": "Domaines et connexion",
        "es": "Dominios e inicio de sesión"
    },
    "orgs.section.spend": {
        "en": "Spend",
        "de": "Kosten",
        "fr": "Dépenses",
        "es": "Gasto"
    },
    "orgs.policyGroup.sharing": {
        "en": "Workspaces and sharing",
        "de": "Arbeitsbereiche und Teilen",
        "fr": "Espaces de travail et partage",
        "es": "Espacios de trabajo y compartir"
    },
    "orgs.policyGroup.joining": {
        "en": "Joining and sign-in",
        "de": "Beitritt und Anmeldung",
        "fr": "Adhésion et connexion",
        "es": "Unirse e iniciar sesión"
    },
    "orgs.policyGroup.agent": {
        "en": "The agent",
        "de": "Der Agent",
        "fr": "L’agent",
        "es": "El agente"
    },
    "orgs.policyGroup.data": {
        "en": "Data",
        "de": "Daten",
        "fr": "Données",
        "es": "Datos"
    },
    "orgs.policy.personalWorkspaces": {
        "en": "Members may keep apps in their own workspace",
        "de": "Mitglieder dürfen Apps in ihrem eigenen Bereich haben",
        "fr": "Les membres peuvent garder des applications dans leur propre espace",
        "es": "Los miembros pueden tener aplicaciones en su propio espacio"
    },
    "orgs.policy.externalLinks": {
        "en": "Share links may reach people outside the org",
        "de": "Freigabelinks dürfen Personen außerhalb der Organisation erreichen",
        "fr": "Les liens de partage peuvent atteindre des personnes extérieures à l’organisation",
        "es": "Los enlaces compartidos pueden llegar a personas de fuera de la organización"
    },
    "orgs.policy.autoJoin": {
        "en": "People at the org's verified domains join it when they sign in",
        "de": "Personen mit bestätigten Domains der Organisation treten ihr bei der Anmeldung bei",
        "fr": "Les personnes des domaines vérifiés de l’organisation la rejoignent à la connexion",
        "es": "Las personas de los dominios verificados de la organización se unen al iniciar sesión"
    },
    "orgs.policy.requireSso": {
        "en": "People at the org's verified domains sign in only through its own sign-in",
        "de": "Personen mit bestätigten Domains der Organisation melden sich nur über deren eigene Anmeldung an",
        "fr": "Les personnes des domaines vérifiés de l’organisation se connectent uniquement par sa propre connexion",
        "es": "Las personas de los dominios verificados de la organización solo inician sesión con su propio inicio de sesión"
    },
    "orgs.policy.models": {
        "en": "Models the agent may use in the org's apps (none ticked: all)",
        "de": "Modelle, die der Agent in den Apps der Organisation benutzen darf (keines angehakt: alle)",
        "fr": "Modèles que l’agent peut utiliser dans les applications de l’organisation (aucun coché : tous)",
        "es": "Modelos que el agente puede usar en las aplicaciones de la organización (ninguno marcado: todos)"
    },
    "orgs.policy.retention": {
        "en": "Days to keep chats, and the state of people who left (empty: keep)",
        "de": "Tage, die Chats und der Stand ausgetretener Personen bleiben (leer: behalten)",
        "fr": "Jours de conservation des conversations et de l’état des personnes parties (vide : garder)",
        "es": "Días que se guardan los chats y el estado de quienes se fueron (vacío: guardar)"
    },
    "orgs.policy.budget": {
        "en": "Agent budget per month, in dollars (empty: none)",
        "de": "Agenten-Budget pro Monat in Dollar (leer: keines)",
        "fr": "Budget de l’agent par mois, en dollars (vide : aucun)",
        "es": "Presupuesto del agente al mes, en dólares (vacío: ninguno)"
    },
    "orgs.domainsTitle": {
        "en": "Domains",
        "de": "Domains",
        "fr": "Domaines",
        "es": "Dominios"
    },
    "orgs.domainsText": {
        "en": "Claim the company's email domains. Publish the TXT record, then verify: only a verified domain routes sign-in to the org or lets people join by it.",
        "de": "Beanspruche die E-Mail-Domains der Firma. Veröffentliche den TXT-Eintrag und bestätige dann: Nur eine bestätigte Domain leitet die Anmeldung zur Organisation oder lässt Personen über sie beitreten.",
        "fr": "Revendiquez les domaines e-mail de l’entreprise. Publiez l’enregistrement TXT, puis vérifiez : seul un domaine vérifié dirige la connexion vers l’organisation ou permet d’y entrer.",
        "es": "Reclama los dominios de correo de la empresa. Publica el registro TXT y luego verifica: solo un dominio verificado dirige el inicio de sesión a la organización o permite unirse por él."
    },
    "orgs.noDomains": {
        "en": "No domains yet.",
        "de": "Noch keine Domains.",
        "fr": "Aucun domaine pour l’instant.",
        "es": "Todavía no hay dominios."
    },
    "orgs.domain": {
        "en": "Domain",
        "de": "Domain",
        "fr": "Domaine",
        "es": "Dominio"
    },
    "orgs.addDomain": {
        "en": "Claim",
        "de": "Beanspruchen",
        "fr": "Revendiquer",
        "es": "Reclamar"
    },
    "orgs.verify": {
        "en": "Verify",
        "de": "Bestätigen",
        "fr": "Vérifier",
        "es": "Verificar"
    },
    "orgs.verified": {
        "en": "Verified",
        "de": "Bestätigt",
        "fr": "Vérifié",
        "es": "Verificado"
    },
    "orgs.notVerified": {
        "en": "Not verified yet. Publish this TXT record:",
        "de": "Noch nicht bestätigt. Veröffentliche diesen TXT-Eintrag:",
        "fr": "Pas encore vérifié. Publiez cet enregistrement TXT :",
        "es": "Todavía sin verificar. Publica este registro TXT:"
    },
    "orgs.verifyFailed": {
        "en": "The TXT record was not found yet. DNS can take a while: try again later.",
        "de": "Der TXT-Eintrag wurde noch nicht gefunden. DNS braucht manchmal etwas: Versuch es später noch einmal.",
        "fr": "L’enregistrement TXT est introuvable pour l’instant. Le DNS peut prendre du temps : réessayez plus tard.",
        "es": "Todavía no se encuentra el registro TXT. El DNS puede tardar: vuelve a intentarlo más tarde."
    },
    "orgs.ssoTitle": {
        "en": "Sign-in",
        "de": "Anmeldung",
        "fr": "Connexion",
        "es": "Inicio de sesión"
    },
    "orgs.ssoText": {
        "en": "The company's own OpenID Connect provider (Okta, Entra ID, Google Workspace). Register this redirect URI with it:",
        "de": "Der eigene OpenID-Connect-Anbieter der Firma (Okta, Entra ID, Google Workspace). Trag dort diese Weiterleitungs-URI ein:",
        "fr": "Le fournisseur OpenID Connect de l’entreprise (Okta, Entra ID, Google Workspace). Enregistrez-y cette URI de redirection :",
        "es": "El proveedor OpenID Connect de la empresa (Okta, Entra ID, Google Workspace). Registra en él esta URI de redirección:"
    },
    "orgs.ssoUnavailable": {
        "en": "This server has no secret key, so orgs cannot set up their own sign-in here.",
        "de": "Dieser Server hat keinen geheimen Schlüssel, daher können Organisationen hier keine eigene Anmeldung einrichten.",
        "fr": "Ce serveur n’a pas de clé secrète : les organisations ne peuvent pas y configurer leur propre connexion.",
        "es": "Este servidor no tiene clave secreta, así que las organizaciones no pueden configurar aquí su propio inicio de sesión."
    },
    "orgs.issuer": {
        "en": "Issuer",
        "de": "Aussteller",
        "fr": "Émetteur",
        "es": "Emisor"
    },
    "orgs.clientId": {
        "en": "Client id",
        "de": "Client-ID",
        "fr": "Identifiant client",
        "es": "ID de cliente"
    },
    "orgs.clientSecret": {
        "en": "Client secret (empty: keep the one saved)",
        "de": "Client-Geheimnis (leer: das gespeicherte behalten)",
        "fr": "Secret client (vide : garder celui enregistré)",
        "es": "Secreto de cliente (vacío: conservar el guardado)"
    },
    "orgs.ssoEnabled": {
        "en": "Switched on",
        "de": "Eingeschaltet",
        "fr": "Activée",
        "es": "Activado"
    },
    "orgs.ssoOn": {
        "en": "On: people at verified domains sign in with their work email.",
        "de": "Eingeschaltet: Personen mit bestätigten Domains melden sich mit ihrer geschäftlichen E-Mail an.",
        "fr": "Activée : les personnes des domaines vérifiés se connectent avec leur e-mail professionnel.",
        "es": "Activado: las personas de dominios verificados inician sesión con su correo del trabajo."
    },
    "orgs.ssoOff": {
        "en": "Not set up.",
        "de": "Nicht eingerichtet.",
        "fr": "Non configurée.",
        "es": "Sin configurar."
    },
    "orgs.samlTitle": {
        "en": "SAML sign-in",
        "de": "SAML-Anmeldung",
        "fr": "Connexion SAML",
        "es": "Inicio de sesión SAML"
    },
    "orgs.samlText": {
        "en": "Or the company's SAML 2.0 identity provider. Register this address with it as Magnetic's entity id and assertion consumer URL:",
        "de": "Oder der SAML-2.0-Identitätsanbieter der Firma. Trag dort diese Adresse als Entity-ID und Assertion-Consumer-URL von Magnetic ein:",
        "fr": "Ou le fournisseur d'identité SAML 2.0 de l'entreprise. Enregistrez-y cette adresse comme entity ID et URL d'assertion consumer de Magnetic :",
        "es": "O el proveedor de identidad SAML 2.0 de la empresa. Registra en él esta dirección como entity ID y URL de assertion consumer de Magnetic:"
    },
    "orgs.samlOneKind": {
        "en": "An org signs in with one kind of provider at a time: switching one on switches the other off.",
        "de": "Eine Organisation meldet sich mit einer Art Anbieter zugleich an: Wer eine einschaltet, schaltet die andere aus.",
        "fr": "Une organisation se connecte avec un seul type de fournisseur à la fois : en activer un désactive l'autre.",
        "es": "Una organización inicia sesión con un solo tipo de proveedor a la vez: activar uno desactiva el otro."
    },
    "orgs.metadataUrl": {
        "en": "Metadata URL",
        "de": "Metadaten-URL",
        "fr": "URL des métadonnées",
        "es": "URL de los metadatos"
    },
    "orgs.metadataXml": {
        "en": "Or the metadata XML",
        "de": "Oder das Metadaten-XML",
        "fr": "Ou le XML des métadonnées",
        "es": "O el XML de los metadatos"
    },
    "orgs.metadataKeep": {
        "en": "Leave both empty to keep the metadata saved.",
        "de": "Lass beide leer, um die gespeicherten Metadaten zu behalten.",
        "fr": "Laissez les deux vides pour garder les métadonnées enregistrées.",
        "es": "Deja ambos vacíos para conservar los metadatos guardados."
    },
    "orgs.emailAttribute": {
        "en": "Email attribute (empty: email, mail, or the NameID when it is an email)",
        "de": "E-Mail-Attribut (leer: email, mail oder die NameID, wenn sie eine E-Mail ist)",
        "fr": "Attribut de l'e-mail (vide : email, mail, ou le NameID s'il est un e-mail)",
        "es": "Atributo del correo (vacío: email, mail, o el NameID si es un correo)"
    },
    "orgs.samlProvider": {
        "en": "Identity provider: {entityId}",
        "de": "Identitätsanbieter: {entityId}",
        "fr": "Fournisseur d'identité : {entityId}",
        "es": "Proveedor de identidad: {entityId}"
    },
    "orgs.samlFetched": {
        "en": "Metadata last read {at}.",
        "de": "Metadaten zuletzt gelesen {at}.",
        "fr": "Métadonnées lues pour la dernière fois {at}.",
        "es": "Metadatos leídos por última vez {at}."
    },
    "orgs.samlFetchError": {
        "en": "The last read of the metadata URL failed: {error} The copy read before is used.",
        "de": "Das letzte Lesen der Metadaten-URL ist fehlgeschlagen: {error} Die zuvor gelesene Fassung gilt weiter.",
        "fr": "La dernière lecture de l'URL des métadonnées a échoué : {error} La version lue avant reste utilisée.",
        "es": "La última lectura de la URL de los metadatos falló: {error} Se usa la versión leída antes."
    },
    "orgs.scimTitle": {
        "en": "Provisioning (SCIM)",
        "de": "Bereitstellung (SCIM)",
        "fr": "Provisionnement (SCIM)",
        "es": "Aprovisionamiento (SCIM)"
    },
    "orgs.scimText": {
        "en": "The company's identity provider can push its people and groups to Magnetic by SCIM 2.0. People it pushes join when they first sign in, and leave when it removes them.",
        "de": "Der Identitätsanbieter der Firma kann ihre Personen und Gruppen per SCIM 2.0 an Magnetic übertragen. Übertragene Personen treten bei ihrer ersten Anmeldung bei und verlassen die Organisation, wenn der Anbieter sie entfernt.",
        "fr": "Le fournisseur d'identité de l'entreprise peut envoyer ses personnes et ses groupes à Magnetic par SCIM 2.0. Les personnes envoyées rejoignent l'organisation à leur première connexion et la quittent quand il les retire.",
        "es": "El proveedor de identidad de la empresa puede enviar sus personas y grupos a Magnetic por SCIM 2.0. Las personas que envía se unen al iniciar sesión por primera vez y salen cuando las quita."
    },
    "orgs.scimOff": {
        "en": "SCIM is off.",
        "de": "SCIM ist aus.",
        "fr": "SCIM est désactivé.",
        "es": "SCIM está desactivado."
    },
    "orgs.scimEnable": {
        "en": "Turn on SCIM",
        "de": "SCIM einschalten",
        "fr": "Activer SCIM",
        "es": "Activar SCIM"
    },
    "orgs.scimBaseUrl": {
        "en": "Give the identity provider this base URL and the token:",
        "de": "Gib dem Identitätsanbieter diese Basis-URL und das Token:",
        "fr": "Donnez au fournisseur d'identité cette URL de base et le jeton :",
        "es": "Da al proveedor de identidad esta URL base y el token:"
    },
    "orgs.scimTokenOnce": {
        "en": "The token, shown only now. Copy it into the identity provider:",
        "de": "Das Token, nur jetzt angezeigt. Kopiere es in den Identitätsanbieter:",
        "fr": "Le jeton, affiché seulement maintenant. Copiez-le dans le fournisseur d'identité :",
        "es": "El token, que solo se muestra ahora. Cópialo en el proveedor de identidad:"
    },
    "orgs.scimMade": {
        "en": "Token made {at}.",
        "de": "Token erstellt {at}.",
        "fr": "Jeton créé {at}.",
        "es": "Token creado {at}."
    },
    "orgs.scimUsed": {
        "en": "Last used {at}.",
        "de": "Zuletzt benutzt {at}.",
        "fr": "Dernière utilisation {at}.",
        "es": "Último uso {at}."
    },
    "orgs.scimNeverUsed": {
        "en": "Not used yet.",
        "de": "Noch nicht benutzt.",
        "fr": "Pas encore utilisé.",
        "es": "Aún sin usar."
    },
    "orgs.scimCounts": {
        "en": "{users} people pushed, {held} of them not signed in yet; {groups} groups.",
        "de": "{users} Personen übertragen, davon {held} noch nicht angemeldet; {groups} Gruppen.",
        "fr": "{users} personnes envoyées, dont {held} pas encore connectées ; {groups} groupes.",
        "es": "{users} personas enviadas, {held} de ellas aún sin iniciar sesión; {groups} grupos."
    },
    "orgs.scimNewToken": {
        "en": "Make a new token",
        "de": "Neues Token erstellen",
        "fr": "Créer un nouveau jeton",
        "es": "Crear un token nuevo"
    },
    "orgs.scimDisable": {
        "en": "Turn off SCIM",
        "de": "SCIM ausschalten",
        "fr": "Désactiver SCIM",
        "es": "Desactivar SCIM"
    },
    "orgs.scimDisableText": {
        "en": "Turning SCIM off keeps every member and makes pushed groups ordinary groups; people not signed in yet are forgotten. When it is turned on again the provider pushes everyone again, and its groups clash with these until one is renamed.",
        "de": "Wer SCIM ausschaltet, behält alle Mitglieder, und übertragene Gruppen werden gewöhnliche Gruppen; noch nicht angemeldete Personen werden vergessen. Wird es wieder eingeschaltet, überträgt der Anbieter alle neu, und seine Gruppen stoßen mit diesen zusammen, bis eine umbenannt ist.",
        "fr": "Désactiver SCIM garde tous les membres et fait des groupes envoyés des groupes ordinaires ; les personnes pas encore connectées sont oubliées. Une fois réactivé, le fournisseur envoie de nouveau tout le monde, et ses groupes entrent en conflit avec ceux-ci jusqu'à ce que l'un soit renommé.",
        "es": "Desactivar SCIM conserva a todos los miembros y convierte los grupos enviados en grupos normales; se olvida a las personas que aún no han iniciado sesión. Al activarlo de nuevo, el proveedor vuelve a enviar a todos, y sus grupos chocan con estos hasta que se cambie el nombre de uno."
    },
    "orgs.scimGroup": {
        "en": "From your identity provider",
        "de": "Von deinem Identitätsanbieter",
        "fr": "De votre fournisseur d'identité",
        "es": "De tu proveedor de identidad"
    },
    "orgs.scimMember": {
        "en": "Managed by your identity provider",
        "de": "Von deinem Identitätsanbieter verwaltet",
        "fr": "Géré par votre fournisseur d'identité",
        "es": "Gestionado por tu proveedor de identidad"
    },
    "orgs.scimAutoJoin": {
        "en": "While SCIM is on, only people the identity provider pushes join.",
        "de": "Solange SCIM an ist, treten nur Personen bei, die der Identitätsanbieter überträgt.",
        "fr": "Tant que SCIM est activé, seules les personnes envoyées par le fournisseur d'identité rejoignent l'organisation.",
        "es": "Mientras SCIM esté activado, solo se unen las personas que envía el proveedor de identidad."
    },
    "orgs.spendTitle": {
        "en": "Agent spend this month",
        "de": "Agenten-Kosten in diesem Monat",
        "fr": "Dépenses de l’agent ce mois-ci",
        "es": "Gasto del agente este mes"
    },
    "orgs.spendTotal": {
        "en": "{spent} spent of {budget}.",
        "de": "{spent} von {budget} ausgegeben.",
        "fr": "{spent} dépensés sur {budget}.",
        "es": "{spent} gastados de {budget}."
    },
    "orgs.spendNoBudget": {
        "en": "{spent} spent; no org budget.",
        "de": "{spent} ausgegeben; kein Budget der Organisation.",
        "fr": "{spent} dépensés ; pas de budget d’organisation.",
        "es": "{spent} gastados; sin presupuesto de la organización."
    },
    "orgs.dollars": {
        "en": "Dollars",
        "de": "Dollar",
        "fr": "Dollars",
        "es": "Dólares"
    },
    "orgs.requests": {
        "en": "Requests",
        "de": "Anfragen",
        "fr": "Requêtes",
        "es": "Solicitudes"
    },
    "orgs.app": {
        "en": "App",
        "de": "App",
        "fr": "Application",
        "es": "Aplicación"
    },
    "orgs.dangerTitle": {
        "en": "Export and delete",
        "de": "Exportieren und löschen",
        "fr": "Exporter et supprimer",
        "es": "Exportar y eliminar"
    },
    "orgs.export": {
        "en": "Download everything as JSON",
        "de": "Alles als JSON herunterladen",
        "fr": "Tout télécharger en JSON",
        "es": "Descargar todo en JSON"
    },
    "orgs.deleteText": {
        "en": "Deleting the org removes its apps, data, files, chats, links, members and groups for good; the audit log keeps a record. Type the org's short name to confirm.",
        "de": "Das Löschen entfernt die Apps, Daten, Dateien, Chats, Links, Mitglieder und Gruppen der Organisation endgültig; das Protokoll behält einen Eintrag. Gib zur Bestätigung den Kurznamen der Organisation ein.",
        "fr": "Supprimer l’organisation retire définitivement ses applications, données, fichiers, conversations, liens, membres et groupes ; le journal d’audit en garde une trace. Saisissez le nom court de l’organisation pour confirmer.",
        "es": "Eliminar la organización borra para siempre sus aplicaciones, datos, archivos, chats, enlaces, miembros y grupos; el registro de auditoría guarda constancia. Escribe el nombre corto de la organización para confirmar."
    },
    "orgs.delete": {
        "en": "Delete the org",
        "de": "Organisation löschen",
        "fr": "Supprimer l’organisation",
        "es": "Eliminar la organización"
    },
    "orgs.confirm": {
        "en": "Short name",
        "de": "Kurzname",
        "fr": "Nom court",
        "es": "Nombre corto"
    },
    "orgs.appsTitle": {
        "en": "Apps",
        "de": "Apps",
        "fr": "Applications",
        "es": "Aplicaciones"
    },
    "orgs.appsText": {
        "en": "The apps of the org you can open. People who manage an app say who else may use, view or change it.",
        "de": "Die Apps der Organisation, die du öffnen kannst. Wer eine App verwaltet, legt fest, wer sie sonst benutzen, ansehen oder ändern darf.",
        "fr": "Les applications de l’organisation que vous pouvez ouvrir. Les personnes qui gèrent une application décident qui d’autre peut l’utiliser, la consulter ou la modifier.",
        "es": "Las aplicaciones de la organización que puedes abrir. Quienes gestionan una aplicación deciden quién más puede usarla, verla o cambiarla."
    },
    "orgs.noApps": {
        "en": "No apps you can open yet.",
        "de": "Noch keine Apps, die du öffnen kannst.",
        "fr": "Aucune application que vous pouvez ouvrir pour l’instant.",
        "es": "Todavía no hay aplicaciones que puedas abrir."
    },
    "orgs.yourPermission": {
        "en": "You: {permission}",
        "de": "Du: {permission}",
        "fr": "Vous : {permission}",
        "es": "Tú: {permission}"
    },
    "orgs.open": {
        "en": "Open",
        "de": "Öffnen",
        "fr": "Ouvrir",
        "es": "Abrir"
    },
    "orgs.openToOrg": {
        "en": "Let every member use it",
        "de": "Alle Mitglieder dürfen sie benutzen",
        "fr": "Tous les membres peuvent l’utiliser",
        "es": "Todos los miembros pueden usarla"
    },
    "orgs.closeToOrg": {
        "en": "Only the people given it",
        "de": "Nur, wer sie bekommen hat",
        "fr": "Seulement les personnes à qui elle est donnée",
        "es": "Solo quienes la han recibido"
    },
    "orgs.isOpen": {
        "en": "Every member may use it.",
        "de": "Alle Mitglieder dürfen sie benutzen.",
        "fr": "Tous les membres peuvent l’utiliser.",
        "es": "Todos los miembros pueden usarla."
    },
    "orgs.noAccess": {
        "en": "Nobody else has been given it.",
        "de": "Sonst hat sie noch niemand bekommen.",
        "fr": "Personne d’autre ne l’a reçue.",
        "es": "Nadie más la ha recibido."
    },
    "orgs.give": {
        "en": "Give",
        "de": "Geben",
        "fr": "Donner",
        "es": "Dar"
    },
    "orgs.who": {
        "en": "Who",
        "de": "Wer",
        "fr": "Qui",
        "es": "Quién"
    },
    "orgs.permission": {
        "en": "Permission",
        "de": "Berechtigung",
        "fr": "Autorisation",
        "es": "Permiso"
    },
    "orgs.group": {
        "en": "Group: {name}",
        "de": "Gruppe: {name}",
        "fr": "Groupe : {name}",
        "es": "Grupo: {name}"
    },
    "orgs.usersTitle": {
        "en": "Who uses it",
        "de": "Wer sie benutzt",
        "fr": "Qui l’utilise",
        "es": "Quién la usa"
    },
    "orgs.noUsers": {
        "en": "Nobody has used it yet.",
        "de": "Noch niemand hat sie benutzt.",
        "fr": "Personne ne l’a encore utilisée.",
        "es": "Nadie la ha usado todavía."
    },
    "orgs.lastUsed": {
        "en": "Last used {date}",
        "de": "Zuletzt benutzt am {date}",
        "fr": "Utilisée le {date}",
        "es": "Usada por última vez el {date}"
    },
    "orgs.openInstance": {
        "en": "See their state",
        "de": "Stand ansehen",
        "fr": "Voir son état",
        "es": "Ver su estado"
    },
    "orgs.auditTitle": {
        "en": "Audit log",
        "de": "Protokoll",
        "fr": "Journal d’audit",
        "es": "Registro de auditoría"
    },
    "orgs.auditText": {
        "en": "The latest 100 changes of people, access and apps, and every look at a member's state.",
        "de": "Die letzten 100 Änderungen an Personen, Zugriffen und Apps, und jeder Blick auf den Stand eines Mitglieds.",
        "fr": "Les 100 derniers changements de personnes, d’accès et d’applications, et chaque consultation de l’état d’un membre.",
        "es": "Los últimos 100 cambios de personas, accesos y aplicaciones, y cada consulta del estado de un miembro."
    },
    "orgs.when": {
        "en": "When",
        "de": "Wann",
        "fr": "Quand",
        "es": "Cuándo"
    },
    "orgs.what": {
        "en": "What",
        "de": "Was",
        "fr": "Quoi",
        "es": "Qué"
    },
    "orgs.detail": {
        "en": "Detail",
        "de": "Details",
        "fr": "Détail",
        "es": "Detalle"
    },
    "orgs.someone": {
        "en": "Someone",
        "de": "Jemand",
        "fr": "Quelqu’un",
        "es": "Alguien"
    },
    "orgs.supportTitle": {
        "en": "{name} in {app}",
        "de": "{name} in {app}",
        "fr": "{name} dans {app}",
        "es": "{name} en {app}"
    },
    "orgs.supportText": {
        "en": "Their state as last saved, read only: a change still open in their view may not be in it yet. Opening it was written to the org's audit log.",
        "de": "Der zuletzt gespeicherte Stand, nur zum Lesen: Eine Änderung, die in der Ansicht noch offen ist, fehlt vielleicht noch. Das Öffnen wurde im Protokoll der Organisation vermerkt.",
        "fr": "Son état tel qu’enregistré en dernier, en lecture seule : un changement encore ouvert dans sa vue peut ne pas y être. Cette consultation a été inscrite au journal d’audit de l’organisation.",
        "es": "Su estado tal como se guardó por última vez, solo lectura: puede faltar un cambio que siga abierto en su vista. Esta consulta quedó en el registro de auditoría de la organización."
    },
    "orgs.supportInstance": {
        "en": "Their place in the app",
        "de": "Wo die Person in der App ist",
        "fr": "Où en est la personne dans l’application",
        "es": "Dónde está en la aplicación"
    },
    "orgs.supportData": {
        "en": "Their own records",
        "de": "Eigene Einträge",
        "fr": "Ses propres enregistrements",
        "es": "Sus propios registros"
    },
    "orgs.supportNoData": {
        "en": "No records of their own.",
        "de": "Keine eigenen Einträge.",
        "fr": "Aucun enregistrement personnel.",
        "es": "Ningún registro propio."
    },
    "orgs.policy.grantsInOrg": {
        "en": "Grants of members’ state in the org’s apps stay in the org",
        "de": "Freigaben des Zustands von Mitgliedern in den Apps der Organisation bleiben in der Organisation",
        "fr": "Les autorisations sur l’état des membres dans les applications de l’organisation restent dans l’organisation",
        "es": "Los permisos sobre el estado de los miembros en las aplicaciones de la organización se quedan en la organización"
    },
    "orgs.policy.connections": {
        "en": "The org’s apps may call outside APIs through its connections",
        "de": "Die Apps der Organisation dürfen über ihre Verbindungen externe APIs aufrufen",
        "fr": "Les applications de l’organisation peuvent appeler des API externes par ses connexions",
        "es": "Las aplicaciones de la organización pueden llamar a API externas mediante sus conexiones"
    },
    "orgs.policy.agentWeb": {
        "en": "The agent may read web pages and search the web in the org’s apps, when this server offers it",
        "de": "Der Agent darf in den Apps der Organisation Webseiten lesen und im Web suchen, wenn dieser Server es anbietet",
        "fr": "L’agent peut lire des pages web et chercher sur le web dans les applications de l’organisation, quand ce serveur le propose",
        "es": "El agente puede leer páginas web y buscar en la web en las aplicaciones de la organización, cuando este servidor lo ofrece"
    },
    "orgs.policy.agentWebDomains": {
        "en": "The only sites the agent’s web tools may reach, one host name per line, subdomains included (empty: any)",
        "de": "Die einzigen Websites, die die Web-Werkzeuge des Agenten erreichen dürfen, ein Hostname pro Zeile, Subdomains eingeschlossen (leer: alle)",
        "fr": "Les seuls sites que les outils web de l’agent peuvent atteindre, un nom d’hôte par ligne, sous-domaines compris (vide : tous)",
        "es": "Los únicos sitios a los que pueden llegar las herramientas web del agente, un nombre de host por línea, subdominios incluidos (vacío: cualquiera)"
    },
    "shared.pageTitle": {
        "en": "Shared by me · Magnetic",
        "de": "Von mir geteilt · Magnetic",
        "fr": "Partagé par moi · Magnetic",
        "es": "Compartido por mí · Magnetic"
    },
    "shared.title": {
        "en": "Shared by me",
        "de": "Von mir geteilt",
        "fr": "Partagé par moi",
        "es": "Compartido por mí"
    },
    "shared.intro": {
        "en": "Every entry that gives someone part of your state or your apps: who holds it, what it covers, the rights, until when, and when it was last used. Revoking one also revokes everything passed on from it.",
        "de": "Jeder Eintrag, der jemandem einen Teil deines Zustands oder deiner Apps gibt: wer ihn hält, was er umfasst, die Rechte, bis wann und wann er zuletzt genutzt wurde. Widerrufst du einen, widerrufst du auch alles, was daraus weitergegeben wurde.",
        "fr": "Chaque entrée qui donne à quelqu’un une partie de votre état ou de vos applications : qui la détient, ce qu’elle couvre, les droits, jusqu’à quand, et quand elle a servi pour la dernière fois. En révoquer une révoque aussi tout ce qui en a été transmis.",
        "es": "Cada entrada que da a alguien parte de tu estado o de tus aplicaciones: quién la tiene, qué abarca, los derechos, hasta cuándo y cuándo se usó por última vez. Al revocar una revocas también todo lo que se pasó a partir de ella."
    },
    "shared.none": {
        "en": "Nothing of yours is shared.",
        "de": "Nichts von dir ist geteilt.",
        "fr": "Rien de ce qui est à vous n’est partagé.",
        "es": "No compartes nada tuyo."
    },
    "shared.to": {
        "en": "To",
        "de": "An",
        "fr": "À",
        "es": "A"
    },
    "shared.app": {
        "en": "App",
        "de": "App",
        "fr": "Application",
        "es": "Aplicación"
    },
    "shared.what": {
        "en": "What",
        "de": "Was",
        "fr": "Quoi",
        "es": "Qué"
    },
    "shared.rights": {
        "en": "Rights",
        "de": "Rechte",
        "fr": "Droits",
        "es": "Derechos"
    },
    "shared.until": {
        "en": "Until",
        "de": "Bis",
        "fr": "Jusqu’au",
        "es": "Hasta"
    },
    "shared.used": {
        "en": "Last used",
        "de": "Zuletzt genutzt",
        "fr": "Dernière utilisation",
        "es": "Último uso"
    },
    "shared.revoke": {
        "en": "Revoke",
        "de": "Widerrufen",
        "fr": "Révoquer",
        "es": "Revocar"
    },
    "shared.revoked": {
        "en": "Revoked",
        "de": "Widerrufen",
        "fr": "Révoquée",
        "es": "Revocado"
    },
    "shared.read": {
        "en": "read",
        "de": "lesen",
        "fr": "lire",
        "es": "leer"
    },
    "shared.write": {
        "en": "write",
        "de": "schreiben",
        "fr": "écrire",
        "es": "escribir"
    },
    "shared.standing": {
        "en": "while you are a member",
        "de": "solange du Mitglied bist",
        "fr": "tant que vous en êtes membre",
        "es": "mientras seas miembro"
    },
    "shared.orgRead": {
        "en": "Your org, read only (its owners and admins, for support)",
        "de": "Deine Organisation, nur lesend (ihre Inhaber und Admins, für den Support)",
        "fr": "Votre organisation, en lecture seule (ses propriétaires et administrateurs, pour l’assistance)",
        "es": "Tu organización, solo lectura (sus propietarios y administradores, para soporte)"
    },
    "shared.allApps": {
        "en": "every app of the org",
        "de": "jede App der Organisation",
        "fr": "toutes les applications de l’organisation",
        "es": "todas las aplicaciones de la organización"
    },
    "shared.dataset": {
        "en": "the dataset {name}",
        "de": "der Datensatz {name}",
        "fr": "le jeu de données {name}",
        "es": "el conjunto de datos {name}"
    },
    "shared.linkView": {
        "en": "Anyone with the view link",
        "de": "Alle mit dem Link zum Ansehen",
        "fr": "Toute personne ayant le lien de consultation",
        "es": "Cualquiera con el enlace para ver"
    },
    "shared.linkUse": {
        "en": "Anyone with the use link",
        "de": "Alle mit dem Link zum Benutzen",
        "fr": "Toute personne ayant le lien d’utilisation",
        "es": "Cualquiera con el enlace para usar"
    },
    "shared.linkRemix": {
        "en": "Anyone with the remix link",
        "de": "Alle mit dem Link zum Remixen",
        "fr": "Toute personne ayant le lien de remix",
        "es": "Cualquiera con el enlace para remezclar"
    },
    "shared.opened": {
        "en": "{name}, through a link",
        "de": "{name}, über einen Link",
        "fr": "{name}, par un lien",
        "es": "{name}, por un enlace"
    },
    "shared.members": {
        "en": "Everyone in {org}",
        "de": "Alle in {org}",
        "fr": "Tout le monde dans {org}",
        "es": "Todos en {org}"
    },
    "shared.role": {
        "en": "{org}: {role} and above",
        "de": "{org}: {role} und höher",
        "fr": "{org} : {role} et au-dessus",
        "es": "{org}: {role} y superiores"
    },
    "shared.group": {
        "en": "The group {name}",
        "de": "Die Gruppe {name}",
        "fr": "Le groupe {name}",
        "es": "El grupo {name}"
    },
    "shared.everyone": {
        "en": "Everyone",
        "de": "Alle",
        "fr": "Tout le monde",
        "es": "Todos"
    },
    "shared.request": {
        "en": "request",
        "de": "anfragen",
        "fr": "demander",
        "es": "solicitar"
    },
    "shared.share": {
        "en": "share",
        "de": "teilen",
        "fr": "partager",
        "es": "compartir"
    },
    "shared.never": {
        "en": "never",
        "de": "nie",
        "fr": "jamais",
        "es": "nunca"
    },
    "shared.back": {
        "en": "Your apps",
        "de": "Deine Apps",
        "fr": "Vos applications",
        "es": "Tus aplicaciones"
    },
    "shared.done": {
        "en": "Revoked, with everything passed on from it.",
        "de": "Widerrufen, mit allem, was daraus weitergegeben wurde.",
        "fr": "Révoquée, avec tout ce qui en a été transmis.",
        "es": "Revocado, con todo lo que se pasó a partir de él."
    }
};

/** The English of a text, which the build looks up in ORG_TEXTS for each other language */
export const o = (key) => {
    const text = ORG_TEXTS[key];
    if (text === undefined) throw new Error(`No org text ${key}`);
    return text.en;
};
