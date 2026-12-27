# T50 — Fiche méthode de la carte v0

**Tâche attribuée à :** M2 (géomaticien) · **Rédigée le 26 décembre 2026 par M1** · **État : partielle, et la part manquante est nommée**

> **Ce que cette fiche est, et ce qu'elle n'est pas.** La méthode de production de la carte n'a jamais été écrite. Plutôt que d'attendre, cette fiche la **reconstitue à partir de la donnée livrée** : les seuils ci-dessous ne sont pas cités de mémoire, ils sont mesurés sur les 958 210 bâtiments importés. C'est une méthode plus sûre qu'un souvenir, mais elle ne remplace pas les scripts de production (T52), qui seuls diraient *comment* les attributs ont été calculés. Ce qui ne peut venir que de M2 est signalé comme tel.

---

## 1. Sources, versions, licences

| Donnée | Source et version | Licence | Date des données |
|---|---|---|---|
| Relief (MNT) | FABDEM V1-2, Université de Bristol | **CC BY-NC-SA 4.0 — usage non commercial** | 2022 (base Copernicus DEM 2019) |
| Bâtiments | Google Open Buildings v3 | CC BY 4.0 | 2023 |
| Population | WorldPop Global2 | CC BY 4.0 | 2026 |
| Limites communales, hydrographie, quartiers | OpenStreetMap | ODbL | relevé 2026 |

**Conséquence de la licence FABDEM :** le relief étant sous licence non commerciale et à partage dans les mêmes conditions, **la carte v0 ne peut pas être exploitée commercialement**, et toute œuvre dérivée hérite de la même clause. C'est une contrainte structurelle du projet, pas une formalité.

Les limites communales ont été relevées sur les relations OpenStreetMap suivantes, toutes vérifiées en `admin_level=8` le 26/12/2026 : Abobo 3377895, Adjamé 3377835, Anyama 19619226, Attécoubé 3377820, Bingerville 19619220, Cocody 3363950, Koumassi 3377741, Marcory 3308780, Plateau 3308306, Port-Bouët 3377873, Songon 19619214, Treichville 3308305, Yopougon 3377881.

## 2. Ce que la carte produit

| Couche | Objets |
|---|---|
| Communes | 13 |
| Bâtiments classés | 958 210 |
| Carreaux de risque (100 m et 250 m) | 65 213 |
| Quartiers, cours d'eau, zones de débordement, sites constatés | livrés avec la carte |

Chaque bâtiment porte quatre attributs issus du relief — **pente (°), hauteur au-dessus du cours d'eau le plus proche (m), bassin versant amont (km²), hauteur (m)** — un effectif d'habitants (WorldPop), une **cause** et un **niveau** parmi `tres_eleve`, `eleve`, `faible`.

## 3. Les seuils, reconstitués depuis la donnée livrée

Mesure faite sur les 958 210 bâtiments : bornes observées de chaque attribut à l'intérieur de chaque classe de cause.

| Cause | Niveau | Bâtiments | Règle que la donnée révèle |
|---|---|---|---|
| pente forte (glissement) | très élevé | 1 441 | **pente ≥ 15,0°** (observé : 15,0 à 26,0) |
| fond de talweg | très élevé | 79 007 | **hauteur au cours d'eau ≤ 4,0 m** |
| zone basse au bord de la lagune | très élevé | 10 559 | hauteur ≤ 3,7 m, en bordure de lagune |
| débordement d'une rivière | très élevé | 6 184 | **hauteur ≤ 1,0 m et bassin amont ≥ 10,0 km²** |
| bas-fond près d'un talweg | élevé | 96 798 | hauteur ≤ 8,0 m et **pente ≤ 8,0°** |
| zone basse, cuvette ou canal | élevé | 41 711 | hauteur ≤ 14,5 m |
| pente moyenne | élevé | 40 867 | **8,0° ≤ pente ≤ 15,0°** |
| zone de débordement d'un cours d'eau | élevé | 21 919 | **hauteur ≤ 2,0 m et bassin amont ≥ 1,0 km²** |
| *(aucune cause)* | faible | 659 724 | aucun des critères ci-dessus |

Les seuils cités dans les documents antérieurs du projet — bassin ≥ 1 km², 2 m au-dessus du cours d'eau, pentes de 8 et 15° — sont donc **confirmés par la donnée**. La mesure en révèle deux de plus, jamais écrits nulle part : **10 km² et 1 m** pour le débordement de rivière, et **4 m** pour le fond de talweg.

### L'incohérence annoncée le 26/12 n'existe pas : vérification du 27/12

**Correction d'une erreur de cette fiche.** Sa première rédaction annonçait « 2 069 bâtiments qui
remplissent un critère de risque et sont pourtant classés faible », présentés comme inexplicables.
**C'était faux**, et l'erreur venait de ma méthode : j'avais compté comme fautifs des bâtiments qui
respectent en réalité la règle, parce que je testais chaque seuil isolément au lieu de tester la
règle complète de chaque classe.

Les seuils ont depuis été écrits dans un fichier de paramètres (`config/carte_v0.yaml`) et un audit
automatique les confronte à la carte (`scripts/auditer_carte_v0.py`). Résultat du 27/12/2026 :

> **0 écart sur 958 210 bâtiments.** Le classement livré respecte intégralement les seuils déclarés.

Le premier passage de l'audit en signalait 50 : des bâtiments de pente **exactement égale à 15,0°**
classés « pente moyenne » plutôt que « pente forte ». La pente livrée étant arrondie au dixième de
degré, les deux classes coexistent légitimement à la borne. Le contrôle utilise donc une comparaison
stricte, et la borne partagée est inscrite dans le fichier de paramètres — pas masquée en élargissant
une tolérance.

**Ce que cela établit, et ce que cela n'établit pas.** La règle de classement de la carte est
désormais écrite, exécutable et vérifiée automatiquement. Cela **ne dit pas que la carte est juste** :
T55 a établi le contraire pour les inondations. Les deux constats sont compatibles — une règle peut
être parfaitement appliquée et décrire le mauvais phénomène.

## 4. Traitements appliqués à l'import

L'import n'altère aucune géométrie livrée, à une exception documentée près.

1. **Aucune simplification, aucun tampon** : les géométries sont insérées telles quelles.
2. **Géométries dégénérées écartées** et comptées : le bilan d'import les renvoie, elles ne sont pas avalées en silence.
3. **Limites communales rendues disjointes (T51)** : les contours livrés se recouvraient sur 39,2 km². La correction retranche chaque recouvrement à la commune à laquelle ses bâtiments ne sont pas attribués. **Elle modifie la géométrie livrée** et c'est la seule qui le fasse. Voir [T51](../00-PILOTAGE/T51_LIMITES_COMMUNALES.md).
4. **Empreinte SHA-256** des fichiers importés, conservée dans le registre des couches : deux imports de la même carte sont distinguables.
5. **Toutes les couches marquées non validées** à l'import.

## 5. Reproductibilité : état réel

| Étape | Reproductible ? |
|---|---|
| Import de la carte dans la base | **Oui** — `scripts/importer_carte_v0.py`, versionné, avec empreinte et contrôles |
| Classement des communes par note de priorité | **Oui** — coefficients affichés dans l'interface, aucun ajusté sur un résultat |
| Correction des limites communales | **Oui** — `app/services/limites_communales.py`, quatre tests |
| Validation de la carte | **Oui** — `scripts/valider_carte_t55.py`, protocole antérieur |
| **Production des attributs de relief et des causes** | **Non** — les scripts n'ont pas été livrés (**T52**) |

**Le maillon manquant est le premier de la chaîne.** Tout ce que l'application fait de la carte est reproductible ; la carte elle-même ne l'est pas. Un tiers ne pourrait pas la refaire à partir de nos documents.

## 6. Ce qui reste, et à qui

**À M2, par ordre d'importance :**

1. **Livrer les scripts de production (T52).** Sans eux, les 2 069 cas inexpliqués restent inexpliqués et la carte n'est pas reproductible.
2. **Corriger les limites communales à la source** (`couches/communes.geojson`). La correction à l'import répare l'usage, pas la donnée.
3. **Éprouver les seuils en sensibilité (T54)** : que devient le classement si le seuil passe de 2 à 1 ou 3 m, de 15 à 12 ou 18° ? C'est la première question technique d'un jury, et le résultat négatif de la validation la rend plus pressante.
4. Confirmer ou corriger les deux seuils que cette fiche a découverts dans la donnée (10 km² / 1 m, et 4 m).

**Lecture d'ensemble.** La validation (T55) a établi que la carte n'est pas corroborée pour les inondations. Cette fiche montre pourquoi c'était prévisible : **tous les critères de la carte, sans exception, portent sur le relief ou la proximité de l'eau.** Aucun ne porte sur l'évacuation des eaux. Pour un glissement de terrain, le relief suffit — et c'est le seul aléa où la carte tient. Pour une inondation urbaine, il manque la moitié du problème.

---

*Mesures faites le 26 décembre 2026 sur la base de démonstration (`main` `bcb2365`). Voir le [registre des sources](../99-SOURCES/registre-des-sources.md), [T51](../00-PILOTAGE/T51_LIMITES_COMMUNALES.md), [T55](../08-TESTS/T55_resultat_validation.md) et la [revue géomatique T46](../00-PILOTAGE/REVUE_GEOMATIQUE_T46.md).*
