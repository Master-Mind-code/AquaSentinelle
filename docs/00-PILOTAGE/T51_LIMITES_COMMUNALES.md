# T51 — Contrôle et correction des limites communales

**Fait par :** M1 (chef d'équipe) le 26 décembre 2026 · **Tâche attribuée à :** M2 · **Exigence :** EP-18
**Relevé :** base de démonstration, `main` `75b72e0`, PostGIS 16-3.4

---

## 1. Ce que disait le registre des risques, et en quoi c'était faux

R-C1 énonçait : *« Totaux par commune faux par double comptage. […] Un bâtiment dans un recouvrement est compté deux fois. Tout total par commune présenté aujourd'hui est donc faux d'une quantité inconnue. »*

**Cet énoncé était faux**, et il a conduit l'équipe à s'interdire pendant plusieurs semaines de citer des chiffres qui étaient en réalité exacts.

Vérification faite le 26/12/2026 :

| Contrôle | Résultat |
|---|---|
| Nombre de `commune_id` distincts portés par un bâtiment | **1** — la colonne est à valeur unique |
| Somme des compteurs `commune.batiments` | **958 210** |
| Nombre réel de bâtiments importés | **958 210** — identiques |

Dans le modèle métier, chaque bâtiment porte un `commune_id` unique qui vient de **l'attribution faite à la source**, pas d'un calcul géométrique (`app/services/carte_v0.py`, l'attribut `commune` du fichier de bâtiments). Aucun bâtiment n'a jamais été compté deux fois.

**Leçon de pilotage.** Un risque inscrit au registre a la même autorité qu'un fait tant que personne ne le vérifie. Celui-ci a coûté une interdiction inutile. Un énoncé de risque doit porter la vérification qui le fonde, ou être marqué comme non vérifié.

## 2. Le défaut réel

Les limites étaient bien défectueuses, mais sur **le dessin**, pas sur les comptes :

| Paire | Recouvrement |
|---|---|
| Abobo ∩ Anyama | 36,123 km² |
| Bingerville ∩ Cocody | 3,030 km² |
| Bingerville ∩ Koumassi | 0,057 km² |

Conséquences mesurées :

- **59 468 bâtiments** tombaient dans le contour dessiné d'une commune qui n'était pas la leur
- La question « dans quelle commune suis-je ? » avait **deux réponses** sur 39,2 km² du District — ce qui touche directement `GET /api/risque/position`, c'est-à-dire la fonction la plus consultée par un habitant

### Origine

Les treize contours viennent d'OpenStreetMap. Vérification faite auprès de l'API OSM le 26/12/2026 sur les relations concernées : **toutes sont en `admin_level=8`**, donc bien des communes — l'hypothèse d'un mélange de niveaux administratifs (commune contre sous-préfecture) est écartée.

La différence est ailleurs : les dix communes urbaines portent des identifiants à sept chiffres et les attributs `type=boundary` / `place=suburb`, tandis qu'Anyama (19619226), Bingerville (19619220) et Songon (19619214) sont des relations plus récentes, sans ces attributs, et dont les tracés n'ont pas été raccordés aux précédents. Le recouvrement est donc **une incohérence de la source**, pas un artefact de notre traitement : l'import insère la géométrie telle quelle, sans simplification ni tampon.

## 3. La règle de correction, et pourquoi elle n'est pas arbitraire

Le point délicat d'une correction de limites est le choix du bénéficiaire. Ici, **la donnée tranche d'elle-même** : dans chaque zone de recouvrement, l'attribution des bâtiments est massivement d'un seul côté.

| Zone | Bâtiments attribués d'un côté | de l'autre | Décision |
|---|---|---|---|
| Abobo ∩ Anyama | 54 182 à **Anyama** | 177 à Abobo | la zone revient à Anyama ; retranchée à Abobo |
| Bingerville ∩ Cocody | 4 219 à **Bingerville** | 43 à Cocody | la zone revient à Bingerville ; retranchée à Cocody |
| Bingerville ∩ Koumassi | 0 | 0 | aucun bâtiment ne départage → centre le plus proche |

**Règle retenue :** *la zone de recouvrement revient à la commune à laquelle ses bâtiments sont attribués, et elle est retranchée de l'autre.* L'attribution de la source fait autorité ; le polygone est le défaut. À défaut de bâtiment pour départager, la zone revient à la commune dont le centre est le plus proche du centre de la zone — règle géométrique, déterministe, sans préférence.

**Garde-fou.** Une correction qui amputerait une commune de plus de 35 % de son aire **s'arrête avec une explication** au lieu de s'appliquer : au-delà, ce n'est plus un défaut de tracé mais une erreur de limites, qui doit être instruite à la main. Sans ce garde-fou, une limite grossièrement fausse ferait disparaître une commune du District sans que personne ne s'en aperçoive.

## 4. Résultat

| Mesure | Avant | Après |
|---|---|---|
| Paires de communes qui se recouvrent | 3 | **0** |
| Bâtiments dans le contour d'une autre commune | 59 468 | **1 258** (−97,9 %) |
| Bâtiments hors de tout contour communal | 0 | 34 |
| Somme des compteurs par commune | 958 210 | **958 210 — inchangée** |
| Aire d'Abobo | 130,0 km² | 93,9 km² |
| Aire de Cocody | 121,7 km² | 118,7 km² |

**Aucun chiffre publié ne change**, et le classement de priorité est identique (Yopougon, Port-Bouët, Koumassi, Abobo) : la correction porte sur la géométrie, pas sur les effectifs. C'est la conséquence directe du point 1.

**Ce qui reste imparfait, et qui est dit :** 1 258 bâtiments restent dans le contour d'une commune voisine et 34 ne sont dans aucun contour. Ce sont des imprécisions de tracé en bordure, d'un ordre de grandeur sans effet sur un agrégat communal (0,13 % et 0,004 % du bâti). Elles ne sont pas corrigées parce qu'aucune règle fondée sur la donnée ne permet de le faire — les corriger supposerait de redessiner les limites, ce qui relève de la source.

## 5. Où la correction se trouve

- `app/services/limites_communales.py` — la correction, sa règle et son garde-fou
- `app/services/carte_v0.py`, étape 5 bis — appelée à chaque import, avant tout contrôle ; le bilan d'import renvoie `limites_corrigees`
- `tests/test_limites_communales.py` — quatre tests : aucun recouvrement, aucun effectif modifié, un bâtiment ne relève que d'une commune, et une amputation excessive est refusée

Suite de tests complète après intégration : **130 passés, 3 échoués** (les trois échecs OpenCV du poste, R-C10, sans rapport).

## 6. Ce qui reste à faire, et par qui

**M2 — à corriger à la source.** Ce module répare à l'import ; il ne dispense pas de corriger `couches/communes.geojson`. Tant que la source est fausse, toute reprise de la carte par un tiers repart du défaut. La correction amont consiste à raccorder les tracés d'Anyama, Bingerville et Songon à ceux des dix communes urbaines.

**À inscrire dans la fiche méthode (T50)** : la provenance des limites, la date de relevé OSM, et le fait qu'une correction de recouvrement est appliquée à l'import avec la règle ci-dessus.

---

*Voir [le registre des risques](REGISTRE_RISQUES.md) (R-C1, requalifié), [le cahier des charges v2](../05-CAHIER-DES-CHARGES/cahier-des-charges-v2.md) (EP-18) et [la revue géomatique T46](REVUE_GEOMATIQUE_T46.md).*
