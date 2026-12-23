# Guide d'utilisation

Job & Stack Tracker t'aide à suivre toutes tes candidatures au même endroit, à savoir quand relancer,
et à préparer une lettre et un CV adaptés à chaque offre.

## 1. Ouvrir l'application

- **En ligne** : ouvre l'adresse du site (`https://<compte>.github.io/<dépôt>/`). Rien à installer.
- **Sur ton ordinateur** : demande à la personne qui l'a installée, ou suis le *Démarrage rapide* du [README](../README.md),
  puis ouvre http://localhost:5173 dans ton navigateur.

Pour découvrir l'outil avec des exemples, ajoute `/?demo` à la fin de l'adresse (seulement si ton tracker est vide).

## 2. Ajouter une candidature

- Bouton **« + Nouvelle »** (ou touche `N`) : remplis l'entreprise et le poste, le reste est facultatif.
- Colle le texte de l'annonce dans le champ prévu, puis **« Compléter depuis l'annonce »** : l'application retrouve
  l'adresse, le salaire, la durée, la date de début, le télétravail et les avantages s'ils y sont écrits.
- Avec l'**extension Chrome**, un clic sur une offre en ligne suffit (voir [extension/README.md](../extension/README.md)).

## 3. Suivre l'avancement

- **Kanban** : fais glisser une carte d'une colonne à l'autre quand ta candidature avance.
- **Liste** : toutes les candidatures dans un tableau, triable par colonne.
- **Relances** : une carte devient orange quand tu n'as pas eu de réponse depuis le nombre de jours choisi
  (« Relance après … j »). Après avoir relancé, clique sur **« J'ai relancé »**.
- **Recherche** (touche `/`) et **filtres** en haut de page.

## 4. Comparer et situer les offres

- **🗺️ Carte** : saisis ton adresse de départ ; chaque offre est placée et le temps de trajet s'affiche.
  Une offre placée « ville seulement » est approximative : ajoute son adresse dans la fiche.
- **⚖️ Comparer** : coche 2 à 4 offres pour voir contrat, salaire, trajet, télétravail et avantages côte à côte.
- **Statistiques** : ton taux de réponse, le délai moyen et les sites qui marchent le mieux pour toi.

## 5. Préparer une lettre et un CV avec l'IA

Onglet **« ✨ Assistant IA »** :

1. Importe ton CV (PDF ou texte) et, si tu en as une, ta lettre habituelle.
2. Choisis l'offre et ce que tu veux : lettre, CV adapté, ou les deux.
3. Choisis comment utiliser l'IA :
   - **Ton IA habituelle** (ChatGPT, Claude, Gemini…) : l'application prépare la demande, l'ouvre dans ton IA,
     puis tu colles la réponse dans l'application ;
   - **Une clé gratuite** : l'interface t'explique comment en créer une en deux minutes ; ensuite tout est automatique.
4. Relis, corrige, puis **PDF / Imprimer** ou **Enregistrer dans la fiche**. Le CV tient toujours sur une page.

⚠️ Relis toujours le résultat : l'IA peut se tromper. Vérifie la liste « À vérifier » sous le document.
Ton CV est envoyé au service d'IA choisi : voir [Confidentialité](CONFIDENTIALITE.md).

## 6. Ne pas perdre ses données

Tes données sont enregistrées **dans ce navigateur, sur cet ordinateur**. Elles sont effacées si tu supprimes les
« données de site » ou « cookies », et elles ne suivent pas sur un autre navigateur ou un autre ordinateur.

Bouton **« 💾 Sauvegarde »** :

- **Télécharger** : un fichier `.json` à garder en lieu sûr (un rappel apparaît quand il est temps) ;
- **Sauvegarde automatique** (Chrome et Edge) : choisis un fichier, idéalement dans un dossier Google Drive,
  OneDrive ou Dropbox ; il est mis à jour à chaque modification ;
- **Restaurer** : bouton **« Importer »**, puis choisis ton fichier de sauvegarde.

**Export CSV** ouvre tes candidatures dans Excel ou LibreOffice.

## Questions fréquentes

**Mes candidatures ont disparu.** Vérifie que tu es sur la même adresse et le même navigateur qu'avant
(`localhost:5173` et le site en ligne ont chacun leurs propres données), puis importe ta dernière sauvegarde.

**La carte ne trouve pas une offre.** Ajoute l'adresse complète (numéro, rue, code postal, ville) dans la fiche.

**« Copier et ouvrir… » n'a pas rempli la demande dans mon IA.** La demande est aussi copiée : colle-la (`Ctrl+V`) dans la conversation.
