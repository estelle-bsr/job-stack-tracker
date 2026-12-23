# Confidentialité et données personnelles

*Dernière mise à jour : 23 décembre 2026*

Job & Stack Tracker est une application **sans compte et sans serveur** : l'auteur ne reçoit, ne stocke et ne voit
aucune de tes données. Ce document explique où elles vont, pour que tu gardes la main dessus.

## Ce qui reste sur ton appareil

Tout est enregistré **dans ton navigateur** (`localStorage` et IndexedDB), sur ton ordinateur :

- tes candidatures (entreprise, poste, notes, annonce, lettre, CV adapté, historique) ;
- ton profil pour l'assistant IA (CV, lettre modèle) ;
- tes réglages, dont ton adresse de départ pour la carte et, si tu en utilises une, ta **clé d'API** ;
- le fichier de sauvegarde automatique, si tu en choisis un (seulement l'autorisation d'y écrire).

Ces données sont propres à chaque navigateur et à chaque adresse du site. Elles disparaissent si tu effaces les données
du site : pense aux sauvegardes (bouton « 💾 Sauvegarde »).

## Ce qui est envoyé à des services extérieurs, et seulement quand tu l'utilises

| Fonction | Données envoyées | Destinataire |
| --- | --- | --- |
| Carte et temps de trajet | adresses ou villes des offres, ton adresse de départ | Géoplateforme de l'IGN (service public français) |
| Assistant IA avec une clé | CV, lettre modèle, texte de l'annonce, nom de l'entreprise et du poste | le fournisseur que tu as choisi (Groq, Google, Mistral AI, Cerebras ou OpenRouter) |
| Assistant IA en copier-coller | la demande que tu colles toi-même | l'IA que tu ouvres (ChatGPT, Claude, Gemini…) |

Chaque fournisseur d'IA traite ces données selon **ses propres conditions** : certaines offres gratuites peuvent
utiliser les données envoyées pour améliorer leurs modèles. Lis leurs conditions avant d'envoyer un CV, et retire
les informations que tu ne veux pas partager (adresse, téléphone…).

Aucun outil de mesure d'audience, aucun cookie, aucun traceur n'est utilisé.

## Hébergement

Le site est hébergé par GitHub Pages (GitHub, Inc., États-Unis). Comme tout hébergeur, GitHub enregistre l'adresse IP
des visiteurs dans ses journaux techniques, pour la sécurité du service, selon sa
[déclaration de confidentialité](https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement).
L'éditeur du site n'a pas accès à ces journaux.

## Extension Chrome

L'extension ne lit la page **que lorsque tu cliques sur son icône**, sur l'onglet affiché. Elle transmet l'offre au
tracker par l'adresse de la page qu'elle ouvre et n'envoie rien ailleurs. Elle mémorise seulement ses réglages
(adresse du tracker, statut par défaut) dans le stockage synchronisé de Chrome.

## Tes droits

Comme rien n'est collecté par l'auteur, il n'existe pas de fichier te concernant à consulter ou à supprimer :
tu peux tout exporter (JSON, CSV) ou tout effacer toi-même depuis ton navigateur.
Pour les données envoyées à un fournisseur d'IA ou à l'IGN, adresse-toi à eux (RGPD, articles 15 à 22).

Contact : par message sur [LinkedIn](https://www.linkedin.com/in/estelle-boisserie)
