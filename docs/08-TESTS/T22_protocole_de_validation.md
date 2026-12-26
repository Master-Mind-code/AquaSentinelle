# T22 — Protocole de validation de la carte v0

**Écrit le 26 décembre 2026, avant tout calcul de validation.** C'est la condition de validité de ce document : un protocole rédigé après avoir vu les résultats ne vaut rien (R-C4). Aucun indicateur de T55 n'a été calculé à cette date, et le présent document fige la méthode, les seuils et les conclusions admissibles **avant** de regarder quoi que ce soit.

**Rédigé par :** M1 (chef d'équipe) · **Tâche attribuée à :** M3 · **Exigences :** EP-19, EP-20, EP-21
**Exécution prévue :** T55, du 2 au 5 janvier 2027 · **Relevé de l'inventaire :** `main` `9c2f25e`

---

## 1. La question posée, et celle qui ne l'est pas

**Question de validation.** *La carte de susceptibilité v0 désigne-t-elle les lieux où des inondations et des glissements ont effectivement été constatés, mieux que ne le ferait le hasard ?*

**Ce qui n'est pas demandé, et ne pourra pas être conclu :**

- La carte ne prévoit pas *quand* un événement surviendra. Elle décrit une susceptibilité du terrain. Aucun résultat de T55 ne pourra être présenté comme une performance de prévision.
- La carte ne sera pas validée *là où il n'y a pas d'observation*. Huit communes sur treize n'ont aucune observation : pour celles-là, T55 ne conclura rien, ni en bien ni en mal.
- Un bon résultat ne démontrera pas que la méthode est bonne. Il démontrera qu'elle n'est pas contredite par les observations disponibles. C'est moins, et c'est tout ce que ce jeu de données permet.

## 2. Inventaire des observations, figé avant tout calcul

| Observation | Nombre | Détail |
|---|---|---|
| Sites constatés, tous localisés | **22** | 17 inondations, 5 glissements |
| Événements datés et localisés | **7** | sur 10 en base ; 3 ne sont pas localisables |
| **Total des observations positives** | **29 au plus** | et elles se recoupent géographiquement |
| Carreaux de la carte | 65 213 | |

Répartition par commune :

| Commune | Sites | Événements localisés |
|---|---|---|
| Port-Bouët | 9 | 2 |
| Attécoubé | 5 | 3 |
| Koumassi | 4 | 1 |
| Treichville | 2 | 0 |
| Marcory | 2 | 0 |
| Yopougon | 0 | 1 |
| Abobo · Adjamé · Anyama · Bingerville · Cocody · Plateau · Songon | **0** | **0** |

**Ce tableau est la contrainte principale du protocole.** 29 observations au plus, concentrées sur 6 communes, dont 18 sur les deux seules communes d'Attécoubé et Port-Bouët.

## 3. Pourquoi il n'y aura pas de forêt aléatoire

La répartition des tâches prévoit de « comparer les méthodes : règles pondérées contre forêt aléatoire ». **Cette comparaison ne sera pas faite, et son abandon est motivé ici, avant tout calcul, et non après un échec.**

Une forêt aléatoire apprend une frontière entre lieux touchés et lieux non touchés. Avec **29 observations positives au plus**, concentrées sur 6 communes sur 13, pour 65 213 carreaux à classer :

- le rapport est de **1 observation positive pour 2 249 carreaux** ;
- toute partition en apprentissage et validation laisserait moins de dix observations pour mesurer quoi que ce soit, ce qui rend l'intervalle de confiance plus large que l'écart qu'on cherche à mesurer ;
- le modèle apprendrait surtout **où l'équipe est allée relever des sites**, c'est-à-dire Attécoubé et Port-Bouët, et non où le terrain est susceptible. C'est un biais d'échantillonnage, pas un résultat.

> **Précision, pour éviter une contradiction apparente.** Le dépôt contient
> `scripts/foret_aleatoire.py`, écrit en octobre 2026, **avant le recadrage**. Il ne porte pas sur
> le même problème : il compare une forêt aléatoire à des règles de **seuils de pluie dans le
> temps** (séries CHIRPS, validation croisée par mois laissé de côté), c'est-à-dire la question
> « quel jour déclencher une alerte ». Le présent protocole porte sur la question **spatiale** :
> « quels lieux sont susceptibles ». L'abandon motivé ci-dessous ne concerne que la seconde. Les
> deux travaux coexistent sans se contredire, et il valait mieux le dire que de laisser le jury le
> découvrir.

**Décision :** la méthode retenue est celle des **règles pondérées explicables**, déjà en place. Ce n'est pas un repli faute de mieux : avec un échantillon de cette taille, une méthode dont chaque composante est lisible et discutable est *plus* défendable qu'un modèle appris qui ne pourrait être ni entraîné ni validé. Une forêt aléatoire deviendrait envisageable à partir de **plusieurs centaines d'observations réparties sur les 13 communes** — à inscrire comme suite du projet, pas comme livrable de janvier.

## 4. Les indicateurs, fixés d'avance

Pour chaque observation, on relève la susceptibilité du carreau qui la contient.

> **Rectification du 26 décembre 2026, avant tout calcul.** La première version de ce protocole
> parlait de « la classe de susceptibilité du carreau ». C'est inexact : la couche `carreau_risque`
> ne porte pas de classe mais une **part de bâtiments à risque** (`part_risque_pct`, de 0 à 100) ;
> ce sont les bâtiments qui portent une classe. Un carreau est donc déclaré **à risque lorsque
> `part_risque_pct` ≥ 50**, c'est-à-dire lorsque la majorité de son bâti est classée à risque.
>
> Ce seuil de 50 est un choix, et un choix arbitraire ne doit pas porter une conclusion à lui seul.
> Les indicateurs seront donc calculés **aussi à 25 et à 75**, et **les trois seront publiés quel
> que soit le résultat**. Si la conclusion change d'un seuil à l'autre, c'est cela qui sera annoncé,
> et la carte sera déclarée non concluante.
>
> Cette rectification est écrite avant le moindre calcul ; la version initiale reste dans
> l'historique du dépôt (commit `7570823`), ce qui permet de le vérifier.


| Indicateur | Définition | Pourquoi |
|---|---|---|
| **Taux de détection** | part des observations situées dans un carreau classé à risque élevé ou très élevé | ce que la carte voit |
| **Taux de non-détection** | part des observations situées dans un carreau classé faible | ce que la carte manque — **publié avec la même visibilité** (EP-21) |
| **Part d'aire classée à risque** | part de la surface du District classée élevé ou très élevé | le dénominateur sans lequel le taux de détection ne veut rien dire |
| **Rapport à l'attendu** | taux de détection ÷ part d'aire classée à risque | le seul chiffre interprétable des quatre |

**Le rapport à l'attendu est l'indicateur central.** Une carte qui classerait 90 % du District « à risque » détecterait 90 % des observations sans rien apprendre à personne. Annoncer un taux de détection sans sa part d'aire est la façon la plus courante de surestimer une carte de risque, et elle ne sera pas employée ici.

Les indicateurs seront calculés **séparément pour les inondations et pour les glissements** : ce sont deux aléas, deux mécanismes, et 5 glissements seulement — ce que la restitution devra dire.

## 5. Seuils de décision, arrêtés avant de regarder

Ces seuils engagent l'équipe. Ils sont écrits maintenant pour qu'il ne soit pas possible de les ajuster après coup.

| Résultat | Conclusion annoncée |
|---|---|
| Rapport à l'attendu **≥ 2** et test binomial unilatéral **p < 0,05** | La carte est **informative** sur les communes observées. Elle peut servir de support de priorisation, avec ses réserves. |
| Rapport à l'attendu entre **1,2 et 2**, ou p ≥ 0,05 | Résultat **non concluant**. La carte est présentée comme une hypothèse de travail, non comme un résultat. Aucun classement n'est présenté comme validé. |
| Rapport à l'attendu **< 1,2** | La carte **n'est pas corroborée**. Elle est retirée de toute restitution comme instrument de priorisation, et la méthode est reprise. Ce résultat sera annoncé tel quel. |

**Le troisième cas est inscrit volontairement.** Un protocole qui ne prévoit pas comment il pourrait échouer n'est pas un protocole. Si ce cas se produit, il sera présenté au jury sans arrangement : c'est un résultat, pas une faute.

Le test binomial compare le nombre d'observations tombant en zone à risque au nombre attendu si les observations étaient réparties au hasard proportionnellement à l'aire. Il est unilatéral parce que l'hypothèse testée est « la carte fait mieux que le hasard », pas « la carte diffère du hasard ».

## 6. Ce qui est interdit pendant l'exécution

1. **Ne pas modifier les seuils de la carte** (bassin ≥ 1 km², 2 m au-dessus du cours d'eau, pentes 5/8/15°) après avoir vu un indicateur. Toute modification postérieure invalide la validation et impose de recommencer sur des observations non utilisées.
2. **Ne pas écarter une observation** parce qu'elle tombe en zone faible. Les 29 observations entrent toutes dans le calcul. Une exclusion n'est recevable que si son motif est antérieur au calcul et écrit ici.
3. **Ne pas regrouper les classes** autrement que « élevé ou très élevé » contre « faible », comme fixé au point 4.
4. **Ne pas conclure sur les 8 communes sans observation.** Elles sont nommées dans la restitution comme non validées.
5. **Ne pas présenter le taux de détection sans la part d'aire classée à risque.** Les deux chiffres voyagent ensemble, dans la page, le rapport et la présentation.

## 7. Restitution attendue

Un tableau unique, portant les quatre indicateurs du point 4, pour les inondations, pour les glissements, et pour l'ensemble ; le nombre d'observations de chaque sous-ensemble ; la liste nommée des communes non validées ; et la conclusion telle que le point 5 l'impose, sans reformulation.

Elle indiquera en outre, sans y être contrainte par un indicateur : **les 18 observations sur 29 situées à Attécoubé et Port-Bouët font que ce résultat parle surtout de ces deux communes.** C'est la limite la plus importante de la validation, et elle doit figurer à côté du chiffre, pas en note.

---

*Écrit avant tout calcul, le 26 décembre 2026. Toute version ultérieure de ce document doit conserver celle-ci et dater sa modification, faute de quoi l'antériorité du protocole n'est plus démontrable. Voir [le registre des risques](../00-PILOTAGE/REGISTRE_RISQUES.md) (R-C3, R-C4), [le cahier des charges v2](../05-CAHIER-DES-CHARGES/cahier-des-charges-v2.md) (EP-19 à EP-21) et [T51](../00-PILOTAGE/T51_LIMITES_COMMUNALES.md).*
