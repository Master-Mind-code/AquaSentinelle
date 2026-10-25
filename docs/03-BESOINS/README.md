# Phase 3 — Parties prenantes, besoins et exigences

**Objectif de la phase.** Identifier qui est concerné, ce dont chacun a besoin, et traduire ces
besoins en exigences numérotées, vérifiables et priorisées.

**État :** 🟢 produite le 25 octobre 2026 — **à valider par l'équipe**, et à compléter par des
entretiens réels quand ils seront possibles.

## Livrables de la phase

| Document | Contenu |
|---|---|
| [parties-prenantes.md](parties-prenantes.md) | 17 acteurs caractérisés, matrice pouvoir/intérêt, 3 dépendances critiques, 5 entretiens à mener par ordre de priorité |
| [personas.md](personas.md) | 5 personas et, pour chacun, ce qu'il impose au système ; 11 conséquences de conception dont 4 lacunes |
| [cas-utilisation.md](cas-utilisation.md) | 23 cas d'utilisation, 2 diagrammes Mermaid, 3 cas détaillés avec scénarios alternatifs et règles de gestion |
| [exigences.md](exigences.md) | 38 exigences fonctionnelles, 20 non fonctionnelles, priorisées MoSCoW, confrontées au code |

## Ce que la phase a établi

- **Aucune fonctionnalité orpheline** : les 35 fonctionnalités se rattachent toutes à un besoin.
  Le projet n'a rien construit d'inutile.
- **11 exigences ne sont couvertes par aucune fonctionnalité**, aucune n'était identifiée avant.
- **Couverture : 30 exigences fonctionnelles sur 38, mais seulement 7 non fonctionnelles sur 20.**
  Le système fait les bonnes choses ; il n'est pas démontré qu'il les fait dans les conditions
  réelles d'usage.
- **Deux garde-fous non documentés** ont été trouvés dans le code : l'escalade ne diffuse jamais
  d'elle-même, et une panne de collecte n'annule pas une alerte rouge en attente.

## Limite de la phase, à conserver dans le rapport

**Aucune partie prenante n'a été rencontrée** (DEC-13). Les attentes, les personas et une partie des
besoins sont **déduits de sources documentaires**. C'est recevable tant que c'est annoncé ; ce ne
l'est plus si les besoins sont présentés comme recueillis. Les cinq entretiens prioritaires sont
listés en fin de [parties-prenantes.md](parties-prenantes.md).

## Ce qui reste à faire dans cette phase

1. **Validation par l'équipe** des 15 besoins présumés B-01 à B-15 : confirmer, corriger ou écarter.
2. **Cinq arbitrages** listés en fin de [exigences.md](exigences.md), dont le choix entre le mode
   hors ligne (ENF-04) et les tests d'utilisabilité (ENF-07).
3. **Les entretiens**, dès qu'ils deviennent possibles — ils transformeront les hypothèses en besoins
   établis et pourront invalider certaines d'entre elles. C'est le résultat attendu, pas un risque.

---
*Voir [l'index](../00-PILOTAGE/INDEX.md) et [l'état des lieux](../00-PILOTAGE/ETAT_DES_LIEUX.md).*
