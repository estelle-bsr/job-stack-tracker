# Guide d'utilisation

Ce guide s'adresse à la personne qui suit ses candidatures. Aucune connaissance technique n'est nécessaire : tout se fait dans le navigateur, sans compte ni installation.

## 1. Ouvrir le tracker

Ouvrez **[estelle-bsr.github.io/job-stack-tracker](https://estelle-bsr.github.io/job-stack-tracker/)**. Pour découvrir l'outil avec des exemples, ajoutez `?demo` à la fin de l'adresse : des candidatures fictives se chargent si le tracker est vide. Un bandeau rappelle qu'il s'agit d'exemples : **« Effacer les exemples et commencer »** les supprime d'un coup, sans toucher à vos propres candidatures.

> 💾 Vos candidatures sont enregistrées **dans ce navigateur, sur cet ordinateur**. Elles ne vous suivent pas sur un autre appareil et disparaissent si vous effacez les données du site. Lisez la partie [6. Ne pas perdre ses données](#6-ne-pas-perdre-ses-données).

![Kanban](screenshots/kanban.png)

## 2. Ajouter une candidature

- Cliquez sur **« + Nouvelle »** (ou appuyez sur `N`) : seuls l'entreprise et le poste sont obligatoires.
- Collez le texte de l'annonce dans **Description de l'offre**, puis cliquez sur **« Compléter depuis l'annonce »** : l'adresse, le salaire, la durée, la date de début, le télétravail et les avantages sont recopiés s'ils y sont écrits. Rien n'est deviné.
- Avec l'**extension Chrome**, un clic sur une offre en ligne suffit : voir [extension/README.md](../extension/README.md).

![Fiche d'une candidature](screenshots/formulaire.png)

## 3. Suivre l'avancement

- **Kanban** : faites glisser une carte d'une colonne à l'autre quand la candidature avance. Le passage à « Envoyée » note la date d'envoi.
- **Liste** : toutes les candidatures dans un tableau, triable en cliquant sur un titre de colonne.
- **Relances** : une carte est signalée en ambre quand vous n'avez pas eu de réponse depuis le nombre de jours choisi (« Relance après … j »). Après avoir relancé, cliquez sur **« J'ai relancé »**.
- **Recherche** (touche `/`) et **filtres** par statut ou par contrat, en haut de page.

![Liste](screenshots/liste.png)

## 4. Comparer et situer les offres

- **Carte** : saisissez votre adresse de départ ; chaque offre est placée et le temps de trajet en voiture et à pied s'affiche. Une offre entourée d'un cercle pointillé n'est placée qu'à la ville : ajoutez son adresse dans la fiche.
- **Comparer** : cochez 2 à 4 offres pour voir contrat, durée, salaire, télétravail, trajet et avantages côte à côte. La meilleure valeur est mise en vert.
- **Statistiques** : votre taux de réponse, le délai moyen de réponse et les sites qui fonctionnent le mieux pour vous.

| Carte                           | Comparer                              | Statistiques                                  |
| ------------------------------- | ------------------------------------- | --------------------------------------------- |
| ![Carte](screenshots/carte.png) | ![Comparer](screenshots/comparer.png) | ![Statistiques](screenshots/statistiques.png) |

## 5. Préparer une lettre et un CV avec l'IA

Onglet **« Assistant IA »** :

1. **Mon profil** : importez votre CV (PDF ou texte) et, si vous en avez une, votre lettre habituelle. Ils restent dans votre navigateur.
2. **L'offre** : choisissez la candidature. L'annonce enregistrée dans la fiche est reprise.
3. **Je veux générer** : la lettre, le CV adapté, ou les deux.
4. **Comment utiliser l'IA** :
   - **avec votre IA habituelle** (ChatGPT, Claude, Gemini, Le Chat…) : cliquez sur **« Copier et ouvrir »**, envoyez la demande dans votre IA, puis collez sa réponse dans le tracker ;
   - **avec une clé gratuite** (Groq, Gemini, Mistral, Cerebras, OpenRouter) : le tracker explique comment créer la clé en quelques minutes, puis tout est automatique.
5. Relisez, corrigez si besoin, puis **« PDF / Imprimer »** (choisissez « Enregistrer en PDF ») ou **« Enregistrer dans la fiche »**. Le CV tient toujours sur une page.

| Lettre                                      | CV adapté                           |
| ------------------------------------------- | ----------------------------------- |
| ![Lettre](screenshots/assistant-lettre.png) | ![CV](screenshots/assistant-cv.png) |

> ⚠️ Relisez toujours le résultat : l'IA peut se tromper. Vérifiez la liste « À vérifier » sous le document. Avec une clé, votre CV est envoyé au fournisseur choisi : voir [LEGAL.md](LEGAL.md#données-personnelles-rgpd).

## 6. Ne pas perdre ses données

Bouton **« Sauvegarde »** :

- **Télécharger** : un fichier `.json` à garder en lieu sûr (Drive, clé USB…). Un rappel apparaît quand il est temps d'en refaire un.
- **Sauvegarde automatique** (Chrome et Edge) : choisissez un fichier une fois, idéalement dans un dossier Google Drive, OneDrive ou Dropbox ; il est mis à jour à chaque modification.
- **Restaurer** : bouton **« Importer »**, puis choisissez votre fichier de sauvegarde.

**Export CSV** ouvre vos candidatures dans Excel ou LibreOffice.

![Sauvegarde](screenshots/sauvegarde.png)

## 7. Sur téléphone et en thème sombre

Le tracker s'adapte à l'écran du téléphone et suit le thème clair ou sombre choisi dans votre système.

| Téléphone                            | Thème sombre                            |
| ------------------------------------ | --------------------------------------- |
| ![Téléphone](screenshots/mobile.png) | ![Thème sombre](screenshots/sombre.png) |

## Questions fréquentes

**Mes candidatures ont disparu.** Vérifiez que vous êtes sur la même adresse et le même navigateur qu'avant (la version en ligne et `localhost` ont chacune leurs propres données), puis importez votre dernière sauvegarde.

**La carte ne trouve pas une offre.** Ajoutez l'adresse complète (numéro, rue, code postal, ville) dans la fiche.

**« Copier et ouvrir » n'a pas rempli la demande dans mon IA.** La demande est aussi copiée : collez-la (`Ctrl+V`) dans la conversation.

**L'IA indique un quota dépassé.** Les offres gratuites ont des limites par minute ou par jour : patientez, ou changez de fournisseur.
