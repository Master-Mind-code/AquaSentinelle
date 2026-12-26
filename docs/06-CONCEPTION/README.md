# Phase 6 — Conception fonctionnelle et technique

**Objectif de la phase.** Documenter comment le système est construit et pourquoi il l'est ainsi,
de manière à ce qu'un tiers puisse le comprendre sans lire le code.

**État :** 🟢 produite le 25 octobre 2026 — **à relire par l'équipe**, en particulier les
justifications de choix techniques, qui sont reconstituées.

## Livrables de la phase

| Document | Contenu |
|---|---|
| [architecture.md](architecture.md) | Vue d'ensemble, couches, 3 flux principaux, **justification des 9 choix techniques** (DEC-16), 7 principes d'architecture, 5 dettes constatées |
| [modele-donnees.md](modele-donnees.md) | MCD, dictionnaire des **21 tables et 1 vue** par domaine, vocabulaires contrôlés, 6 règles d'intégrité, 5 écarts |
| [diagrammes.md](diagrammes.md) | Machine à états d'une alerte, 2 diagrammes de séquence, arbre de décision du score, table de traçabilité code ↔ diagramme |
| [api.md](api.md) | Vue d'ensemble des 5 surfaces exposées, mécanismes de sécurité vérifiés, 6 points restants |
| [API_CONSOLE.md](API_CONSOLE.md) | **Rédigé par l'équipe.** Contrat détaillé de l'API de la console opérateur `/api/v1/op` : session, CSRF, codes d'erreur, exemples JSON réels. **Fait foi** sur ces sujets |
| [modele-donnees-v2.md](modele-donnees-v2.md) | **T19 — version revue le 12/12.** Modèle spatial intégré, sous-modèle terrain secondaire, extension T13 non fusionnée et traçabilité des limites. À rapprocher des exigences T18. |
| [architecture-v2.md](architecture-v2.md) | **T20 — version revue le 12/12.** Chaîne SIG → PostGIS → API → interfaces, modules reliés aux besoins/tâches présents et changements T13 distingués de `main`. T18 doit compléter la traçabilité formelle. |

Les **diagrammes de cas d'utilisation** sont en [phase 3](../03-BESOINS/cas-utilisation.md), avec les
acteurs et les scénarios. Ils ne sont pas repris ici.

## Écart par rapport au plan initial

Le plan prévoyait un dossier `diagrammes/` et des documents séparés pour le protocole terrain et les
maquettes. Les diagrammes dynamiques ont été réunis dans un seul fichier, plus simple à lire et à
tenir à jour. **Restent à produire :**

- `protocole-terrain.md` — les 3 couches des points de contrôle. La matière existe entièrement dans
  `Points_de_controle_AquaSentinelle_CI.docx` ; c'est un travail de mise en forme.
- `maquettes.md` — parcours utilisateur par rôle et écrans correspondants, à dériver des 31 gabarits
  existants et des personas.

## Ce que la rétro-conception a révélé

Documenter un système déjà construit n'est pas un exercice formel : **quatre éléments de conception
existaient dans le code sans être écrits nulle part**, et trois défauts n'étaient pas identifiés.

**Des qualités non documentées, donc fragiles :**

1. **La séparation `src/` (règles pures) / `app/services/` (orchestration)** — c'est elle qui rend
   possibles les 48 tests automatiques. Règle à respecter : toute logique de décision va dans `src/`.
2. **Les caniveaux bouchés n'abaissent pas les seuils de crue de fleuve**, seulement ceux de la
   pluie — c'est juste, et c'est une finesse qu'aucun document ne mentionnait.
3. **`clock_timestamp()` est utilisé au lieu de `now()`** pour mesurer la latence, parce que `now()`
   est figé au début de la transaction PostgreSQL et aurait donné une mesure fausse.
4. **La péremption des statuts est calculée à la lecture, jamais stockée** : aucun risque d'oubli de
   mise à jour.

**Des défauts qui n'étaient pas identifiés :**

1. **Les noms de modules ne correspondent pas à leur contenu** : `routes_terrain.py` contient des
   pages opérateur, et le parcours du relais est dans `routes_public.py`.
2. **Deux interfaces opérateur en parallèle** (26 routes HTML, 24 routes JSON) à maintenir ensemble.
3. **Aucune migration versionnée** : impossible de connaître la version d'une base existante.

## Corrections apportées aux phases précédentes

La rétro-conception a invalidé quatre affirmations des documents produits plus tôt. Elles ont été
corrigées à la source, et sont listées ici parce qu'un lecteur qui aurait lu les versions
précédentes doit le savoir.

| Affirmation corrigée | Réalité vérifiée |
|---|---|
| « La latence n'a jamais été mesurée » (ENF-01) | Le système la mesure (`alerte.latence_ms`, via `clock_timestamp()`), l'agrège et l'affiche avec l'objectif 60 s. **Seule manque une mesure consignée dans un livrable** |
| « Aucune limitation des tentatives de connexion » | Elle existe : **5 échecs par IP sur 10 minutes**, puis 429, dans `app/web.py` — et non dans `app/securite.py`, où elle avait été cherchée |
| « Pas de limitation de débit sur les routes publiques d'écriture » | `POST /signaler` et `POST /aide` sont limités par appareil |
| « Aucun test automatique d'autorisation » (ENF-11) | `tests/test_api_op.py` en contient : accès refusé sans session, CSRF refusé, 401 avant 403, limitation après échecs. **Reste vrai pour les 36 routes Jinja opérateur** |

Deux éléments majeurs avaient en outre échappé à l'analyse initiale : **la console opérateur en SPA
React** (`frontend/`, décision DEC-18 de l'équipe) et le fichier de tests `tests/test_api_op.py`,
qui porte le total à **48 tests** et non 33. Les comptages ont été mis à jour dans l'ensemble des
documents.

## Collision de numérotation résolue

Deux décisions portaient le numéro **DEC-18** : celle de l'équipe (console opérateur en SPA React)
et celle écrite le 25 octobre sur la visée professionnelle du projet.

**La décision de l'équipe conserve DEC-18**, parce qu'elle est référencée dans le code à trois
endroits (`app/main.py`, `app/routes_api_op.py`, `frontend/README.md`) et dans API_CONSOLE.md.
La visée professionnelle devient **DEC-25**, et toutes les références ont été mises à jour.

**Règle à tenir désormais** : avant d'ouvrir une décision, vérifier le dernier numéro utilisé dans
le [journal](../00-PILOTAGE/JOURNAL_DECISIONS.md). Un numéro cité dans le code ne se renumérote pas.

---
*Voir [l'index](../00-PILOTAGE/INDEX.md) et [l'état des lieux](../00-PILOTAGE/ETAT_DES_LIEUX.md).*
