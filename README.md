# AquaSentinelle CI

Projet académique APP3 2026-27 — ESATIC, équipe AquaSentinelle.

**Outil d'aide à la décision pour la prévention des inondations et des glissements de terrain dans les 13 communes du District d'Abidjan.** Deux questions, à deux horizons :

- pour un **service technique**, chaque matin : *« quelles communes dois-je surveiller dans les 72 prochaines heures, et pourquoi ? »* → page `/veille`
- pour un **habitant** : *« ma maison est-elle dans une zone basse ou sur une pente à risque ? »* → page `/risque`

> **Lire ceci avant tout le reste.** Le projet a été recadré le 10 novembre 2026 : l'axe est la **prévention**, avec accentuation sur l'**anticipation** (DEC-27). La gestion de crise n'est plus développée. Ce dépôt contient encore, en état de marche, une chaîne d'alerte et de suivi des caniveaux construite avant ce recadrage : elle est **conservée au second plan** (DEC-28), pour la raison expliquée au § 4. Les versions de ce README antérieures au 27/12/2026 décrivaient le projet d'avant le recadrage, et c'est ce qui a fait croire à un périmètre démesuré.

---

## 1. Les trois étages du périmètre

| Étage | Ce que c'est | État |
|---|---|---|
| **Cœur** | **Veille à 72 h sur les 13 communes** (`/veille`), carte de susceptibilité, API `/api/risque`, tableau de bord de prévention, base d'événements datés | En service, testé, **c'est ce que le projet revendique** |
| **Second plan** | Chaîne d'alerte et de suivi des caniveaux : validation humaine, SMS/Telegram, points de contrôle, relais, QR codes, photos | Fonctionne et reste testée. **Non revendiquée**, mais pas supprimée : voir § 4 |
| **Hors périmètre démontré** | Couverture nationale hors District, crues de fleuve, capteurs IoT, modèle de vision embarqué, tables d'arrivée T17 | Code présent, **non démontré** et dans certains cas vide. Détail au § 6 |

**Ce que le projet n'est pas :** un système d'alerte concurrent de l'ONPC ou de la SODEXAM, un outil de gestion de crise, ni un service de prévision météorologique. Il consomme des prévisions, il n'en produit pas.

**Le mot « anticipation », et ce qu'il recouvre ici.** Une *susceptibilité* dit où le terrain est défavorable, sans horizon. Une *veille* dit quelles communes surveiller dans les jours qui viennent. Une *alerte* dit qu'il faut prévenir la population maintenant. Le projet livre les deux premières ; la troisième reste au second plan. Le rejeu des événements documentés (§ 4) mesure précisément ce que la veille sait faire — et ce qu'elle ne sait pas.

## 2. Démarrer

    copy .env.example .env        # puis remplir APP_SECRET_KEY et ADMIN_MOT_DE_PASSE
    docker compose up -d --build  # PostGIS sur le port 5434 + application sur http://localhost:8000

- Pages publiques : http://localhost:8000 — dont `/risque`, `/risque/tableau-de-bord`, `/carte`, `/prevention`
- Espace opérateur : http://localhost:8000/connexion (identifiants `ADMIN_*` du `.env`)
- Documentation de l'API : http://localhost:8000/api/docs
- Bot Telegram (facultatif) : `TELEGRAM_TOKEN` puis `docker compose --profile telegram up -d`

**Position GPS et QR codes sur téléphone.** Les navigateurs ne donnent la position qu'en HTTPS (ou sur `localhost`), et les QR codes contiennent `BASE_URL`. Pour une démonstration avec de vrais téléphones, publier le serveur en HTTPS, sinon on touche la carte à la main.

## 3. Vérifier

    python -m venv .venv
    pip install -r requirements-app.txt -r requirements.txt
    docker compose up -d db
    python -m pytest -q

**État de référence attendu : 154 passent, 3 échouent** (relevé du 02/01/2027). Les 3 échecs ne viennent pas du code : ils tiennent à la présence de plusieurs paquets OpenCV sur le poste, dont la version 5 que `requirements-app.txt` interdit parce qu'elle a retiré `CascadeClassifier`. **Ne pas modifier le code pour les faire passer** — réinstaller l'environnement.

**Sans la base, une grande partie des tests est silencieusement sautée** et la suite paraît verte. Toujours démarrer `db` avant de conclure quoi que ce soit.

    python scripts/valider_carte_t55.py        # rejoue la validation de la carte
    python scripts/verifier_bout_en_bout.py    # parcours complet sur un serveur en marche

## 3 bis. Sauvegarder et restaurer la base de démonstration

La base de démonstration contient la carte importée (958 210 bâtiments), les événements et le
résultat de validation. **Tout est reconstructible** à partir du dossier de livraison du géomaticien
et des scripts, mais la reconstruction prend du temps — ce qu'on n'a pas un jour de présentation.

    # Sauvegarder (fichier d'environ 73 Mo, ignoré par git)
    docker exec aquasentinelle-ci-db-1 pg_dump -U aqua -d aquasentinelle -Fc -Z6 \
      > data/sauvegardes/aquasentinelle_$(date +%F).dump

    # Vérifier qu'une sauvegarde est lisible, sans rien restaurer
    docker exec -i aquasentinelle-ci-db-1 pg_restore -l < data/sauvegardes/<fichier>.dump

    # Restaurer
    docker exec -i aquasentinelle-ci-db-1 pg_restore -U aqua -d aquasentinelle \
      --clean --if-exists < data/sauvegardes/<fichier>.dump

**Reconstruire à la place d'une restauration** (machine neuve, ou pour prouver la reproductibilité) :

    docker compose up -d --build
    python scripts/importer_carte_v0.py "<dossier de livraison>"   # couches/ + bati/
    python scripts/importer_evenements.py "<fichier des événements>.xlsx"
    python scripts/valider_carte_t55.py        # recalcule et réenregistre la validation

**Sous Git Bash, ne pas passer de chemin commençant par `/tmp` à `docker exec`** : il est converti en
chemin Windows et la commande échoue. Rediriger la sortie, comme ci-dessus.

## 4. Le cœur : prévention

| Fonction | Où |
|---|---|
| **Veille à 72 h** : les 13 communes classées selon la pluie prévue, avec pour chacune l'exposition du terrain et l'état d'évacuation des eaux | `app/services/anticipation.py`, page `/veille`, `GET /api/risque/veille` |
| **Trois composantes séparées, jamais fondues dans un score** : *quand* (prévision), *où* (terrain), *pourquoi* (évacuation) — chacune affichée avec son état de preuve | `config/veille.yaml` |
| **Les 13 communes ont chacune leur point de prévision** (T58) : avant le 02/01/2027, celui de Bingerville était à 17 km | `config/zones.yaml` |
| Carte de susceptibilité : 958 210 bâtiments des 13 communes classés par le relief (FABDEM), 65 213 carreaux | `app/services/carte_v0.py`, `app/services/zones_risque.py` |
| « Ma maison est-elle exposée ? » : susceptibilité d'une position, d'un bâtiment, d'un carreau, d'un quartier | `GET /api/risque/position`, pages `/risque` et `/carte` |
| Explication de chaque classement, composante par composante | fiche « pourquoi ici » |
| Note de priorité des communes, à coefficients affichés (0,40 susceptibilité · 0,35 exposition · 0,25 antécédents) | `app/services/tableau_prevention.py` |
| **Une mesure non relevée ne vaut pas zéro** : son poids est redistribué, la case affiche « non relevé » (DEC-32) | idem |
| Carreaux prioritaires ordonnés, exports CSV pour un service technique | `GET /api/risque/carreaux/prioritaires`, `/export/*.csv` |
| Base d'événements datés et géolocalisés | `scripts/importer_evenements.py` |
| **Limites communales rendues disjointes** : les contours OpenStreetMap livrés se recouvraient sur 39,2 km² (T51) | `app/services/limites_communales.py` |
| **Validation de la carte**, protocole figé avant tout calcul (T22/T55) | `scripts/valider_carte_t55.py` |
| **Rejeu des événements documentés** sur les prévisions réellement émises à l'époque (T61) | `scripts/rejouer_evenement.py --tous` |
| **Suppression des données personnelles** au terme de leur conservation (DEC-36) | `app/services/retention.py`, `config/retention.yaml` |

### Les garde-fous de publication, et pourquoi ils comptent

Ils sont tenus par des **tests automatiques**, pas par la vigilance des rédacteurs :

- **Aucun bilan humain non vérifié n'est publié** — ni page, ni API, ni export. 6 des 10 événements en base portent un nombre de victimes sans référence consultable : ces valeurs ne sortent jamais. Fuites mesurées : **0**.
- **Le taux de non-détection est publié partout où l'est le taux de détection**, avec la part d'aire classée à risque. Un taux de détection seul laisse croire à une performance.
- **Aucun chiffre de la carte n'est présenté comme un fait** sans la mention de son état de validation.

### Résultat de la validation : négatif pour les inondations, et assumé

Le protocole a été écrit, daté et versionné **avant** le moindre calcul (ce que l'historique du dépôt permet de vérifier). Il fixait d'avance les indicateurs et les trois conclusions admissibles, dont celle où la carte doit être retirée.

| Aléa | Observations | Détecté | Manqué | Rapport à l'attendu | Conclusion |
|---|---|---|---|---|---|
| **Inondations** | 20 positions | 35,0 % | **65,0 %** | **1,01** | **Non corroborée** |
| Glissements | 6 positions | 66,7 % | 33,3 % | 1,92, inconstant | Non concluant |

Un rapport de 1,01 signifie *exactement ce que donnerait le hasard*. La carte classe le terrain par le **relief** ; or une inondation urbaine à Abidjan dépend d'abord de **l'évacuation des eaux**, et la fiche méthode confirme qu'**aucun critère de la carte ne porte sur l'évacuation**.

**C'est la raison pour laquelle la chaîne caniveaux n'est pas supprimée** : elle mesure précisément l'information qui manque. Détail dans `docs/08-TESTS/T55_resultat_validation.md`.

### Ce que la veille sait faire, mesuré sur les événements passés

`scripts/rejouer_evenement.py --tous` interroge l'archive des prévisions **réellement émises** avant chaque événement documenté, puis leur applique les seuils et le code de décision de la veille en service. Deux questions, posées séparément :

| | Par épisode distinct |
|---|---|
| **Anticipé** — la veille serait montée **avant** le début | **2 sur 6** |
| **Détecté** — la veille serait montée **pendant** | **5 sur 6** |

Ce n'est pas le chiffre affiché jusqu'au 02/01/2027. `config/zones.yaml` annonçait « 4 détectés sur 7 », mais ce compte incluait le **jour même**. En exigeant une alerte **avant** que l'événement commence — ce qu'une veille de prévention doit faire — le compte tombe.

Cause, mesurée : le 12 juin 2024, veille d'un épisode qui a fait 24 victimes selon la presse, les cinq modèles annonçaient **3,4 mm**. Il en est tombé 77 le lendemain, puis 133. **Les modèles globaux ne voient pas les orages convectifs d'Abidjan à 24 heures d'échéance.** Aucune ligne de code n'y suppléera : il faudrait un modèle à maille fine ou un radar météorologique. C'est aussi pourquoi le seuil orange de prévision est fixé à 30 mm et non à 70 mm comme celui de la pluie observée — on compense une sous-estimation connue.

**Conséquence sur ce qu'on annonce :** une veille de surveillance, pas une prévision. Détail dans `docs/08-TESTS/T61_rejeu_evenements.md`.

## 5. Second plan : la chaîne d'alerte et de caniveaux

Construite avant le recadrage, conservée et testée, **non revendiquée comme résultat du projet**. Elle reste la perspective la plus solide (§ 7).

| N° | Fonction | Où |
|---|---|---|
| S1-S5 | CHIRPS, Open-Meteo, prévisions de 5 modèles, rejeu, événements documentés | `src/rain_sources.py`, `scripts/replay.py` |
| S4 | Planificateur horaire : collecte, score, alertes, escalade | `app/cycle.py` |
| S6-S7 | Score vert/orange/rouge ; caniveaux bouchés abaissant les seuils jusqu'à 15 % — **la moitié « prévision » de ce score est passée au cœur du projet, voir § 4** | `app/services/score.py` |
| S10 | Forêt aléatoire contre règles sur les seuils de pluie : **la règle gagne** (8/11 contre 4/11) | `scripts/foret_aleatoire.py` |
| S11-S13 | **Validation humaine obligatoire de toute alerte rouge**, escalade sans diffusion automatique, anti-doublon | `app/services/alertes.py` |
| S14-S17 | Telegram, SMS, abonnés (consentement, STOP, numéros chiffrés), journal des envois | `src/canaux.py`, `app/services/abonnes.py` |
| S18-S23 | Points de contrôle, QR codes et planche à imprimer, parcours du relais, fiabilité (Laplace), recoupement, péremption à 30 jours | `app/services/points.py`, `src/recoupement.py` |
| S20 | **Photos : horodatage serveur, métadonnées EXIF supprimées, visages floutés** | `app/services/photos.py` |
| S24 | Étiquetage à deux, kappa de Cohen | page Étiquetage |
| + | Pluviomètres de quartier, curage préventif avant la pluie annoncée | `app/services/pluviometre.py`, `curage.py` |

**Fonctions citoyennes** : signalement avec photo et position (validé par une confirmation indépendante à moins de 300 m), carte publique, page de prévention, demande d'aide. **La demande d'aide ne remplace pas le 180** et la page le dit avant toute autre option, faute de convention avec l'ONPC.

## 6. Hors périmètre démontré — ce qui est présent mais non revendiqué

Dit ici explicitement, pour qu'aucun lecteur n'ait à le découvrir :

- **Couverture nationale.** Des seuils de pluie ont été transposés à 18 villes et des crues de fleuve évaluées sur GloFAS (`scripts/transposer_seuils.py`, `evaluer_crues.py`, `evaluer_villes.py`, `caler_previsions.py`). **Hors du périmètre des 13 communes** fixé par l'addendum T45. Travail réel, non démontré.
- **Tables d'arrivée T17** (`t17_couche`, `t17_entite`) et `scripts/importer_t17.py`, 662 lignes : conçues comme registre de provenance de la livraison brute du géomaticien. **Elles sont vides** et rien ne les lit aujourd'hui.
- **Capteurs IoT** (`app/services/capteurs.py`, `firmware/`) : rendus optionnels par DEC-04, **zéro unité déployée**.
- **Modèle de vision embarqué** (`models/caniveaux.onnx`) : **absent du dépôt** (DEC-15). L'application fonctionne sans : la classe retenue est l'avis du relais. `onnxruntime` a été retiré de l'image le 27/12/2026, puisqu'il n'était jamais importé ; à réintroduire le jour où le modèle est livré.
- **Second regard Gemma 4 par Ollama** : facultatif (`IA_VISION_ACTIVE`), hors du serveur, **ne valide jamais seul**.
- **Scripts de production de la carte (T52)** : **non livrés**, et le modèle numérique de terrain (FABDEM) ne figure pas dans la livraison. L'import est reproductible, la production de la carte ne l'est pas. C'est la principale lacune technique du projet, et elle en bloque une seconde (§ 9).

## 7. Les trois licences de ce projet, et pourquoi il y en a trois

Il n'y a **pas** une licence unique, et c'est juridiquement imposé, pas un choix (DEC-35) :

| Élément | Régime | Origine du régime |
|---|---|---|
| Le code (`app/`, `src/`, `scripts/`, `tests/`, `db/`) | **MIT proposée** | choix de l'équipe — **sous réserve du règlement ESATIC sur les travaux d'étudiants, non vérifié** |
| La carte de susceptibilité v0 | **CC BY-NC-SA 4.0 imposée** | héritée de FABDEM V1-2, dont le partage à l'identique contamine toute œuvre dérivée |
| La base d'événements (T13) | **CC BY 4.0 proposée** | les faits ne sont pas appropriables, la compilation mérite attribution |

**Ce que cela interdit concrètement :** un État ne pourrait pas verser cette carte dans un portail de donnée ouverte sous sa propre licence, ni la redistribuer librement à des bureaux d'études. La donnée de remplacement existe (GEDTM30, terrain nu à 30 m, CC BY 4.0) mais la substitution est bloquée par l'absence des scripts de production. Détail et chiffrage dans `docs/02-EXISTANT/T63_licence_modele_de_terrain.md`.

**La sauvegarde de la base n'est jamais transmise à un tiers** : elle contient des contacts chiffrés d'abonnés et de demandeurs d'aide.

## 7 bis. Données personnelles

Durées de conservation dans `config/retention.yaml`, **appliquées à chaque cycle** par `app/services/retention.py` — une politique sans mécanisme est une promesse. Avant le 02/01/2027, aucune donnée personnelle n'était jamais supprimée.

| Donnée | Durée | Action au terme |
|---|---|---|
| Contact d'un abonné désabonné | 30 jours | la ligne entière est supprimée |
| Contact d'un demandeur d'aide, demande close | 90 jours | le contact est effacé, la demande reste |
| Photos de terrain (visages floutés, EXIF retiré à l'envoi) | 365 jours | fichier effacé, classification conservée |
| Lien d'un signalement vers son auteur, et sa description libre | 365 jours | déliés ; type, position et date restent |
| Contact d'un relais sans aucune activité | 365 jours | contact, empreinte et identifiant Telegram effacés |
| Journal d'actions | 365 jours | supprimé |

**Les positions des signalements ne sont pas purgées**, et c'est motivé : la carte publique n'a d'utilité que par le lieu. Ce qui est délié, c'est le lien vers la personne qui a signalé.

> **Correction du 02/01/2027.** La première version de `config/retention.yaml` justifiait l'exemption en affirmant qu'« aucun contact n'est attaché à un signalement ». **C'était faux** : `signalement.relais_id` relie le signalement à une personne identifiée. Une revue de sécurité automatique l'a relevé le jour même, avec quatre autres défauts dont le plus grave était que la purge **n'aurait effacé aucun fichier photo** tout en déclarant l'avoir fait — le chemin stocké en base n'est pas un nom de fichier. Corrigé, et couvert par dix tests dont deux vérifiés capables d'échouer.

**Réserve dite franchement :** le cadre exact de l'ARTCI n'a pas été consulté et aucune déclaration n'a été faite. Ces durées sont un choix de prudence raisonné, pas une conformité établie.

## 8. Perspectives

1. **Ajouter un facteur d'évacuation des eaux à la carte** — l'information que la validation montre manquante, et que la chaîne caniveaux mesure déjà.
2. Livrer les scripts de production (T52) et éprouver les seuils en sensibilité (T54).
3. **Rebâtir la couche terrain sur GEDTM30 (CC BY 4.0)** pour lever la contrainte de licence — dépend du point 2.
4. Étendre les observations aux 8 communes qui n'en ont aucune.
5. Relier chaque événement à la pluie observée (2 sur 10 aujourd'hui).
6. **Affiner l'échéance de la veille** : l'anticipation échoue parce que les modèles globaux manquent les orages convectifs. Un modèle à maille fine ou un radar changerait cela ; du code, non.

## 9. Sécurité

Contacts chiffrés (Fernet) et retrouvés par empreinte HMAC ; mots de passe scrypt ; sessions signées ; jeton CSRF sur tous les formulaires ; limitation des tentatives de connexion par IP ; photos réservées aux opérateurs. **Ne jamais versionner `.env`.** Changer `APP_SECRET_KEY` rend illisibles les contacts déjà enregistrés.

**Politique de conservation des données personnelles et conformité au cadre ARTCI : non écrites à ce jour** (DEC-24). C'est une lacune connue.

## 9. Données et licences

| Donnée | Source | Licence |
|---|---|---|
| Relief | FABDEM V1-2, Université de Bristol | **CC BY-NC-SA 4.0 — usage non commercial** |
| Bâtiments | Google Open Buildings v3 | CC BY 4.0 |
| Population | WorldPop Global2 2026 | CC BY 4.0 |
| Limites, hydrographie, fonds de carte | OpenStreetMap | ODbL |
| Pluie | CHIRPS · Open-Meteo (usage non commercial) · IMERG (NASA) | voir sources |

La licence du relief étant non commerciale et à partage dans les mêmes conditions, **la carte v0 ne peut pas être exploitée commercialement**, et toute œuvre dérivée hérite de la même clause.

---

**Documentation.** Porte d'entrée : `docs/00-PILOTAGE/INDEX.md`. Périmètre et critères d'acceptation : `docs/05-CAHIER-DES-CHARGES/cahier-des-charges-v2.md`. Audit de périmètre : `docs/00-PILOTAGE/AUDIT_PERIMETRE_2026-12-27.md`. Décisions : `JOURNAL_DECISIONS.md`. Risques : `REGISTRE_RISQUES.md`.
