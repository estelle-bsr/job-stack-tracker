# Contribuer

Règles que chaque modification doit respecter. La plupart sont vérifiées automatiquement par `npm run check` (dans `app/`).

## Avant de commencer

- Lire [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) et [docs/CHARTE-GRAPHIQUE.md](docs/CHARTE-GRAPHIQUE.md).
- Le projet est sous licence [PolyForm Noncommercial 1.0.0](LICENSE) : les contributions sont acceptées aux mêmes conditions.

## Langue

Le texte affiché s'adresse toujours à la personne en la **vouvoyant**, y compris dans l'extension et dans la demande envoyée à l'IA.

| Quoi                                                                       | Langue   |
| -------------------------------------------------------------------------- | -------- |
| Documentation (README, `docs/`, ce fichier, modèle de pull request)        | Français |
| Texte affiché à l'écran                                                    | Français |
| Code : noms de variables et de fonctions, commentaires, messages de commit | Anglais  |

## Code

| Règle                                                                                                      | Vérifiée par                |
| ---------------------------------------------------------------------------------------------------------- | --------------------------- |
| Chaque fonction nommée est précédée d'un bloc JSDoc : ce qu'elle fait, `@param`, `@returns`                | `npm run lint:docs`, oxlint |
| Aucune fonction de plus de 40 lignes (lignes vides et commentaires exclus ; fichiers de tests exceptés)    | oxlint                      |
| Noms entiers et explicites : pas d'abréviation ni de variable à une lettre                                 | relecture                   |
| Aucun nombre magique : toute valeur qui a un sens est une constante nommée                                 | relecture                   |
| Aucun code mort : ni fichier, ni export, ni dépendance, ni variable inutilisés                             | knip, oxlint, TypeScript    |
| Pas de commentaires superflus : expliquer le _pourquoi_, pas ce que le code dit déjà                       | relecture                   |
| Les règles métier vivent dans `app/src/lib/`, en fonctions pures, avec des tests unitaires                 | relecture, Vitest           |
| Aucun HTML injecté : texte affiché par React ou construit avec des éléments DOM, liens `http(s)` seulement | relecture, tests            |

## Styles

| Règle                                                                                                        | Vérifiée par |
| ------------------------------------------------------------------------------------------------------------ | ------------ |
| Un langage par fichier : pas de CSS dans les fichiers TypeScript ni dans le HTML                             | relecture    |
| Seules les valeurs issues des données passent du code au CSS, par variables (`--status-color`, `--bar-size`) | relecture    |
| Feuilles organisées en sections séparées par des commentaires                                                | relecture    |
| Couleurs, rayons et durées définis une fois dans `:root` (`app/src/index.css`), voir la charte graphique     | relecture    |
| Chaque page fonctionne sur téléphone et sur grand écran, en thème clair et sombre                            | relecture    |

## Juridique et vie privée

- Rien ne quitte le navigateur sans action de la personne : seuls l'IGN (carte) et le fournisseur d'IA qu'elle a choisi reçoivent des données.
- Chaque nouvelle bibliothèque doit être ajoutée à `CREDITS.md` et à la page « Informations légales » (`app/public/legal/index.html`), avec une licence compatible.
- Chaque nouveau service en ligne doit être ajouté à la politique de sécurité (`app/vite.config.ts`), à `CREDITS.md` et à la section données personnelles de [docs/LEGAL.md](docs/LEGAL.md).
- Les exemples de démonstration utilisent uniquement des entreprises et des personnes fictives.

## Vérifications

Le même `npm run check` tourne sur GitHub à chaque push et à chaque pull request (`.github/workflows/ci.yml`) ; quand `main` passe, le tracker est publié sur GitHub Pages.

```bash
cd app
npm run check        # tout ce qui suit, dans l'ordre
npm run format       # Prettier (corrige)
npm run lint         # oxlint
npm run lint:docs    # présence de la JSDoc
npm run lint:unused  # knip (code mort)
npm test             # Vitest
npm run build        # typage + build de production
```
