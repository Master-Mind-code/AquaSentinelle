
# AquaSentinelle CI — Rapport de projet

**APP3 · ESATIC · année 2026-2027** · Présentation du 9 janvier 2027
**Équipe :** EBAH (chef d'équipe), PHINE (géomatique), ABDOULAY (données), NETHANIA (back-end), FATIM (front-end / UX)
**État du dépôt à la rédaction :** `main` `36257ce`, 26 décembre 2026

---

## Résumé

AquaSentinelle CI est un outil d'aide à la décision pour la **prévention** des inondations et des glissements de terrain dans les **13 communes du District d'Abidjan**. Il répond à une question simple posée par un habitant : *« ma maison est-elle dans une zone basse ou sur une pente à risque ? »*

Le projet livre une application en service, alimentée par des données ouvertes : **958 210 bâtiments** classés par le relief, **65 213 carreaux** de risque, **13 communes** classées par une note de priorité explicable, et **2 063 018 habitants** situés en zone exposée sur les 6 807 046 du District.

**Le résultat principal de ce projet est un résultat négatif, et il est assumé.** Nous avons écrit un protocole de validation avant de regarder les résultats, nous l'avons appliqué, et il établit que notre carte de susceptibilité **n'est pas corroborée pour les inondations** : elle ne désigne pas les lieux inondés mieux que ne le ferait le hasard. Elle va dans le bon sens pour les glissements de terrain, sans que l'échantillon permette de conclure.

Nous savons pourquoi, et c'est l'apport scientifique du travail : notre carte décrit le **relief**, or une inondation urbaine à Abidjan dépend d'abord de **l'évacuation des eaux**. Nous disons où chercher l'information manquante, et nous ne l'avons pas inventée pour présenter un résultat flatteur.

---

## 1. Problème et objectifs

### 1.1 Le problème

À Abidjan, les inondations et les glissements de terrain sont traités **lorsqu'ils surviennent**. Les habitants, les communes et les services techniques n'ont pas d'instrument qui dise, à l'avance et lieu par lieu, où le danger est le plus probable et qui y est exposé.

Le recensement des dispositifs existants (UNDRR/CIMA, PARU, Vigiclimm/SODEXAM, Cell Broadcast, ONPC, recherche IA/satellite) montre une couverture de l'**alerte** et de la **réponse**, mais pas de la description spatiale fine de la susceptibilité du terrain à l'échelle du bâtiment.

### 1.2 Les objectifs retenus

Après recadrage du 10 novembre 2026, l'axe est la **prévention**, avec accentuation sur l'**anticipation** ; la gestion de crise n'est plus développée.

| # | Objectif | Atteint ? |
|---|---|---|
| O1 | Dire, pour chacune des 13 communes, le niveau de susceptibilité et la population exposée | **Oui** |
| O2 | Expliquer tout classement affiché, composante par composante | **Oui** |
| O3 | Ordonner des lieux d'intervention avant l'événement | **Oui** |
| O4 | Ne jamais présenter comme certain un résultat non validé | **Oui, et vérifié par test automatique** |

O4 n'est pas une précaution de rédaction : c'est l'objectif qui a le plus contraint le travail, et le seul dont la tenue se démontre en lançant une commande.

### 1.3 Périmètre

**Dans le périmètre :** les 13 communes du District ; trois zones d'approfondissement (Attécoubé pour les glissements, Koumassi et Port-Bouët pour les zones basses) et le bassin Bonoumin–Palmeraie à Cocody ; les aléas inondation et glissement ; **les données ouvertes et publications en ligne exclusivement**.

**Hors périmètre, et pourquoi :** la gestion de crise (l'axe est la prévention) ; la prévision météorologique propre (hors compétence de l'équipe : nous consommons des prévisions, nous n'en produisons pas) ; les communes hors District ; le mode hors ligne (coût élevé, arbitré en faveur de l'épreuve du réel).

---

## 2. Données et méthode

### 2.1 Sources

| Donnée | Source | Licence |
|---|---|---|
| Relief | FABDEM V1-2 (Université de Bristol) | CC BY-NC-SA 4.0 — **usage non commercial** |
| Bâtiments | Google Open Buildings v3 | CC BY 4.0 |
| Population | WorldPop Global2 2026 | CC BY 4.0 |
| Limites administratives, hydrographie | OpenStreetMap | ODbL |
| Événements datés | Presse et communiqués en ligne | citées individuellement |

**19 sources** sont inscrites au registre de provenance, chacune avec émetteur, URL, date de publication et date de consultation. Ce registre est la seule preuve de provenance du projet : aucune donnée ne vient d'un rendez-vous institutionnel.

La licence FABDEM étant non commerciale, **le projet ne peut pas être exploité commercialement en l'état**. C'est une contrainte, elle est connue, et elle est inscrite.

### 2.2 La note de priorité

Les communes sont classées par une note à coefficients affichés dans l'interface :

| Composante | Coefficient |
|---|---|
| Susceptibilité du terrain | 0,40 |
| Exposition de la population | 0,35 |
| Antécédents documentés | 0,25 |

**Une composante non mesurée ne vaut pas zéro.** Lorsqu'une commune n'a aucun antécédent relevé, la case affiche « non relevé » et le coefficient est redistribué sur les composantes mesurées. Ce point n'est pas cosmétique : en comptant « aucun site constaté » comme un zéro, **Yopougon — la commune la plus exposée du District avec 541 792 habitants en zone à risque — passait de la 1ʳᵉ à la 3ᵉ place** par un pur artefact de calcul. Le défaut a été trouvé en instrumentant le classement, pas en le relisant.

### 2.3 Pourquoi pas d'apprentissage automatique

La répartition initiale des tâches prévoyait de comparer des règles pondérées à une forêt aléatoire. **Cette comparaison a été abandonnée avant tout essai, et la décision est motivée par l'arithmétique**, non par un échec constaté :

- **29 observations positives au plus**, pour 65 213 carreaux à classer, soit **1 observation pour 2 249 carreaux** ;
- elles se concentrent sur 6 communes sur 13, dont **18 sur les deux seules communes d'Attécoubé et Port-Bouët** ;
- toute partition en apprentissage et validation laisserait moins de dix observations pour mesurer quoi que ce soit ;
- le modèle apprendrait surtout **où l'équipe est allée relever des sites**, et non où le terrain est susceptible.

Avec un échantillon de cette taille, une méthode dont chaque composante est lisible et discutable est **plus** défendable qu'un modèle appris qu'on ne pourrait ni entraîner ni valider. Une forêt aléatoire deviendrait envisageable à partir de plusieurs centaines d'observations réparties sur les 13 communes.

---

## 3. Réalisation

### 3.1 Architecture

Chaîne **SIG → PostGIS → API → interfaces** : production géomatique hors application, import versionné dans PostgreSQL/PostGIS avec registre de provenance, services de lecture spatiale et de priorisation, API publique `/api/risque`, pages web sans installation ni inscription.

Le schéma comporte deux étages volontairement distincts : des tables d'arrivée qui conservent la livraison brute du géomaticien avec ses attributs d'origine, et un modèle métier interrogé par l'API. Ce n'est pas un doublon : c'est ce qui permet de reconstituer la provenance d'un chiffre affiché.

### 3.2 Ce qui est en service

**11 pages publiques**, toutes vérifiées en service le 26 décembre 2026 : accueil, risque, tableau de bord de prévention, carte, prévention, signalement, aide, abonnement, pluviomètre, guide, connexion.

**15 routes d'API** de prévention, dont la consultation par position (« dans quelle commune et quel bâtiment suis-je ? »), les carreaux prioritaires ordonnés, les événements documentés, et deux exports CSV pour un service technique.

### 3.3 Vérification

| Contrôle | Résultat au 26/12/2026 |
|---|---|
| Suite de tests automatiques | **130 passés, 3 échoués** |
| Pages publiques | 11 sur 11 en HTTP 200 |
| Déploiement sur machine neuve | `docker compose up` suffit |

Les 3 échecs viennent de l'environnement du poste, pas du code : plusieurs paquets OpenCV y coexistent et c'est la version 5.1 qui est importée, alors que le projet épingle `>=4.9,<5` parce qu'OpenCV 5 a retiré la fonction utilisée. **Le code n'a pas été modifié pour les faire passer** : ce serait masquer le problème au lieu de le corriger.

---

## 4. Résultats

### 4.1 Correction des limites communales, et une erreur d'analyse de notre part

Notre propre registre des risques affirmait que les totaux par commune étaient « faux d'une quantité inconnue » par double comptage, les limites OpenStreetMap se recouvrant sur 39,2 km². **Cet énoncé était faux, et l'équipe s'est interdit pendant plusieurs semaines de citer des chiffres qui étaient exacts.**

Vérification : chaque bâtiment porte un identifiant de commune **unique**, issu de l'attribution faite à la source et non d'un calcul géométrique ; la somme des compteurs par commune égale exactement les 958 210 bâtiments importés. Aucun bâtiment n'a jamais été compté deux fois.

Le défaut réel portait sur **le dessin** des limites : 59 468 bâtiments tombaient dans le contour d'une commune qui n'était pas la leur, et la question « dans quelle commune suis-je ? » avait deux réponses sur 39,2 km² du District.

La correction tire sa règle de la donnée et non d'un arbitrage : dans chaque zone de recouvrement, l'attribution des bâtiments est massivement d'un seul côté (54 182 contre 177 pour Anyama, 4 219 contre 43 pour Bingerville) ; la zone revient donc à la commune à laquelle ses bâtiments sont attribués.

| Mesure | Avant | Après |
|---|---|---|
| Paires de communes qui se recouvrent | 3 | **0** |
| Bâtiments dans le contour d'une autre commune | 59 468 | **1 258** |
| Somme des compteurs par commune | 958 210 | **958 210 — inchangée** |

**Leçon de pilotage :** un risque inscrit au registre a la même autorité qu'un fait tant que personne ne le vérifie. Celui-ci a coûté une interdiction inutile.

### 4.2 Validation de la carte — le résultat central

Le protocole de validation a été **écrit, daté et versionné avant le moindre calcul**, ce que l'historique du dépôt permet de vérifier. Il fixait d'avance les indicateurs, trois seuils de classification, et **les trois conclusions admissibles, y compris celle où la carte doit être retirée**.

L'indicateur central n'est pas le taux de détection mais le **rapport à l'attendu** : le taux de détection divisé par la part d'aire classée à risque. Une carte qui classerait 90 % du District « à risque » détecterait 90 % des observations sans rien apprendre à personne. Annoncer un taux de détection sans son dénominateur est la façon la plus courante de surestimer une carte de risque.

**Résultat, sur 27 positions distinctes :**

| Sous-ensemble | Détection | Non-détection | Rapport à l'attendu | Conclusion arrêtée d'avance |
|---|---|---|---|---|
| **Inondations** (20) | 35,0 % | **65,0 %** | **1,01** | **Non corroborée** |
| **Glissements** (6) | 66,7 % | 33,3 % | 1,92 (inconstant) | **Non concluant** |
| Ensemble (27) | 40,7 % | 59,3 % | **1,17** | **Non corroborée** |

Un rapport de 1,01 signifie : **exactement ce que donnerait le hasard**. Au seuil de classification le plus bas, il tombe à 0,81 — la carte désigne alors *moins* souvent les lieux inondés qu'une répartition aléatoire proportionnelle à l'aire.

Nous avons cherché à faire mentir ce résultat :

- **L'hypothèse du carreau peu bâti** — un carreau presque vide afficherait 0 % sans rien dire du terrain — est écartée par la mesure : les observations non détectées sont dans des carreaux comptant **192 bâtiments en moyenne, au minimum 62**, contre 29 pour l'ensemble des carreaux du District.
- **Le choix favorable à la carte** (retenir la part la plus élevée entre couches de 100 m et 250 m superposées) a été inversé : le résultat est le même, en pire.
- **Les quatre variantes de calcul** donnent 1,01 pour les inondations. Aucune façon de compter ne sauve ce résultat.

Le calcul est rejouable : `python scripts/valider_carte_t55.py`.

### 4.3 Interprétation

La carte classe le terrain par le **relief** : pente, hauteur au-dessus du cours d'eau, bassin versant amont. Ce sont exactement les facteurs qui gouvernent un **glissement de terrain**, et c'est le seul aléa pour lequel le résultat va dans le bon sens.

Une **inondation urbaine à Abidjan** ne se produit pas d'abord parce que le terrain est bas, mais parce que **l'eau ne s'évacue pas** : capacité et obstruction des caniveaux, imperméabilisation, ouvrages busés, dépôts. Aucun de ces facteurs n'est dans la carte. Sur un terrain largement plat, le relief seul n'a presque rien à dire.

**Et c'est précisément ce que le projet mesurait avant son recadrage.** La chaîne de suivi des caniveaux — points de contrôle, relais de quartier, statut d'obstruction — a été placée au second plan en novembre 2026. Le résultat de la validation suggère qu'elle portait l'information qui manque aujourd'hui à la description des inondations. C'est la principale perspective du projet.

---

## 5. Limites

Elles sont annoncées ici plutôt que laissées à découvrir.

1. **La validation ne parle que de deux communes.** 18 des 27 positions sont à Attécoubé et Port-Bouët. Cela vaut dans les deux sens : nous ne pouvons pas non plus conclure que la carte est mauvaise ailleurs.
2. **Huit communes sur treize n'ont aucune observation** : Abobo, Adjamé, Anyama, Bingerville, Cocody, Plateau, Songon ; Yopougon n'en a qu'une. La carte n'y est ni validée ni invalidée.
3. **Six positions seulement pour les glissements** interdisent toute conclusion, favorable ou non.
4. **La pluie n'est renseignée que pour 2 des 10 événements** : aucune calibration de seuil d'alerte n'est possible.
5. **Les seuils de la carte** (bassin ≥ 1 km², 2 m au-dessus du cours d'eau, pentes 5/8/15°, lissage à 100 m) **n'ont pas été éprouvés en sensibilité**, alors qu'ils déterminent le classement des 958 210 bâtiments.
6. **Aucun avis d'habitant n'a été recueilli**, et c'est une décision, non un oubli. Le questionnaire était rédigé et prêt à diffuser ; le délai avant la présentation ne permettait pas d'obtenir de réponses exploitables, et nous avons préféré une lacune assumée à trois ou quatre réponses présentées comme un recueil d'avis. C'est notre lacune la plus sérieuse après la validation, et la première chose à reprendre.
7. **6 des 10 événements portent un bilan humain sans référence consultable.** Ces chiffres sont en base et ne sortent jamais : ni page, ni API, ni export. Un test automatique l'interdit, et il mesure 0 fuite.
8. **Licence non commerciale** (FABDEM) : l'outil n'est pas exploitable commercialement en l'état.
9. **Conservation des données personnelles et conformité ARTCI** : aucune politique écrite à ce jour.
10. **Sept décisions restent à trancher** et sont inscrites comme telles : le sort du modèle de vision, le mode de démonstration, le périmètre du dispositif de terrain, l'affectation nominative des tâches, la réaffectation de la compétence IoT, la licence du code et la propriété des données, la politique de conservation des données personnelles.

---

## 6. Conduite du projet

### 6.1 Organisation

Cinq membres, une tâche par branche, un fichier de suivi de 55 tâches, un journal des décisions (25 décisions prises et motivées, 7 inscrites comme restant à trancher), un registre des risques, une matrice de traçabilité des besoins.

### 6.2 Ce qui a coûté cher, et ce qu'on en retient

**La branche principale est restée figée sept semaines.** Deux membres ont développé sur une base périmée : un travail correct dans l'intention mais inutilisable par l'application, parce que l'architecture des gabarits avait changé entre-temps. Règle adoptée : toute branche part d'une base à jour, et la base principale est mise à jour au moins une fois par semaine. *Au jury, ce qui n'est pas dans la branche principale n'existe pas.*

**Un garde-fou de vérification mentait.** Le contrôle de bout en bout annonçait « ok » sur douze pages qu'il n'avait jamais atteintes : toute tâche déclarée terminée sur cette base l'avait été sur une preuve fausse. Règle adoptée : un garde-fou qui passe au vert à tort est corrigé le jour même — un test qui ment est pire que pas de test.

**Une branche contenait des données inventées** : populations, notes de susceptibilité et bilans humains chiffrés écrits à la main dans le code, sans source, et portant sur des villes hors du périmètre. Elle n'a pas été fusionnée ; l'idée qu'elle portait — un score de priorité explicable — a été réimplémentée sur des données réelles, son auteure créditée. Règle adoptée : **aucune valeur numérique écrite en dur dans le code applicatif**.

### 6.3 Les trois règles de publication

1. **Aucun bilan humain non vérifié n'est publié** — page, API ou export.
2. **Aucun total par commune n'est cité** tant que les limites se recouvrent. *(Levée : les limites sont disjointes depuis le 26/12/2026.)*
3. **Aucun chiffre de la carte n'est présenté comme un fait** avant validation. *(La validation a eu lieu : son résultat est négatif pour les inondations, et c'est ce qui est présenté.)*

Ces règles sont inscrites dans l'interface sous forme de mentions visibles — « Chiffres provisoires », « non relevé », « bilan à vérifier », « une susceptibilité n'est pas une prévision » — et tenues par des tests automatiques, non par la discipline des rédacteurs.

---

## 7. Ce qui reste et ce que nous ferions ensuite

**À court terme, avant la présentation :** recueillir l'avis d'habitants par questionnaire en ligne ; publier le taux de non-détection dans l'interface et pas seulement dans ce rapport ; écrire la fiche méthode de la carte.

**Ensuite, par ordre de valeur :**

1. **Ajouter un facteur d'évacuation des eaux à la carte.** C'est l'information manquante, et les données existent déjà dans le projet.
2. **Étendre les observations aux 8 communes non couvertes.** Sans elles, aucune validation ne vaut pour le District.
3. **Éprouver les seuils de la carte en sensibilité.**
4. **Relier chaque événement à la pluie observée**, condition de tout seuil d'alerte.
5. **Écrire la politique de conservation des données personnelles.**

---

## 8. Conclusion

Le projet livre une application en service, alimentée par des données ouvertes tracées, qui situe et explique la susceptibilité du terrain pour 958 210 bâtiments des 13 communes du District, et qui refuse de publier ce qu'elle ne peut pas étayer.

Il livre aussi **un résultat négatif établi par nous-mêmes** : notre carte ne décrit pas les inondations mieux que le hasard, elle décrit le relief, et l'inondation urbaine d'Abidjan ne se joue pas d'abord sur le relief. Nous avons construit l'instrument qui permet de le dire — un protocole écrit avant les résultats, des indicateurs qui incluent ce que la carte manque, un calcul rejouable — et nous préférons le présenter plutôt qu'un chiffre flatteur que personne ne pourrait vérifier.

C'est, à notre avis, le seul résultat que ce projet pouvait honnêtement démontrer dans le temps imparti, et c'est celui sur lequel un travail utile peut être repris.

---

*Documents de référence au dépôt : cahier des charges v2 (`docs/05-CAHIER-DES-CHARGES/`), protocole et résultat de validation (`docs/08-TESTS/`), correction des limites communales et journal des décisions (`docs/00-PILOTAGE/`), registre des sources (`docs/99-SOURCES/`).*
