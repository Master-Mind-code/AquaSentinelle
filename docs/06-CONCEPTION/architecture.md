# Architecture technique

Phase 6 — document 1 sur 4. Produit le 25 octobre 2026.

## Méthode : rétro-conception assumée

Ce document est **dérivé du code existant**, pas l'inverse. Chaque élément décrit a été vérifié dans
les fichiers, et chaque affirmation peut être retrouvée à sa source. Un diagramme qui ne correspond
pas au code est pire que pas de diagramme : la règle appliquée ici est qu'aucune boîte ne figure sur
un schéma si elle n'existe pas dans le dépôt.

Les justifications de choix techniques de la section 4 sont **reconstituées** (DEC-16) : elles
expliquent pourquoi chaque choix est défendable, mais seule l'équipe sait si c'est la raison qui l'a
réellement guidée. À relire et confirmer.

---

## 1. Vue d'ensemble

```mermaid
flowchart TB
    subgraph EXT [Sources externes]
        CHIRPS[CHIRPS<br/>pluie observée]
        OM[Open-Meteo<br/>prévision 5 modèles]
        IMERG[IMERG Early<br/>hors score]
        GLOFAS[GloFAS<br/>débit 7 jours]
        OLLAMA[Ollama / Gemma<br/>vision, local]
    end

    subgraph CLIENTS [Interfaces]
        PUB[Pages publiques<br/>carte, prévention]
        REL[Parcours relais<br/>QR, photo]
        SPA[Console opérateur React<br/>SPA sous /console/]
        OPE[Console opérateur Jinja<br/>maintenue pendant la transition]
        API[API JSON<br/>/api/v1/op]
        BOT[Bot Telegram]
        ESP[Capteur ESP32<br/>optionnel]
    end

    subgraph APP [Application FastAPI]
        ROUTES[Routes HTTP<br/>84 points d'entrée]
        SERVICES[Services<br/>17 modules d'orchestration]
        REGLES[Règles pures<br/>src/ sans accès base]
        CYCLE[Cycle horaire<br/>collecte → score → alerte]
    end

    subgraph SORTIE [Diffusion]
        SMS[SMS<br/>Africa's Talking<br/>ou passerelle Android]
        TG[Telegram]
        CONSOLE[Trace console<br/>toujours]
    end

    DB[(PostgreSQL + PostGIS<br/>21 tables, 1 vue)]

    EXT --> CYCLE
    CLIENTS --> ROUTES
    ROUTES --> SERVICES
    CYCLE --> SERVICES
    SERVICES --> REGLES
    SERVICES --> DB
    SERVICES --> SORTIE
    OLLAMA -.->|second regard<br/>asynchrone| SERVICES
```

## 2. Les couches, et pourquoi cette séparation est le point fort du projet

| Couche | Dossier | Responsabilité | Accès à la base |
|---|---|---|---|
| **Règles métier pures** | `src/` | Décision d'alerte, score, anti-abus, recoupement, fiabilité, messages, évaluation | ❌ aucun |
| **Services d'orchestration** | `app/services/` | 17 modules : lecture et écriture en base, appel des règles, effets de bord | ✅ |
| **Routes HTTP** | `app/routes_*.py` | 82 points d'entrée : HTML rendu serveur et API JSON `/api/v1/op` | via les services |
| **Console opérateur (SPA)** | `frontend/` | React 19, Vite, TypeScript, Tailwind, shadcn/ui, TanStack Query, React-Leaflet. Build servi sous `/console/` | via l'API JSON |
| **Requêtes partagées** | `app/services/console.py` | **Les pages Jinja et l'API JSON lisent les mêmes requêtes** — garde-fou contre la divergence des deux consoles | ✅ |
| **Cycle automatique** | `app/cycle.py` | Enchaînement horaire collecte → score → alerte → escalade | via les services |
| **Outils hors ligne** | `scripts/`, `ia/` | Calibration, évaluation, rejeu, entraînement | ✅ pour certains |
| **Embarqué** | `firmware/` | Programme ESP32 du capteur de niveau | ❌ |

**La séparation `src/` (règles pures) / `app/services/` (orchestration) est la meilleure décision
d'architecture du projet**, et elle n'était documentée nulle part. C'est elle qui rend possibles les
48 tests automatiques : les règles de décision d'alerte, de score, de recoupement et d'anti-abus se
testent sans base de données, sans réseau et sans serveur. Un repreneur qui modifierait le projet
doit comprendre cette règle et la respecter : **toute logique de décision va dans `src/`, jamais
dans une route ni dans un service.**

## 3. Les trois flux principaux

### Flux 1 — Cycle horaire automatique

Déclenché toutes les `PLANIFICATEUR_MINUTES`, ou manuellement par un opérateur, ou en ligne de
commande (`python -m app.cycle`).

1. **Collecte** (`services/pluie.collecter`) : sources de pluie, en une transaction.
2. **Pour chaque zone, dans sa propre transaction** — une zone en échec ne bloque pas les autres :
   - `services/score.calculer` construit jusqu'à **quatre lectures** : pluie observée, pluie prévue,
     débit de fleuve, capteur de niveau. Il retient **la plus grave**, départagée par la hauteur de
     pluie.
   - `services/alertes.traiter_score` applique les règles de décision.
3. **Escalade** des alertes rouges en attente depuis trop longtemps.
4. **Curage préventif** notifié, **capteurs muets** surveillés.

Détail vérifié et important : **les caniveaux bouchés abaissent les seuils des lectures de pluie,
mais pas ceux de la crue de fleuve** — le code le justifie explicitement, une crue de fleuve ne
dépendant pas de l'état des caniveaux. C'est une finesse que le README ne mentionne pas.

### Flux 2 — Relevé d'un point de contrôle

Le relais scanne le QR → `GET /r/{point_id}` → formulaire pré-lié au point → `POST /r/{point_id}`
→ photo nettoyée et horodatée par le serveur → observation enregistrée → analyse de vision en
arrière-plan → recoupement → statut du point.

### Flux 3 — Consultation publique

Pages sans authentification : accueil et niveaux par zone, carte, prévention, signalement, demande
d'aide, abonnement, pluviomètre.

## 4. Justification des choix techniques (DEC-16)

| Choix | Pourquoi il est défendable | Ce qu'il coûte |
|---|---|---|
| **FastAPI** | Documentation d'API générée automatiquement (`/api/docs`), validation des entrées par Pydantic, et le même processus sert les pages HTML et l'API JSON — un seul déploiement | Framework asynchrone utilisé de façon largement synchrone ; le bénéfice de l'asynchronisme n'est pas exploité |
| **PostgreSQL + PostGIS** | Le projet est intrinsèquement géographique : « confirmer un signalement à moins de 300 m », « zone la plus proche », index spatial GiST. Le faire sans PostGIS reviendrait à réimplémenter de la géométrie à la main | Une dépendance lourde pour un prototype ; impose Docker ou une installation serveur |
| **SQL écrit à la main** (SQLAlchemy Core, `text()`) | Requêtes lisibles, agrégations et fenêtrages explicites, aucun comportement caché. Pour un projet qui doit être **repris par un tiers**, du SQL lisible vaut mieux qu'un ORM à apprendre | Aucun mapping typé : une colonne renommée ne casse qu'à l'exécution |
| **HTML rendu serveur (Jinja2) pour le public et le terrain** | Fonctionne sur téléphone d'entrée de gamme et en 2G, sans téléchargement d'un paquet JavaScript. Cohérent avec le persona du relais (P2) et l'exigence ENF-05 | Interactivité limitée |
| **SPA React pour la console opérateur** (DEC-18) | La console concentre les écrans riches — tableau de bord, carte, alertes, vérification IA — où un framework à composants apporte le plus. L'opérateur travaille sur un poste, pas sur un téléphone en 2G : la contrainte de légèreté ne s'applique pas à lui | Deux fronts à maintenir pendant la transition ; une chaîne Node s'ajoute au déploiement |
| **Leaflet + OpenStreetMap** | Gratuit, sans clé d'API, sans quota, sans compte — donc transmissible et non bloquant pour une institution | Fond de carte tributaire de la couverture OSM locale |
| **Docker Compose** | Un repreneur obtient un système complet avec une commande ; la base PostGIS n'a pas à être installée à la main | Suppose Docker sur la machine cible |
| **Règles explicites plutôt qu'un modèle** | Mesuré : 8/11 contre 4/11 (DEC-02). Et une règle est explicable à un opérateur et à un jury | Ne s'améliore pas automatiquement avec les données |
| **Ollama en local pour la vision** | Les photos ne sortent pas de la machine : aucun envoi d'images de quartiers à un service tiers. Argument de confidentialité **et** de coût | Exige une machine avec carte graphique ; indisponible sur un petit serveur |
| **Configuration en YAML** (`zones.yaml`, `seuils_zones.yaml`) | Ajouter une ville ou modifier un seuil ne demande aucune modification de code — essentiel pour une reprise | Pas de validation de schéma : une faute de frappe ne se voit qu'à l'exécution |

## 5. Principes d'architecture observés dans le code

Ces principes sont appliqués mais n'étaient écrits nulle part. **Non documentés, ils risquent d'être
défaits par une évolution future faite de bonne foi.**

1. **Schéma idempotent.** `schema.sql` est rejoué à chaque démarrage et ne détruit rien.
2. **Une transaction par zone.** L'échec d'une zone n'interrompt pas le cycle.
3. **Explicabilité obligatoire.** Chaque score enregistre ses `entrees` en JSON et la
   `version_regles` qui l'a produit. Une alerte passée reste explicable même après changement de règles.
4. **L'horodatage fait foi côté serveur**, jamais côté client.
5. **`clock_timestamp()` et non `now()`** pour mesurer la latence : dans PostgreSQL, `now()` est figé
   au début de la transaction et aurait donné une latence fausse. Choix correct et subtil.
6. **Trace console systématique** à chaque diffusion, « preuve en cas de panne des canaux ».
7. **Aucune décision sans donnée.** Score nul → aucune action, et surtout aucune annulation d'une
   alerte rouge en attente.

## 6. Dette architecturale constatée

À connaître avant toute reprise (DEC-25), et à traiter par ordre de gêne.

| # | Constat | Conséquence | Gravité |
|---|---|---|---|
| 1 | **Les noms de modules ne correspondent pas à leur contenu.** `routes_terrain.py` contient des pages **opérateur** (aide, lieux, capteurs) ; le parcours du relais `/r/{point_id}` et le pluviomètre sont dans `routes_public.py` | Un repreneur cherche au mauvais endroit ; le risque d'erreur augmente à chaque modification | 🔴 élevée, correction peu coûteuse |
| 2 | **Deux consoles opérateur en parallèle**, le temps de la transition vers la SPA (DEC-18) : pages Jinja (36 routes) et API JSON (24 routes). Atténué par `services/console.py`, que les deux partagent | Toute règle d'autorisation doit être maintenue des deux côtés ; les tests d'autorisation n'existent que pour l'API | 🟠 moyenne, **transitoire et assumée** |
| 3 | **Aucune migration versionnée.** Les évolutions passent par des `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` ajoutés dans `schema.sql` | Impossible de connaître la version d'une base existante, ni de revenir en arrière | 🟠 moyenne |
| 4 | **`models/` est vide** alors que le code d'inférence attend un modèle | La fonctionnalité S25 n'est pas exécutable (DEC-15) | 🔴 élevée |
| 5 | **Canaux déclarés mais non implémentés** : la table `abonne` autorise `whatsapp` et `voix`, sans code correspondant | Un abonné pourrait être enregistré sur un canal qui n'envoie rien | 🟠 moyenne |

## 7. Ce qu'un repreneur doit savoir en premier

1. **Les règles de décision sont dans `src/`, pas ailleurs.** C'est la règle d'architecture à respecter.
2. **Deux garde-fous ne doivent jamais être « optimisés »** : l'escalade ne diffuse jamais d'elle-même,
   et une panne de collecte n'annule pas une alerte rouge en attente.
3. **Ajouter une ville ne demande pas de code** : une ligne dans `config/zones.yaml`, puis les trois
   scripts de calibration.
4. **Six dépendances externes** peuvent tomber : CHIRPS, Open-Meteo, IMERG, GloFAS, Ollama, et la
   passerelle de diffusion. Le comportement dégradé n'est spécifié que pour CHIRPS (ENF-13).
5. **Aucune donnée personnelle n'est en clair** : les contacts sont chiffrés, avec une empreinte HMAC
   pour les retrouver sans déchiffrer.
