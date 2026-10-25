# Phase 6 — Conception fonctionnelle et technique

**Objectif de la phase.** Documenter comment le système est construit et pourquoi il l'est ainsi, de manière à ce qu'un tiers puisse le comprendre sans lire le code.

**État :** 🔴 **à produire — totalement absent alors que le système, lui, existe**

## Livrables attendus dans ce dossier

- `architecture.md` — schéma des composants et de leurs échanges, avec justification des choix
- `diagrammes/` — cas d'utilisation, séquence (au minimum : cycle d'alerte et relevé d'un relais),
  classes ou composants, activité
- `modele-donnees.md` — MCD, MLD, dictionnaire de données, dérivés de `db/schema.sql`
- `api.md` — contrat des points d'entrée, dérivé de la documentation FastAPI
- `protocole-terrain.md` — les 3 couches des points de contrôle
- `maquettes.md` — parcours utilisateur par rôle et écrans correspondants

## Matière déjà disponible

- Tout le système existe : `db/schema.sql`, 17 services, 31 gabarits, API documentée
  automatiquement sur `/api/docs`
- `Points_de_controle_AquaSentinelle_CI.docx` décrit déjà le protocole terrain en 3 couches
- Un design system existe : `design-system/aquasentinelle-ci/MASTER.md`

## Points à trancher avant de rédiger

- Cette phase est de la **rétro-conception** : les diagrammes seront dérivés du code. C'est
  légitime, mais ils doivent être justes, pas décoratifs — un diagramme qui ne correspond pas au
  code est pire que pas de diagramme du tout.
- Les choix techniques ne sont justifiés nulle part par écrit (DEC-16) : pourquoi FastAPI,
  pourquoi PostGIS, pourquoi Leaflet, pourquoi des règles plutôt qu'un modèle.
- Priorité si le temps manque : diagramme de cas d'utilisation, diagramme de séquence du cycle
  d'alerte, et MCD. Ce sont les trois que le jury attend le plus sûrement.

---
*Ossature créée le 25 octobre 2026. Voir [l'index](../00-PILOTAGE/INDEX.md) et
[l'état des lieux](../00-PILOTAGE/ETAT_DES_LIEUX.md).*
