# Inventaire du code — recadrage « prévention » (tâche T07)

Rédigé le 17/11/2026, à partir de la branche `feat/front-react` (commit `3e012d0`) et du dossier de
recadrage v1.1 (section 8). État de départ vérifié : `pytest` → **88 tests verts**.

Décisions possibles pour chaque module :

- **Garder** : conservé tel quel, aucun nouveau développement.
- **Adapter** : conservé et modifié pour servir la prévention.
- **Second plan** : conservé et testé, mais retiré du cœur de l'interface.
- **Retirer** : abandonné (rien n'est supprimé du dépôt sans accord du chef d'équipe).
- **Nouveau** : module à créer.

## 1. Back-end (`app/`, `src/`)

| Module | Rôle actuel | Décision | Ce qui change | Tâche |
|---|---|---|---|---|
| `db/schema.sql` | Schéma PostGIS v3 (zones, points, observations, alertes…) | Adapter | Ajout des tables de la carte v0 : communes, carreaux, bâtiments, zones de débordement, cours d'eau, sites constatés, quartiers, métadonnées des couches | T17 |
| `app/initialisation.py` | Schéma, zones, compte admin, historique de pluie | Garder | — | — |
| `app/services/pluie.py`, `src/rain_sources.py` | Collecte prévision + CHIRPS | Garder | — | — |
| `app/services/score.py`, `src/risk.py` | Score vert / orange / rouge ; seuils abaissés par les caniveaux bouchés | Adapter | Seuils modulés par le niveau de susceptibilité de la zone, plus par l'état des caniveaux | T29 |
| `app/services/alertes.py`, `src/alertes.py`, `src/anti_abus.py`, `src/canaux.py` | Décision, validation humaine du rouge, escalade, diffusion | Garder | Message qui précise le type de risque (glissement ou inondation) | T29 |
| `src/messages.py` | Textes d'alerte par niveau | Adapter | Consigne selon le mécanisme (zone basse / pente) | T29 |
| `app/services/abonnes.py` | Abonnés SMS / Telegram, contacts chiffrés | Garder | — | — |
| `app/services/historique.py`, `data/events*.csv` | Inondations documentées par zone | Adapter | Géolocalisation précise et type d'événement (avec les sites constatés de la carte v0) | T12 (M3), N8 |
| `scripts/calibrer_rivieres.py`, `scripts/evaluer_crues.py` | Crues de fleuve (GloFAS) | Garder | Hors périmètre de développement | — |
| `app/services/pluviometre.py` | Pluviomètres de quartier | Garder | — | — |
| `app/services/capteurs.py`, `firmware/`, `scripts/simuler_capteur.py` | Capteur de niveau ESP32 | Garder (option) | Emplacement conseillé : talweg principal plutôt que caniveau | — |
| `app/services/signalements.py`, `app/services/aide.py`, `src/recoupement.py` | Signalements libres, demande d'aide | Garder sans développer | Serviront à corriger la carte après un événement (N9) | — |
| `app/services/points.py`, QR codes, `app/routes_terrain.py` (points) | Points de contrôle des caniveaux | Second plan | Les caniveaux deviennent une donnée locale | T31 |
| `app/services/ia.py`, `ia_vision.py`, `ia_suivi.py`, `photos.py`, `ia/` | Classification des photos de caniveaux | Second plan | Sert seulement à trier les photos des signalements | T31 |
| `app/services/curage.py` | Alerte de curage préventive | Adapter | Ne cible que les points situés en zone à risque élevé | T31 |
| `app/services/console.py`, `decision.py`, `annulation.py` | Lecture et décisions de la console opérateur | Garder | — | — |
| `app/routes_public.py`, `app/routes_citoyen.py` | Pages publiques, carte citoyenne | Adapter | Nouvelle carte publique des zones à risque + fiche « pourquoi ici » | T28 |
| `app/routes_api_op.py` | API JSON de la console | Garder | — | — |
| — | — | **Nouveau** | `app/services/zones_risque.py` + `app/routes_risque.py` : API « zones à risque » par commune, quartier, bâtiment et position | T26 |
| — | — | **Nouveau** | `src/carte_v0.py` (lecture du format de la carte v0) + `scripts/importer_carte_v0.py` | T17 |
| — | — | **Nouveau** | `app/services/tableau_prevention.py` : tableau de bord prévention, anticipation à 48 h, note de priorité des communes et exports CSV | T30 |
| — | — | **Nouveau** | `scripts/importer_t17.py` : import reproductible de la livraison v0, épinglé sur un commit (M4) | T17 |

## 2. Front-end

| Module | Rôle actuel | Décision | Ce qui change | Tâche |
|---|---|---|---|---|
| `app/templates/index.html`, `app/static/` | Gabarit unique Jinja des pages publiques | Adapter | Page « carte des zones à risque » reprenant la démo Leaflet du géomaticien ; mention « Une susceptibilité n'est pas une prévision », date et licence des couches | T28 |
| `frontend/` (console React) — `commandement`, `alertes`, `verification`, `cartographie` | Console opérateur | Garder ; `verification` au second plan | Écran « tableau de bord prévention » à ajouter | T30, T31 |

## 3. Idée abandonnée

| Élément | Décision | Raison |
|---|---|---|
| « Carnet de santé des caniveaux » comme idée centrale | Retirer (comme argument), le code reste | Ne vise pas les zones où les gens meurent (talwegs, pentes) |

## 4. Points d'attention relevés pendant l'inventaire

1. Les chiffres de la carte v0 (2,06 M d'habitants, 298 486 bâtiments) ne sont **pas validés** (T55) :
   toute réponse de l'API et toute page doit porter un indicateur `valide = false` tant que T55 n'est pas faite.
2. La carte v0 est livrée au format compact de la démonstration (`AQG2`, `AQB2`, base64 + zlib), pas en
   GeoPackage. L'import T17 lit ce format en attendant la livraison T57 (04/12/2026).
3. Les zones d'alerte actuelles (`config/zones.yaml` : `abidjan-centre`, `attecoube`, `yopougon`, `abobo`,
   `anyama`) ne correspondent pas aux 13 communes. Le lien zone d'alerte ↔ commune est à faire en T29.
4. Licences à afficher : FABDEM V1-2 (CC BY-NC-SA, usage non commercial), Google Open Buildings v3,
   WorldPop, © contributeurs OpenStreetMap.

*Inventaire tenu à jour : les modules créés après le 17 novembre 2026 y sont ajoutés au fur et à mesure. Dernière mise à jour : 1ᵉʳ décembre 2026.*
