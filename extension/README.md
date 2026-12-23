# Extension Chrome — Enregistrer une offre en un clic

Sur une page d'offre (LinkedIn, Welcome to the Jungle, Indeed, France Travail, HelloWork, APEC, site carrière…),
l'extension retrouve **entreprise, poste, lieu, adresse, contrat, source, lien, salaire, avantages, date de début
et texte complet de l'annonce**, te laisse corriger, puis ajoute la fiche dans le tracker.

## Installation (mode développeur)

1. Utilise la version en ligne du tracker, ou lance-le en local (`cd app && npm run dev`, puis http://localhost:5173/).
2. Dans Chrome, ouvre `chrome://extensions`.
3. Active **Mode développeur** (en haut à droite).
4. **Charger l'extension non empaquetée** → sélectionne le dossier `extension/`.
5. Épingle l'extension : icône puzzle 🧩, puis punaise.

Après une modification du code : bouton ↻ sur la carte de l'extension dans `chrome://extensions`.

## Utilisation

1. Ouvre une offre d'emploi.
2. Clique sur l'icône de l'extension (ou `Alt+Maj+J`).
3. Vérifie les champs pré-remplis et choisis le statut (« À envoyer » ou « Envoyée »).
4. **Ajouter au tracker** : un onglet du tracker s'ouvre avec la fiche ajoutée.

- « Vérifier dans le tracker avant d'enregistrer » ouvre le formulaire pré-rempli au lieu d'enregistrer directement.
- Si l'offre existe déjà (même lien, ou même entreprise et même poste), le tracker ouvre la fiche existante
  et la complète au lieu de créer un doublon.
- **Réglages** : adresse du tracker, par défaut la version en ligne `https://estelle-bsr.github.io/job-stack-tracker/`. Pour la version locale, mets `http://localhost:5173/`. L'adresse doit commencer par `http://` ou `https://`.
  Chaque adresse a ses propres données : `localhost:5173` et le site en ligne ne partagent pas les candidatures.

## Fonctionnement

| Fichier | Rôle |
| --- | --- |
| `manifest.json` | Manifest V3, permissions minimales : `activeTab`, `scripting`, `storage` |
| `extract.js` | injecté dans la page **uniquement au clic** : JSON-LD `JobPosting`, puis microdonnées schema.org, sélecteurs LinkedIn / Indeed, et enfin Open Graph / `<h1>` / titre |
| `popup.html`, `popup.css`, `popup.js` | formulaire de vérification ; ouvre `tracker/?add=1&save=1&company=…` |
| `icons/`, `fonts/` | logo (CC0) et polices Inter / Outfit (OFL) |

L'extension ne lit aucune page en arrière-plan et n'envoie rien à un serveur : les données passent au tracker par l'URL.

## Bon usage

L'extension copie, à ta demande, l'offre que tu consultes, pour ton usage personnel. Certains sites interdisent
l'extraction automatisée dans leurs conditions d'utilisation : ne l'utilise pas pour collecter des offres en masse.

## Dépannage

- **« Cette page ne peut pas être lue »** : pages internes de Chrome, Chrome Web Store, PDF → saisie manuelle.
- **Champs vides sur LinkedIn** : LinkedIn change souvent sa page. Ouvre l'offre en pleine page
  (`linkedin.com/jobs/view/…`) plutôt que dans la liste, ou complète à la main. Les sélecteurs sont dans `extract.js`.
- **Le tracker ne s'ouvre pas / page blanche** : vérifie que le tracker tourne et que l'adresse dans Réglages est la bonne.
- **Déboguer le popup** : clic droit sur l'icône → *Inspecter le pop-up*.
