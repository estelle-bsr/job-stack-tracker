# Job & Stack Tracker

Tableau de bord personnel pour suivre ses candidatures (stage, alternance, CDI…) : Kanban en glisser-déposer,
relances automatiques, carte des offres avec temps de trajet, comparateur, statistiques, et un assistant IA
gratuit qui adapte lettre de motivation et CV à chaque annonce. Une extension Chrome enregistre une offre en un clic.

Sans compte ni serveur : les données restent dans le navigateur de l'utilisateur.

**Stack :** React 19 · TypeScript · Vite · Vitest · Leaflet · pdf.js — sans bibliothèque d'interface.

## Démarrage rapide

Prérequis : [Node.js](https://nodejs.org) 20.19 ou plus récent.

```bash
cd app
npm install
npm run dev        # http://localhost:5173  — ajouter /?demo pour des données d'exemple
```

**En ligne : https://estelle-bsr.github.io/job-stack-tracker/** — publication automatique sur GitHub Pages à chaque push sur `main`
(mise en place : [documentation technique](docs/TECHNIQUE.md#publier-sur-github-pages)).

## Documentation

| Pour qui | Document |
| --- | --- |
| Utilisatrices et utilisateurs | [Guide d'utilisation](docs/GUIDE.md) |
| Développeuses et développeurs | [Documentation technique](docs/TECHNIQUE.md) |
| Extension Chrome | [extension/README.md](extension/README.md) |
| Données personnelles | [Confidentialité](docs/CONFIDENTIALITE.md) |
| Limites de responsabilité | [Avertissements](docs/AVERTISSEMENTS.md) |
| Mentions légales | [Mentions légales](docs/MENTIONS-LEGALES.md) (aussi sur le site, pied de page) |

## Fonctionnalités

- **Suivi des candidatures** : Kanban (À envoyer → Envoyée → Relance → Entretien → Offre / Refusé), liste triable,
  recherche, filtres par statut et par contrat, historique des statuts.
- **Relances** : badge « Pas de réponse depuis X jours » (seuil réglable) et bouton « J'ai relancé ».
- **Détails de l'offre** (adresse, salaire, durée, début, télétravail, avantages) recopiés de l'annonce, jamais devinés.
- **Carte** des offres et temps de trajet en voiture et à pied depuis son adresse (services publics de l'IGN).
- **Comparateur** de 2 à 4 offres côte à côte.
- **Statistiques** : taux de réponse et d'entretien, délai moyen de réponse, envois par semaine, meilleures sources.
- **Assistant IA** : lettre de motivation et CV d'une page adaptés à l'annonce, exportables en PDF ;
  avec son IA habituelle (copier-coller) ou une clé gratuite (Groq, Gemini, Mistral, Cerebras, OpenRouter).
- **Sauvegarde** : export JSON / CSV, rappel de sauvegarde, sauvegarde automatique dans un fichier (Chrome, Edge).
- **Extension Chrome** : enregistre l'offre de l'onglet courant (LinkedIn, Welcome to the Jungle, Indeed, France Travail…).
- Thème clair / sombre automatique, adapté au mobile, raccourcis clavier.

## Licence

© 2026 Estelle Boisserie — tous droits réservés, voir [LICENSE](LICENSE).
Composants de tiers : voir [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
