# Phase 8 — Tests, validation et évaluation

**Objectif de la phase.** Vérifier que la solution répond aux exigences, mesurer ce qu'elle vaut, et dire honnêtement ce qu'elle ne sait pas faire.

**État :** 🟡 48 tests et résultats chiffrés, aucun cadre écrit

## Livrables attendus dans ce dossier

- `strategie-tests.md` — ce que l'on teste, pourquoi, avec quels critères de réussite
- `plan-tests.md` — cas de test rattachés aux exigences de la phase 3
- `resultats.md` — résultats d'évaluation, taux de détection **et taux de non-détection**
- `anomalies.md` — anomalies détectées et leur traitement
- `bilan-validation.md` — ce qui est validé, ce qui ne l'est pas, ce qui n'a pas pu l'être

## Matière déjà disponible

- 48 tests automatiques répartis en 6 fichiers, dont des tests d'intégration
- `scripts/verifier_bout_en_bout.py` : scénario complet sur un serveur en marche
- Résultats chiffrés déjà obtenus : 8/11 au seuil orange 70 mm pour 2,8 jours d'alerte par mois,
  forêt aléatoire 4/11, crues de fleuve 7/9, IA de vision 9/11 sur 11 photos libres
- `data/results/` : sorties d'évaluation conservées

## Points à trancher avant de rédiger

- **Manquent totalement** : les tests d'utilisabilité auprès de vrais relais et de vrais
  habitants, et les tests de sécurité (risque R-E6) — alors que le système traite des numéros,
  des photos et des positions. Ce sont les deux lacunes les plus visibles pour un jury.
- **Le point le plus important de la phase** : pour un système d'alerte, les fausses alertes et les
  alertes manquées comptent plus que le taux de détection. 3 inondations sur 11 ne sont pas
  détectées : ce chiffre doit figurer aussi en évidence que le 8/11.
- Tous les résultats reposent sur de très petits échantillons (11 à 15 événements, 9 crues,
  11 photos) : risque R-T3, à annoncer en premier et non en note de bas de page.
- La latence « score → message reçu » (cible < 60 s) est annoncée, mais aucune mesure n'est
  consignée.

---
*Ossature créée le 25 octobre 2026. Voir [l'index](../00-PILOTAGE/INDEX.md) et
[l'état des lieux](../00-PILOTAGE/ETAT_DES_LIEUX.md).*
