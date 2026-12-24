# Crédits et sources

© 2026 Estelle BOISSERIE. Le code de ce dépôt est distribué sous la licence [PolyForm Noncommercial 1.0.0](LICENSE) : usage personnel, pédagogique et de recherche autorisé, **tout usage commercial interdit sans accord écrit**. Toute copie doit conserver la mention de copyright et la licence.

Les bibliothèques, polices et données ci-dessous restent la propriété de leurs auteurs, sous leurs propres licences. Cette liste est aussi consultable dans l'application (lien « Informations légales » en bas de page). Le texte complet des licences des bibliothèques est fourni avec chaque paquet (`app/node_modules/<paquet>/LICENSE`) et celui des polices dans `app/src/assets/fonts/`. Le cadre juridique complet est décrit dans [docs/LEGAL.md](docs/LEGAL.md).

## Sources de données

| Source                                            | Utilisation                                                   | Conditions                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [IGN – Géoplateforme](https://geoservices.ign.fr) | Fond de carte « Plan IGN », recherche d'adresses, itinéraires | Licence Ouverte Etalab 2.0 ; attribution « © IGN – Géoplateforme » sur la carte |
| [Groq](https://groq.com)                          | Assistant IA (facultatif, clé personnelle)                    | Conditions d'utilisation du fournisseur                                         |
| [Google Gemini](https://ai.google.dev)            | Assistant IA (facultatif, clé personnelle)                    | Conditions d'utilisation du fournisseur                                         |
| [Mistral AI](https://mistral.ai)                  | Assistant IA (facultatif, clé personnelle)                    | Conditions d'utilisation du fournisseur                                         |
| [Cerebras](https://www.cerebras.ai)               | Assistant IA (facultatif, clé personnelle)                    | Conditions d'utilisation du fournisseur                                         |
| [OpenRouter](https://openrouter.ai)               | Assistant IA (facultatif, clé personnelle)                    | Conditions d'utilisation du fournisseur                                         |

Le mode copier-coller ouvre simplement le site d'IA choisi par la personne (ChatGPT, Claude, Gemini, Le Chat, Copilot, DeepSeek, Perplexity) : aucune donnée ne lui est envoyée par l'application.

## Bibliothèques

| Bibliothèque                                                                        | Licence      | Utilisation                              |
| ----------------------------------------------------------------------------------- | ------------ | ---------------------------------------- |
| [React](https://react.dev), react-dom                                               | MIT          | Interface                                |
| [Leaflet](https://leafletjs.com)                                                    | BSD-2-Clause | Carte des offres                         |
| [PDF.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist`)                          | Apache-2.0   | Lecture du CV en PDF, dans le navigateur |
| [Vite](https://vite.dev), @vitejs/plugin-react                                      | MIT          | Développement et build                   |
| [TypeScript](https://www.typescriptlang.org)                                        | Apache-2.0   | Typage                                   |
| [Vitest](https://vitest.dev)                                                        | MIT          | Tests                                    |
| [oxlint](https://oxc.rs), [Prettier](https://prettier.io), [knip](https://knip.dev) | MIT          | Qualité du code                          |

Seules React, Leaflet et PDF.js sont incluses dans le site publié ; les autres servent uniquement au développement.

## Polices et images

| Élément                                                                                | Licence                   | Utilisation            |
| -------------------------------------------------------------------------------------- | ------------------------- | ---------------------- |
| [Inter](https://github.com/rsms/inter) — © 2020 The Inter Project Authors              | SIL Open Font License 1.1 | Texte courant          |
| [Outfit](https://github.com/Outfitio/Outfit-Fonts) — © 2021 The Outfit Project Authors | SIL Open Font License 1.1 | Titres                 |
| Logo (`app/public/logo.svg`, `app/public/logo.png`, `extension/icons/`)                | CC0 1.0 (domaine public)  | Dessiné pour ce projet |

## Marques

ChatGPT, Claude, Gemini, Le Chat, Copilot, DeepSeek, Perplexity, LinkedIn, Indeed, Welcome to the Jungle, France Travail, HelloWork, APEC, Chrome et les autres noms cités sont des marques de leurs propriétaires. Ils sont mentionnés uniquement pour indiquer une compatibilité ; ce projet n'est affilié à aucune de ces sociétés. Les entreprises et personnes de la démonstration sont fictives.
