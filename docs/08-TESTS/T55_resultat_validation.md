# T55 — Résultat de la validation de la carte v0

**Calculé le 26 décembre 2026**, en appliquant le [protocole T22](T22_protocole_de_validation.md) figé avant tout calcul (commits `7570823` puis `80c122d`, tous deux antérieurs à ce document).

**Exécuté par :** M1 · **Tâche attribuée à :** M2 et M3 · **Exigences :** EP-20, EP-21

---

## 1. Le résultat, sans préambule

**La carte de susceptibilité v0 n'est pas corroborée pour les inondations.** Sur les observations disponibles, elle ne désigne pas les lieux inondés mieux que ne le ferait une répartition au hasard proportionnelle à l'aire.

Pour les glissements de terrain, le résultat est **non concluant** : il est encourageant mais repose sur six positions distinctes, ce qui ne permet pas de conclure.

C'est le troisième cas prévu au point 5 du protocole. Il avait été écrit d'avance précisément pour que, s'il se produisait, il soit annoncé tel quel.

## 2. Les chiffres

Un carreau est « à risque » lorsque `part_risque_pct` ≥ seuil. Les trois seuils fixés d'avance sont tous publiés, comme le protocole l'impose.

**Base de calcul : 27 positions distinctes** pour 29 observations. Les 29 observations comptent 8 glissements situés sur seulement 6 positions distinctes ; le test binomial suppose des observations indépendantes, et deux observations au même endroit n'en sont pas. Le calcul sur 29 observations, plus favorable à la carte, figure au point 5.

### Ensemble — 27 positions

| Seuil | Aire classée à risque | Détection | Non-détection | Rapport à l'attendu | p |
|---|---|---|---|---|---|
| 25 | 43,2 % | 48,1 % (13/27) | **51,9 %** | 1,11 | 0,370 |
| 50 | 34,7 % | 40,7 % (11/27) | **59,3 %** | 1,17 | 0,317 |
| 75 | 26,3 % | 40,7 % (11/27) | **59,3 %** | 1,55 | 0,073 |

### Inondations — 20 positions

| Seuil | Aire classée à risque | Détection | Non-détection | Rapport à l'attendu | p |
|---|---|---|---|---|---|
| 25 | 43,2 % | 35,0 % (7/20) | **65,0 %** | **0,81** | 0,833 |
| 50 | 34,7 % | 35,0 % (7/20) | **65,0 %** | **1,01** | 0,572 |
| 75 | 26,3 % | 35,0 % (7/20) | **65,0 %** | 1,33 | 0,257 |

**Au seuil principal de 50, le rapport à l'attendu vaut 1,01.** C'est exactement ce que donnerait le hasard. Au seuil de 25, il vaut 0,81 : la carte désigne *moins* souvent les lieux inondés que ne le ferait une répartition au hasard.

### Glissements — 6 positions

| Seuil | Aire classée à risque | Détection | Non-détection | Rapport à l'attendu | p |
|---|---|---|---|---|---|
| 25 | 43,2 % | 100 % (6/6) | 0 % | 2,31 | 0,007 |
| 50 | 34,7 % | 66,7 % (4/6) | 33,3 % | 1,92 | 0,114 |
| 75 | 26,3 % | 66,7 % (4/6) | 33,3 % | 2,53 | 0,045 |

La conclusion change d'un seuil à l'autre : le protocole impose alors de déclarer **non concluant**.

## 3. Conclusions, telles que le protocole les impose

| Sous-ensemble | Rapport au seuil 50 | Conclusion arrêtée d'avance |
|---|---|---|
| Inondations (20 positions) | 1,01 — inférieur à 1,2 | **Non corroborée.** Retirée de toute restitution comme instrument de priorisation pour les inondations ; la méthode est à reprendre. |
| Glissements (6 positions) | 1,92, mais inconstant selon le seuil | **Non concluant.** Hypothèse de travail, pas un résultat. |
| Ensemble (27 positions) | 1,17 — inférieur à 1,2 | **Non corroborée.** |

Aucune de ces conclusions n'a été reformulée : elles sont celles des trois bandes écrites avant le calcul.

> **Correction du 26 décembre 2026.** La première rédaction de ce tableau qualifiait l'ensemble de
> « non concluant ». C'était faux au regard de notre propre barème : 1,17 est inférieur à 1,2, donc
> la bande applicable est « non corroborée ». L'erreur a été relevée en faisant appliquer le barème
> par le script plutôt que par le rédacteur — c'est précisément la raison de l'avoir écrit d'avance.
> `scripts/valider_carte_t55.py` tranche désormais et enregistre sa conclusion en base, d'où la page
> et l'API la lisent.

## 4. Pourquoi, très probablement

Ce n'est pas un résultat absurde, et l'explication la plus simple est aussi la plus instructive.

**La carte classe le terrain à partir du relief** : pente, hauteur au-dessus du cours d'eau, bassin versant amont, à partir de FABDEM. Ce sont exactement les facteurs qui gouvernent un **glissement de terrain** — et c'est le seul aléa pour lequel le résultat va dans le bon sens.

Une **inondation urbaine à Abidjan** ne se produit pas d'abord parce que le terrain est bas : elle se produit parce que l'eau ne s'évacue pas. Capacité et obstruction des caniveaux, imperméabilisation, ouvrages busés, dépôts de déchets — aucun de ces facteurs n'est dans la carte v0. Sur un terrain largement plat, le relief seul n'a presque rien à dire.

**Et c'est précisément ce que le projet mesurait avant le recadrage.** La chaîne caniveaux — points de contrôle, relais, statut d'obstruction — a été placée au second plan par DEC-28. Le résultat de T55 suggère qu'elle portait l'information qui manque aujourd'hui à la prévision des inondations. Ce n'est pas un argument pour revenir en arrière à deux semaines de la présentation ; c'est un résultat à présenter.

### Deux faux coupables écartés

- **Carreaux peu bâtis.** `part_risque_pct` est une part de bâtiments : un carreau presque vide pourrait afficher 0 % sans rien dire du terrain. Vérifié : les observations non détectées sont dans des carreaux comptant **192 bâtiments en moyenne (minimum 62)**, contre 29 pour l'ensemble des carreaux du District. L'artefact est écarté — ce sont des carreaux bien bâtis que la carte classe à faible risque alors que l'inondation y a été constatée.
- **Choix généreux entre carreaux superposés.** Les couches de 100 m et 250 m se superposent ; retenir la part la plus élevée favorise la carte. En retenant la plus basse, le rapport à l'attendu tombe à 0,95 pour les inondations au seuil 75 et à 1,27 pour les glissements. La conclusion ne tient donc pas à ce choix : elle est la même, en pire.

## 5. Le calcul le plus favorable à la carte, pour mémoire

Sur les 29 observations sans dédoublonnage des positions — ce qui surestime la taille de l'échantillon et donc la significativité :

| Sous-ensemble | Seuil 50 : détection | Rapport | p |
|---|---|---|---|
| Ensemble (29) | 44,8 % | 1,29 | 0,170 |
| Inondations (20) | 35,0 % | 1,01 | 0,572 |
| Glissements (8) | 75,0 % | 2,16 | 0,024 |

Même dans cette version, **les inondations restent à 1,01**. Aucune façon de compter ne sauve ce résultat, et c'est pour cela qu'il est présenté comme acquis.

## 6. Les limites, qui restent entières

1. **18 des 27 positions sont à Attécoubé et Port-Bouët.** Ce résultat parle surtout de ces deux communes. C'est la limite la plus importante, et elle vaut dans les deux sens : elle n'autorise pas non plus à conclure que la carte est mauvaise ailleurs.
2. **Huit communes sur treize n'ont aucune observation** : Abobo, Adjamé, Anyama, Bingerville, Cocody, Plateau, Songon — et Yopougon n'en a qu'une. Pour elles, T55 ne conclut rien.
3. **Six positions pour les glissements** interdisent toute conclusion, favorable ou non.
4. Le dénominateur de la part d'aire est l'aire couverte par les carreaux, prise comme approximation du District.

## 7. Ce que cela change, concrètement

1. **Le classement de priorité des communes ne peut pas être présenté comme validé.** Sa composante de susceptibilité pèse 0,40 et n'est pas corroborée pour l'aléa qui représente 20 des 27 observations. Les mentions « Chiffres provisoires » restent, et une mention explicite du résultat de T55 doit être ajoutée.
2. **La carte reste utile pour les glissements**, à titre d'hypothèse, et c'est là qu'elle doit être présentée en premier.
3. **T50 (fiche méthode) devient plus urgente, pas moins** : il faut pouvoir dire quels paramètres ont produit ce résultat.
4. **À inscrire comme suite du projet** : ajouter à la carte un facteur d'évacuation des eaux, qui est l'information manquante. Les données de la chaîne caniveaux existent déjà dans le dépôt.
5. **T54 (tests de sensibilité des seuils)** prend tout son sens : les seuils de la carte (bassin ≥ 1 km², 2 m au-dessus du cours d'eau, pentes 5/8/15°) n'ont jamais été éprouvés, et ce sont eux qui produisent ce classement.

## 8. Comment le présenter le 9 janvier

Ne pas présenter la carte comme un résultat validé, et ne pas la cacher non plus. La position tenable, et elle est solide :

> *« Nous avons écrit un protocole de validation avant de regarder les résultats, nous l'avons appliqué, et il nous dit que notre carte fonctionne pour les glissements de terrain et pas pour les inondations. Nous savons pourquoi : notre carte décrit le relief, or une inondation urbaine à Abidjan dépend d'abord de l'évacuation des eaux. C'est l'information qu'il nous manque, nous savons où la chercher, et nous ne l'avons pas inventée pour faire bonne figure. »*

Une équipe qui annonce elle-même un résultat négatif qu'elle a cherché à établir honnêtement est dans une position **plus forte** qu'une équipe qui présente un résultat flatteur invérifiable. C'est la seule chose que ce projet pouvait démontrer en deux semaines, et il l'a démontrée.

---

*Reproductible : `app/services/` et les requêtes du présent document sur la base de démonstration. Voir [le protocole T22](T22_protocole_de_validation.md), [T51](../00-PILOTAGE/T51_LIMITES_COMMUNALES.md) et [le cahier des charges v2](../05-CAHIER-DES-CHARGES/cahier-des-charges-v2.md).*
