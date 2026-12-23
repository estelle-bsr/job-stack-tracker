# Composants de tiers

Ce projet utilise les composants suivants. Chacun reste la propriété de ses auteurs et est soumis à sa propre licence.
Le texte complet des licences est fourni avec chaque paquet (`app/node_modules/<paquet>/LICENSE`) ou dans ce dépôt.

## Bibliothèques incluses dans l'application

| Composant | Version | Licence | Auteurs |
| --- | --- | --- | --- |
| [React](https://react.dev) et React DOM | 19.3 | MIT | Meta Platforms, Inc. et contributeurs |
| [Leaflet](https://leafletjs.com) | 1.9 | BSD 2-Clause | Volodymyr Agafonkin, CloudMade et contributeurs |
| [PDF.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist`) | 6.5 | Apache 2.0 | Mozilla Foundation et contributeurs |

Les outils de développement (Vite, TypeScript, Vitest, oxlint…) ne sont pas inclus dans l'application publiée.

## Polices

| Police | Licence | Fichier de licence |
| --- | --- | --- |
| [Inter](https://github.com/rsms/inter) — © 2020 The Inter Project Authors | SIL Open Font License 1.1 | `app/src/assets/fonts/OFL-Inter.txt`, `extension/fonts/OFL-Inter.txt` |
| [Outfit](https://github.com/Outfitio/Outfit-Fonts) — © 2021 The Outfit Project Authors | SIL Open Font License 1.1 | `app/src/assets/fonts/OFL-Outfit.txt`, `extension/fonts/OFL-Outfit.txt` |

Les polices sont distribuées sans modification, accompagnées de leur licence, et ne sont pas vendues seules.

## Données et services en ligne

- **Fonds de carte, géocodage et itinéraires** : [Géoplateforme de l'IGN](https://geoservices.ign.fr), données sous
  [Licence Ouverte Etalab 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Attribution affichée sur la carte : « © IGN – Géoplateforme ».
- **Services d'IA facultatifs** (Groq, Google Gemini, Mistral AI, Cerebras, OpenRouter) : utilisés uniquement avec la clé
  personnelle de l'utilisateur, selon les conditions d'utilisation de chaque fournisseur.

## Logo

Le logo (`app/public/logo.svg`, `extension/icons/`) a été dessiné pour ce projet et placé dans le domaine public
([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.fr)). Il n'utilise aucune image ni police de tiers.

## Marques

ChatGPT, Claude, Gemini, Le Chat, Copilot, DeepSeek, Perplexity, LinkedIn, Indeed, Welcome to the Jungle,
France Travail, HelloWork, APEC, Chrome et les autres noms cités sont des marques de leurs propriétaires respectifs.
Ils sont mentionnés uniquement pour indiquer une compatibilité. Ce projet n'est ni affilié à ces sociétés, ni approuvé ou sponsorisé par elles.
