# Extension Chrome — Enregistrer une offre en un clic

Sur une page d'offre (LinkedIn, Welcome to the Jungle, Indeed, France Travail, HelloWork, APEC, site carrière…), l'extension retrouve **l'entreprise, le poste, le lieu, l'adresse, le contrat, la source, le lien, le salaire, les avantages, la date de début et le texte complet de l'annonce**, vous laisse corriger, puis ajoute la fiche dans le tracker.

![Extension](../docs/screenshots/extension.png)

## Installation (mode développeur)

1. Dans Chrome, ouvrez `chrome://extensions`.
2. Activez le **Mode développeur** (en haut à droite).
3. Cliquez sur **Charger l'extension non empaquetée** et sélectionnez le dossier `extension/`.
4. Épinglez l'extension : icône puzzle 🧩, puis punaise.

Après une modification du code : bouton ↻ sur la carte de l'extension dans `chrome://extensions`.

## Utilisation

1. Ouvrez une offre d'emploi.
2. Cliquez sur l'icône de l'extension (ou `Alt+Maj+J`).
3. Vérifiez les champs pré-remplis et choisissez le statut (« À envoyer » ou « Envoyée »).
4. **Ajouter au tracker** : un onglet du tracker s'ouvre avec la fiche ajoutée.

- **Vérifier dans le tracker avant d'enregistrer** : ouvre le formulaire pré-rempli au lieu d'enregistrer directement.
- **Doublons** : si l'offre existe déjà (même lien, ou même entreprise et même poste), le tracker ouvre la fiche existante et la complète au lieu d'en créer une deuxième.
- **Réglages** : adresse du tracker, par défaut la version en ligne `https://estelle-bsr.github.io/job-stack-tracker/`. Pour la version locale, indiquez `http://localhost:5173/`. Chaque adresse a ses propres données.

## Fonctionnement

| Fichier                               | Rôle                                                                                                                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `manifest.json`                       | Manifest V3, permissions minimales : `activeTab`, `scripting`, `storage`                                                                                               |
| `extract.js`                          | Injecté dans la page **uniquement au clic** : données structurées `JobPosting`, puis microdonnées schema.org, sélecteurs LinkedIn et Indeed, et enfin titre de la page |
| `popup.html`, `popup.css`, `popup.js` | Formulaire de vérification ; ouvre `tracker/?add=1&save=1&company=…`                                                                                                   |
| `icons/`, `fonts/`                    | Logo (CC0) et polices Inter et Outfit (OFL)                                                                                                                            |

L'extension ne lit aucune page en arrière-plan et n'envoie rien à un serveur : les données passent au tracker par l'adresse de la page qu'elle ouvre.

## Bon usage

L'extension copie, à votre demande, l'offre que vous consultez, pour un usage personnel. Certains sites interdisent l'extraction automatisée dans leurs conditions d'utilisation : ne l'utilisez pas pour collecter des offres en masse. Voir [docs/LEGAL.md](../docs/LEGAL.md#extension-et-sites-demploi).

## Dépannage

- **« Cette page ne peut pas être lue »** : pages internes de Chrome, Chrome Web Store, fichiers PDF → saisie manuelle.
- **Champs vides sur LinkedIn** : LinkedIn modifie souvent ses pages. Ouvrez l'offre en pleine page (`linkedin.com/jobs/view/…`) plutôt que dans la liste, ou complétez à la main. Les sélecteurs sont dans `extract.js`.
- **Le tracker ne s'ouvre pas** : vérifiez l'adresse dans **Réglages**.
- **Déboguer le popup** : clic droit sur l'icône → **Inspecter le pop-up**.
