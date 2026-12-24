<img src="app/public/logo.png" alt="Logo de Job &amp; Stack Tracker : trois barres montantes et un éclat doré" width="96">

# Job & Stack Tracker

[![Vérifications](https://github.com/estelle-bsr/job-stack-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/estelle-bsr/job-stack-tracker/actions/workflows/ci.yml)

**▶ [Utiliser le tracker](https://estelle-bsr.github.io/job-stack-tracker/)** · **[Voir la démo](https://estelle-bsr.github.io/job-stack-tracker/?demo)** (des candidatures d'exemple se chargent ; un bouton les efface ensuite pour commencer)

**Tableau de bord pour suivre ses candidatures** (stage, alternance, CDI…). Chaque candidature avance dans un Kanban, les relances sont signalées au bon moment, les offres se comparent côte à côte et se situent sur une carte avec le temps de trajet. Un assistant IA gratuit adapte la lettre de motivation et le CV à chaque annonce, et une extension Chrome enregistre une offre en un clic.

Projet personnel de portfolio, réalisé par Estelle BOISSERIE. Distribué sous licence **PolyForm Noncommercial** (voir [Licence et mentions légales](#licence-et-mentions-légales)).

![Kanban des candidatures](docs/screenshots/kanban.png)

## Ce que fait l'application

| Page             | Contenu                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Kanban**       | Les candidatures par étape (À envoyer → Envoyée → Relance → Entretien → Offre / Refusé), en **glisser-déposer**, avec les **relances à faire** |
| **Liste**        | Toutes les candidatures dans un tableau triable, avec changement de statut en ligne                                                            |
| **Carte**        | Les offres placées d'après leur adresse, avec le **temps de trajet en voiture et à pied** depuis votre adresse                                 |
| **Comparer**     | Jusqu'à 4 offres côte à côte : contrat, durée, début, salaire, télétravail, trajet, avantages                                                  |
| **Statistiques** | Taux de réponse et d'entretien, délai moyen de réponse, envois par semaine, **sources qui marchent le mieux**                                  |
| **Assistant IA** | **Lettre de motivation** et **CV d'une page** adaptés à l'annonce, sans rien inventer, exportables en PDF                                      |

| Liste                                              | Carte                                            | Comparer                                   |
| -------------------------------------------------- | ------------------------------------------------ | ------------------------------------------ |
| ![Liste](docs/screenshots/liste.png)               | ![Carte](docs/screenshots/carte.png)             | ![Comparer](docs/screenshots/comparer.png) |
| **Statistiques**                                   | **Assistant IA : lettre**                        | **Assistant IA : CV**                      |
| ![Statistiques](docs/screenshots/statistiques.png) | ![Lettre](docs/screenshots/assistant-lettre.png) | ![CV](docs/screenshots/assistant-cv.png)   |

## Pensé pour la recherche d'emploi

- **Aucun compte, aucun serveur** : les candidatures restent dans le navigateur de la personne qui les saisit.
- **Relances automatiques** : un badge « Pas de réponse depuis X jours » apparaît après le délai choisi ; « J'ai relancé » remet le compteur à zéro.
- **Rien n'est deviné** : adresse, salaire, durée ou avantages sont recopiés de l'annonce ; s'ils n'y figurent pas, la mention « non précisé » s'affiche.
- **Deux façons gratuites d'utiliser l'IA** : avec son IA habituelle (ChatGPT, Claude, Gemini, Le Chat…) en copier-coller, ou avec une clé gratuite (Groq, Gemini, Mistral, Cerebras, OpenRouter).
- **Données protégées** : rappel de sauvegarde, export JSON et CSV, et sauvegarde automatique dans un fichier (Chrome, Edge).
- **Extension Chrome** : enregistre l'offre de l'onglet courant (LinkedIn, Welcome to the Jungle, Indeed, France Travail…) et repère les doublons.
- **Thème clair et sombre** automatiques, utilisable sur téléphone.

| Fiche d'une candidature                   | Sauvegarde                                     | Thème sombre                           | Extension Chrome                             |
| ----------------------------------------- | ---------------------------------------------- | -------------------------------------- | -------------------------------------------- |
| ![Fiche](docs/screenshots/formulaire.png) | ![Sauvegarde](docs/screenshots/sauvegarde.png) | ![Sombre](docs/screenshots/sombre.png) | ![Extension](docs/screenshots/extension.png) |

## Essayer l'application

Le plus simple : ouvrir la **[démo en ligne](https://estelle-bsr.github.io/job-stack-tracker/?demo)**. Pour la lancer sur votre machine :

**Prérequis** : [Node.js](https://nodejs.org) 22.12 ou plus récent (npm est inclus). Aucune clé d'API, aucun compte.

```bash
git clone https://github.com/estelle-bsr/job-stack-tracker.git
cd job-stack-tracker/app
npm install     # installe les bibliothèques listées dans package.json
npm run dev     # lance l'application sur http://localhost:5173
```

Ajoutez `/?demo` à l'adresse pour charger des candidatures d'exemple (si le tracker est vide) ; le bouton « Effacer les exemples et commencer » les retire sans toucher aux vraies candidatures.

### Commandes disponibles

Toutes se lancent depuis le dossier `app/`. Elles sont déclarées dans `package.json` (section `scripts`), l'équivalent d'un Makefile pour un projet JavaScript.

| Commande               | Rôle                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm install`          | Installe les bibliothèques (une seule fois, puis après chaque mise à jour de `package.json`)             |
| `npm run dev`          | Lance l'application en développement, avec rechargement automatique                                      |
| `npm run build`        | Vérifie le typage et produit le site final dans `dist/`                                                  |
| `npm run preview`      | Sert le site final de `dist/` en local, pour le tester tel qu'il sera publié                             |
| `npm test`             | Lance les tests automatisés une fois                                                                     |
| `npm run test:watch`   | Relance les tests à chaque modification                                                                  |
| `npm run lint`         | Analyse le code : erreurs et documentation incohérente                                                   |
| `npm run lint:docs`    | Vérifie que chaque fonction a sa documentation                                                           |
| `npm run lint:unused`  | Détecte le code mort : fichiers, exports et dépendances inutilisés                                       |
| `npm run format`       | Met en forme tout le code automatiquement                                                                |
| `npm run format:check` | Vérifie la mise en forme sans rien modifier                                                              |
| `npm run check`        | **Lance toutes les vérifications** (mise en forme, analyses, tests, build) : à faire avant chaque commit |

**À tester :**

- **Glisser une carte** d'une colonne à l'autre du Kanban.
- Sur **Carte**, saisir une adresse de départ à Lyon pour voir les temps de trajet.
- Sur **Assistant IA**, choisir « Atelier Nimbus » : une lettre et un CV d'exemple sont déjà enregistrés ; essayer **PDF / Imprimer**.
- Ouvrir **Sauvegarde** et télécharger une sauvegarde, puis la réimporter avec **Importer**.

## Documentation

| Pour…                                    | Document                                             |
| ---------------------------------------- | ---------------------------------------------------- |
| Utiliser le tracker au quotidien         | [docs/GUIDE.md](docs/GUIDE.md)                       |
| Installer et utiliser l'extension Chrome | [extension/README.md](extension/README.md)           |
| Comprendre l'identité visuelle           | [docs/CHARTE-GRAPHIQUE.md](docs/CHARTE-GRAPHIQUE.md) |
| Connaître le cadre juridique             | [docs/LEGAL.md](docs/LEGAL.md)                       |
| Reprendre ou faire évoluer le code       | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)         |
| Contribuer en respectant les règles      | [CONTRIBUTING.md](CONTRIBUTING.md)                   |
| Voir toutes les sources et bibliothèques | [CREDITS.md](CREDITS.md)                             |

## Technologies

React 19 et TypeScript, Vite, Leaflet, pdf.js, CSS avec une charte graphique centralisée, sans bibliothèque d'interface. L'extension est en JavaScript (Manifest V3), sans étape de build. La qualité est vérifiée par 42 tests automatisés (Vitest), oxlint, Prettier, knip et un contrôle de documentation : `npm run check` lance tout.

Services utilisés : Géoplateforme de l'IGN (carte, adresses, itinéraires) et, au choix de la personne, un fournisseur d'IA. Détails et conditions dans [CREDITS.md](CREDITS.md).

## Licence et mentions légales

© 2026 Estelle BOISSERIE. Distribué sous licence [PolyForm Noncommercial 1.0.0](LICENSE) :

- ✅ utiliser, télécharger, étudier et modifier le code pour un usage **personnel, pédagogique ou de recherche** ;
- ❌ **tout usage commercial est interdit**, y compris l'utilisation au sein d'une entreprise, sans accord écrit d'Estelle BOISSERIE ;
- 📌 toute copie doit conserver la mention de copyright et la licence : personne ne peut présenter le projet comme le sien.

Données personnelles : **aucune n'est collectée par l'éditeur**, tout reste dans le navigateur. Mentions légales, confidentialité et limites : voir [docs/LEGAL.md](docs/LEGAL.md), aussi consultables dans l'application (lien « Informations légales » en bas de page). Les bibliothèques et données restent la propriété de leurs auteurs : [CREDITS.md](CREDITS.md).
