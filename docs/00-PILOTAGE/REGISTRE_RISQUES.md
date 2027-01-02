# Registre des risques

Mis à jour le **1ᵉʳ décembre 2026** (sections 1 à 5 datant du 25 octobre 2026, à relire). À revoir en revue hebdomadaire.

**Cotation :** probabilité (Faible / Moyenne / Forte) × impact (Faible / Moyen / Fort).
**Criticité :** 🔴 critique, à traiter maintenant · 🟠 à surveiller · 🟡 acceptable en l'état.

Les familles de risques sont distinguées parce qu'elles ne se traitent pas de la même façon : les
risques **académiques** menacent la note, les risques **techniques et éthiques** menacent la validité
de la solution, et les risques de **transmissibilité** menacent la reprise du projet par un tiers.
Un projet peut parfaitement réussir techniquement et échouer académiquement, et c'est aujourd'hui le
scénario le plus probable pour AquaSentinelle.

Depuis DEC-25, la visée du projet est professionnelle et transmissible : la section 5 de ce registre
existe pour cette raison et ses risques pèsent autant que les risques académiques.

---

## 1. Risques académiques

| ID | Risque | P × I | Crit. | Traitement |
|---|---|---|---|---|
| **R-A1** | **Démarche non démontrable.** Le code existe sans analyse des besoins ni conception écrites : le jury ne peut pas vérifier que la solution découle d'un problème analysé | Forte × Fort | 🔴 | Matrice de traçabilité, puis phases 3 et 6 — rangs 2, 3 et 5 du plan de redressement |
| **R-A2** | **Livrables obligatoires inconnus.** La grille d'évaluation et la liste officielle des livrables n'ont pas été récupérées : risque d'oublier un livrable noté, ou d'en produire d'inutiles | Forte × Fort | 🔴 | Récupérer les consignes officielles auprès de l'encadreur — rang 1, bloque le calibrage de tout le reste |
| **R-A3** | **Contribution individuelle non prouvable.** 2 commits dans l'historique Git pour un projet de groupe : aucune trace de qui a fait quoi | Forte × Moyen | 🟠 | Commits nominatifs dès maintenant ; affecter les 54 tâches (DEC-14) ; ne pas réécrire l'historique passé, l'assumer |
| **R-A4** | **Posture : prototype présenté comme opérationnel.** Un système d'alerte aux inondations présenté comme utilisable exposerait l'équipe à une objection sévère sur la responsabilité | Moyenne × Fort | 🟠 | Mention explicite dans chaque livrable et sur l'interface ; la page d'aide renvoie déjà d'abord vers le 180 |
| **R-A5** | **Innovation contestée.** Rien ne prouve que personne ne fait déjà du suivi participatif des caniveaux ; un résumé de sources publiques n'est pas une revue de littérature | Moyenne × Moyen | 🟠 | Chercher les projets comparables (PetaBencana, cartographie participative du drainage en Afrique) ; vérifier si le PARU prévoit un suivi de l'état des ouvrages. Formulation sûre : « proposition d'amélioration de l'existant » |
| **R-A6** | **Chiffres non vérifiés dans un livrable.** Écart documenté sur le coût 2018 ; article sur Attécoubé juin 2026 rédigé par une IA | Moyenne × Fort | 🟠 | Aucun chiffre sans source vérifiée à la source primaire ; à défaut, donner la fourchette et citer le désaccord |

## 2. Risques techniques

| ID | Risque | P × I | Crit. | Traitement |
|---|---|---|---|---|
| **R-T1** | **S25 non démontrable.** `models/` est vide alors que le README annonce un MobileNetV3 exporté en ONNX | Forte × Moyen | 🔴 | Trancher DEC-15 : entraîner, ou retirer S25 du périmètre annoncé. Ne pas laisser le README affirmer ce qui n'est pas dans le dépôt |
| **R-T2** | **Démonstration dépendante du réseau.** CHIRPS, Open-Meteo, GloFAS, Ollama, Telegram, passerelle SMS : une coupure le jour de la soutenance casse la démonstration | Forte × Fort | 🔴 | Préparer un mode de rejeu hors ligne à partir de `data/results/` et `scripts/replay.py` (DEC-17), et le répéter |
| **R-T3** | **Surapprentissage sur un échantillon minuscule.** Seuils calibrés sur 11 à 15 événements à Abidjan, 9 crues de fleuve, 11 photos pour l'IA de vision | Forte × Fort | 🔴 | L'annoncer comme limite première du projet, avant que le jury ne le relève. Ne jamais présenter 8/11 comme une performance, mais comme un ordre de grandeur sur un échantillon insuffisant |
| **R-T4** | **Limites du modèle GloFAS.** Barrages partiellement représentés ; lâchers de Soubré et petits affluents non détectés | Forte × Moyen | 🟠 | Déjà documenté dans le README ; à reprendre dans le bilan de validation |
| **R-T5** | **GPS indisponible hors HTTPS.** Les navigateurs ne donnent la position qu'en HTTPS ou sur localhost | Forte × Faible | 🟡 | Repli déjà prévu (toucher la carte) ; tunnel HTTPS pour la démonstration sur téléphone |
| **R-T6** | **QR codes liés à `BASE_URL`.** `localhost` ne fonctionne pas depuis un téléphone | Moyenne × Moyen | 🟡 | Documenté dans le README ; à intégrer à la procédure de démonstration |
| **R-T7** | **Seuils provisoires hors Abidjan.** 17 villes avec des seuils transposés, non vérifiés sur leurs inondations documentées | Forte × Moyen | 🟠 | Réserve explicite dans tout livrable mentionnant la couverture nationale |

## 3. Risques éthiques, juridiques et humains

| ID | Risque | P × I | Crit. | Traitement |
|---|---|---|---|---|
| **R-E1** | **Alerte manquée.** Un quartier non alerté alors que l'inondation survient. 3 inondations sur 11 ne sont pas détectées par la règle actuelle | Forte × Fort | 🔴 | Ne jamais présenter le système comme suffisant ; le positionner en complément du dispositif national (DEC-05) ; mesurer et publier le taux de non-détection, pas seulement le taux de détection |
| **R-E2** | **Fausse alerte.** 2,8 jours d'alerte par mois en saison : à ce rythme, l'usure de la confiance est un risque réel | Forte × Fort | 🔴 | Validation humaine du rouge (DEC-10), anti-doublon, plafond par abonné ; suivre le ratio alertes utiles / alertes totales comme indicateur de qualité à part entière |
| **R-E3** | **Données personnelles.** Numéros de téléphone, photos pouvant montrer des personnes, positions GPS de demandes d'aide. **Jusqu'au 02/01/2027, rien n'était jamais supprimé** : le contact chiffré d'une personne désabonnée restait en base indéfiniment | Moyenne × Fort | 🟡 | Consentement, STOP, numéros chiffrés, métadonnées supprimées, visages floutés. **Ajouté le 02/01/2027 (DEC-36, T67)** : durées de conservation dans `config/retention.yaml`, **appliquées à chaque cycle** par `app/services/retention.py`, 14 tests. Dix défauts relevés par revue de sécurité et corrigés le jour même, dont deux graves : la purge n'effaçait aucun fichier photo, et une clé étrangère annulait la purge de tous les abonnés. **Reste :** l'analyse au regard du cadre ARTCI, non faite et annoncée comme telle |
| **R-E4** | **Demande d'aide sans destinataire.** Sans convention avec l'ONPC ou les pompiers, personne ne surveille les demandes en continu | Forte × Fort | 🟠 | Déjà traité : la page renvoie d'abord vers le 180 et le dit explicitement. À maintenir tel quel et à ne pas « améliorer » |
| **R-E5** | **Fragilité des relais.** Le dispositif repose entièrement sur des volontaires ; une incitation mal conçue produit de fausses déclarations | Moyenne × Fort | 🟠 | Score de fiabilité, recoupement obligatoire, péremption à 30 jours. Toute incitation financière doit être pensée pour ne pas récompenser le volume de signalements |
| **R-E7** | **Licence non commerciale au cœur de la chaîne.** Toute la couche terrain dérive de FABDEM V1-2, sous **CC BY-NC-SA 4.0** (vérifié à la source le 02/01/2027, dépôt de l'université de Bristol). Le partage à l'identique **contamine la carte dérivée** : un État ne pourrait pas la verser dans un portail de donnée ouverte sous sa propre licence, ni la redistribuer librement à des bureaux d'études. La dépendance est structurelle — retirer FABDEM, c'est retirer les trois attributs de terrain qui produisent le classement | Certaine × Fort | 🔴 | **Dit nous-mêmes, en soutenance et dans le README** (§ 7, trois régimes de licence distincts). Substitution identifiée et vérifiée : **GEDTM30 v1.2**, terrain nu à 30 m, **CC BY 4.0**, erreur moyenne comparable à FABDEM. **Non faisable avant la remise** — bloqué par R-C9. Réserve : un catalogue annonce GEDTM30 en CC-BY-SA, à faire trancher par la source primaire. Détail : `docs/02-EXISTANT/T63_licence_modele_de_terrain.md` |
| **R-E6** | **Sécurité applicative non testée.** Aucun test de sécurité, alors que le système expose une API, des comptes opérateurs et des téléversements de photos | Moyenne × Fort | 🟠 | Inscrire au plan de tests : authentification, autorisation par rôle, téléversement de fichiers, injection, clés d'API des capteurs |

## 4. Risques d'organisation

| ID | Risque | P × I | Crit. | Traitement |
|---|---|---|---|---|
| **R-O1** | **Tâches non affectées nominativement.** L'équipe et les rôles sont fixés (DEC-14), mais les 54 tâches ne sont pas réparties | Forte × Moyen | 🟠 | DEC-21, cette semaine |
| **R-O2** | **Hypothèse de recherche non testable dans le délai.** Le terrain est possible (DEC-13), mais aucune des 53 inondations datées du projet ne tombe entre novembre et février : la fenêtre jusqu'à la soutenance ne produira pas l'événement nécessaire à S35 | Forte × Fort | 🔴 | DEC-19 : viser la validation du **protocole** (relais, photo, classification, recoupement), et présenter S35 comme conçu et prêt pour la saison 2027. À annoncer, pas à masquer |
| **R-O5** | **Effort mal réparti.** 2 membres sur 5 sur l'IoT, bloc rendu optionnel et faisant doublon avec le PARU | Forte × Moyen | 🟠 | DEC-22 : réaffecter vers la couche terrain, qui porte l'innovation revendiquée |
| **R-O3** | **Dérive du périmètre.** Le prototype couvre déjà 35 fonctionnalités ; la tentation d'en ajouter détourne du travail de documentation restant | Forte × Fort | 🔴 | Développement nouveau suspendu par défaut (état des lieux, section 5) |
| **R-O4** | **Documents de travail hors du dépôt**, en `.docx` et `.pdf` : ni versionnés, ni comparables, perdables | Moyenne × Moyen | 🟠 | Rapatrier dans `docs/99-SOURCES/`, travailler en Markdown, n'exporter en `.docx` que pour rendre |

## 5. Risques de transmissibilité

Ces risques n'existaient pas dans un cadre purement académique. Ils deviennent centraux dès lors que
le projet peut être poursuivi par l'équipe ou **confié à une institution** (DEC-25). Un dossier qui
ne permet pas la reprise rend tout le travail technique sans suite.

| ID | Risque | P × I | Crit. | Traitement |
|---|---|---|---|---|
| **R-P1** | **Aucune documentation de reprise.** Un tiers qui reçoit le dépôt ne peut ni l'installer, ni l'exploiter, ni le maintenir sans l'équipe | Forte × Fort | 🔴 | Documentation technique et guide d'exploitation (phase 9), à écrire pour quelqu'un qui n'a jamais vu le projet |
| **R-P2** | **Propriété et licence non définies.** À qui appartiennent le code, les données collectées, les photos de terrain ? Aucun texte ne le dit | Forte × Fort | 🔴 | DEC-23. Une institution ne reprendra pas un travail dont le statut juridique est flou |
| **R-P3** | **Conformité aux données personnelles non vérifiée.** Le système traite numéros, photos de personnes et positions GPS sans politique écrite de conservation ni de suppression, et sans vérification au regard du cadre ivoirien (ARTCI) | Forte × Fort | 🔴 | DEC-24. C'est la première chose qu'un service juridique examinera |
| **R-P4** | **Responsabilité en cas d'alerte manquée non définie.** Aucune convention avec l'ONPC, les pompiers ou une mairie : si le système alertait réellement, personne ne sait qui répond | Forte × Fort | 🔴 | Documenter les conventions nécessaires comme **condition préalable** à tout déploiement réel, dans le rapport |
| **R-P5** | **Dépendances externes sans garantie.** CHIRPS, Open-Meteo, GloFAS, IMERG, Ollama, Africa's Talking : services gratuits ou tiers, sans contrat ni engagement de disponibilité | Forte × Moyen | 🟠 | Lister les dépendances, leur licence d'usage et le comportement du système quand chacune tombe |
| **R-P6** | **Coût d'exploitation inconnu.** Sans chiffrage, aucune institution ne peut décider de reprendre | Forte × Moyen | 🟠 | Chiffrage en phase 4 : hébergement, SMS, peinture et pochoirs, incitation aux relais, maintenance |
| **R-P7** | **Dépendance aux personnes.** Le dispositif repose sur 5 étudiants ; rien n'est prévu pour que quelqu'un d'autre prenne la suite des relais ou de l'exploitation | Moyenne × Fort | 🟠 | Décrire le modèle d'exploitation cible : qui recrute et anime les relais, qui surveille les alertes, avec quels moyens |

---

## 6. Risques issus du recadrage « prévention »

Ajoutés le 1ᵉʳ décembre 2026, après l'import de la carte v0 en base et la revue des branches de
l'équipe. Ces risques n'existaient pas au 25 octobre : ils naissent du nouvel axe (DEC-27) et de ce
que l'intégration a révélé. Les risques R-A6 (chiffre non vérifié) et R-O3 (dérive du périmètre)
restent les plus actifs du registre et sont les parents de plusieurs lignes ci-dessous.

| ID | Risque | P × I | Crit. | Traitement |
|---|---|---|---|---|
| **R-C1** | ~~**Totaux par commune faux par double comptage.**~~ **Requalifié et corrigé le 26/12/2026.** Les limites de communes de la carte v0 se recouvraient (Abobo/Anyama 36,1 km², Bingerville/Cocody 3,0 km², Bingerville/Koumassi 0,057 km²), mais **l'énoncé initial était faux** : dans le modèle métier chaque bâtiment porte un `commune_id` unique, issu de l'attribution de la source et non d'un calcul géométrique, et la somme des compteurs par commune égale exactement les 958 210 bâtiments importés. Le défaut portait sur **le dessin des limites**, pas sur les comptes : 59 468 bâtiments tombaient dans le contour d'une commune qui n'était pas la leur, et une recherche par point renvoyait deux communes sur 39,2 km² du District | Certaine × Moyen | 🟢 | **T51 faite** : `app/services/limites_communales.py` rend les contours disjoints à l'import, en retranchant chaque recouvrement à la commune à laquelle ses bâtiments ne sont pas attribués (54 182 contre 177 pour Anyama, 4 219 contre 43 pour Bingerville). Résultat vérifié : 3 recouvrements → 0, bâtiments mal situés 59 468 → 1 258, somme des compteurs inchangée. Quatre tests l'interdisent de revenir. **Reste à corriger en amont par M2** dans `couches/communes.geojson` |
| **R-C2** | **Validation impossible là où elle compte le plus.** 8 communes sur 13 n'ont aucun site constaté, dont Yopougon (541 792 habitants exposés), Abobo (297 549), Cocody (210 908) et Anyama (176 062) — soit les quatre plus fortes populations exposées du District. On ne peut donc pas valider la carte là où le risque pèse le plus | Forte × Fort | 🔴 | T12 réordonnée : M3 complète les sites en commençant par ces quatre communes. T55 ne peut pas conclure sans elles. Mesure déjà prise côté application (DEC-32) : une mesure non relevée ne pénalise plus la commune |
| **R-C3** | **Méthode indéfendable en l'état.** Les seuils de la carte ne sont documentés nulle part et n'ont pas été testés en sensibilité, alors qu'ils déterminent le classement de 958 210 bâtiments | Forte × Fort | 🟡 | **T50 et T52 faites.** Les seuils sont écrits avec leur provenance dans `config/carte_v0.yaml` et `scripts/auditer_carte_v0.py` les confronte automatiquement à la carte : **0 écart sur 958 210 bâtiments**. **Reste T54** (sensibilité), qui demande de recalculer les attributs de terrain, donc le MNT et les scripts absents : **bloqué par R-C9, pas par nous**. La question du jury « pourquoi 2 m et pas 1 ou 3 ? » reçoit donc une réponse partielle : le seuil est déclaré, daté et vérifié, son effet n'est pas éprouvé |
| **R-C4** | **Protocole de validation écrit après avoir vu les résultats.** T22 (protocole) a une échéance au 17/12 et T55 (validation) au 10/12 : dans cet ordre, le protocole serait rédigé après les résultats, ce qui lui ôte toute valeur | Forte × Fort | 🔴 | Inverser l'ordre : T22 **avant** T55. Le chef d'équipe refuse un résultat de T55 produit sans protocole antérieur daté |
| **R-C5** | **Travail perdu par développement sur une base périmée.** `main` est resté figé 7 semaines. M5 a développé T28 et T30 sur des gabarits supprimés depuis : le travail est correct dans l'intention mais ne peut pas être rendu par l'application. M4 a refait un import T17 en parallèle du schéma métier déjà écrit | Forte × Moyen | 🟠 | DEC-30 : branche d'intégration, `main` fusionné au moins une fois par semaine, toute branche partant d'un `main` à jour. Revue de branche avant fusion |
| **R-C6** | **Garde-fou de vérification trompeur.** Le contrôle de bout en bout annonçait « ok » sur 12 pages opérateur et le QR code sans les avoir atteintes. Toute tâche déclarée terminée sur la base de ce script l'a été sur une preuve fausse | Certaine × Fort | 🟠 | Corrigé le 01/12 (DEC-33). T35 doit vérifier le contrôle lui-même. Les résultats antérieurs du script ne sont pas citables |
| **R-C7** | **Données inventées dans un livrable technique.** Une branche de l'équipe contenait des populations exposées, des notes de susceptibilité et des bilans humains chiffrés (nombres de morts, dates) écrits à la main dans le code, sans source, et sur des villes hors des 13 communes | Moyenne × Fort | 🟠 | Non fusionné. Règle rappelée à l'équipe : **aucune valeur numérique écrite en dur dans le code applicatif** ; toute donnée vient d'une couche importée, datée et sourcée. Point à l'ordre du jour de la réunion du lundi |
| **R-C8** | **Une susceptibilité lue comme une prévision.** L'application publie désormais une carte et un classement de communes ; un lecteur pressé, un journaliste ou un élu peut les lire comme une annonce de ce qui va se produire | Forte × Fort | 🟠 | Mention « Une susceptibilité n'est pas une prévision » sur la carte, réserve « provisoire : carte v0 non validée (T55) » sur les pages et dans les exports, coefficients de la note affichés. À tenir dans le rapport et en soutenance |
| **R-C9** | **Dépendance à un poste pour la reproductibilité.** Les scripts de production de la carte **et le modèle numérique de terrain** ne sont pas dans le dépôt (T52). Conséquence découverte le 02/01/2027 : ce blocage en produit **trois autres** — T54 (sensibilité) est impossible, la substitution du MNT sous licence non commerciale (R-E7) est impossible, et aucun tiers ne peut reprendre la carte | Moyenne × Fort | 🔴 | L'import aval est reproductible et la carte est **vérifiable** (0 écart sur 958 210 bâtiments, `scripts/auditer_carte_v0.py`). Elle n'est pas **refabricable**. À annoncer comme une **condition de déploiement**, pas comme un détail : c'est la seule phrase du dossier qu'un jury peut nous retourner sans que nous l'ayons dite les premiers |
| **R-C10** | **Environnement de développement non conforme à l'épinglage du projet.** Trois paquets OpenCV coexistent sur le poste de développement et c'est `opencv-python-headless` 5.1 qui est importé, alors que le projet épingle `>=4.9,<5` parce qu'OpenCV 5 a retiré `CascadeClassifier`. Conséquence : 3 tests et 5 contrôles de bout en bout échouent sans que le code soit en cause | Certaine × Faible | 🟡 | Le projet a raison, le poste a tort : réinstaller l'environnement depuis `requirements-app.txt` dans un environnement virtuel propre. **Ne pas « corriger » le code pour faire passer ces tests** |

| **R-C11** | **La veille lue comme une prévision.** Depuis le 02/01/2027 l'application classe les 13 communes selon la pluie prévue. Le rejeu des événements passés (T61) montre qu'elle n'aurait donné cette indication **avant** le sinistre que dans **2 cas sur 6**. Un lecteur pressé — élu, journaliste, agent — peut lire la page comme une annonce de ce qui va se produire, et une commune en vert comme une commune sûre | Forte × Fort | 🟠 | Trois mesures déjà tenues par du code, pas par la vigilance : les trois composantes sont affichées **séparément avec leur état de preuve** ; une commune sans prévision ressort « inconnu » et **jamais « vert »**, ce qu'un test interdit de changer ; le résultat du rejeu est inscrit dans `config/veille.yaml` et s'affiche sur la page. **À tenir en soutenance :** dire « veille de surveillance », jamais « prévision », et donner le 2 sur 6 sans attendre la question |

### Ce que ces risques changent dans l'ordre de travail

Quatre risques critiques (R-C1 à R-C4) portent tous sur le même point : **la carte v0 n'est pas
présentable comme résultat.** Elle est utilisable comme matière de développement, et c'est ce que
l'application en fait, avec les réserves affichées. Mais aucun chiffre consolidé ne doit sortir du
projet avant T50, T51, T12, T22 et T55. Ces cinq tâches sont, à cette date, le chemin critique du
projet — pas le développement applicatif, qui a pris de l'avance.
