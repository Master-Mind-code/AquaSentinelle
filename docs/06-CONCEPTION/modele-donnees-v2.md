# T19 — Modèle de données v2 d’AquaSentinelle CI

**Membre responsable :** M4 (Nethania) · **État :** livrable technique refait pour revue d’équipe · **Relevé du dépôt :** 12 décembre 2026, `origin/main` `8f6a173`

**Périmètre de conception :** prévention géographique sur les 13 communes du District d’Abidjan, avec approfondissements à Attécoubé, Koumassi, Port-Bouët et au bassin Bonoumin–Palmeraie à Cocody (note d’addendum T45).

**Dépendance administrative :** T18 (cahier des charges v2) est encore « À faire » dans le fichier v1.2. Le modèle ci-dessous couvre les exigences et décisions disponibles dans le dépôt; la matrice finale devra être rapprochée de T18 avant acceptation de T19.

> **Statut des données :** ce modèle décrit la structure et les flux techniques, pas la validité de la carte v0. Les nombres et classements cartographiques restent provisoires jusqu’à T55. Les recouvrements de limites communales empêchent actuellement de présenter les agrégats par commune comme des comptes exacts (R-C1/T51).

## 1. Finalité et périmètre des données

Le noyau prévention répond à quatre besoins identifiables dans les documents déjà présents : consulter la susceptibilité spatiale d’un lieu (B-04, T26/T28), expliquer le classement d’un bâtiment (« pourquoi ici », T28), prioriser des lieux d’intervention et suivre les conditions prévues à 48 h (B-08, T30), puis comparer les couches à des événements/sites documentés avec une méthode fixée à l’avance (T12/T22/T55).

Le modèle conserve aussi les données de terrain historiques relatives aux caniveaux : points de contrôle, relais, observations et étiquettes. DEC-28 place cette chaîne **au second plan**. Elle reste une source locale distincte et ne doit pas être confondue avec les événements d’inondation/glissement servant à documenter ou valider la carte.

Les seules sources admises par l’addendum T45 sont les publications en ligne et les données ouvertes, conservées avec date, version, licence et référence. Les couches explicitement citées sont FABDEM V1-2, Google Open Buildings v3, WorldPop 2026 et OpenStreetMap; la fiche T50 et le registre T08 doivent apporter les références documentaires complètes.

## 2. Vue conceptuelle

```mermaid
erDiagram
    COUCHE_CARTE ||--o{ T17_ENTITE : "conserve les entités source"
    COMMUNE ||--o{ BATIMENT : "rattache"
    COMMUNE ||--o{ QUARTIER : "référence"
    COMMUNE o|--o{ SITE_CONSTATE : "rattache"
    CARREAU_RISQUE }o..o| COMMUNE : "commune calculée par centroïde"
    EVENEMENT }o..o| COMMUNE : "rattachement contrôlé à l'import T13"
    ZONE ||--o{ POINT_CONTROLE : "regroupe"
    POINT_CONTROLE ||--o{ OBSERVATION : "reçoit"
    RELAIS o|--o{ OBSERVATION : "soumet"
    OBSERVATION ||--o{ ETIQUETTE : "peut recevoir"

    COUCHE_CARTE {
      text nom PK
      text version
      text sources
      text licence
      text date_donnees
      boolean valide
      text empreinte
    }
    COMMUNE {
      text id PK
      text nom UK
      text methode
      geometry contour
      integer population
      integer population_risque
    }
    BATIMENT {
      bigint id PK
      text commune_id FK
      text niveau
      text cause
      real habitants
      real pente_deg
      real hauteur_cours_eau_m
      real bassin_amont_km2
      geometry contour
    }
    SITE_CONSTATE {
      integer id PK
      text site
      text commune_id FK
      text type
      text source
      geometry position
    }
    EVENEMENT {
      text ref PK
      date debut
      date fin
      text commune_id
      text type
      text source
      boolean localise
      geometry position
    }
    OBSERVATION {
      bigint id PK
      text point_id FK
      integer relais_id FK
      timestamptz recu_le
      text classe
      text statut
    }
```

Les relations pleines sont présentes dans le schéma intégré sur `main`. La relation en pointillés vers `EVENEMENT` décrit le modèle T13 observé sur la branche distante `origin/feat/t13-base-evenements` (commit `03c4a6e`), pas un changement déjà intégré à `main`. `EVENEMENT.commune_id` reste volontairement sans clé étrangère dans cette proposition : l’importeur contrôle la commune, et l’import en bloc de la carte ne doit pas supprimer ou bloquer l’historique indépendant.

## 3. Modèle logique et dictionnaire

### 3.1 Provenance et étage d’arrivée T17

| Table | Rôle et attributs principaux | Intégrité / limite |
|---|---|---|
| `couche_carte` | Registre métier par couche : nom, version, sources, licence, date des données, état `valide`, nombre d’objets, empreinte et date d’import | `valide` vaut `false` par défaut. C’est le garde-fou consulté par l’API; cela ne prouve pas que les métadonnées sont complètes. |
| `t17_couche` | Métadonnées de la livraison source : libellé, catégorie, format, type géométrique, CRS, résolution, commit, chemins, dictionnaire JSONB, nombre d’entités | La livraison et sa référence sont identifiables séparément de la projection métier. |
| `t17_entite` | Identifiant source, commune source, attributs JSONB, géométrie générique en 4326 et commit source | Unicité `(couche_id, source_id)`; indexes GiST, GIN et `(couche_id, commune)`. Étage de conservation, pas source directe de toutes les lectures API. |

La provenance n’est pas entièrement reliée ligne par ligne aux tables métier : `batiment` et `carreau_risque`, par exemple, n’ont pas de clé vers `couche_carte` ou `t17_entite`. T50/T52 doivent permettre de décider si la version par couche suffit ou si une relation de provenance par import/objet est nécessaire.

### 3.2 Géographie et susceptibilité

| Table | Données conservées | Relations et règles |
|---|---|---|
| `commune` | `id`, nom, `osm_id`, méthode `relief/plate`, contour MultiPolygon, totaux de bâtiments et population, parts exposées | Contour indexé GiST. Les recouvrements connus invalident l’usage des totaux avant T51. Agrégats stockés à réconcilier avec les bâtiments après correction. |
| `batiment` | Commune, niveau `tres_eleve/eleve/faible`, cause, estimation d’habitants, pente, hauteur au-dessus du cours d’eau (HAND), bassin amont, hauteur/altitude, présence dans zone de débordement, date de construction optionnelle, polygone | FK `commune_id`; index GiST sur contour et index `(commune_id, niveau)`. Des champs NULL signifient « non mesuré/inconnu », pas zéro. |
| `carreau_risque` | Taille 100 ou 250 m, nombre de bâtiments, part et nombre d’habitants exposés, cause, contour MultiPolygon | N’a pas de FK commune; certaines requêtes affectent la commune à partir du centroïde. Ce calcul est ambigu dans des limites qui se recouvrent. |
| `zone_debordement` | Polygones classés niveau 1 ou 2 | Les seuils de hauteur qui définissent les niveaux doivent être expliqués par T50. |
| `cours_eau` | Bassin amont en km² et tracé MultiLineString | Seuil de bassin documenté dans le code à justifier par T50; géométrie indexée GiST. |
| `quartier` | Nom, type, rang, rattachement communal optionnel, référence OSM, point | Point seulement, pas polygone de quartier. Une recherche de voisinage ne décrit pas une limite administrative. |
| `site_constate` | Site, commune optionnelle, type inondation/glissement, source, point | Utilisé par le calcul des sites documentés et la validation; pas de date de fait, de date d’observation ou de statut de vérification. T12/T22 doivent préciser son usage. |

### 3.3 Événements et observations : deux notions distinctes

Le suivi T19 demande explicitement événements et observations. Les structures ne doivent pas être fusionnées :

| Notion | Implémentation constatée | Traitement dans le modèle v2 |
|---|---|---|
| Site constaté de validation | `site_constate` sur `main`, point spatial et source, sans date | Reste une référence spatiale succincte. Ne suffit pas pour établir la chronologie ni la fiabilité d’un événement. |
| Événement daté | Table `evenement` et importeur dans `origin/feat/t13-base-evenements`, non présents sur `main` à la date du relevé | Intégrer après revue/fusion T13. Champs observés : référence, début/fin, commune/libellé, lieu, type, bilan humain, pluie, source et date de consultation, état de localisation, point, date d’import. |
| Observation terrain de caniveau | `observation`, liée à `point_controle` et éventuellement `relais`; réponses, photo, avis, statut de validation et champs d’analyse IA | Domaine local secondaire de DEC-28. Ne constitue pas un constat historique d’inondation et ne valide pas directement la susceptibilité de la carte. |
| Preuve/document source | Pas de table générique d’archives identifiée dans le schéma actuel | La source URL, date de consultation et copie archivée sont contrôlées pour les bilans de l’événement T13; le registre documentaire complet reste à préciser via T08/T18. |

La branche T13 protège les bilans humains : un bilan non vérifié n’est pas renvoyé par l’API; un événement non localisé peut figurer dans une chronologie mais pas servir à une validation spatiale. Ne pas présenter ces comportements comme déjà déployés tant que la branche n’est pas fusionnée.

### 3.4 Données opérationnelles conservées au second plan

`zone` est le pivot du modèle historique de surveillance et d’alerte, tandis que `commune` porte les géométries du recadrage cartographique. Ces entités ne sont pas interchangeables : `zone` peut couvrir des villes hors du District, alors que la carte v0 couvre 13 communes. Le lien entre identifiants/contours de ces deux référentiels n’est pas encore formalisé; le suivi l’associe au travail ultérieur T29.

`point_controle` représente un repère de terrain; `observation` garde la mesure soumise; `etiquette` conserve le jugement de plusieurs évaluateurs. Ce sous-modèle reste dans le dépôt, mais son rôle dans le projet actuel est de fournir une donnée locale complémentaire, pas de remplacer le modèle de susceptibilité.

## 4. Sources de données et cycle de vie

```mermaid
flowchart LR
    OPEN[Sources ouvertes datées et licenciées] --> T17[Livraison et import T17]
    T17 --> STAGE[t17_couche / t17_entite]
    T17 --> DOMAIN[Tables spatiales métier]
    DOMAIN --> API[Services et API de lecture]
    EVENTS[Base événements M3 / T13 distant] -. import séparé .-> EVENTTABLE[evenement, si T13 fusionné]
    EVENTS --> DOMAIN
    T50[T50 méthode et provenance] -. documente .-> OPEN
    T51[T51 contrôles qualité] -. corrige/qualifie .-> DOMAIN
    T52[T52 scripts de production] -. rend reproductible .-> T17
    T12[T12 sites constatés] --> VALID[T22 protocole préalable]
    DOMAIN --> VALID
    VALID --> T55[T55 validation publiée avec résultats positifs ou négatifs]
```

| Étape | Entrée → sortie | Responsable / preuve attendue |
|---|---|---|
| Source et méthode | Jeux ouverts documentés → registre complet source/version/licence/date | M2, T50; T08 pour les références archivées. |
| Production | Relief et autres données → couches dérivées et paramètres | M2, T52; un autre membre doit pouvoir régénérer la carte. |
| Import | Fichiers livrés et commit source → PostGIS | T17 est marqué terminé; l’import teste géométries et cohérence de comptages internes. Il ne corrige pas les limites à la source. |
| Contrôles | Couches importées → anomalies explicitées/corrigées | M2, T51; recouvrements, densité/population, dates, géométries. |
| Références | Sources d’événements/sites → tables de validation | M3, T12; commencer par Yopougon, Abobo, Cocody et Anyama. |
| Validation | Protocole daté avant résultat → indicateurs de validation | M3 T22 avant M2/M3 T55. Publier le résultat même s’il est défavorable. |

## 5. Règles d’intégrité, limites et arbitrages ouverts

1. Les géométries sont stockées en EPSG:4326; les tables de lecture spatiale ont des index GiST.
2. Les classes et méthodes sont contraintes par le schéma; les champs inconnus restent NULL, jamais remplacés par zéro.
3. Les imports T17 et événements ont des cycles de vie distincts. Un rechargement de la carte ne doit pas effacer l’historique événementiel.
4. `couche_carte.valide=false` bloque la présentation de la carte comme validée; la réserve T55 doit rester visible dans pages et exports.
5. Aucun agrégat par commune n’est présenté comme un compte exact avant correction T51, puisque des limites se recouvrent.
6. Un événement non localisé et une observation de caniveau ne sont pas des preuves équivalentes pour T55.

| Question non tranchée | Pourquoi elle compte | Décision / entrée attendue |
|---|---|---|
| Quelles sont les exigences indispensables T18 et leurs critères? | Critère officiel T19: « couvre toutes les exigences indispensables » | M1 livre T18; M4 ajoute une ligne du modèle ou justifie hors périmètre pour chaque exigence. |
| Faut-il une entité séparée pour les preuves et leurs versions? | Sources, dates de consultation et archives doivent être auditables | Revue T08/T13/T18; ne pas ajouter de colonnes sans accord. |
| Comment relier `zone` à `commune`? | Ancien moteur d’alerte et nouvelle géographie ont des référentiels différents | Arbitrer avec T29; aucun lien géographique ne doit être supposé. |
| Les chiffres agrégés sont-ils recalculés ou importés? | Une différence entre détail et agrégat peut fausser le tableau de bord | Préciser la source de vérité et le contrôle après T51/T52. |
| Quels objets servent réellement à T55? | `site_constate` est peu daté; `evenement` arrive dans T13 séparément | M3 fixe T12/T22/T55 et les règles de localisation/validation. |

## 6. Correspondance de couverture disponible pour T19

| Besoin ou décision déjà documenté | Entités concernées | Couverture / preuve |
|---|---|---|
| B-04 : connaître les zones à risque | `commune`, `batiment`, `carreau_risque`, `quartier`, `zone_debordement`, `cours_eau` | API T26 par commune/quartier/bâtiment/position; carte T28; demeure provisoire avant T55. |
| B-08 : repérer où agir d’abord | `commune`, `carreau_risque`, population exposée | Tableau T30 et exports; totaux communaux à corriger T51. |
| DEC-29 : aucun chiffre v0 sans réserve | `couche_carte.valide`, métadonnées, statut dans les réponses | Présent sur `main`; validation effective attendue T55. |
| DEC-31/32 : note explicable, valeur manquante distincte de zéro | agrégats commune et fonction de priorité | Implémenté dans `tableau_prevention.py`; coefficients sont une décision d’équipe affichée, pas des mesures calibrées. |
| T12/T22/T55 : référence terrain et validation | `site_constate`, `evenement` (T13 distant), observations/protocole | Couverture partielle; T12, T22 et T55 restent à faire. |
| DEC-28 : caniveaux au second plan | `zone`, `point_controle`, `observation`, `etiquette` | Modèle conservé; T31 réorganise l’interface pour mettre carte et prévention en premier, tout en préservant le parcours QR. |

La couverture finale des exigences EF/ENF ne peut pas être certifiée sans T18. Ce livrable est néanmoins un MCD/MLD concret des composants intégrés, compare les changements T13 disponibles et rend visibles les lacunes qui doivent être arbitrées avant une migration de schéma.

## 7. Sources vérifiables

- Schéma intégré : [`db/schema.sql`](../../db/schema.sql); import cartographique : [`app/services/carte_v0.py`](../../app/services/carte_v0.py), [`scripts/importer_carte_v0.py`](../../scripts/importer_carte_v0.py).
- Requêtes et explication : [`app/services/zones_risque.py`](../../app/services/zones_risque.py), [`app/services/tableau_prevention.py`](../../app/services/tableau_prevention.py), [`app/routes_risque.py`](../../app/routes_risque.py).
- Données terrain : tables `zone`, `point_controle`, `observation`, `etiquette` de `db/schema.sql` et fonctions `app/services/points.py`.
- Extension non fusionnée à la date du relevé : branche GitHub `feat/t13-base-evenements`, commit `03c4a6e`, fichiers `db/schema.sql`, `scripts/importer_evenements.py`, `app/routes_risque.py`, `app/services/tableau_prevention.py`, `tests/test_evenements.py`.
- Cadrage et limites : [`addendum-encadreur-2026-12.md`](../01-CADRAGE/addendum-encadreur-2026-12.md), [`REVUE_GEOMATIQUE_T46.md`](../00-PILOTAGE/REVUE_GEOMATIQUE_T46.md), [`JOURNAL_DECISIONS.md`](../00-PILOTAGE/JOURNAL_DECISIONS.md), [`REGISTRE_RISQUES.md`](../00-PILOTAGE/REGISTRE_RISQUES.md).
