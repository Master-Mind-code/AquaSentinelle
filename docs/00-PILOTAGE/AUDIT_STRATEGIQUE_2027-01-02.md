# Audit stratégique — ce qui empêcherait un État d'adopter AquaSentinelle, et ce qui empêcherait un jury de le choisir

Date : 2 janvier 2027. Auteur : M1 (chef d'équipe), assisté.
Portée : l'application telle qu'elle est sur `main` au commit `d759bc3`, mesurée, pas décrite.
Documents amont : `AUDIT_PERIMETRE_2026-12-27.md` (le périmètre), `docs/08-TESTS/T55_resultat_validation.md`
(le résultat négatif), `docs/05-CAHIER-DES-CHARGES/cahier-des-charges-v2.md` (les exigences).

Ce document ne reprend pas ce que l'audit de périmètre a déjà tranché. Il pose une autre question :
non pas « le projet est-il trop lourd ? », mais **« un ministère signerait-il ? »** et **« un jury
choisirait-il ? »**.

---

## 0. Le thème, et l'écart avec ce qui est livré

Thème : « Technologie numérique intelligente au service de la **gestion** et de la **prévention** des
risques d'inondation en Côte d'Ivoire ». Recadrage accepté : **prévention, avec un accent sur
l'anticipation**.

Trois mots qu'il ne faut pas confondre, et que ce projet a confondus jusqu'ici :

| Mot | Question | Horizon | Où en est le projet |
|---|---|---|---|
| **Susceptibilité** | Où le terrain favorise-t-il une inondation ? | aucun (permanent) | **livré** — 958 210 bâtiments classés ; **non corroboré** pour l'inondation (T55, rapport 1,01) |
| **Anticipation** | Quelles communes surveiller dans les 48 prochaines heures ? | 24–72 h | **moteur existant, produit absent** |
| **Alerte** | Faut-il prévenir la population maintenant ? | immédiat | chaîne existante, au second plan (DEC-28) |

**Le constat central de cet audit, après correction :** le projet possède les deux moitiés de
l'anticipation et ne les joint qu'à moitié.

> **Correction du 02/01/2027, le jour même.** La première version de ce document affirmait
> qu'« aucune route, aucun service ne croise les deux ». **C'était faux.**
> `app/services/tableau_prevention.anticipation()` croise bien la pluie prévue à 48 h avec la
> population exposée, et le tableau de bord l'affiche. Je l'ai découvert en lisant le gabarit après
> avoir écrit la phrase. Annoncer un défaut qui n'existe pas est aussi grave que taire un défaut
> réel : la phrase est corrigée, pas effacée.

Ce que le croisement existant **fait** : pluie prévue sur 2 jours × habitants exposés, agrégé **par
zone d'alerte**. Ce qu'il **ne fait pas**, et qui constitue le vrai écart :

1. **Il agrège par zone d'alerte, pas par commune.** Avant le 02/01/2027, les 13 communes étaient
   rattachées par plus-proche-voisin à 5 zones seulement. Mesuré en base : la prévision de
   **Bingerville venait d'un point situé à 17 km** (Abidjan-centre), **Songon 16 km**,
   **Port-Bouët 16 km**, Koumassi 9 km. Une commune entière lisait la pluie d'une autre.
2. **Il est noyé** dans un tableau de bord parmi huit autres blocs, sans être le propos du produit.
3. **Il ne porte pas la troisième composante** (état d'évacuation des eaux) ni, surtout, **l'état de
   preuve de chaque composante** — si bien que le chiffre « habitants exposés » circule à côté d'une
   prévision calibrée sans qu'on sache lequel des deux est corroboré.

- Moitié « où » : `app/services/zones_risque.py`, 13 communes, 65 213 carreaux, population exposée.
- Moitié « quand » : `app/services/score.py` + `app/services/pluie.py` — prévision sur 5 modèles
  (`ecmwf_ifs025`, `gfs_seamless`, `icon_seamless`, `meteofrance_seamless`, `ukmo_seamless`),
  seuils **calibrés sur 11 événements confirmés** (orange 70 mm observé → 8/11 détectés ;
  orange 30 mm prévu → 4/7), pluie observée CHIRPS, débit GloFAS à 7 jours, et un facteur caniveaux
  qui abaisse les seuils de 15 % au plus.

Vérifié : `app/routes_risque.py` n'avait, avant le 02/01/2027, **aucun point d'entrée temporel** ;
`score_risque` est indexé par `zone_id`, la carte par `commune_id`, et le seul lien entre les deux
était un rattachement par plus-proche-voisin, dont l'écart atteignait 17 km.

**Conséquence directe :** à la question « quelles communes dois-je surveiller demain matin ? », que
pose tout directeur d'un organisme de protection civile, l'application répondait de façon approximative
et enfouie. Ce qu'elle mettait en avant, c'est « où le relief est-il défavorable ? » — une autre
question, qui ne demande pas une technologie numérique intelligente : une carte papier y suffirait.

---

# MISSION 1 — Le point de vue d'un État

Posture : directeur d'un organisme ivoirien chargé de la prévention, budget à engager, obligation de
rendre compte. Je découvre l'application. Voici ce qui me retiendrait.

### B1 — P0 — La solution ne tient pas la promesse du thème : elle dit « où », jamais « quand »

**Constat.** Aucune vue, aucune API ne donne un horizon. Le mot « anticipation » est dans le titre du
projet et nulle part dans le produit.

**Pourquoi c'est bloquant.** Mon besoin quotidien n'est pas une carte : c'est une liste courte, datée,
de communes à surveiller, avec la raison. Une susceptibilité ne déclenche aucune décision — elle ne
change pas d'un mois à l'autre. Ce qui déclenche une décision, c'est un changement.

**Conséquence.** Je ne peux pas inscrire cet outil dans une routine de service. Il n'y a rien à
regarder le matin.

**Correction recommandée.** Croiser les deux moitiés et en faire **le produit principal** : une veille
à 72 h sur les 13 communes, qui affiche pour chacune (1) le niveau de pluie prévu, (2) la population
exposée selon le terrain, (3) l'état des caniveaux, et qui les classe selon une **règle déclarée**, pas
un score inventé. Réutiliser le moteur existant, ne rien recalibrer.

**Priorité : P0.** C'est la transformation qui fait passer le projet du thème à la solution.

### B2 — P0 — La moitié spatiale n'est pas corroborée pour les inondations, et c'est écrit partout

**Constat.** T55 : rapport à l'attendu **1,01** au seuil 50 (0,81 au seuil 25). La carte ne distingue
pas les lieux inondés des autres. Robuste à quatre manières de compter.

**Pourquoi c'est bloquant.** Je ne finance pas un classement que ses propres auteurs déclarent non
corroboré — si c'est tout ce qu'on me vend.

**Ce qui change la réponse.** Ce n'est pas tout. La moitié temporelle, elle, **est** calibrée sur des
événements constatés. Un État peut acheter une veille pluie adossée à une carte de terrain explicitement
étiquetée « non corroborée pour l'inondation, conservée pour le glissement », à condition que
l'application dise lequel des deux éléments porte la décision. Aujourd'hui elle ne le dit pas, parce que
le produit temporel n'existe pas.

**Correction.** Ne pas retirer la carte, ne pas la blanchir : la **reléguer au rang d'indicateur
secondaire déclaré** dans le produit de veille, derrière la pluie prévue. Et dire pourquoi : T55 montre
que le facteur manquant est l'évacuation des eaux, que le module caniveaux mesure.

**Priorité : P0** (c'est la même tâche que B1).

### B3 — P0 — Le périmètre annoncé n'est pas couvert : 4 communes sur 13 sont surveillées

**Constat mesuré.** `config/zones.yaml` déclare 18 zones, dont 5 dans le District :
`abidjan-centre`, `attecoube`, `yopougon`, `abobo`, `anyama`. Soit **4 identifiants de commune sur 13**.
Aucune surveillance pluie pour **Cocody, Adjamé, Plateau, Treichville, Marcory, Koumassi, Port-Bouët,
Bingerville, Songon**. En base : `SELECT count(*) FROM zone` → 18 ; `commune` → 13 ; intersection → 4.

**Pourquoi c'est bloquant.** On me présente un outil pour les 13 communes du District. Pour 9 d'entre
elles, dont Cocody et Port-Bouët, il ne peut produire aucune anticipation. Ce n'est pas une limite
technique, c'est un trou dans le périmètre annoncé — exactement ce qu'un comité d'évaluation cherche.

**Conséquence.** Crédibilité : si le périmètre affiché n'est pas le périmètre servi, je doute du reste.

**Correction.** Ajouter les 9 communes manquantes comme zones de prévision — un fichier de
configuration, 9 lignes. Le reste de la chaîne suit seul.

**Fait le 02/01/2027, et mesuré.** Point d'ancrage = **centroïde des bâtiments** de la commune
(958 210 bâtiments importés), et non centre géométrique du contour : pour Abobo, dont la commune
s'étend loin à l'ouest sur des terrains peu bâtis, les deux diffèrent de **10,3 km**, et le centre
géométrique aurait placé le point de prévision là où personne n'habite. Écart du point de prévision
à la commune, avant puis après :

| Commune | Avant | Après |
|---|---:|---:|
| Bingerville | 17 km (Abidjan-centre) | 0 km |
| Songon | 16 km (Yopougon) | 0 km |
| Port-Bouët | 16 km (Abidjan-centre) | 0 km |
| Koumassi | 9 km (Abidjan-centre) | 0 km |
| Marcory | 7 km (Attécoubé) | 0 km |
| Cocody | 6 km (Abidjan-centre) | 0 km |

Les quatre zones préexistantes n'ont **pas** été déplacées : leur historique de pluie en dépend, et
le centre d'Abobo saisi à la main se révèle à 1,6 km du centroïde bâti — il était juste.
`_zone_alerte_par_commune()` a été corrigée pour préférer la zone portant l'identifiant de la
commune ; sans cela Abobo restait rattachée à Anyama. Vérifié : **13 communes sur 13** rattachées à
elles-mêmes.

**Priorité : P0.** Coût : une heure. Effet : le périmètre devient vrai.

### B4 — P1 — La carte n'est pas reproductible par un tiers

**Constat.** La livraison est un export d'application web (tuiles). Le MNT FABDEM est absent,
`raster/bornes.json` ne contient que des emprises. Pente, hauteur au-dessus du cours d'eau et bassin
amont ne sont **pas recalculables** sur ce dépôt.

**Pourquoi c'est bloquant.** Un marché public exige qu'un autre prestataire puisse reprendre. Sans MNT
ni script de production, l'État est captif d'une personne.

**Ce qui est déjà fait (T52).** Les seuils sont écrits et datés dans `config/carte_v0.yaml`, et
`scripts/auditer_carte_v0.py` confronte automatiquement la carte livrée à ces seuils : **0 écart sur
958 210 bâtiments**. La carte est donc *vérifiable* même si elle n'est pas *refabricable*.

**Correction.** La dire comme une **condition de déploiement**, pas comme un détail : « reprise
possible après livraison du MNT et des scripts ». C'est la phrase qu'un jury retournera si nous ne la
disons pas nous-mêmes.

**Priorité : P1** côté discours (P0 pour M2 côté livraison, hors de notre main).

### B5 — P1 — Une licence non commerciale au cœur de la chaîne

**Constat.** FABDEM V1-2 est sous **CC BY-NC-SA 4.0**. Toute la classification de pente et de hauteur
en dérive.

**Pourquoi c'est bloquant pour un État.** Un usage de service public n'est pas forcément « non
commercial » au sens de la licence, le partage à l'identique contamine les produits dérivés, et la
redistribution d'une couche dérivée à des tiers (bureaux d'études, concessionnaires) devient
juridiquement incertaine. C'est le genre de point qu'une direction juridique soulève en premier et qui
arrête un déploiement après la signature.

**Correction.** Nommer le point, et nommer l'issue : rebâtir la couche terrain sur un MNT librement
redistribuable (Copernicus DEM GLO-30, MERIT DEM) ou obtenir une licence d'usage auprès de l'éditeur.
Chiffrer l'effort. Ne pas prétendre que c'est réglé.

**Priorité : P1** (à documenter avant la remise ; la substitution elle-même est P3).

### B6 — P1 — Le produit donne des niveaux, pas des décisions

**Constat.** L'API expose des classements (`/api/risque/carreaux/prioritaires` donne les carreaux où
vivent le plus d'habitants exposés). Mais rien n'est exploitable par un agent : pas de fiche
imprimable, pas d'export par commune destiné à une réunion, aucune formulation de l'action attendue.

**Pourquoi c'est bloquant.** Mes agents n'ont pas de tablette en réunion de crise. Ils ont du papier.

**Correction.** Une **fiche de veille par commune**, imprimable, tenant sur une page : niveau prévu,
date, les 10 carreaux à regarder d'abord avec leur population, l'état des caniveaux, et la mention de
ce qui est validé et de ce qui ne l'est pas. Le CSV existe déjà (`tableau_prevention`) ; il manque la
mise en forme d'une page et le croisement temporel.

**Priorité : P1.**

### B7 — P2 — L'information la plus importante n'est pas la première

**Constat.** La page d'accueil liste les zones. L'information de risque est à deux ou trois clics.
Aucun écran ne répond à « quelle est la situation aujourd'hui ».

**Correction.** Faire de la veille la page d'entrée, et ramener la carte au rang de détail consultable.

**Priorité : P2** (devient P0 de fait si la veille est construite : c'est la même page).

### B8 — P2 — Aucune intégration institutionnelle décrite

**Constat.** Il existe des comptes opérateur, un journal d'actions et une validation humaine des
alertes rouges (DEC-10) — c'est plus que rien, et c'est bien conçu. Mais aucun format d'échange vers
un système tiers, aucune description de qui serait titulaire du compte, aucune politique de
conservation des données personnelles (DEC-24 toujours ouverte, ARTCI non traitée).

**Correction.** Trancher DEC-23 (licence du code, propriété des données) et DEC-24 (conservation,
ARTCI) avant la remise. Ce sont des décisions, pas du développement : une heure de réflexion, écrite.

**Priorité : P2**, mais **avant la remise** : un jury demande toujours « à qui appartient la donnée ».

### B9 — P3 — Des capacités annoncées qui n'existent pas

Capteurs IoT : **0 déployé**. Modèle `caniveaux.onnx` : **absent**. Tables d'arrivée T17 : **vides**,
`importer_t17.py` (662 lignes) référencé par aucun code. Déjà consigné dans le README du 27/12 comme
« hors périmètre démontré ». **Ne rien ajouter, ne rien supprimer** — la mention suffit et protège.

---

## Synthèse Mission 1 : ce qu'un État achèterait

Pas une carte. **Une veille.** La phrase qu'il faut pouvoir dire :

> « Chaque matin, pour chacune des 13 communes du District, l'outil dit s'il faut surveiller dans les
> 72 heures, sur la base d'une prévision de pluie issue de cinq modèles et calibrée sur onze événements
> constatés, en signalant les quartiers où vivent le plus d'habitants en zone basse et l'état
> d'évacuation des eaux. Il dit aussi ce qu'il ne sait pas faire. »

Tout ce qui est dans cette phrase existe déjà dans le dépôt, sauf la jointure.

---

# MISSION 2 — Le point de vue du jury

Posture : membre de jury exigeant, plusieurs projets à comparer, une demi-heure par équipe.

### J1 — Le propos ne tient pas en trente secondes

Un concurrent dira « nous prédisons les inondations ». Nous disons « nous cartographions une
susceptibilité et notre validation est négative ». **Sans produit d'anticipation, l'honnêteté se lit
comme un échec.** Avec, elle se lit comme de la rigueur — c'est le même fait, dans deux récits
différents.

**Correction.** Un titre qui dit l'horizon : *veille à 72 heures sur les 13 communes du District*.
Puis la méthode. Puis, seulement, les limites.

### J2 — Il n'y a rien à voir se dérouler

Un jury retient une situation, pas une architecture. Aujourd'hui la démonstration consiste à naviguer
dans des pages.

**Correction.** Une démonstration en trois temps sur un cas réel : une date d'un événement documenté
(la base en contient 10), ce que l'outil aurait affiché **la veille**, ce qui s'est passé. Données
réelles, rejeu explicitement étiqueté comme rejeu. Aucune donnée inventée.

### J3 — L'interface est administrative, pas un produit

Tableaux denses, vocabulaire interne (« carreau », « susceptibilité », « rapport à l'attendu »),
hiérarchie plate.

**Correction.** Une page de veille lisible à trois mètres : la commune, le niveau, la date, la raison
en une ligne. Le vocabulaire technique reste, mais en second rang, avec sa définition.

### J4 — Aucun élément différenciant n'est nommé

Alors qu'il y en a deux, rares et vérifiables :

1. **La seule équipe qui a écrit son protocole de validation avant de calculer, et qui publie son
   propre résultat négatif.** Le protocole est daté et committé avant tout résultat (`7570823`), avec
   trois conclusions admissibles pré-enregistrées. Presque aucun projet étudiant — et peu de projets
   professionnels — ne peut montrer cela.
2. **Le croisement des trois questions** : quand (prévision), où (terrain), pourquoi (évacuation des
   eaux), chacun avec son état de preuve affiché.

**Correction.** Les dire. Explicitement. Ce sont les deux diapositives qui font la différence.

### J5 — L'équipe ne montre pas qu'elle maîtrise ses propres choix

Un jury teste par des questions. Les quatre qui font tomber une équipe ici :
« Pourquoi pas de l'IA ? », « Votre carte ne marche pas, pourquoi la montrer ? »,
« Qu'est-ce qui est à vous dans ce projet ? », « À qui appartient la donnée ? ».

**Correction.** Préparer les réponses par écrit, avec leurs chiffres. Les trois premières sont déjà
répondables (29 observations positives pour 65 213 carreaux rend un apprentissage supervisé
arithmétiquement impossible ; la carte sert le glissement et documente l'absence de drainage ;
la méthode, la validation et la chaîne applicative sont à nous). La quatrième ne l'est pas : DEC-23.

---

# MISSION 3 — Plan de transformation

Hypothèse de calendrier, à corriger si elle est fausse : **soutenance le 09/01/2027**, **remise
complète le 16/01/2027**. Tout ce qui est P0 doit être terminé le **08/01 au soir**.

## Ce qui est décidé et ce qui ne change pas

- On ne repart de rien. On joint ce qui existe.
- On n'invente **aucun score composite**. Le classement de la veille suit une **règle déclarée**
  (niveau de pluie prévu d'abord, puis population exposée), pas une pondération inventée qui
  prétendrait à une précision que rien ne valide.
- On ne recalibre aucun seuil : ceux de `config/zones.yaml` sont calibrés sur 11 événements et
  datés. Les toucher invaliderait la seule partie corroborée du projet.
- La carte reste affichée avec son statut. Elle descend d'un rang, elle ne disparaît pas.
- La chaîne caniveaux **remonte** : T55 a montré que l'évacuation des eaux est l'information
  manquante. Elle passe de « second plan conservé » à « troisième composante déclarée ».

## Tâches

| # | Tâche | Problème résolu | Difficulté | Prio | Critère de vérification |
|---|---|---|---|---|---|
| **T58** | Étendre la prévision aux 13 communes (`config/zones.yaml`) | B3 | faible | **P0** | `SELECT count(*) FROM zone WHERE id IN (SELECT id FROM commune)` = 13 |
| **T59** | Service `anticipation.py` : veille 72 h par commune | B1, B2 | moyenne | **P0** | un test vérifie la règle de classement et l'absence de valeur en dur |
| **T60** | API `/api/risque/veille` + page `/veille` | B1, B7 | moyenne | **P0** | la page répond 200 et porte les trois composantes avec leur état de preuve |
| **T61** | Rejeu d'un événement documenté pour la démonstration | J2 | moyenne | **P0** | le rejeu est étiqueté « rejeu », aucune donnée inventée |
| **T62** | Fiche de veille imprimable par commune | B6 | faible | P1 | impression sur une page, mentions de validation présentes |
| **T63** | Note licence FABDEM et issues possibles | B5 | faible | P1 | document écrit, effort chiffré |
| **T64** | Trancher DEC-23 et DEC-24 | B8, J5 | faible | P1 | deux entrées au journal des décisions |
| **T42** | Support de présentation | J1, J3, J4 | moyenne | P1 | les deux diapositives différenciantes existent |
| **T65** | Réponses écrites aux questions difficiles | J5 | faible | P1 | quatre réponses chiffrées |
| **T66** | Remonter la veille en page d'entrée | B7, J3 | faible | P2 | l'accueil mène à la veille en un clic |

## Calendrier

| Jour | Objectif | Livrable | Contrôle |
|---|---|---|---|
| **J1 — 02/01** | Audit et jointure | ce document, T58, T59 | `pytest` cité |
| **J2 — 03/01** | Produit visible | T60 | page 200, trois composantes |
| **J3 — 04/01** | Démonstration | T61, T62 | rejeu vérifié sur un événement réel |
| **J4 — 05/01** | Juridique et décisions | T63, T64 | journal des décisions à jour |
| **J5 — 06/01** | Présentation | T42 | planches relues |
| **J6 — 07/01** | Questions, répétition | T65, T66 | répétition chronométrée |
| **J7 — 08/01** | Gel | reconstruction depuis zéro, sauvegarde | suite de tests citée |
| **09/01** | **Soutenance** | — | — |
| **J8–J13** | Corrections d'après soutenance, documentation | rapport final | — |
| **J14 — 16/01** | **Remise** | dépôt gelé | reconstruction rejouée |

## Ce qui est hors d'atteinte en deux semaines, et qu'il ne faut pas promettre

- Refaire la carte sur un MNT libre (B5) : dépend d'un MNT de 30 m à traiter sur tout le District, et
  des scripts de production absents. **Non faisable.** À annoncer comme perspective chiffrée.
- Valider la veille elle-même sur un échantillon d'événements : 10 événements documentés, dont 2
  seulement rattachés à une pluie constatée (T12 inachevée). La veille hérite de la calibration des
  seuils (11 événements) ; elle ne peut pas être validée en tant que produit. **À dire.**
- Déployer un capteur. **Non, et ce n'est pas nécessaire.**

