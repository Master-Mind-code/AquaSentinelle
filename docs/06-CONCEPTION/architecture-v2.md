# T20 — Architecture technique v2 du recadrage prévention

**Membre responsable :** M4 (Nethania) · **État :** livrable technique refait pour revue d’équipe · **Relevé du dépôt :** 12 décembre 2026, `origin/main` `8f6a173`

**Chaîne demandée :** SIG → PostGIS → API → interfaces.

**Dépendance administrative :** T18 (cahier des charges v2) est encore « À faire » dans le fichier v1.2. La traçabilité ci-dessous utilise les besoins B-04/B-08, décisions DEC-27 à DEC-33 et livraisons T17/T26/T28/T30 présentes. Elle devra être complétée avec les exigences numérotées de T18.

> **Limite de l’architecture actuelle :** le logiciel permet déjà de consulter et d’expliquer les couches v0. Cela ne valide ni les seuils, ni les limites communales, ni les chiffres. Les résultats cartographiques restent provisoires jusqu’à T55; les sources et la méthode dépendent encore de T50/T51/T52.

## 1. Vue d’ensemble

```mermaid
flowchart LR
    subgraph SOURCES[Sources ouvertes et documentation]
      RELIEF[FABDEM V1-2]
      BATS[Google Open Buildings v3]
      POP[WorldPop 2026]
      OSM[OpenStreetMap]
      EVENTS[Événements datés M3 / T13]
    end

    subgraph PRODUCTION[Production et import SIG]
      GEN[Scripts de production géomatique<br/>T52 à livrer]
      PACK[Livraison cartographique v0<br/>fichiers + dictionnaire]
      IMPORT[Import applicatif T17<br/>scripts/importer_carte_v0.py]
    end

    subgraph DATA[PostgreSQL + PostGIS]
      REG[Registre de provenance<br/>couche_carte]
      STAGE[Arrivée T17<br/>t17_couche / t17_entite]
      MODEL[Modèle métier spatial<br/>commune · bâtiment · carreau<br/>cours d'eau · quartier · sites]
      EVT[(evenement — branche T13<br/>pas encore fusionnée dans main)]
    end

    subgraph SERVICE[Application FastAPI]
      ZR[app/services/zones_risque.py<br/>lecture spatiale et explication]
      TP[app/services/tableau_prevention.py<br/>priorités et anticipation]
      ROUTES[app/routes_risque.py<br/>API publique /api/risque]
      PAGES[app/routes_citoyen.py<br/>pages /risque et tableau]
    end

    subgraph UI[Interfaces]
      MAP[Carte de susceptibilité<br/>bâtiment / position / quartier]
      DASH[Tableau de bord<br/>communes · carreaux · 48 h]
      CSV[Exports CSV]
    end

    RELIEF --> GEN
    BATS --> GEN
    POP --> GEN
    OSM --> GEN
    GEN --> PACK --> IMPORT
    IMPORT --> REG
    IMPORT --> STAGE
    IMPORT --> MODEL
    EVENTS -. import T13 distinct .-> EVT
    MODEL --> ZR
    MODEL --> TP
    EVT -. après intégration .-> TP
    ZR --> ROUTES
    TP --> ROUTES
    ZR --> PAGES
    TP --> PAGES
    ROUTES --> MAP
    PAGES --> MAP
    PAGES --> DASH
    ROUTES --> CSV

    T50[T50 méthode et sources] -. documente .-> GEN
    T51[T51 qualité des couches] -. qualifie/corrige .-> MODEL
    T12[T12 sites constatés] -. alimente .-> MODEL
    T22[T22 protocole daté avant T55] --> T55[T55 validation]
    MODEL --> T55
    T55 -. statut validé seulement après résultat .-> REG
```

Le diagramme sépare ce qui existe dans `main` de la branche événementielle T13 non fusionnée. Il montre aussi que l’import T17 en base n’est pas la même chose que la régénération des couches depuis les sources : le second flux dépend de T52.

## 2. Modules réellement présents

| Couche | Modules/fichiers | Entrées et sorties | Responsabilité / limite |
|---|---|---|---|
| Sources et méthode | Sources ouvertes citées dans l’addendum T45; registre T08; T50 | Relief, bâtiments, population, cours d’eau, limites, données historiques → couches analysées | Les scripts amont complets et paramètres de production ne sont pas encore dans le dépôt (T52); les règles géomatiques sont à justifier (T50). |
| Import | `scripts/importer_carte_v0.py`; `app/services/carte_v0.py` | Fichiers versionnés et import → tables PostGIS et registre | T17 est terminé. L’import normalise certaines géométries et compare des agrégats; il ne remplace pas la correction à la source des anomalies T51/T52. |
| Stockage | `db/schema.sql`; `app/db.py` | Tables T17, modèle spatial et index géographiques | PostgreSQL/PostGIS, géométries en 4326, GiST sur les géométries; registre `couche_carte.valide=false` tant que la validation n’est pas acquise. |
| Lecture cartographique | `app/services/zones_risque.py` | Requêtes SQL spatiales → résultats par commune, bâtiment, quartier, position, carreau et site | Lecture seule; contrôle de l’emprise, du niveau de détail et du statut de validation. Une susceptibilité n’est pas une prévision. |
| Classement / anticipation | `app/services/tableau_prevention.py` | Couches PostGIS + prévisions disponibles → note de priorité, carreaux à examiner, synthèse et anticipation 48 h | DEC-31 affiche des coefficients décidés par l’équipe, non calibrés; DEC-32 garde les antécédents absents comme inconnus. Les totaux communaux restent compromis par T51. |
| API HTTP | `app/routes_risque.py` | `/api/risque/*` → JSON/GeoJSON/CSV | Contrats publics, validation des paramètres, réponse 503 si la carte n’est pas chargée; état et réserve v0 présents dans les réponses. |
| Pages publiques | `app/routes_citoyen.py`; gabarit unifié `app/templates/index.html`; `app/static/risque.js` | `/risque` et `/risque/tableau-de-bord` → cartes, explications et tableaux | Rendu serveur et scripts statiques; le gabarit `index.html` sert plusieurs pages via un paramètre `page`. La console React sert les opérateurs et est distincte de la carte publique. |
| Événements (extension M3) | `scripts/importer_evenements.py`, table `evenement`, service et route ajoutés sur `origin/feat/t13-base-evenements` | Fichier événementiel M3 → chronologie/API et tableau | Commit `03c4a6e`, pas fusionné dans `main` au relevé. Ne pas le décrire comme déployé avant revue/fusion. Bilans humains non vérifiés et événements non localisés sont masqués/exclus de la validation spatiale dans cette branche. |
| Validation scientifique | T50, T51, T12, T22, T55; T54 si maintenue | Sources + données corrigées + sites → protocole et indicateurs | Ce n’est pas un calcul automatique déjà livré. Le protocole doit précéder T55 et les résultats défavorables doivent aussi être publiés. |

## 3. Parcours de données détaillé

### 3.1 Construire et importer les couches

1. M2 documente les sources, licences, dates, seuils et la méthode dans T50; il place scripts et paramètres de production dans le dépôt via T52.
2. Les fichiers sources sont transmis à l’import T17 avec leur commit/version, dictionnaire de champs, CRS et empreintes.
3. `scripts/importer_carte_v0.py` appelle le service d’import, enregistre métadonnées et géométries dans PostGIS, et maintient l’indicateur de validation à faux.
4. Les contrôles internes d’import signalent les incohérences visibles dans les fichiers; ils ne certifient pas l’adéquation de la carte aux inondations réelles.

### 3.2 Lire et expliquer les résultats

1. La page publique appelle les endpoints de `/api/risque` selon le besoin de consultation.
2. `app/routes_risque.py` valide les paramètres et utilise une transaction de base.
3. `zones_risque.py` interroge PostGIS, produit des géométries GeoJSON et expose les causes/variables disponibles; l’emprise des requêtes est bornée.
4. Les réponses indiquent l’état v0 et la réserve de susceptibilité. La fiche bâtiment expose les champs disponibles, mais ne transforme pas une valeur absente en valeur nulle.
5. Les pages `/risque` et `/risque/tableau-de-bord` présentent respectivement la carte/fiches et les priorités/synthèses; les exports passent par les endpoints CSV.

### 3.3 Valider la méthode et les données

Les tâches T50/T51/T52 (M2) établissent méthode, qualité et reproductibilité; T12/T22 (M3) établissent les sites et le protocole; T55 calcule et publie les résultats selon ce protocole. L’application peut être utilisée pour mettre en place la validation avant T55, mais son statut ne doit pas passer à « validé » par une simple importation, un test logiciel ou une revue de l’interface.

## 4. Traçabilité architecture → besoin/livrable

T18 doit encore fournir les exigences indispensables numérotées. La table ci-dessous fait la traçabilité avec les éléments officiels déjà présents, sans créer de nouveaux identifiants d’exigence.

| Besoin / décision / tâche | Exigence fonctionnelle dans la chaîne | Composants responsables | Critère / état constaté |
|---|---|---|---|
| B-04; T26 | Lire le classement par commune, quartier, bâtiment et position | `routes_risque.py` → `zones_risque.py` → PostGIS | T26 est terminé; tests associés existent sur `main`. La carte v0 reste provisoire. |
| T28; DEC-29 | Montrer carte, explication et statut de validation | `/risque`, API `/meta`, service cartographique, `couche_carte` | T28 terminé; réserve v0 prévue dans les réponses et les pages. |
| B-08; T30; DEC-31 | Trier les communes et zones de prévention, anticiper à 48 h, expliquer le score | `tableau_prevention.py`, couches agrégées, interface tableau | T30 terminé; coefficient explicite et comparatif, pas un risque absolu ni un résultat calibré. |
| DEC-32; R-C2 | Traiter un historique absent comme donnée non relevée | `tableau_prevention.py`, sites/événements | Le code redistribue les pondérations sur les mesures disponibles; T12 doit compléter les quatre communes prioritaires. |
| T17; T50/T52 | Charger une donnée sourcée, datée et régénérable | script d’import + registre + tables PostGIS | Import terminé; provenance source incomplète et chaîne amont à rendre reproductible. |
| T51; R-C1 | Empêcher des conclusions erronées dues aux limites qui se recouvrent | M2, données `commune`/`batiment`, requêtes/agrégats | Non résolu : ne pas afficher des totaux communaux comme faits avant correction et recalcul. |
| T12/T22/T55; R-C2/R-C4 | Évaluer spatialement la carte selon un protocole antérieur | sites et événements, méthode externe et pipeline de validation | Bloqué par sites incomplets et protocole; T22 doit précéder T55. |
| T13 (branche M3 distante) | Enregistrer et exposer des événements datés et localisés en limitant les bilans non sourcés | Importeur, table `evenement`, endpoint `/api/risque/evenements`, tableau | Disponible sur `origin/feat/t13-base-evenements`, non intégré dans `main`; revue/fusion requise. |
| DEC-28; T31 | Maintenir la chaîne caniveaux comme fonction locale secondaire | Gabarits publics, parcours QR, modèle observation | L’interface de `branche-nethania` met désormais la carte et les priorités devant les niveaux historiques; le parcours QR reste disponible. La vérification de non-régression dépend encore de la suite pytest avec PostGIS. |

## 5. Limites à ne pas masquer

- **Données non validées :** T55 manque. La mention provisoire doit rester sur carte, fiche, tableau et exports.
- **Limites qui se recouvrent :** T51 manque. Les totaux et rangs par commune peuvent double-compter des bâtiments.
- **Seuils non justifiés :** T50/T54 manquent. Le diagramme n’est pas une preuve de validité de la méthode.
- **Régénération incomplète :** T52 manque. Réimporter les fichiers déjà produits ne remplace pas leur reconstruction indépendante.
- **Observations incomplètes :** T12/T22 manquent. Les sites existants sont déséquilibrés entre communes; un absence de site relevé n’est pas absence d’événement.
- **Événements T13 hors tronc :** la nouvelle table et son interface ne sont pas encore dans `main`; l’architecture principale ne doit pas s’y référer comme à du code déployé.
- **Référentiels différents :** `zone` de l’ancien module d’alerte et `commune` du module de susceptibilité ne sont pas automatiquement reliés; le lien reste à concevoir dans le périmètre T29.

## 6. Revue d’acceptation T20

Le critère v1.2 demande que **chaque module soit relié à une exigence**. Avec les informations disponibles, les composants T17/T26/T28/T30, les interfaces de prévention, la validation géomatique et l’extension événementielle T13 sont reliés aux besoins/tâches/décisions listés au §4. Pour clore T20 formellement, M1 doit fournir T18 afin de remplacer cette traçabilité provisoire par un lien pour chacune des exigences indispensables. M2 doit relire les modules SIG/PostGIS; M3 doit confirmer événements, observations et protocole.

## 7. Sources de vérification

- Entrée et routeurs : [`app/main.py`](../../app/main.py), [`app/routes_risque.py`](../../app/routes_risque.py), [`app/routes_citoyen.py`](../../app/routes_citoyen.py).
- Données et import : [`db/schema.sql`](../../db/schema.sql), [`scripts/importer_carte_v0.py`](../../scripts/importer_carte_v0.py), [`app/services/carte_v0.py`](../../app/services/carte_v0.py).
- Services et interface : [`app/services/zones_risque.py`](../../app/services/zones_risque.py), [`app/services/tableau_prevention.py`](../../app/services/tableau_prevention.py), [`app/templates/index.html`](../../app/templates/index.html), [`app/static/risque.js`](../../app/static/risque.js).
- Extension T13 non fusionnée : branche `feat/t13-base-evenements` et fichiers indiqués au §2.
- Cadrage et garde-fous : [`addendum-encadreur-2026-12.md`](../01-CADRAGE/addendum-encadreur-2026-12.md), [`REVUE_GEOMATIQUE_T46.md`](../00-PILOTAGE/REVUE_GEOMATIQUE_T46.md), [`JOURNAL_DECISIONS.md`](../00-PILOTAGE/JOURNAL_DECISIONS.md), [`REGISTRE_RISQUES.md`](../00-PILOTAGE/REGISTRE_RISQUES.md).
