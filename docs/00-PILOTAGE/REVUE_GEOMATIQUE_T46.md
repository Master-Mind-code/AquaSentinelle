# T46 — Revue du travail géomatique (carte v0)

**Compte rendu de revue.** Grille de contrôle du guide de pilotage du chef d'équipe (section 6.1),
appliquée à la carte v0 des 13 communes du District d'Abidjan produite par M2.

- Revue documentaire initiale : 10 novembre 2026, sur la page publiée et les fichiers de données.
- **Revue complétée le 1er décembre 2026** avec les constats issus de l'import réel en base
  (T17), qui a fait apparaître des défauts qu'une lecture de la page ne pouvait pas montrer.
- Objectif : améliorer la carte, pas juger la personne. Chaque constat a une suite décidée.

> **Statut de la carte v0 : non validée.** Aucun chiffre de cette carte ne doit être présenté
> comme un fait avant T55 (DEC-29). L'application l'indique déjà sur chaque page qui les affiche.

---

## 1. Grille de contrôle — les six règles

| # | Règle | Respectée ? | Constat |
|---|---|---|---|
| 1 | Chaque couche a une source, une date, une version et une licence | 🟠 en partie | Les sources sont connues et pertinentes (FABDEM V1-2, Google Open Buildings v3, WorldPop 2026, OSM) mais le relevé n'est pas formalisé couche par couche. T50 est à 20 %. L'import T17 a créé le registre `couche_carte` (sources, licence, date, empreinte SHA-256) : le réceptacle existe, il reste à le remplir complètement |
| 2 | Chaque seuil est justifié (référence ou test de sensibilité) | 🔴 non | Les seuils (bassin ≥ 1 km², 2 m au-dessus du cours d'eau, pentes 5/8/15°, lissage à 100 m) ne sont documentés nulle part. C'est le point le plus exposé devant un jury : la carte classe 31 % des bâtiments à risque sans que personne puisse dire pourquoi ce chiffre plutôt qu'un autre. T50 (fiche méthode) et T54 (tests de sensibilité) |
| 3 | Un autre membre peut régénérer le résultat avec les scripts | 🟠 en partie | Les scripts de production de la carte ne sont pas dans le dépôt (T52, à faire). **En revanche l'import est désormais reproductible** : `scripts/importer_t17.py` est épinglé sur le commit `5f3f172` et compare l'empreinte de chaque fichier à l'arbre GitHub. La chaîne aval est donc rejouable, la chaîne amont non |
| 4 | La validation est calculée selon un protocole fixé avant de voir les résultats | 🔴 non | Aucun protocole écrit, aucun indicateur publié. T22 doit fixer le protocole **avant** T55. L'ordre compte : un protocole écrit après avoir vu les résultats ne vaut rien |
| 5 | Les résultats mauvais sont publiés au même titre que les bons | ⏳ sans objet | Aucun indicateur n'est encore produit. À tenir dès T55 |
| 6 | Les chiffres affichés sont identiques dans la carte, l'application et le rapport | 🟠 à surveiller | L'application lit maintenant les mêmes couches que la carte, via PostGIS : les chiffres ne peuvent plus diverger par recopie. Reste le rapport, non rédigé |

## 2. Constats par point

| Point | Constat | Niveau | Suite décidée | Tâche |
|---|---|---|---|---|
| Couverture | 13 communes, 958 210 bâtiments, résultat au niveau du bâtiment avec fiche « pourquoi ici » | **Point fort** | Garder : c'est la base de toute la solution | — |
| Données | FABDEM (relief sans bâtiments ni arbres), Google Open Buildings, WorldPop 2026, OSM : choix pertinents et ouverts | **Point fort** | Citer versions et licences | T50 |
| Licence FABDEM | CC BY-NC-SA : usage non commercial, partage à l'identique | À surveiller | Compatible avec un projet académique. Mentionner sur chaque carte — **déjà affiché** par l'application | T50 |
| Méthode | Seuils et méthode « plate » non documentés | **À corriger** | Fiche méthode puis tests de sensibilité | T50, T54 |
| Validation | 22 sites constatés, concentrés sur Port-Bouët, Koumassi, Marcory, Treichville, Attécoubé. **Aucun** à Cocody, Yopougon, Abobo, Anyama | **Bloquant** | Compléter les sites, puis valider. Voir §3 : ce manque a une conséquence directe sur le classement | T12 puis T55 |
| Part exposée | 31 % des bâtiments et 30 % des habitants en risque élevé ou très élevé : une carte qui classe beaucoup de surface en « élevé » doit prouver qu'elle distingue vraiment | À vérifier | Indicateur de concentration : part des sites en zone élevée comparée à la part de surface | T55 |
| Population | Habitants par bâtiment anormaux : Songon 1,4 · Plateau 2,0 · Bingerville 2,5, contre 9,6 à Yopougon | À vérifier | Contrôle qualité et comparaison RGPH 2021 | T51 |
| Dates | Bâtiments 2023, population 2026, sites 2009-2025 | À signaler | Dates indiquées sur la carte — **fait** ; à reprendre dans le rapport | T50, T38 |
| Reproductibilité | Pas de scripts ni de paramètres partagés | **À corriger** | Scripts dans le dépôt Git | T52 |
| Intégration | Démonstration autonome, pas encore dans l'application | Normal au 10/11 | **Levé** : les couches sont importées en PostGIS et lues par l'API et les pages | T17, T26 |

## 3. Constats nouveaux, apparus à l'import (T17)

Ces quatre défauts n'étaient pas visibles sur la page publiée. Ils sont le principal apport de
cette revue et justifient à eux seuls d'avoir importé la carte avant de la présenter.

| Constat | Niveau | Suite décidée | Tâche |
|---|---|---|---|
| **Recouvrements entre limites de communes** : Abobo/Anyama ≈ 36,1 km², Bingerville/Cocody ≈ 3,0 km², Bingerville/Koumassi ≈ 0,057 km². Un bâtiment situé dans un recouvrement est compté dans deux communes | **Bloquant** pour tout total par commune | M2 corrige les limites avant qu'un total par commune soit présenté. Tant que ce n'est pas fait, les totaux par commune sont des ordres de grandeur, pas des chiffres | T51 |
| **416 géométries d'analyse auto-intersectantes**, normalisées à l'import par `ST_MakeValid` | À corriger à la source | La correction à l'import est un pansement : M2 doit produire des géométries valides, sinon chaque réimport répète la réparation | T52 |
| **32 enregistrements de pente/HAND sans anneau polygonal exploitable**, écartés à l'import | À corriger à la source | Comprendre pourquoi ces 32 objets sont dégénérés | T52 |
| **8 communes sur 13 sans aucun site constaté** — conséquence mesurée : en comptant ce manque comme « zéro antécédent », le tableau de bord faisait reculer Yopougon (541 792 habitants exposés, le plus du District) du 1ᵉʳ au 3ᵉ rang | **Bloquant** | Deux suites : (1) l'application déclare désormais la mesure « non relevée » et répartit son coefficient sur les autres, au lieu de pénaliser une commune non visitée ; (2) M3 complète les sites, en couvrant **en priorité** Yopougon, Abobo, Cocody et Anyama | T12, T30 |

## 4. Arbitrage des priorités

Ordre imposé à M2 et M3, du plus urgent au moins urgent. Le critère est simple : d'abord ce qui
rend un chiffre présentable, ensuite ce qui l'améliore.

1. **T51 — contrôles qualité** (limites qui se recouvrent, habitants par bâtiment anormaux).
   Bloque tout total par commune, donc tout le tableau de bord. *Échéance dépassée le 19/11.*
2. **T50 — fiche méthode** (seuils, licences, versions, dates). Bloque la défense de la méthode.
   *Échéance dépassée le 13/11, à 20 %.*
3. **T12 — compléter les sites constatés**, Yopougon, Abobo, Cocody, Anyama d'abord. Bloque T55.
4. **T52 — reproductibilité** (scripts et paramètres dans le dépôt).
5. **T22 — protocole de validation**, à écrire **avant** de voir les résultats de T55.
6. **T54 — tests de sensibilité** des seuils.
7. **T57 — livraison GeoPackage + dictionnaire.** Priorité abaissée : l'import fonctionne déjà
   depuis les fichiers publiés, le GeoPackage reste utile pour la transmissibilité mais ne bloque
   plus le back-end.

## 5. Ce qui reste à faire porter par le chef d'équipe

- Tenir la règle DEC-29 : aucun chiffre de la carte v0 présenté comme un fait avant T55.
- Vérifier à chaque livraison que les six règles de la grille sont repassées.
- Ne pas laisser T50 et T51 glisser davantage : ce sont les deux tâches qui tiennent la crédibilité
  de l'ensemble du travail géomatique.

---
*Revue conduite par M1 (chef d'équipe). À discuter avec M2 et M3 à la réunion du lundi.
Voir [le journal des décisions](JOURNAL_DECISIONS.md) et [le registre des risques](REGISTRE_RISQUES.md).*
