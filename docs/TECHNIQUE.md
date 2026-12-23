# Documentation technique

## Vue d'ensemble

Application web 100 % statique (React 19 + TypeScript, construite avec Vite) : pas de back-end, pas de compte.
Les données vivent dans le navigateur ; les seuls appels réseau vont vers l'IGN (carte) et, au choix de l'utilisateur,
vers un fournisseur d'IA avec sa propre clé. Une extension Chrome (Manifest V3, JavaScript sans build) alimente
l'application par paramètres d'URL.

```
.
├── app/                     application web
│   ├── index.html
│   ├── public/              logo, icône Apple, page « Informations légales » (legal/)
│   ├── vite.config.ts       build + Content Security Policy de production
│   └── src/
│       ├── main.tsx         point d'entrée
│       ├── App.tsx          barre du haut, filtres, vues, dialogues
│       ├── index.css        feuille de style (jetons de la charte, puis une section par écran)
│       ├── styles/print-document.css   mise en page A4 des documents imprimés
│       ├── assets/fonts/    Inter et Outfit (OFL)
│       ├── components/      composants d'interface, un par fichier
│       └── lib/             logique sans interface, testée
├── extension/               extension Chrome
└── .github/workflows/       publication automatique sur GitHub Pages
```

### `app/src/lib`

| Module | Rôle |
| --- | --- |
| `types.ts` | modèle `Application`, statuts, contrats, sources, champs de l'offre |
| `applications.ts` | création, mise à jour, changement de statut, normalisation des données importées, `safeUrl` |
| `storage.ts` | `ApplicationRepository` (interface) et implémentation `localStorage`, réglages |
| `useApplications.ts` | hook React : état, persistance, synchronisation entre onglets |
| `incoming.ts` | lecture d'une offre envoyée par l'extension (`/?add=1&…`), détection des doublons |
| `reminders.ts` | calcul des relances |
| `stats.ts` | indicateurs (taux, délais, envois par semaine, sources) |
| `io.ts` | export / import JSON et CSV |
| `backup.ts`, `useBackup.ts` | stockage persistant, rappel de sauvegarde, sauvegarde automatique (File System Access API) |
| `offer.ts` | détails de l'offre retrouvés dans le texte de l'annonce |
| `geo.ts`, `useTravel.ts` | géocodage et itinéraires IGN, cache des trajets |
| `assistant.ts` | profil, choix du moteur d'IA, liens vers les chats, découpage document / notes |
| `ai/prompts.ts` | consignes envoyées à l'IA (lettre, CV, les deux) |
| `ai/cloud.ts` | appels en streaming à Groq, Gemini, Mistral, Cerebras, OpenRouter ; liste des modèles |
| `pdf.ts` | extraction du texte d'un CV PDF (pdf.js, dans le navigateur) |
| `printDocument.tsx` | impression / PDF d'une lettre ou d'un CV d'une page (iframe, mise à l'échelle) |
| `dates.ts`, `demo.ts` | utilitaires de dates, données de démonstration |

## Commandes

À lancer dans `app/` (Node.js 20.19 ou plus récent).

| Commande | Effet |
| --- | --- |
| `npm install` | installe les dépendances |
| `npm run dev` | serveur de développement sur http://localhost:5173 |
| `npm test` | tests unitaires (Vitest) |
| `npm run lint` | analyse statique (oxlint) |
| `npm run build` | vérification TypeScript puis build de production dans `app/dist` |
| `npm run preview` | sert le build sur http://localhost:4173 (avec la CSP de production) |

## Données

### Stockage

| Clé `localStorage` | Contenu |
| --- | --- |
| `job-stack-tracker:applications` | tableau d'`Application` |
| `job-stack-tracker:settings` | réglages (seuil de relance) |
| `job-stack-tracker:profile` | CV et lettre modèle de l'assistant |
| `job-stack-tracker:engine` | moteur d'IA choisi, modèle, clés d'API |
| `job-stack-tracker:home` | adresse de départ géocodée |
| `job-stack-tracker:routes` | cache des temps de trajet |
| `job-stack-tracker:backup` | date de la dernière sauvegarde, rappel reporté |

IndexedDB (`job-stack-tracker`) conserve seulement le descripteur du fichier de sauvegarde automatique.
L'application demande `navigator.storage.persist()` pour que le navigateur n'efface pas ces données de lui-même.

### Modèle `Application`

| Champ | Type | Note |
| --- | --- | --- |
| `id` | `string` | UUID |
| `company`, `position`, `location`, `source`, `notes` | `string` | |
| `url` | `string` | lien de l'offre, `http(s)` uniquement |
| `contract` | `'Stage' \| 'Alternance' \| 'CDI' \| 'CDD' \| 'Freelance'` | |
| `status` | `'to_send' \| 'sent' \| 'follow_up' \| 'interview' \| 'offer' \| 'rejected'` | |
| `description` | `string` | texte de l'annonce |
| `address`, `salary`, `duration`, `startDate`, `remote`, `benefits` | `string` | recopiés de l'annonce |
| `geo` | `{ lat, lon, label, precision, query } \| null` | position calculée |
| `coverLetter`, `tailoredCv` | `string` | documents enregistrés |
| `appliedAt`, `lastContactAt` | `string \| null` | dates `AAAA-MM-JJ` |
| `history` | `{ status, at }[]` | changements de statut, base des statistiques |
| `createdAt`, `updatedAt` | `string` | ISO 8601 |

Toute donnée importée passe par la normalisation de `applications.ts` : champs manquants complétés, valeurs inconnues
remplacées par les valeurs par défaut, liens non `http(s)` supprimés. Les noms des champs font partie du format
de sauvegarde : les renommer casserait les sauvegardes existantes.

### Brancher un back-end

L'interface utilise uniquement `ApplicationRepository` (`storage.ts`). Pour une synchronisation (Supabase, Firebase…),
écrire une autre implémentation et la passer à `useApplications`.

## Extension → application

L'extension ouvre `<adresse du tracker>/?add=1&save=1&company=…&position=…&url=…&description=…`.
`incoming.ts` lit ces paramètres, valide contrat et statut, complète les détails depuis l'annonce, puis
l'application enregistre la fiche (ou ouvre le formulaire si `save=0`, ou la fiche existante en cas de doublon)
et retire les paramètres de l'URL.

## Sécurité

- **Aucun HTML injecté** : React échappe tout le texte ; les bulles de la carte sont construites avec des éléments DOM ;
  l'extension convertit le HTML des annonces avec `DOMParser` (document inerte, aucun script exécuté).
- **Liens** : seuls les liens `http(s)` sont conservés (`safeUrl`), à la saisie comme à l'import ; liens externes ouverts avec `rel="noreferrer"` (qui implique `noopener`).
- **Export CSV** : les cellules commençant par `=`, `+`, `-`, `@` sont neutralisées (injection de formules dans un tableur).
- **Content Security Policy** (build de production, `vite.config.ts`) : scripts du site uniquement ; connexions limitées
  à l'IGN et aux fournisseurs d'IA ; `object-src 'none'`. À compléter si besoin par l'en-tête HTTP `frame-ancestors`
  chez l'hébergeur (non applicable par balise `<meta>`).
- **Clés d'API** : stockées dans le navigateur de l'utilisateur et envoyées uniquement au fournisseur choisi. Un script
  malveillant exécuté sur la même origine pourrait les lire : d'où la CSP stricte et l'absence de scripts tiers.
- **Extension** : permissions minimales (`activeTab`, `scripting`, `storage`), lecture de la page seulement au clic,
  adresse du tracker limitée à `http(s)`.
- **Dépendances** : `npm audit` et `npm outdated` à relancer avant chaque publication.

## Publier sur GitHub Pages

La publication est automatique : `.github/workflows/deploy.yml` lance le lint, les tests et le build à chaque push
sur `main`, puis publie `app/dist`. Le build utilise des chemins relatifs (`base: './'`) et fonctionne donc dans le
sous-dossier `https://<compte>.github.io/<dépôt>/` (ici : https://estelle-bsr.github.io/job-stack-tracker/).

Mise en place, une seule fois :

1. Créer un dépôt sur GitHub. Avec un compte gratuit, GitHub Pages exige un dépôt **public** : le code sera visible,
   mais reste protégé par la licence « tous droits réservés ».
2. Pousser le contenu du dossier du projet (celui qui contient `app/`, `extension/` et `.github/`) sur la branche `main`.
3. Sur GitHub : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
4. Suivre la publication dans l'onglet **Actions** ; le site est ensuite en ligne à l'adresse indiquée dans **Settings → Pages**.
5. Dans l'extension : **Réglages → Adresse du tracker** = l'adresse publiée.

Les données du site en ligne sont séparées de celles de `localhost` : exporter en JSON depuis `localhost`,
puis « Importer » sur le site publié.

Pages publiées en plus de l'application : `legal/index.html` (mentions légales, confidentialité, avertissements, crédits),
accessible depuis le pied de page. GitHub Pages ne permet pas d'ajouter des en-têtes HTTP : la CSP est donc donnée
par balise `<meta>` (sans `frame-ancestors`, qui n'est pas pris en compte de cette façon).

## Conventions de code

- Code, noms et commentaires en anglais ; textes de l'interface en français.
- Une fonction exportée ou non triviale = un commentaire JSDoc (rôle, paramètres, valeur renvoyée).
- Pas de nombre « magique » : constantes nommées en `UPPER_SNAKE_CASE`.
- Un langage par fichier : pas de style en ligne sauf les variables CSS portant une donnée
  (`--status-color`, `--bar-size`, `--bar-color`).
- CSS organisé par sections commentées, jetons de la charte dans `:root`.
