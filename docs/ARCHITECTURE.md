# Architecture

Document de passation technique : comment l'application est construite, comment circulent les données et comment la faire évoluer. Pour les règles visuelles, voir [CHARTE-GRAPHIQUE.md](CHARTE-GRAPHIQUE.md) ; pour les conventions de code, voir [CONTRIBUTING.md](../CONTRIBUTING.md).

## Vue d'ensemble

Une application web statique d'une seule page (ni serveur applicatif, ni base de données). Les candidatures sont enregistrées dans le navigateur ; les seuls appels réseau vont vers l'IGN (carte) et, au choix de la personne, vers un fournisseur d'IA avec sa propre clé. Une extension Chrome alimente l'application par l'adresse de la page.

| Besoin                 | Choix                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| Interface              | React 19 + TypeScript (mode strict), sans bibliothèque d'interface                                      |
| Build et développement | Vite ; la carte et la lecture des PDF sont chargées à la demande                                        |
| Stockage               | `localStorage` derrière une interface `ApplicationRepository` ; IndexedDB pour le fichier de sauvegarde |
| Carte                  | Leaflet, fond « Plan IGN » ; géocodage et itinéraires par la Géoplateforme de l'IGN                     |
| IA                     | Appels directs en streaming aux API compatibles (Groq, Gemini, Mistral, Cerebras, OpenRouter)           |
| PDF                    | pdf.js pour lire un CV ; impression du navigateur pour produire la lettre et le CV                      |
| Qualité                | Vitest, oxlint, Prettier, knip, `scripts/check-docs.mjs`                                                |
| Extension              | Chrome Manifest V3, JavaScript sans build                                                               |

## Organisation des dossiers

```
app/
  index.html                Page d'entrée
  vite.config.ts            Build et politique de sécurité du contenu (CSP) de production
  public/
    logo.svg, logo.png      Logo (CC0)
    social-preview.png      Image d'aperçu des liens
    legal/                  Page « Informations légales » (HTML et CSS autonomes)
  scripts/
    check-docs.mjs          Échoue si une fonction nommée n'a pas de JSDoc (npm run lint:docs)
  src/
    main.tsx                Point d'entrée
    App.tsx                 Assemble la page : état global, barre du haut, bandeaux, filtres, vue, fenêtres
    index.css               Jetons de la charte puis une section par écran
    styles/
      print-document.css    Mise en page A4 de la lettre et du CV imprimés
    components/             Composants d'interface, découpés en petites fonctions (40 lignes au plus)
    lib/                    Logique sans interface, testée
    assets/fonts/           Polices Inter et Outfit et leur licence OFL
extension/                  Extension Chrome (voir extension/README.md)
docs/                       Documentation utilisateur, juridique et technique, captures d'écran
.github/workflows/ci.yml    Vérifications et publication sur GitHub Pages
```

### Logique (`app/src/lib`)

| Module                                | Rôle                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `types.ts`                            | Modèle `Application`, statuts et leurs couleurs, contrats, sources, champs de l'offre          |
| `applications.ts`                     | Création, mise à jour, changement de statut, normalisation des données importées, `safeUrl`    |
| `storage.ts`                          | `ApplicationRepository` et son implémentation `localStorage`, réglages                         |
| `useApplications.ts`                  | Hook : état des candidatures, persistance, synchronisation entre onglets                       |
| `useFilters.ts`, `views.ts`           | Recherche et filtres du Kanban et de la liste ; liste des pages                                |
| `useIncomingOffer.ts`                 | Offre reçue de l'extension (ajout, formulaire ou fiche existante complétée) et lien `?demo`    |
| `incoming.ts`                         | Lecture d'une offre envoyée par l'extension, détection des doublons                            |
| `reminders.ts`, `stats.ts`            | Relances à faire ; indicateurs (taux, délais, envois par semaine, sources)                     |
| `io.ts`                               | Export et import JSON et CSV                                                                   |
| `backup.ts`, `useBackup.ts`           | Stockage persistant, rappel de sauvegarde, sauvegarde automatique dans un fichier              |
| `offer.ts`                            | Détails de l'offre retrouvés dans le texte de l'annonce                                        |
| `geo.ts`, `useTravel.ts`              | Géocodage et itinéraires IGN, cache des trajets                                                |
| `assistant.ts`, `ai/`                 | Profil, choix du moteur, consignes envoyées à l'IA, appels en streaming, lecture de la réponse |
| `useAssistant.ts`, `useGeneration.ts` | État de l'assistant ; génération en continu, chronomètre, arrêt                                |
| `pdf.ts`, `printDocument.tsx`         | Lecture d'un CV PDF ; impression de la lettre ou du CV sur une page A4                         |
| `dates.ts`, `demo.ts`                 | Dates ; candidatures fictives de démonstration (`?demo`)                                       |

## Couches

Les dépendances vont uniquement vers le bas : une couche n'importe jamais une couche supérieure.

```mermaid
flowchart TD
  App[App.tsx] --> Components[components/]
  App --> Hooks[hooks : useApplications, useBackup, useFilters, useIncomingOffer]
  Components --> Hooks
  Components --> Lib[lib/ : fonctions pures]
  Hooks --> Lib
  Hooks --> Storage[(localStorage, IndexedDB)]
  Lib --> Network[IGN, fournisseurs d'IA]
```

- **`lib/`** contient toutes les règles du produit (statuts, relances, statistiques, import, détails de l'offre, consignes de l'IA). Fonctions pures, testées, sans React.
- **Les hooks** relient ces règles à React et au stockage. Les composants n'accèdent jamais directement au `localStorage`.
- **`ApplicationRepository`** isole le stockage : pour une synchronisation (Supabase, Firebase…), il suffit d'écrire une autre implémentation et de la passer à `useApplications`.

## Fonctionnement à l'exécution

```mermaid
sequenceDiagram
  participant P as Page d'offre
  participant E as Extension
  participant T as Tracker
  participant S as localStorage
  E->>P: clic sur l'icône : lit l'offre (extract.js)
  E->>E: la personne vérifie les champs
  E->>T: ouvre /?add=1&company=…&description=…
  T->>T: useIncomingOffer valide, complète les détails, cherche un doublon
  T->>S: enregistre la fiche (ou ouvre le formulaire, ou la fiche existante)
  T->>T: retire les paramètres de l'adresse
```

- **Persistance** : chaque changement est enregistré aussitôt ; un autre onglet ouvert est mis à jour par l'événement `storage`.
- **Import** : toute donnée importée (JSON, CSV, extension) passe par la normalisation de `applications.ts` : champs manquants complétés, valeurs inconnues remplacées, liens non `http(s)` supprimés.
- **Sauvegarde** : l'application demande au navigateur un stockage persistant, rappelle de sauvegarder après 7 jours de modifications (ou dès 3 candidatures jamais sauvegardées) et, sur Chrome et Edge, peut écrire automatiquement dans un fichier choisi (File System Access API).
- **Carte** : les adresses sont géocodées une fois et gardées dans la fiche ; les trajets sont mis en cache et calculés trois offres à la fois, pour ménager le service.
- **Assistant IA** : la même demande sert au copier-coller et aux appels directs ; la réponse arrive en continu et est découpée entre document et notes « À vérifier ».
- **Impression** : la lettre ou le CV est rendu dans un cadre invisible, réduit si besoin pour tenir sur une page A4, puis imprimé (« Enregistrer en PDF »).

## Données

### Stockage

| Clé `localStorage`               | Contenu                                |
| -------------------------------- | -------------------------------------- |
| `job-stack-tracker:applications` | Tableau d'`Application`                |
| `job-stack-tracker:settings`     | Réglages (seuil de relance)            |
| `job-stack-tracker:profile`      | CV et lettre modèle de l'assistant     |
| `job-stack-tracker:engine`       | Moteur d'IA choisi, modèle, clés d'API |
| `job-stack-tracker:home`         | Adresse de départ géocodée             |
| `job-stack-tracker:routes`       | Cache des temps de trajet              |
| `job-stack-tracker:backup`       | Dernière sauvegarde, rappel reporté    |

IndexedDB (`job-stack-tracker`) conserve seulement le descripteur du fichier de sauvegarde automatique.

### Modèle `Application`

| Champ                                                              | Type                                                             | Note                                         |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- | -------------------------------------------- |
| `id`                                                               | `string`                                                         | UUID                                         |
| `company`, `position`, `location`, `source`, `notes`               | `string`                                                         |                                              |
| `url`                                                              | `string`                                                         | Lien de l'offre, `http(s)` uniquement        |
| `contract`                                                         | `Stage`, `Alternance`, `CDI`, `CDD`, `Freelance`                 |                                              |
| `status`                                                           | `to_send`, `sent`, `follow_up`, `interview`, `offer`, `rejected` |                                              |
| `description`                                                      | `string`                                                         | Texte de l'annonce                           |
| `address`, `salary`, `duration`, `startDate`, `remote`, `benefits` | `string`                                                         | Recopiés de l'annonce                        |
| `geo`                                                              | `{ lat, lon, label, precision, query }` ou `null`                | Position calculée                            |
| `coverLetter`, `tailoredCv`                                        | `string`                                                         | Documents enregistrés                        |
| `appliedAt`, `lastContactAt`                                       | `string` ou `null`                                               | Dates `AAAA-MM-JJ`                           |
| `history`                                                          | `{ status, at }[]`                                               | Changements de statut, base des statistiques |
| `createdAt`, `updatedAt`                                           | `string`                                                         | ISO 8601                                     |

Les noms des champs font partie du format de sauvegarde : les renommer rendrait illisibles les sauvegardes existantes.

## Services en ligne

| Module            | Service                                                              | Quand                                           |
| ----------------- | -------------------------------------------------------------------- | ----------------------------------------------- |
| `lib/geo.ts`      | Géoplateforme IGN : géocodage, itinéraires voiture et piéton, tuiles | Ouverture de la carte ou du comparateur         |
| `lib/ai/cloud.ts` | Groq, Google Gemini, Mistral AI, Cerebras, OpenRouter                | Génération avec une clé, vérification de la clé |

Tous sont gratuits (dans la limite de leurs quotas). Leurs conditions figurent dans [CREDITS.md](../CREDITS.md) et [LEGAL.md](LEGAL.md).

## Sécurité

- **Aucun HTML injecté** : React échappe tout le texte ; les bulles de la carte sont construites avec des éléments DOM ; l'extension lit le HTML des annonces avec `DOMParser` (document inerte, aucun script exécuté).
- **Liens** : seuls les liens `http(s)` sont conservés (`safeUrl`) ; les liens externes s'ouvrent avec `rel="noreferrer"`.
- **Export CSV** : les cellules qui commencent par `=`, `+`, `-` ou `@` sont précédées d'une apostrophe (injection de formules).
- **Politique de sécurité du contenu** : ajoutée au build de production par `vite.config.ts` ; scripts du site uniquement, connexions limitées à l'IGN et aux fournisseurs d'IA, `object-src 'none'`. GitHub Pages ne permet pas d'en-têtes HTTP : `frame-ancestors` n'est donc pas applicable.
- **Clés d'API** : gardées dans le navigateur, envoyées uniquement au fournisseur correspondant ; la CSP et l'absence de script tiers limitent le risque de lecture par un script étranger.
- **Extension** : permissions minimales (`activeTab`, `scripting`, `storage`), lecture de la page uniquement au clic, adresse du tracker limitée à `http(s)`.

## Comment…

**Ajouter un statut**

1. L'ajouter à `STATUSES` dans `lib/types.ts`, avec son libellé et sa couleur.
2. Le classer, si besoin, dans `RESPONSE_STATUSES` ou `WAITING_STATUSES` (statistiques et relances).
3. Ajouter un test dans `lib/lib.test.ts`.

**Ajouter un fournisseur d'IA**

1. L'ajouter au type `CloudId` et à `CLOUD_PROVIDERS` (`lib/ai/cloud.ts`) : nom, page de création de clé, guide pas à pas ; puis écrire son appel et la lecture de sa liste de modèles dans le même fichier.
2. Ajouter son domaine à `CONNECTED_SERVICES` dans `vite.config.ts`.
3. Le citer dans `CREDITS.md`, `docs/LEGAL.md` et la page « Informations légales ».

**Brancher un back-end**

1. Écrire une implémentation de `ApplicationRepository` (`load`, `save`).
2. La passer à `useApplications(repository)` dans `App.tsx`.

## Publication

`.github/workflows/ci.yml` lance `npm run check` à chaque push et à chaque pull request et, quand `main` passe, publie `app/dist` sur GitHub Pages. Le build utilise des chemins relatifs (`base: './'`) : il fonctionne dans le sous-dossier `https://estelle-bsr.github.io/job-stack-tracker/`. Seule la branche `main` peut publier (environnement `github-pages`), et elle est protégée contre la suppression, la réécriture de l'historique et les commits non signés.

## Contrôle qualité

Toutes les commandes npm sont listées dans le README (« Commandes disponibles »). `npm run check` lance, dans l'ordre : Prettier, oxlint (dont la cohérence de la JSDoc), la vérification de présence de la JSDoc, knip (code mort), Vitest et le build de production. Il doit passer avant d'intégrer toute modification.

| Domaine       | Ce que couvrent les tests                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| Règles métier | Statuts et dates d'envoi, relances, statistiques, détails de l'offre retrouvés dans l'annonce                    |
| Données       | Export et import JSON et CSV (guillemets, séparateurs, retours à la ligne), offre reçue de l'extension, doublons |
| Assistant IA  | Consignes envoyées, découpage de la réponse (y compris pendant le streaming), liens vers les sites d'IA          |
| Sauvegarde    | Déclenchement et report du rappel                                                                                |
| Sécurité      | Formules neutralisées dans le CSV, liens `javascript:` refusés, contrat et statut inconnus remplacés             |
