# Modèle de données v2 — prévention géographique (T19)

**Version de travail :** 12 décembre 2026  
**Statut :** brouillon technique établi à partir de `origin/main` (`8f6a173`). À compléter après réception de T18 et revue des tâches T50/T51/T52/T12.  
**Périmètre :** données géographiques du recadrage prévention. Le modèle historique des alertes et des relevés de caniveaux reste décrit dans [modele-donnees.md](modele-donnees.md).

> **Réserve de validité :** la carte v0 est une donnée de travail. `couche_carte.valide` est faux par défaut et les nombres visibles restent provisoires jusqu'à la validation T55. Ce document décrit la structure et les traitements présents dans le dépôt ; il ne valide pas les données géographiques.

## 1. Besoin et acteurs de données

Le modèle sert trois usages :

1. expliquer à un habitant pourquoi un bâtiment ou un quartier est classé dans une zone de susceptibilité ;
2. aider les services à repérer des carreaux et communes où examiner les besoins de prévention ;
3. conserver la provenance des couches et les éléments nécessaires à leur validation.

Les exigences de cadrage T18 restent à confirmer. Dans les documents actuellement intégrés, ces usages se rattachent aux besoins B-04 (connaître les zones à risque), B-08 (prioriser des actions de prévention) et aux décisions DEC-27 à DEC-33.

## 2. Vue logique

```mermaid
erDiagram
    COUCHE_CARTE ||--o{ T17_ENTITE : conserve
    COMMUNE ||--o{ BATIMENT : contient
    COMMUNE ||--o{ QUARTIER : rattache
    COMMUNE ||--o{ SITE_CONSTATE : reference
    BATIMENT }o--o| ZONE_DEBORDEMENT : intersecte
    COURS_EAU }o--o{ BATIMENT : explique_proximite
    CARREAU_RISQUE }o--o| COMMUNE : attribue_par_centroide

    COUCHE_CARTE {
      text nom PK
      text version
      text sources
      text licence
      text date_donnees
      boolean valide
      text empreinte
      timestamptz importe_le
    }
    COMMUNE {
      text id PK
      text nom
      text methode
      geometry contour
      integer batiments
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
    CARREAU_RISQUE {
      integer id PK
      smallint taille_m
      integer batiments
      integer population
      integer population_risque
      text cause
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
    QUARTIER {
      integer id PK
      text nom
      text commune_id FK
      text osm
      geometry position
    }
```

Le diagramme montre les principales entités du flux prévention, pas toutes les tables de l'application. `t17_couche` et `t17_entite` sont des tables d'arrivée de la livraison T17 ; `commune`, `batiment`, `carreau_risque`, `zone_debordement`, `cours_eau`, `site_constate` et `quartier` sont les tables utilisées par les lectures métier.

## 3. Dictionnaire fonctionnel

| Entité | Rôle observé | Provenance / limite |
|---|---|---|
| `couche_carte` | Registre des couches utilisées par l'application : version, sources, licence, date des données, nombre d'objets, empreinte et état de validation | `valide=false` par défaut. Registre requis pour distinguer disponibilité et validation. |
| `t17_couche` | Inventaire de la livraison source T17, format, CRS, résolution, commit, chemins et dictionnaire | Conservation de la structure de livraison et de sa référence Git. |
| `t17_entite` | Géométries et attributs sources conservés en JSONB avant projection métier | Table d'arrivée générique ; elle n'est pas la source directe de toutes les requêtes publiques. |
| `commune` | Limites et agrégats calculés par commune : méthode, bâtiments et population exposés | Les limites présentent des recouvrements connus ; les agrégats par commune ne doivent pas être traités comme des comptes validés avant T51. |
| `batiment` | Géométrie, classe de susceptibilité et éléments explicatifs (`cause`, pente, HAND, bassin, altitude, population estimée) | La fiche « pourquoi ici » lit ces attributs. Certaines valeurs NULL signifient non mesuré ; il ne faut pas les remplacer par zéro. |
| `carreau_risque` | Agrégat spatial à 100 m ou 250 m, utile à la carte et au classement des lieux à examiner | La commune d'un carreau est déduite du centroïde dans une requête ; les recouvrements de limites peuvent rendre l'affectation ambiguë avant T51. |
| `zone_debordement` | Polygones issus de classes de proximité verticale au cours d'eau | Seuils de classe à justifier dans T50 ; couche non validée. |
| `cours_eau` | Tracés calculés et surface du bassin amont | Le seuil minimal de bassin indiqué par le commentaire du schéma doit être justifié dans T50. |
| `site_constate` | Événements observés, avec type, source, position et rattachement communal | Couverture partielle ; T12 doit compléter prioritairement Yopougon, Abobo, Cocody et Anyama. Un site constaté n'est pas automatiquement une vérité exhaustive. |
| `quartier` | Référentiel de recherche des quartiers, avec nom, commune éventuelle et point | Géométrie ponctuelle : les résultats « autour du quartier » décrivent un voisinage, pas une limite officielle. |

### Événement et observation : écart entre le besoin T19 et le schéma actuel

Le suivi T19 cite explicitement les **événements** et les **observations**. Le schéma actuel regroupe les deux notions dans `site_constate`, qui ne conserve que `site`, `type`, `source`, `position` et le rattachement communal. Il n'a pas de date de l'événement, de date de collecte ni d'état de vérification. On ne peut donc pas reconstruire à partir de cette table seule quand le fait s'est produit, quand il a été documenté, ni selon quelle validation.

La cible conceptuelle à confirmer après T18 est de distinguer :

| Concept v2 proposé | Attributs minimaux à confirmer | Motif |
|---|---|---|
| Événement constaté | identifiant, type, lieu, date ou intervalle de l'événement, source documentaire, référence de la source, commune si attribuable | Éviter de confondre le lieu d'un fait et le document qui en parle ; permettre les recoupements temporels. |
| Observation / preuve | identifiant, événement associé si connu, observateur ou organisme, date de collecte, type de preuve, référence vers la pièce, statut et méthode de validation | Conserver la provenance et permettre d'appliquer le protocole T22 sans écraser les sources initiales. |

Ce sont des **propositions de modélisation**, pas des colonnes déjà présentes ni des exigences approuvées. M3 doit confirmer les champs nécessaires au protocole et M1 doit confirmer les critères de T18 avant de transformer cette cible en MLD définitif. Il ne faut pas fabriquer des dates ou des validations manquantes pour remplir ces attributs.

## 4. Flux des données et règles d'intégrité

1. **Livraison géomatique → arrivée T17.** `scripts/importer_carte_v0.py` enregistre les couches d'arrivée, leurs attributs et géométries en préservant les références de la livraison.
2. **Projection vers le modèle métier.** Les tables cartographiques utilisées par les services permettent les recherches spatiales par commune, bâtiment, carreau, site et quartier. La provenance générale des couches est exposée par `/api/risque/meta`.
3. **Lecture et explication.** `app/services/zones_risque.py` fournit les lectures de carte et les réponses détaillées ; `app/services/tableau_prevention.py` calcule la synthèse et le classement de prévention à partir des données importées et des décisions DEC-31/DEC-32.
4. **Garde de validation.** Les réponses portent l'état de validation et un avertissement. Aucun écran ou export ne doit présenter les valeurs de v0 comme des faits établis avant T55.

Règles présentes dans le schéma :

- identifiants et contraintes de domaine pour le niveau de susceptibilité, la méthode communale, les tailles de carreaux et les types d'événement ;
- géométries PostGIS en EPSG:4326 et index GiST sur les principales géométries consultées ;
- index métier sur bâtiment/commune/niveau et sur la recherche de nom de quartier ;
- attributs sources conservés en JSONB dans l'étage T17 ;
- `commune_id` des bâtiments référence `commune(id)` ; les autres rattachements affichés dans les requêtes ne sont pas tous garantis par une clé étrangère.

## 5. Écarts et décisions à obtenir

| Sujet | Constat dans le dépôt | Suite nécessaire |
|---|---|---|
| Exigences de référence | T18 est encore indiquée comme préalable à T19 dans le suivi ; le cahier des charges v2 n'est pas disponible dans `main` à la date du relevé | M1 confirme les entités, attributs et critères d'acceptation indispensables. |
| Limites communales | Recouvrements Abobo/Anyama et autres paires connus (R-C1) | M2 traite T51 ; recalculer et comparer les agrégats après correction. |
| Méthode de classement | Les commentaires du schéma donnent des seuils, mais leur justification n'est pas inscrite dans les données | M2 documente T50 ; T54 doit mesurer la sensibilité si maintenue au suivi. |
| Validation terrain | Sites constatés absents dans plusieurs communes majeures | M3 complète T12, puis applique un protocole T22 daté avant T55. |
| Reproductibilité | Les scripts ayant produit les couches source ne sont pas tous dans le dépôt selon R-C9 | M2 livre T52 ; documenter la chaîne de génération et les versions. |
| Traçabilité par ligne | `t17_entite` conserve source/commit, tandis que les tables métier ne portent pas systématiquement l'identifiant de la couche source | À arbitrer pour la v2 du schéma : ajouter un lien explicite si nécessaire, sans casser l'import existant. |
| Comptages agrégés stockés | Plusieurs nombres sont stockés sur `commune` et `carreau_risque` en plus des entités détaillées | Préciser la procédure de recalcul, la date et la cohérence après T51/T52. |

### Critère d'achèvement T19

Ce brouillon couvre les entités et relations visibles dans le dépôt pour le flux prévention. T19 ne peut être déclaré final qu'après : (a) rapprochement des exigences T18, (b) revue des corrections T50/T51/T52, (c) validation des relations et champs par M2, et (d) vérification que chaque exigence indispensable est représentée ou explicitement hors périmètre.

## 6. Sources de vérification dans le dépôt

- Schéma : [`db/schema.sql`](../../db/schema.sql), tables ajoutées pour T17 et carte v0.
- Import : [`scripts/importer_carte_v0.py`](../../scripts/importer_carte_v0.py).
- Requêtes cartographiques : [`app/services/zones_risque.py`](../../app/services/zones_risque.py).
- Tableau de bord : [`app/services/tableau_prevention.py`](../../app/services/tableau_prevention.py).
- Contrat HTTP : [`app/routes_risque.py`](../../app/routes_risque.py).
- Réserves et priorités : [`REVUE_GEOMATIQUE_T46.md`](../00-PILOTAGE/REVUE_GEOMATIQUE_T46.md), [`JOURNAL_DECISIONS.md`](../00-PILOTAGE/JOURNAL_DECISIONS.md), [`REGISTRE_RISQUES.md`](../00-PILOTAGE/REGISTRE_RISQUES.md).
