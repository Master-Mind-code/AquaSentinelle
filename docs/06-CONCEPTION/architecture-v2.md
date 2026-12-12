# Architecture v2 — chaîne prévention géographique (T20)

**Version de travail :** 12 décembre 2026  
**Statut :** rétro-conception du code présent sur `origin/main` (`8f6a173`). À confirmer après T18 et revue M2/M3.  
**Périmètre :** carte des susceptibilités, explication par bâtiment/quartier, classement de prévention. L'architecture générale du système historique reste dans [architecture.md](architecture.md).

> La chaîne fonctionne sur la carte v0, mais cela ne valide pas la qualité des couches ni la méthode. L'application doit afficher la réserve T55 et distinguer une susceptibilité spatiale d'une prévision d'événement.

## 1. Schéma de la chaîne

```mermaid
flowchart LR
    SRC[Jeux géomatiques v0<br/>sources, licence, dates] --> IMP[Import T17<br/>scripts/importer_carte_v0.py]
    IMP --> PG[(PostgreSQL + PostGIS<br/>staging T17 + modèle métier)]
    PG --> META[API /api/risque/meta<br/>provenance + état T55]
    PG --> QRY[Services de lecture<br/>zones_risque.py]
    PG --> PREV[Classement et<br/>anticipation de prévention<br/>tableau_prevention.py]
    QRY --> API[Routes FastAPI<br/>routes_risque.py]
    PREV --> API
    API --> PUB[Carte publique<br/>communes, quartiers, bâtiments, position]
    API --> DASH[Tableau de bord prévention<br/>carreaux, communes, export]
    T50[T50 méthode] -. documente .-> SRC
    T51[T51 qualité limites] -. corrige .-> PG
    T52[T52 scripts sources] -. reproductibilité .-> IMP
    T12[T12 sites constatés] -. complète .-> PG
    T22[T22 protocole antérieur] -. encadre .-> T55[T55 validation]
    T55 -. autorise statut validé .-> META
```

Les scripts qui produisent les rasters/couches de base ne sont pas tous présents dans le dépôt selon R-C9. L'import T17 sait charger la livraison fournie, mais ce n'est pas à lui seul une chaîne reproductible depuis les sources initiales. T52 est donc une dépendance de reprise.

## 2. Composants observés et responsabilités

| Étape / composant | Responsabilité constatée | Contrat / preuve |
|---|---|---|
| Sources géomatiques | Couches d'élévation, bâtiments, population, cours d'eau, limites et événements | Provenance générale inscrite dans le registre de couches ; détails de méthode à compléter par T50/T52. |
| Import T17 | Charge la livraison versionnée et conserve ses métadonnées, entités, attributs et géométries | `scripts/importer_carte_v0.py`, `t17_couche`, `t17_entite`, tables métier de `db/schema.sql`. |
| PostGIS | Stocke les entités, assure indexation spatiale et permet intersections, proximité et emprises | Tables `commune`, `batiment`, `carreau_risque`, `zone_debordement`, `cours_eau`, `site_constate`, `quartier`; index GiST. |
| Services cartographiques | Recherche commune, quartier, bâtiment ou position et produit des explications | `app/services/zones_risque.py`; les réponses portent avertissement et état de validation. |
| Service de prévention | Agrège les indicateurs, ordonne les communes/carreaux et prépare les exports et l'anticipation annoncée à 48 h | `app/services/tableau_prevention.py`; DEC-31 et DEC-32 gouvernent le score et le traitement des informations absentes. |
| API | Expose les contrats publics en lecture seule sous `/api/risque` | `app/routes_risque.py`; métadonnées, communes, carreaux, bâtiments, sites, quartiers, position, tableau et CSV. |
| Interfaces | Carte publique et tableau de bord présentent les résultats et leurs réserves | Pages publiques montées dans `app/main.py` ; les routes API servent les informations géographiques. La console React de suivi opérationnel est une surface distincte. |

## 3. Flux de requête

### Une personne cherche un bâtiment ou une position

1. La page ou le client appelle l'API de risque.
2. La route vérifie que la carte a été importée ; une carte absente produit une réponse 503 avec la consigne d'import.
3. Le service lit PostGIS et retourne la classe, la cause et les variables explicatives disponibles.
4. La réponse inclut la réserve « une susceptibilité n'est pas une prévision » et l'état non validé tant que T55 n'est pas terminée.

### Un service prépare ses priorités

1. Le tableau de prévention lit les couches chargées et les entrées de prévision météo disponibles.
2. Il calcule des priorités communales et des carreaux, avec la note et ses composantes visibles.
3. Il retourne une synthèse et des exports. Les entrées manquantes restent absentes, conformément à DEC-32 ; les valeurs de la carte restent provisoires jusqu'à T55.

## 4. Correspondance exigences → modules

| Besoin / exigence du cadrage existant | Fonction attendue | Module / stockage | État de preuve |
|---|---|---|---|
| B-04 : connaître les zones à risque | Consulter la carte et les détails par commune, bâtiment, position ou quartier | `/api/risque/*`, `zones_risque.py`, tables PostGIS | Fonction intégrée (T26/T28) ; données v0 non validées. |
| B-08 : cibler des actions préventives | Ordonner des carreaux et communes à examiner | `tableau_prevention.py`, `carreau_risque`, `commune` | T30 intégrée ; score défini par DEC-31 et limité par la qualité des entrées. |
| Explicabilité / transparence | Afficher pourquoi une zone est classée ainsi, les sources et l'état de validation | champs de `batiment`, `/meta`, fiche bâtiment | Présent dans le code ; seuils et qualité des données restent à établir (T50/T51/T55). |
| Reproductibilité | Régénérer les couches à partir des sources | scripts de production géomatique | Non démontré dans le dépôt actuel ; T52 reste à faire. |
| Validation indépendante | Comparer la carte à des sites documentés selon une méthode définie avant l'observation des résultats | `site_constate`, protocole T22, T55 | Bloqué par T12/T22 et corrections qualité. |

## 5. Garde-fous et limites

- **Pas de confusion entre susceptibilité et prévision.** Le modèle représente des conditions spatiales favorables ; il ne prédit pas la date d'une inondation.
- **Pas de chiffres v0 présentés comme faits.** Le registre `couche_carte` et les réponses API exposent l'état de validation ; la réserve est nécessaire jusqu'à T55.
- **Pas de lecture naïve des totaux communaux.** Les limites se recouvrent ; T51 doit précéder tout total par commune utilisé comme résultat.
- **Données manquantes distinctes de zéro.** Les antécédents non relevés restent inconnus ; ne pas convertir un `NULL` en absence d'événement.
- **Méthode documentée séparément.** Les seuils géomatiques ne sont pas justifiés par ce schéma d'architecture ; T50/T54 en portent la preuve.
- **Pas de validation circulaire.** Le protocole T22 doit être écrit et daté avant T55.
- **Pas de promesse de régénération sans T52.** Le chargement de la livraison n'est pas équivalent à la reconstruction des données source.

## 6. Points d'attention à transmettre

1. M1 : fournir T18 pour que chaque exigence indispensable soit reliée à un composant et à un critère d'acceptation.
2. M2 : partager T50/T51/T52 et préciser la chaîne reproductible, les clés de provenance et les agrégats à recalculer.
3. M3 : terminer T12 et établir T22 avant tout résultat T55.
4. M4 : après ces retours, finaliser le modèle, vérifier les liens exigence → module → donnée, puis compléter les éventuels contrats manquants sans ajouter de logique métier non demandée.

## 7. Critère d'achèvement T20

La chaîne SIG → PostGIS → services → API → interfaces est décrite à partir des modules réellement présents et les besoins de prévention sont reliés à ces modules. La validation finale de T20 demande une revue avec M1/M2/M3, car le cahier des charges T18, les corrections géomatiques et le protocole de validation peuvent modifier les responsabilités ou les flux.

## 8. Sources de vérification dans le dépôt

- Entrée FastAPI et routeurs : [`app/main.py`](../../app/main.py), [`app/routes_risque.py`](../../app/routes_risque.py).
- Données et import : [`db/schema.sql`](../../db/schema.sql), [`scripts/importer_carte_v0.py`](../../scripts/importer_carte_v0.py).
- Services : [`app/services/zones_risque.py`](../../app/services/zones_risque.py), [`app/services/tableau_prevention.py`](../../app/services/tableau_prevention.py).
- Contrôle et décisions : [`REVUE_GEOMATIQUE_T46.md`](../00-PILOTAGE/REVUE_GEOMATIQUE_T46.md), [`COMPTES_RENDUS/2026-12-01.md`](../00-PILOTAGE/COMPTES_RENDUS/2026-12-01.md), [`JOURNAL_DECISIONS.md`](../00-PILOTAGE/JOURNAL_DECISIONS.md), [`REGISTRE_RISQUES.md`](../00-PILOTAGE/REGISTRE_RISQUES.md).
