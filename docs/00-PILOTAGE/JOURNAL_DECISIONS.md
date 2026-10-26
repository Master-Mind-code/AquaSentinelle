# Journal des décisions

Chaque décision structurante du projet est consignée ici : son contexte, ce qui a été décidé, les
alternatives écartées, et ce que la décision coûte. C'est ce document qui permet de répondre en
soutenance à « pourquoi avoir fait ce choix ? » sans improviser.

**Format d'une entrée :** identifiant, date, statut, contexte, décision, justification,
alternatives écartées, conséquences, preuve.

**Statuts possibles :** `Proposée` · `Validée` · `Prise` · `Reconstituée` (décision prise dans les
faits mais jamais écrite — à confirmer par l'équipe) · `Révisée` · `Abandonnée`.

> **Règle de numérotation.** Avant d'ouvrir une décision, vérifier ici le dernier numéro utilisé.
> Un numéro cité dans le code ou dans un document technique **ne se renumérote jamais** : c'est le
> document qui s'aligne. Une collision s'est produite le 25 octobre 2026 sur DEC-18, attribuée à
> deux décisions différentes ; elle a été résolue au profit de la console React, référencée dans
> `app/main.py`, `app/routes_api_op.py` et `frontend/README.md`. La visée professionnelle est
> devenue DEC-25.

> ⚠️ Les entrées marquées **Reconstituée** ont été déduites des documents de travail et du code
> existant lors de la mise en structure du 25 octobre 2026. Elles doivent être relues et confirmées
> par l'équipe, qui seule connaît la raison réelle de chaque choix. Une décision reconstituée mais
> non confirmée ne doit pas être présentée en soutenance comme un arbitrage délibéré.

---

## DEC-01 — Zone d'étude : Abidjan en pilote, puis extension nationale

- **Date :** non datée · **Statut :** Reconstituée
- **Contexte :** le sujet porte sur la Côte d'Ivoire. Les données d'inondation, les seuils
  calibrables et les possibilités de terrain ne sont pas homogènes sur le territoire.
- **Décision :** calibrer finement le District d'Abidjan comme zone pilote, puis étendre à
  18 villes et communes par transposition climatique des seuils.
- **Justification :** Abidjan concentre les inondations urbaines documentées et les sources de
  données exploitables ; l'extension nationale répond à l'intitulé du sujet, qui parle de la
  Côte d'Ivoire et non d'Abidjan.
- **Alternatives écartées :** se limiter à une commune (périmètre plus sûr mais jugé en deçà du
  sujet) ; traiter les 18 villes au même niveau de finesse (données insuffisantes).
- **Conséquences :** les seuils hors Abidjan sont **provisoires** et explicitement signalés comme
  tels. Toute affirmation sur les 17 autres villes doit porter cette réserve.
- **Preuve :** `README.md`, section « Couverture nationale » ; `config/zones.yaml` ;
  `scripts/transposer_seuils.py`.

## DEC-02 — Score de risque par règles explicites, et non par apprentissage automatique

- **Date :** non datée · **Statut :** Reconstituée — **décision la mieux étayée du projet**
- **Contexte :** le sujet appelle des « technologies intelligentes », ce qui pousse spontanément
  vers un modèle d'apprentissage pour prédire le risque.
- **Décision :** conserver un score par seuils explicites (vert / orange / rouge), et écarter la
  forêt aléatoire.
- **Justification :** à nombre d'alertes égal, la règle détecte 8 inondations sur 11 contre 4 sur 11
  pour la forêt aléatoire. La règle est en outre explicable, auditable et ne dépend pas d'un
  historique d'événements que l'équipe n'a pas.
- **Alternatives écartées :** forêt aléatoire (mesurée, moins performante) ; ajout de l'humidité du
  sol ERA5-Land (voir DEC-03).
- **Conséquences :** l'équipe doit assumer en soutenance que la partie « IA » du projet ne porte
  pas sur la prédiction du risque mais sur la **vision par ordinateur appliquée aux photos de
  caniveaux**. C'est un point que le jury interrogera : la réponse est que le choix a été mesuré,
  pas subi.
- **Preuve :** `scripts/foret_aleatoire.py` ; `scripts/evaluate.py` ; README, section « Résultats
  d'évaluation ».

## DEC-03 — Humidité du sol (ERA5-Land) non intégrée au score

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** ne pas intégrer l'humidité du sol dans le calcul du score.
- **Justification :** gain d'un événement au mieux (9/11) pour 0,7 fausse alerte de plus par mois,
  avec un seuil ajusté sur les événements mêmes qui servent à l'évaluer. De plus, le sol était sec
  avant le glissement de terrain de Mossikro en 2025, ce qui contredit l'intérêt de la variable.
- **Conséquences :** à réévaluer quand la liste d'événements documentés s'allongera.
- **Preuve :** `scripts/evaluer_sol.py` ; README.

## DEC-04 — Capteurs IoT rendus optionnels (0 à 3 unités)

- **Date :** vers le 4 octobre 2026 · **Statut :** Reconstituée
- **Contexte :** le sujet mentionne explicitement l'IoT, et l'équipe a d'abord envisagé un réseau
  de capteurs de niveau d'eau.
- **Décision :** aucun objet connecté au départ ; au maximum 3 capteurs cachés, en option, aux seuls
  points critiques. Le bloc IoT est le premier à abandonner si le temps manque.
- **Justification :** trois raisons convergentes — budget très limité ; risque de vol et de
  vandalisme du matériel ; et surtout **doublon avec le PARU**, qui installe déjà un réseau de
  capteurs financé par la Banque mondiale.
- **Alternatives écartées :** réseau dense de capteurs (coût, vol, doublon) ; aucun dispositif
  physique du tout (perdrait le lien avec l'axe 2 du sujet).
- **Conséquences :** les « capteurs » du projet sont d'abord **les relais de quartier**, via QR code
  et photo. L'API capteurs, le simulateur et le programme ESP32 existent dans le code et restent
  démontrables sans matériel posé.
- **Preuve :** `AquaSentinelle_CI_Liste_taches.docx`, section 3 et section 4 « Priorités » ;
  `firmware/capteur_niveau/` ; `app/services/capteurs.py`.

## DEC-05 — Repositionnement : couche de données complémentaire, pas système d'alerte concurrent

- **Date :** 4 octobre 2026 · **Statut :** Reconstituée — **décision la plus importante pour la soutenance**
- **Contexte :** le recensement de l'existant a montré que trois composants du projet perdaient leur
  argument : la diffusion d'alertes de masse (le Cell Broadcast, opérationnel depuis 2025, touche
  tous les téléphones sans internet ni abonnement), les capteurs de niveau (doublon PARU) et le
  calcul d'un score de pluie (la SODEXAM et Vigiclimm produisent déjà des vigilances).
- **Décision :** ne plus présenter AquaSentinelle comme un système d'alerte, mais comme une
  **couche de données de proximité** qui complète les dispositifs nationaux : recommandation de
  déclenchement par quartier vers l'ONPC, priorisation du curage pour le PARU, finesse de quartier
  pour les bulletins SODEXAM.
- **Justification :** c'est la seule position défendable face à un jury qui connaît le Cell
  Broadcast et le PARU. L'équipe a identifié cette faiblesse elle-même avant qu'on la lui oppose,
  ce qui est un atout — à condition de l'énoncer en premier.
- **Conséquences :** l'envoi Telegram et SMS reste un **prototype de démonstration**, et doit être
  présenté comme tel, jamais comme la contribution du projet.
- **Preuve :** `AquaSentinelle_CI_Positionnement_innovation.docx`, sections 2, 3 et 4.

## DEC-06 — Innovation portée par le protocole, pas par le matériel

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** points de contrôle **peints au pochoir** (identifiant, QR code, repère de référence)
  plutôt que matériel installé.
- **Justification :** un objet sans valeur de revente ne se vole pas. La peinture coûte peu, résiste,
  et le repère peint donne à un modèle de vision une référence de taille et de position, ce qu'une
  photo libre n'offre pas. Le lieu est garanti par l'identifiant du point, sans dépendre du GPS du
  téléphone. L'horodatage vient du serveur, pas du téléphone.
- **Conséquences :** la qualité des données repose entièrement sur les relais de quartier, qui
  deviennent le maillon le plus fragile du dispositif (voir le registre des risques).
- **Preuve :** `Points_de_controle_AquaSentinelle_CI.docx`, section 1.

## DEC-07 — Hypothèse de recherche : l'état des caniveaux module les seuils d'alerte

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** abaisser les seuils d'alerte d'un quartier d'au plus 15 % lorsque des points en
  amont sont signalés « bouchés ». Aucune majoration en l'absence de données.
- **Justification :** c'est **l'hypothèse de recherche centrale du projet**. Elle n'est pas
  démontrée, mais elle est testable, et un résultat nul resterait un résultat valable.
- **Conséquences :** sa vérification (S35, évaluation avec et sans la variable caniveaux) exige
  **une saison de relevés réels**. Sans terrain, l'hypothèse centrale du projet reste non testée :
  c'est à annoncer comme une limite, pas à masquer.
- **Preuve :** `src/risk.py` ; `scripts/evaluer_caniveaux.py` ; tests
  `test_caniveaux_bouches_abaissent_les_seuils` et `test_sans_donnee_caniveaux_pas_de_majoration`.

## DEC-08 — Aucune donnée critique validée par une source unique

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** un statut « bouché » n'est validé que par deux sources indépendantes, ou par un
  relais dont la fiabilité passée est bonne (score de Laplace). Les signalements citoyens libres
  exigent une confirmation à moins de 300 m. Les relevés de pluviomètre sont recoupés au-delà de
  35 mm. Un statut de plus de 30 jours passe en gris.
- **Justification :** l'équipe ne peut pas vérifier sur place. Le recoupement remplace le
  déplacement, et la péremption affiche honnêtement ce que le système ne sait plus.
- **Preuve :** `src/recoupement.py` ; tests `test_bouche_exige_relais_fiable_ou_deuxieme_source`,
  `test_fiabilite_laplace`, `test_signalements_libres_recoupes_a_300_m`.

## DEC-09 — L'IA de vision ne valide jamais seule

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** le modèle de vision (Gemma via Ollama en « second regard », MobileNetV3 visé en
  production) estime l'obstruction et détecte les photos hors sujet, mais renvoie en vérification
  humaine toute photo hors sujet ou tout désaccord net avec le relais.
- **Justification :** dans un système touchant à la sécurité des personnes, une classification
  automatique ne peut pas déclencher seule une conséquence. Premier essai sur 11 photos libres :
  9/11 conformes, 6/6 photos hors sujet reconnues — échantillon trop petit pour conclure.
- **Conséquences :** résultat **à remesurer sur les photos de l'équipe**. Le modèle MobileNet reste
  à vérifier (voir point 4 de l'état des lieux : `models/` est vide).
- **Preuve :** `app/services/ia_vision.py` ; `src/recoupement.py` (`reaction_avis_ia`) ; test
  `test_avis_ia_renvoie_en_verification_sans_jamais_valider`.

## DEC-10 — Validation humaine obligatoire de toute alerte rouge

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** aucune alerte rouge n'est envoyée sans validation par un opérateur ; escalade
  automatique après 15 minutes sans réponse. Les alertes orange partent automatiquement.
- **Justification :** une fausse alerte rouge détruit la confiance et, répétée, rend le système
  nuisible. Le coût d'un délai de 15 minutes est inférieur au coût d'une fausse alerte de masse.
- **Preuve :** `app/services/alertes.py` ; tests `test_rouge_attend_un_humain`,
  `test_hausse_orange_automatique`.

## DEC-11 — IMERG stocké mais hors du score

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** la source IMERG Early (NASA) est collectée et stockée, mais exclue du calcul du
  score tant qu'elle n'est pas calibrée (réglage `IMERG_DANS_SCORE`).
- **Justification :** on ne fait pas entrer dans une décision d'alerte une source dont le
  comportement local n'a pas été mesuré.
- **Preuve :** README, ligne S3 ; `src/rain_sources.py`.

## DEC-12 — Ajout du risque de crue de fleuve (GloFAS)

- **Date :** non datée · **Statut :** Reconstituée
- **Décision :** traiter un second type de risque, la crue de fleuve, via le débit prévu à 7 jours
  par GloFAS, comparé à la crue annuelle (orange) et à la crue de 5 ans (rouge) sur 1984-2025.
- **Justification :** la crue de fleuve donne plusieurs jours d'avance là où la pluie urbaine n'en
  donne que quelques heures. 7 crues documentées sur 9 dépassent le seuil orange en réanalyse.
- **Conséquences et limites assumées :** les barrages (Kossou, Taabo, Buyo, Soubré) ne sont que
  partiellement représentés dans GloFAS ; les lâchers de Soubré et le petit affluent Éholié ne sont
  pas détectés. Le seuil orange a été choisi sur 9 crues seulement : **à revoir**.
- **Preuve :** `scripts/calibrer_rivieres.py`, `scripts/evaluer_crues.py` ;
  `data/events_national.csv` ; test `test_crue_de_fleuve_prevue`.

## DEC-18 — Front de la console opérateur en React + Vite

- **Date :** 25 octobre 2026 · **Statut :** Prise
- **Décision :** la console opérateur est réécrite en SPA React + Vite + TypeScript, avec
  Tailwind CSS, shadcn/ui, TanStack Query et React-Leaflet, dans un dossier `frontend/`. FastAPI
  expose une API JSON versionnée (`/api/v1/op/...`) et sert le build. Les pages publiques,
  citoyennes et terrain restent en Jinja pour l'instant (QR codes, téléphones modestes, bas débit).
  Travail sur la branche `feat/front-react`, issue de `main` + `Branche_PhineLamelo` : la refonte
  de Phinéas (thème clair/sombre, gabarit unique) et les maquettes Stitch servent de référence
  visuelle.
- **Justification :** la console concentre les écrans riches (tableau de bord, carte, alertes,
  vérification IA) où un framework à composants apporte le plus ; React est le standard du marché
  et les maquettes Stitch sont déjà en Tailwind. Les pages citoyennes gardent le rendu serveur, plus
  léger sur un réseau faible.
- **Conséquences :** les routes Jinja opérateur restent en place tant que la nouvelle console n'est
  pas validée, pour ne jamais casser la démonstration.

## DEC-13 — Terrain : pose possible, rencontre des parties prenantes reportée

- **Date :** 25 octobre 2026 · **Statut :** Validée (partiellement)
- **Décision :** l'équipe peut peindre des points de contrôle dans les communes et faire prendre des
  photos. La rencontre de parties prenantes (agents de mairie, chefs de quartier, habitants) est
  envisagée **à l'avenir**, pas dans l'immédiat.
- **Conséquences :** la campagne de terrain devient possible, ce qui débloque la validation du
  **protocole**. Mais les besoins restent, pour l'instant, **déduits de sources documentaires** :
  c'est une limite de méthode à annoncer explicitement dans la phase 3 et en soutenance. Des besoins
  déduits et annoncés comme tels sont recevables ; des besoins présentés comme recueillis alors
  qu'ils sont déduits ne le sont pas.
- **Reste à trancher :** quelle commune, combien de points, qui peint, quand (voir DEC-20).

## DEC-14 — Composition de l'équipe et répartition des responsabilités

- **Date :** 25 octobre 2026 · **Statut :** Validée
- **Décision :** équipe de 5 personnes, répartie comme suit.

  | Membre | Responsabilité |
  |---|---|
  | **Ebahn** | Chef de groupe et responsable. Production de tous les dossiers et documents destinés à la reprise du projet. Avec Touré : API, recherche, intégration de nouvelles fonctionnalités |
  | **Touré** | API, recherche, intégration de nouvelles fonctionnalités |
  | **Phineas** | Partie IoT |
  | **Abdoulaye** | Partie IoT, puis renfort de Fatim sur le design et le graphisme |
  | **Fatim** | Design et graphisme |

- **Réserve à lever — alerte d'allocation des ressources :** deux personnes sur cinq (Phineas et
  Abdoulaye) sont affectées à l'IoT, c'est-à-dire au bloc que le projet a lui-même rendu optionnel
  et désigné comme le premier à sacrifier (DEC-04), et qui fait doublon avec le réseau de capteurs
  du PARU. Le glissement d'Abdoulaye vers le design confirme ce déséquilibre dans les faits.
  **Recommandation :** réaffecter la compétence matérielle vers la **couche terrain** — points
  peints, pochoirs, repère de référence, gabarit de cadrage, protocole anti-vol — qui est le cœur
  de l'innovation revendiquée (DEC-06) et qui, contrairement aux capteurs, n'a aucun équivalent
  dans les dispositifs existants. Décision à prendre par le chef de groupe.
- **Conséquences :** le risque R-O1 est levé au niveau des personnes, mais **l'affectation des 54
  tâches individuelles reste à faire** (voir DEC-21).

## DEC-25 — Visée professionnelle et transmissible, au-delà de l'académique

- **Date :** 25 octobre 2026 · **Statut :** Validée — **décision de cadrage majeure**
- **Contexte :** le projet a été confié dans le but de produire une solution technologique et
  innovante. À l'issue de l'APP3, la suite pourrait être poursuivie par l'équipe elle-même ou
  **confiée à un ministère**.
- **Décision :** le projet n'est pas conduit comme un exercice académique mais comme un projet
  professionnel dont les livrables doivent permettre **la reprise par un tiers**.
- **Conséquences, et elles sont lourdes :** les livrables ne se limitent plus à ce qu'un jury
  attend. Deviennent nécessaires, et ne l'étaient pas dans un cadre purement académique :
  - une **documentation de reprise** : installation, exploitation, maintenance, dépendances
    externes et ce qu'il faut faire quand l'une d'elles tombe ;
  - les **limites connues écrites noir sur blanc**, parce qu'un repreneur qui découvre une limite
    après coup ne fait plus confiance au dossier ;
  - une **conformité aux données personnelles** vérifiée au regard du cadre ivoirien (ARTCI), avec
    politique de conservation et de suppression — aujourd'hui inexistante (risque R-E3) ;
  - les **conditions d'un déploiement réel** : conventions nécessaires (ONPC, pompiers, mairies),
    hébergement, coûts récurrents, qui exploite et qui répond en cas d'alerte manquée ;
  - un **chiffrage** du dispositif, aujourd'hui absent (phase 4) ;
  - une **licence et des conditions de propriété** du code et des données, jamais abordées.
- **Ce que la décision ne change pas :** la rigueur de la démarche reste nécessaire. Un dossier
  transmissible à une institution exige *davantage* de traçabilité qu'un rapport de soutenance,
  pas moins. La priorité donnée à la rétro-documentation est donc renforcée, pas relâchée.

## DEC-19 — Fenêtre saisonnière : le terrain ne pourra pas valider l'hypothèse de recherche

- **Date :** 25 octobre 2026 · **Statut :** Constat établi, arbitrage à prendre
- **Constat, tiré des données de l'équipe elle-même :** sur les **53 inondations datées** que
  contient le projet (15 à Abidjan dans `data/events.csv`, 38 hors Abidjan dans
  `data/events_national.csv`), **aucune ne tombe entre novembre et février**.
  - Abidjan : juin 11, mai 2, juillet 1, octobre 1.
  - Hors Abidjan : juin 12, octobre 9, juillet 6, septembre 5, mars 2, mai 2, août 2.
- **Conséquence :** la campagne de terrain menée entre novembre 2026 et la soutenance (environ fin
  janvier 2027) se déroulera dans une fenêtre où, historiquement, **aucune inondation documentée
  n'est survenue**. Elle ne pourra donc pas produire la coïncidence « pluie forte + caniveaux
  bouchés + inondation » dont S35 a besoin.
- **Ce que le terrain peut valider malgré tout, et c'est déjà beaucoup :** que les relais relèvent
  effectivement les points ; que le protocole de photo cadrée tient en conditions réelles ; que la
  classification de l'obstruction est exacte, mesurée contre un étiquetage humain ; que le
  recoupement et la fiabilité fonctionnent ; que les points peints résistent. **La validation du
  protocole est un résultat en soi**, distinct de la validation de l'hypothèse.
- **Arbitrage à prendre :** présenter S35 comme un **protocole d'évaluation conçu et prêt, non
  exécuté faute de saison**, avec la date à laquelle il pourra l'être (saison des pluies 2027).
  C'est honnête, défendable, et c'est un argument de continuité du projet plutôt qu'un aveu
  d'échec.

## DEC-26 — Décisions de vérification annulables plutôt que confirmées

- **Date :** 26 octobre 2026 · **Statut :** Prise (recommandation du chef de projet, réversible)
- **Décision :** dans l'écran Vérification photos & IA de la console, valider ou rejeter une
  observation, un signalement ou un relevé reste une action en une touche, sans dialogue de
  confirmation ; un message propose « Annuler » pendant quelques secondes, et l'API permet de
  remettre l'élément « à vérifier » tant qu'aucune conséquence n'en a découlé.
- **Justification :** la file de revue se traite au clavier ; une confirmation à chaque élément
  ralentit l'opérateur et finit par être validée sans être lue. L'annulation corrige les erreurs
  de frappe sans ce coût. Les décisions lourdes (validation d'une alerte rouge, DEC-10) gardent
  leur confirmation explicite.

---

## Décisions à prendre — en attente

| ID | Décision attendue | Bloque | Échéance |
|---|---|---|---|
| DEC-15 | Sort de S25 (MobileNet) : entraîné, à entraîner, ou retiré du périmètre annoncé | Honnêteté du périmètre présenté | **Avant mardi 27 octobre** |
| DEC-20 | Périmètre exact du terrain : quelle commune, combien de points, qui peint, à quelle date | DEC-07, DEC-19, phase 8 | Cette semaine |
| DEC-21 | Affectation nominative des 54 tâches (S, H, I) aux 5 membres | Phase 5, preuve de contribution | Cette semaine |
| DEC-22 | Réaffectation éventuelle de la compétence IoT vers la couche terrain | Cohérence de l'effort avec DEC-04 et DEC-06 | Cette semaine |
| ~~DEC-16~~ | ✅ Justification écrite de la pile technique — [faite le 25/10](../06-CONCEPTION/architecture.md#4-justification-des-choix-techniques-dec-16), 9 choix justifiés. **Justifications reconstituées : à relire et confirmer par l'équipe** | — | Fait |
| DEC-17 | Mode de démonstration : en ligne, hors ligne, ou rejeu enregistré | Phase 9, risque R-T2 | Avant la soutenance |
| DEC-23 | Licence du code, propriété des données, conditions de transmission à un tiers | DEC-25, transmissibilité | Avant le rapport final |
| DEC-24 | Politique de conservation et de suppression des données personnelles (cadre ARTCI) | DEC-25, risque R-E3 | Avant le rapport final |
