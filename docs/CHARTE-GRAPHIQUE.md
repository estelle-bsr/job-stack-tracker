# Charte graphique

Identité visuelle de **Job & Stack Tracker**, déclinée de la charte **Midnight Raspberry & Gold**, en thème clair (« Luxe ») et sombre (« Cyber ») selon le réglage du système. La seule source de vérité est le bloc `:root` de [`app/src/index.css`](../app/src/index.css) : chaque couleur, rayon ou durée y est défini **une fois**, sous forme de variable CSS (« jeton »). Les règles utilisent ces jetons. L'extension reprend les mêmes valeurs dans [`extension/popup.css`](../extension/popup.css).

## Principes

1. **Clair et rassurant** : une recherche d'emploi est stressante ; l'interface reste aérée, avec une seule couleur d'accent.
2. **La couleur porte un sens** : chaque statut a sa couleur, la même dans le Kanban, la liste, la carte et les statistiques. Elle est toujours accompagnée d'un texte (« Entretien », « Refusé »).
3. **Les alertes se voient** : relances et sauvegarde utilisent l'ambre, jamais l'accent.
4. **Les documents restent sobres** : lettre et CV s'impriment en noir sur blanc, avec seulement des touches framboise et or.

## Couleurs

### Fond et textes

| Jeton         | Clair     | Sombre    | Usage                          |
| ------------- | --------- | --------- | ------------------------------ |
| `--bg`        | `#fafafa` | `#121212` | Fond de la page                |
| `--surface`   | `#ffffff` | `#1a1a1a` | Cartes, panneaux, champs       |
| `--surface-2` | `#f4f1f2` | `#222222` | Colonnes, blocs en creux       |
| `--border`    | `#e8e8e8` | `#2a2a2a` | Liserés                        |
| `--text`      | `#1a1a1a` | `#efefef` | Texte courant                  |
| `--muted`     | `#6b6b6b` | `#9a9a9a` | Libellés, mentions secondaires |

### Marque et états

| Jeton             | Clair                    | Sombre                       | Usage                                             |
| ----------------- | ------------------------ | ---------------------------- | ------------------------------------------------- |
| `--accent`        | `#d1345b` (framboise)    | `#e8648a` (framboise claire) | Liens, focus, chiffres clés                       |
| `--accent-strong` | `#d1345b` (framboise)    | `#862b59` (prune)            | Boutons principaux, filtre actif                  |
| `--accent-soft`   | `#fbe6ec`                | `#3a1a2a`                    | Fond des étiquettes et des messages d'information |
| `--gold-line`     | `#f3e5ab` (or champagne) | `#5a5030`                    | Liseré sous la barre du haut et les titres        |
| `--on-accent`     | `#fafafa`                | `#fafafa`                    | Texte sur fond framboise ou prune                 |
| `--warn`          | `#b45309` (ambre)        | `#f5a524`                    | Relances, rappels                                 |
| `--danger`        | `#c81e1e`                | `#f87171`                    | Erreurs, suppression                              |
| `--success`       | `#059669`                | `#34d399`                    | Validation, meilleure valeur du comparateur       |

La framboise pure (`#d1345b`) n'atteint pas 4,5:1 sur le fond sombre : en thème sombre, les textes utilisent la framboise claire et les boutons la prune. Sur un fond framboise ou prune, le texte est toujours blanc.

### Couleurs des statuts

Définies dans [`app/src/lib/types.ts`](../app/src/lib/types.ts) et transmises au CSS par la variable `--status-color` :

| Statut    | Couleur            |
| --------- | ------------------ |
| À envoyer | `#94a3b8` (gris)   |
| Envoyée   | `#3b82f6` (bleu)   |
| Relance   | `#f59e0b` (ambre)  |
| Entretien | `#8b5cf6` (violet) |
| Offre     | `#10b981` (vert)   |
| Refusé    | `#ef4444` (rouge)  |

### Documents imprimés

Lettre et CV utilisent des jetons « papier » (`--paper`, `--paper-text`, `--paper-heading`, `--paper-muted`) : toujours noir sur blanc, quel que soit le thème. Les titres de section du CV sont en framboise, soulignés d'or champagne ; le poste visé est en prune.

## Typographie

- **Polices** : **Outfit** (`--font-title`) pour les titres et les chiffres clés ; **Inter** (`--font-body`) pour le texte courant. Toutes deux sont en version variable et **hébergées avec l'application** : aucune requête vers un service de polices externe. Licence SIL Open Font License 1.1.
- **Taille de base** : 15 px, interligne 1,5 ; 13 px dans l'extension.
- **Graisses** : normale (400) pour le texte, semi-grasse (600) pour les titres de section, grasse (700) pour les titres et les chiffres clés.
- **Lettre** : police à empattements (Georgia) dans l'aperçu et à l'impression, pour un rendu de courrier.

## Formes, mouvements

| Famille  | Jetons                                                                                |
| -------- | ------------------------------------------------------------------------------------- |
| Arrondis | `--radius-small` (8 px), `--radius` (12 px, cartes), `--radius-pill` (50 px, boutons) |
| Ombres   | `--shadow` (cartes), `--shadow-raised` (fenêtres, notifications)                      |
| Durées   | `--fade-duration` (0,4 s) pour l'apparition des pages et des cartes                   |

Les animations restent discrètes (fondu à l'apparition) et sont **désactivées** quand le système demande moins de mouvement.

## Logo

Dessin original du projet, placé dans le domaine public (CC0) : trois barres montantes, comme les colonnes d'un Kanban qui progressent, et un éclat or champagne, sur une tuile au dégradé prune → framboise. Il reste lisible jusqu'à 16 px.

| Fichier                                                                 | Usage                                                                                        |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [`app/public/logo.svg`](../app/public/logo.svg)                         | Original, icône de l'onglet et logo de la barre du haut ; `logo.png` en est tiré             |
| [`app/public/logo.png`](../app/public/logo.png)                         | Logo en 512 × 512, fond transparent autour de la tuile                                       |
| [`app/public/apple-touch-icon.png`](../app/public/apple-touch-icon.png) | Icône d'écran d'accueil iOS (180 × 180)                                                      |
| [`app/public/social-preview.png`](../app/public/social-preview.png)     | Aperçu des liens (1280 × 640) : site en ligne, et dépôt GitHub (à choisir dans ses réglages) |
| [`extension/icons`](../extension/icons)                                 | Icônes de l'extension Chrome                                                                 |

## Accessibilité

- Contrastes vérifiés en thème clair et en thème sombre.
- Contour framboise visible autour du champ actif.
- Une couleur n'est jamais la seule porteuse de l'information.
- Les icônes décoratives ont un texte alternatif vide ; les boutons à icône ont un libellé.

## Règles pour les développeurs

1. Aucune couleur, rayon ou durée en dur hors du bloc `:root` d'`index.css`, sauf les couleurs des statuts (données) et le logo, qui doit rester autonome.
2. Feuilles organisées en sections commentées (`/* ========== Section ========== */`).
3. Seules des **valeurs issues des données** passent du TypeScript au CSS, par variables : `--status-color`, `--bar-size`, `--bar-color`, `--fit-scale`.
4. Toute nouvelle règle fonctionne en thème clair et sombre, et sur téléphone.
