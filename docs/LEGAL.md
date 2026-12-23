# Cadre juridique

> Ce document présente les précautions prises dans ce projet. Il a été rédigé avec soin mais **ne constitue pas un avis juridique**. Pour un usage professionnel, faites-le valider par un ou une juriste.

## Mentions légales

Conformément à la loi pour la confiance dans l'économie numérique (LCEN, art. 6-III) :

- **Éditeur** : Estelle BOISSERIE, projet personnel non commercial.
- **Contact** : [LinkedIn](https://www.linkedin.com/in/estelle-boisserie).
- **Hébergement** ([estelle-bsr.github.io/job-stack-tracker](https://estelle-bsr.github.io/job-stack-tracker/)) : GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.

Ces informations sont aussi affichées dans l'application (lien « Informations légales » en bas de page).

## Licence du code

© 2026 Estelle BOISSERIE. Le code est distribué sous [PolyForm Noncommercial 1.0.0](../LICENSE), une licence rédigée par des juristes spécialisés en logiciel :

- **autorisé** : utiliser, télécharger, étudier, modifier et partager le code pour un usage personnel, pédagogique, de recherche ou au sein d'organismes non commerciaux (associations, établissements d'enseignement…) ;
- **interdit** : tout usage commercial sans accord écrit d'Estelle BOISSERIE, notamment la vente, l'intégration dans un produit ou un service payant, ou l'utilisation au sein d'une entreprise ;
- **obligatoire** : toute copie conserve la mention « Required Notice: Copyright (c) 2026 Estelle BOISSERIE » et le texte de la licence ;
- **sans garantie** : le logiciel est fourni « en l'état ».

Le dépôt étant public, la licence n'empêche pas matériellement la copie. Elle fixe les conditions d'utilisation et fonde une réclamation en cas de non-respect.

## Données personnelles (RGPD)

**Aucune donnée personnelle n'est collectée ni conservée par l'éditeur.**

| Question                             | Réponse                                                                                                                                                                                                                            |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compte, inscription                  | Aucun                                                                                                                                                                                                                              |
| Cookies, traceurs, mesure d'audience | Aucun ; aucun bandeau de consentement n'est donc nécessaire                                                                                                                                                                        |
| Stockage dans le navigateur          | Candidatures, CV, lettre modèle, réglages, adresse de départ et éventuelles clés d'API, dans le `localStorage` du navigateur de la personne, **sur son appareil uniquement**. Elle peut tout exporter ou tout effacer              |
| Carte et trajets                     | Adresses des offres et adresse de départ, envoyées à la Géoplateforme de l'IGN (service public) quand la personne ouvre la carte ou le comparateur                                                                                 |
| Assistant IA avec une clé            | CV, lettre modèle et annonce, envoyés **au seul fournisseur choisi** (Groq, Google, Mistral AI, Cerebras ou OpenRouter), selon ses propres conditions ; certaines offres gratuites peuvent utiliser ces données pour leurs modèles |
| Assistant IA en copier-coller        | L'application n'envoie rien : la personne colle elle-même la demande dans l'IA de son choix                                                                                                                                        |
| Extension Chrome                     | Lit la page affichée **uniquement au clic**, transmet l'offre au tracker par l'adresse de la page ; ne garde que ses réglages                                                                                                      |
| Adresse IP                           | Comme pour toute page web, les services contactés (IGN, fournisseur d'IA) reçoivent l'adresse IP de l'appareil ; ils la traitent selon leur propre politique                                                                       |
| Hébergement                          | GitHub Pages enregistre l'adresse IP des visiteurs pour la sécurité du service, selon la [déclaration de confidentialité de GitHub](https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement)      |
| Polices de caractères                | Inter et Outfit, hébergées avec l'application : aucune requête vers un service de polices externe                                                                                                                                  |

L'éditeur ne détenant aucune donnée, il n'y a rien à consulter, rectifier ou supprimer chez lui. Pour les données envoyées à l'IGN ou à un fournisseur d'IA, les droits (RGPD, art. 15 à 22) s'exercent auprès d'eux. Toute personne peut adresser une réclamation à la [CNIL](https://www.cnil.fr).

## Sécurité

- **Politique de sécurité du contenu** (CSP) : la page n'exécute que ses propres scripts et ne peut contacter que l'IGN et les fournisseurs d'IA listés.
- **Aucun HTML injecté** : les textes sont affichés par React ; l'extension lit le HTML des annonces dans un document inerte.
- **Liens** : seuls les liens `http(s)` sont conservés, à la saisie comme à l'import.
- **Export CSV** : les cellules qui commencent par `=`, `+`, `-` ou `@` sont neutralisées pour éviter l'exécution de formules dans un tableur.
- **Clés d'API** : stockées dans le navigateur et envoyées uniquement au fournisseur correspondant.

Détails techniques dans [ARCHITECTURE.md](ARCHITECTURE.md#sécurité).

## Propriété intellectuelle des contenus tiers

- **Bibliothèques** : React (MIT), Leaflet (BSD-2-Clause), PDF.js (Apache 2.0). Leur texte de licence est fourni avec chaque paquet.
- **Polices** : Inter et Outfit, sous [SIL Open Font License 1.1](https://openfontlicense.org), embarquées avec leur licence dans [`app/src/assets/fonts`](../app/src/assets/fonts) et [`extension/fonts`](../extension/fonts).
- **Données** : fond de carte, adresses et itinéraires de l'IGN, sous Licence Ouverte Etalab 2.0, cités à l'écran (« © IGN – Géoplateforme ») et dans [CREDITS.md](../CREDITS.md).
- **Marques** : ChatGPT, Claude, Gemini, LinkedIn, Indeed, Welcome to the Jungle, France Travail et les autres noms cités appartiennent à leurs propriétaires. L'application indique seulement une compatibilité et n'est affiliée à aucun d'eux.
- **Démonstration** : les entreprises et personnes des exemples (`?demo`) sont fictives.
- **Logo et charte** : le logo est une création originale, placée dans le domaine public (CC0) ; la charte graphique appartient au projet.

## Extension et sites d'emploi

L'extension copie, à la demande de la personne, l'offre qu'elle consulte, pour un usage personnel, à la manière d'un copier-coller. Certains sites (LinkedIn notamment) interdisent dans leurs conditions d'utilisation l'extraction automatisée de leurs contenus : l'extension ne lit aucune page en arrière-plan, et ne doit pas être utilisée pour collecter des offres en masse ni pour republier leur contenu.

## Limites de responsabilité

Les informations sont fournies **à titre indicatif**, sans garantie d'exactitude, d'exhaustivité ni de disponibilité :

- les lettres et CV proposés par l'assistant sont rédigés par un **service d'IA tiers** et peuvent contenir des erreurs : la personne doit les relire et reste responsable de ce qu'elle envoie ;
- les détails recopiés des annonces (salaire, adresse, durée…) peuvent être incomplets ou périmés ;
- les temps de trajet sont des **estimations** de l'IGN, hors trafic ;
- les données étant stockées dans le navigateur, l'éditeur **ne peut pas les récupérer** en cas de perte : l'application rappelle de faire des sauvegardes.

## Accessibilité

Le projet suit les bonnes pratiques d'accessibilité : navigation au clavier, raccourcis, contrastes vérifiés en thème clair et sombre, libellés pour les lecteurs d'écran, respect de la préférence « réduire les animations ». En tant que projet personnel, il n'est pas soumis à l'obligation légale de conformité au RGAA, qui concerne les organismes publics et certaines grandes entreprises.
