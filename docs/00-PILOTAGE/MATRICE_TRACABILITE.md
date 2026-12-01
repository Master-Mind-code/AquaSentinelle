# Matrice de traçabilité

**Ce document est le pivot du projet.** Il relie chaque ligne de code écrite à un besoin identifié,
et chaque besoin identifié à une preuve que le système y répond. C'est lui qui permet de répondre en
soutenance à la question « pourquoi cette fonctionnalité existe-t-elle ? », et c'est lui qui révèle
les fonctionnalités qui ne répondent à aucun besoin.

Chaîne tracée : **besoin → exigence → fonctionnalité → code → test → résultat**.

---

## Comment lire et remplir ce document

Le projet d'AquaSentinelle a été développé avant d'avoir formalisé ses besoins. La matrice est donc
remplie **à l'envers**, du code vers le besoin : c'est de la rétro-documentation, et elle est assumée
comme telle.

La colonne **« Besoin présumé »** contient des hypothèses, déduites des documents de travail de
l'équipe. Elles ne sont pas validées. La phase 3 (parties prenantes et besoins) doit les confirmer,
les corriger ou les écarter — et c'est elle qui transforme ces hypothèses en besoins établis.

**Trois résultats sont attendus de ce remplissage, et les trois sont utiles :**

1. Les fonctionnalités qui se rattachent clairement à un besoin réel → le cœur défendable du projet.
2. Les fonctionnalités qui ne se rattachent à rien → **candidates au retrait du périmètre présenté**.
   Une fonctionnalité en moins, bien justifiée, vaut mieux que dix de plus, non justifiées.
3. Les besoins qu'aucune fonctionnalité ne couvre → les vraies lacunes, à arbitrer : les combler, ou
   les déclarer hors périmètre.

**Règle à partir de maintenant :** aucune nouvelle fonctionnalité n'est développée si elle n'a pas
d'abord une ligne dans cette matrice, avec son besoin d'origine.

---

## 1. Besoins présumés (à valider en phase 3)

Codés `B-nn`. Source : documents de travail de l'équipe. **Statut : hypothèses de travail.**

| ID | Besoin présumé | Partie prenante présumée | Source de l'hypothèse |
|---|---|---|---|
| B-01 | Savoir à l'avance qu'une pluie dangereuse arrive sur son quartier | Population exposée | Sujet officiel, axe 2 ; brainstorming §1 |
| B-02 | Être atteint par l'alerte sans internet et sur un téléphone simple | Population exposée | Positionnement §2 (comparaison Cell Broadcast) |
| B-03 | Savoir quoi faire concrètement quand l'alerte arrive | Population exposée | Fonctions citoyennes, page prévention |
| B-04 | Connaître les zones à risque, les zones inondées et les lieux sûrs | Population exposée, autorités locales | Fonctions citoyennes ; sujet officiel, axe 1 |
| B-05 | Pouvoir demander de l'aide en urgence avec sa position | Population sinistrée | Fonctions citoyennes |
| B-06 | Pouvoir signaler un danger observé (route coupée, caniveau bouché) | Habitants, relais de quartier | Points de contrôle §1 ; fonctions citoyennes |
| B-07 | **Connaître l'état réel des caniveaux, quartier par quartier, au jour le jour** | Services d'assainissement, PARU, autorités locales | Positionnement §3 — **besoin fondateur du projet** |
| B-08 | Savoir où curer en priorité avant une pluie forte | Services d'assainissement | README, fonction « curage préventif » |
| B-09 | Disposer d'un élément objectif pour décider de déclencher une alerte par quartier | ONPC, autorités locales | Positionnement §4 |
| B-10 | Ne pas être submergé de fausses alertes | Population exposée, ONPC | Brainstorming §2 (42 % des systèmes africains sans engagement communautaire) |
| B-11 | Pouvoir justifier et tracer après coup chaque alerte envoyée | Opérateurs, responsables de crise | Déduit de S8, S17 |
| B-12 | Exploiter et maintenir le système avec des moyens très limités | Équipe technique | Points de contrôle, préambule |
| B-13 | Disposer d'un dispositif de terrain qui résiste au vol et au vandalisme | Équipe technique, communauté | Points de contrôle §1 — contrainte explicite |
| B-14 | Protéger les données personnelles des abonnés et des personnes photographiées | Population, cadre légal | Déduit de S16, S20 |
| B-15 | Mesurer si l'état des caniveaux améliore réellement la prévision | Équipe projet, jury, recherche | Positionnement §3 — **hypothèse de recherche** |

## 2. Matrice — fonctionnalités logicielles (S)

Légende de l'état : ✅ réalisé et testé automatiquement · 🟢 réalisé, testé manuellement ·
🟡 réalisé, non testé · ⚠️ annoncé mais non vérifiable dans le dépôt

| ID | Fonctionnalité | Besoin présumé | Code | Test automatique | État |
|---|---|---|---|---|---|
| S1 | Connecteur CHIRPS, calibrage des seuils, rejeu historique | B-01 | `src/rain_sources.py`, `scripts/replay.py` | — | 🟢 |
| S2 | Connecteur Open-Meteo, prévision horaire | B-01 | `src/rain_sources.py` | — | 🟢 |
| S3 | Source quasi temps réel (IMERG Early) | B-01 | `src/rain_sources.py` | — | 🟡 hors score (DEC-11) |
| S4 | Planificateur horaire, stockage, trous de données | B-01, B-12 | `app/main.py`, `app/cycle.py` | — | 🟢 |
| S5 | Rejeu historique et `events.csv` | B-15 | `scripts/replay.py`, `data/events.csv` | `test_evenement_hors_couverture_compte_a_part` | ✅ |
| S6 | Score vert / orange / rouge par règles | B-01, B-09 | `app/services/score.py`, `src/risk.py` | `test_niveaux_de_base`, `test_score_et_cycle_de_vie_alerte` | ✅ |
| S7 | **Caniveaux bouchés : seuils abaissés jusqu'à 15 %** | **B-07, B-15** | `src/risk.py` | `test_caniveaux_bouches_abaissent_les_seuils`, `test_sans_donnee_caniveaux_pas_de_majoration` | ✅ |
| S8 | Conservation des entrées et de la version des règles | B-11 | `app/services/score.py` | — | 🟢 |
| S9 | Calibrage des seuils sur événements confirmés | B-10, B-15 | `scripts/evaluate.py` | `test_detection_avec_tolerance`, `test_evenement_manque` | ✅ |
| S10 | Forêt aléatoire comparée aux règles | B-15 | `scripts/foret_aleatoire.py` | — | 🟢 **écartée après mesure (DEC-02)** |
| S11 | Modèles de messages par niveau et par langue | B-03 | `src/messages.py`, `app/services/alertes.py` | `test_retour_a_la_normale`, `test_message_contient_la_zone`, `test_premier_passage_sans_historique` | ✅ |
| S12 | Validation humaine du rouge, escalade à 15 min | B-10, B-11 | `app/services/alertes.py` | `test_rouge_attend_un_humain`, `test_hausse_orange_automatique` | ✅ |
| S13 | Anti-abus : anti-doublon, plafond par abonné | B-10 | `src/anti_abus.py` | `test_pas_de_repetition`, `test_anti_abus_le_rouge_passe_le_plafond_pas_le_doublon` | ✅ |
| S14 | Envoi par Telegram (prototype) | B-02 | `bot/telegram_bot.py`, `src/canaux.py` | `test_bot_abonnement_et_signalement`, `test_identifiant_telegram_jamais_prefixe` | ✅ |
| S15 | Envoi par SMS (Africa's Talking ou passerelle Android) | B-02 | `src/canaux.py` | `test_sms_mots_cles` | ✅ |
| S16 | Abonnés : consentement, STOP, numéros chiffrés | B-14 | `app/services/abonnes.py`, `src/accord.py` | `test_sms_mots_cles` | ✅ |
| S17 | Journal des envois et statuts de livraison | B-11 | `app/services/alertes.py` | — | 🟢 |
| S18 | Identifiants, QR codes, planche à imprimer | B-06, B-13 | `app/services/points.py` | — | 🟢 |
| S19 | Parcours du relais : formulaire web ou bot | B-06 | `app/routes_terrain.py` | `test_bot_abonnement_et_signalement` | ✅ |
| S20 | Photo horodatée serveur, métadonnées ôtées, visages floutés | B-14 | `app/services/photos.py` | `test_photo_nettoyee` | ✅ |
| S21 | Fiabilité des relais (Laplace) | B-07 | `src/recoupement.py` | `test_fiabilite_laplace` | ✅ |
| S22 | Recoupement du statut « bouché » | B-07 | `src/recoupement.py` | `test_bouche_exige_relais_fiable_ou_deuxieme_source` | ✅ |
| S23 | Péremption des statuts à 30 jours | B-07 | vue `statut_point` (`db/schema.sql`) | — | 🟢 |
| S24 | Étiquetage à deux, kappa de Cohen, matrice de confusion | B-15 | `app/services/ia.py` | `test_kappa` | ✅ |
| S25 | **Classificateur MobileNetV3, export ONNX, inférence** | **B-07** | `ia/entrainer.py`, `ia/exporter_jeu.py` | `test_classe_retenue_ia_sure_puis_avis_relais` | ⚠️ **`models/` est vide — voir DEC-15** |
| S26 | Carte Leaflet avec fraîcheur des points | B-04 | `app/routes_operateur.py`, `app/templates/carte.html` | — | 🟢 |
| S27 | Écran de validation des signalements | B-11 | `app/routes_operateur.py` | — | 🟢 |
| S28 | Écran de validation des alertes rouges | B-10, B-11 | `app/routes_operateur.py` | `test_rouge_attend_un_humain` | ✅ |
| S29 | Vue des scores et historique | B-11 | `app/services/historique.py` | — | 🟢 |
| S30 | Connexion sécurisée des opérateurs | B-14 | `app/securite.py` | — | 🟡 **aucun test de sécurité (R-E6)** |
| S31 | Base PostgreSQL / PostGIS | B-12 | `db/schema.sql`, `app/db.py` | tests d'intégration | ✅ |
| S32 | API FastAPI | B-12 | `app/main.py`, `app/web.py` | tests d'intégration | ✅ |
| S33 | Déploiement Docker | B-12 | `Dockerfile`, `docker-compose.yml` | — | 🟢 |
| S34 | Tests automatiques et latence (cible < 60 s) | B-12 | `tests/` | 48 tests | ✅ latence à mesurer et consigner |
| S35 | **Évaluation avec et sans la variable caniveaux** | **B-15** | `scripts/evaluer_caniveaux.py` | — | 🔴 **exige une saison de relevés réels (R-O2)** |

### Fonctionnalités ajoutées hors de la liste initiale

| Fonctionnalité | Besoin présumé | Code | Test automatique | État |
|---|---|---|---|---|
| Pluviomètres de quartier, relevé recoupé | B-01, B-06 | `app/services/pluviometre.py` | `test_pluviometres_recoupes_alimentent_le_score`, `test_releve_pluviometre`, `test_bot_releve_pluie_avec_accents` | ✅ |
| Curage préventif (liste des points à curer) | **B-08** | `app/services/curage.py` | `test_curage_preventif_une_fois_par_jour` | ✅ |
| Crue de fleuve par GloFAS, 7 jours d'avance | B-01, B-04 | `scripts/calibrer_rivieres.py`, `scripts/evaluer_crues.py` | `test_crue_de_fleuve_prevue` | ✅ |
| Signalements citoyens libres, recoupés à 300 m | B-06 | `app/services/signalements.py` | `test_signalements_libres_recoupes_a_300_m`, `test_signalement_libre_et_lien_des_alertes` | ✅ |
| Demande d'aide avec position et suivi | B-05 | `app/services/aide.py` | `test_demande_aide_et_suivi` | ✅ |
| Carte publique et page prévention | B-03, B-04 | `app/routes_citoyen.py`, `app/routes_public.py` | — | 🟢 |
| Second regard IA (Gemma via Ollama) | B-07 | `app/services/ia_vision.py` | `test_second_regard_ia_en_arriere_plan`, `test_avis_ia_renvoie_en_verification_sans_jamais_valider` | ✅ |
| Transposition climatique des seuils (18 villes) | B-01 | `scripts/transposer_seuils.py`, `scripts/caler_previsions.py` | — | 🟡 **seuils provisoires (R-T7)** |

## 3. Matrice — matériel (H) et IoT (I)

| ID | Élément | Besoin présumé | État |
|---|---|---|---|
| H1 | Choix de la zone de pose des repères | B-07, B-13 | 🔴 **décision en attente (DEC-13)** |
| H2–H4, H6 | Pochoir, repère de référence, peinture, gabarit de cadrage | B-07, B-13 | 🔴 non réalisé |
| H5 | Téléphone Android des relais | B-06, B-12 | — à confirmer |
| H7 | Passerelle SMS (téléphone Android + SIM) | B-02, B-12 | 🟢 code prêt (`src/canaux.py`) |
| H8 | Hébergement Docker (PC ou petit serveur) | B-12 | 🟢 |
| H9 | Kit de terrain | B-07 | 🔴 non réalisé |
| I1–I10 | Capteur de niveau, ESP32, liaison, anti-arrachement | B-01 | 🟡 **optionnel (DEC-04)** — code et firmware prêts (`firmware/capteur_niveau.ino`, `app/services/capteurs.py`, test `test_capteur_cle_seuils_et_score`), **aucun matériel posé** |

## 4. Lectures à tirer de la matrice

**Besoins solidement couverts et démontrables :** B-01, B-03, B-05, B-06, B-08, B-10, B-11, B-14.
Ils forment le cœur présentable du prototype.

**Besoin fondateur partiellement couvert :** B-07 (état réel des caniveaux). Toute la chaîne logicielle
existe et est testée — points, QR, photo, fiabilité, recoupement, péremption — mais la brique de
classification automatique (S25) n'est pas vérifiable dans le dépôt et aucun point n'a été posé sur le
terrain. **C'est l'écart le plus coûteux du projet, parce qu'il porte précisément sur ce qui fait son
originalité.**

**Besoin non satisfait :** B-15 (mesurer si les caniveaux améliorent la prévision). S35 est écrit mais
ne peut pas s'exécuter sans une saison de relevés. L'hypothèse de recherche du projet reste donc non
testée — à annoncer comme telle, le protocole conçu restant un livrable valable en soi.

**Besoin où le projet est structurellement en retrait :** B-02 (atteindre la population sans internet).
Le Cell Broadcast fait mieux, et c'est admis (DEC-05). Telegram et SMS doivent être présentés comme un
prototype de démonstration, jamais comme la contribution du projet.

**Aucune fonctionnalité orpheline détectée** : les 35 fonctionnalités S se rattachent toutes à au moins
un besoin présumé.

## 5. Résultat de la phase 3 (25 octobre 2026)

La [phase 3](../03-BESOINS/README.md) a dérivé des 15 besoins **38 exigences fonctionnelles et 20
exigences non fonctionnelles**, puis les a confrontées au code. Trois conclusions :

1. **La chaîne besoin → fonctionnalité est confirmée.** Aucune fonctionnalité n'est orpheline :
   le projet n'a rien construit d'inutile, et chaque ligne de cette matrice se justifie désormais
   par une exigence numérotée.
2. **Le sens inverse révèle 11 exigences sans fonctionnalité**, dont aucune n'était identifiée :
   latence jamais mesurée, taux de non-détection non mis en avant, légèreté en 2G non mesurée,
   sécurité non testée, données personnelles sans politique, aucun retour au relais, motif de rejet
   non enregistré, pas de mode hors ligne, pas de saisie manuelle si le QR est illisible, aucun test
   d'utilisabilité, et l'ensemble de la transmissibilité.
3. **Le déséquilibre est net** : 30 exigences fonctionnelles couvertes sur 38, contre 7 exigences
   non fonctionnelles sur 20. Le système fait les bonnes choses sans qu'il soit démontré qu'il les
   fait dans les conditions réelles d'usage.

Le détail chiffré et priorisé est dans [exigences.md](../03-BESOINS/exigences.md), section 3.

**Tant que les besoins B-01 à B-15 n'ont pas été validés par l'équipe**, ils restent des hypothèses :
si l'un d'eux est invalidé, les fonctionnalités qui en dépendent devront être rejustifiées ou
retirées du périmètre présenté.
