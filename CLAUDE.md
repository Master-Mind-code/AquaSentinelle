# AquaSentinelle CI — à lire avant de travailler sur ce dépôt

Ce fichier existe pour éviter de redécouvrir à chaque session ce qui est déjà établi.
N'y ajouter que ce qui est **durable et non déductible du code**. Tout le reste va dans `docs/`.

## Ce qu'est le projet, depuis le 10 novembre 2026

Outil d'aide à la décision pour la **prévention** des inondations et glissements de terrain dans les
**13 communes du District d'Abidjan**. Deux questions, à deux horizons :

- pour un service technique, chaque matin : « quelles communes surveiller dans les 72 prochaines
  heures, et pourquoi ? » → `/veille`, `app/services/anticipation.py` (T59/T60, 02/01/2027)
- pour un habitant : « ma maison est-elle dans une zone basse ou sur une pente à évacuer ? » → `/risque`

**Ne pas confondre quatre mots**, le dépôt les distingue partout : une *susceptibilité* n'a pas
d'horizon ; une *veille* dit quoi surveiller à 72 h ; une *prévision* annonce une valeur ; une
*alerte* demande de prévenir la population. Le projet livre la susceptibilité et la veille. Il
**consomme** des prévisions, il n'en produit pas.

La gestion de crise n'est plus développée (DEC-27). Le module caniveaux est conservé et testé mais
**au second plan** (DEC-28) : ce n'est plus le cœur ni l'innovation revendiquée. Les documents
`docs/` antérieurs au 10/11/2026 décrivent le projet d'avant et sont à relire sous cet angle.

Porte d'entrée : `docs/00-PILOTAGE/INDEX.md`. Décisions : `JOURNAL_DECISIONS.md` (DEC-01 à DEC-33).
Risques : `REGISTRE_RISQUES.md` (R-A/T/E/O/P/C). Les citer par leur identifiant.

## Lancer les choses

```bash
docker compose up -d db          # PostGIS sur le port 5434 (5432 et 5433 souvent déjà pris)
python -m pytest -q              # depuis la RACINE du dépôt
```

Sans la base, **129 tests sur 162 sont silencieusement sautés** (mesuré le 02/01/2027) et la suite paraît verte. Toujours
démarrer `db` avant de conclure quoi que ce soit d'un `pytest`.

**État de référence attendu : 159 passent, 3 échouent** (relevé du 02/01/2027). Les 3 échecs (`test_integration.py`,
floutage des visages) viennent du poste, pas du code : plusieurs paquets OpenCV y coexistent et
c'est `opencv-python-headless` 5.1 qui est importé, alors que `requirements-app.txt` épingle
`>=4.9,<5` parce qu'OpenCV 5 a retiré `CascadeClassifier`. **Ne pas modifier le code pour les faire
passer** : réinstaller l'environnement depuis `requirements-app.txt`.

`scripts/verifier_bout_en_bout.py` a besoin d'un serveur en marche **et d'une session opérateur
valide** : avec un `ADMIN_MOT_DE_PASSE` qui ne correspond pas au hachage en base, tout échoue sans
que le code soit en cause. Ses résultats antérieurs au 01/12/2026 ne valent rien (DEC-33 : il
annonçait « ok » sur 12 pages jamais atteintes).

## Périmètre : trois étages, et le README en est la source

Audit du 27/12/2026 (`docs/00-PILOTAGE/AUDIT_PERIMETRE_2026-12-27.md`) : l'application sert **102
routes, dont 15 seulement** servent l'objectif annoncé, et 37 % des services relèvent de la
prévention. Cause : le recadrage a **ajouté** la prévention sans **retirer** la chaîne d'alerte.

**Cœur** (revendiqué) : **veille à 72 h** (`/veille`), carte de susceptibilité, `/api/risque`,
tableau de bord, base d'événements.
**Second plan** (conservé, testé, non revendiqué) : alerte pluie, caniveaux, relais, QR, photos —
à ne pas supprimer, car T55 montre que l'évacuation des eaux est l'information manquante.
**Hors périmètre démontré** : couverture nationale hors District, crues de fleuve, capteurs IoT
(0 déployé), modèle `caniveaux.onnx` (absent), tables d'arrivée T17 (vides), scripts T52 (non livrés).

Le README était resté celui d'avant le recadrage (« 18 villes », « carnet de santé des caniveaux ») :
c'est ce qui a fait dire à un professeur que le projet était « un peu lourd ». Réécrit le 27/12/2026.
**Toute modification du périmètre doit être répercutée dans le README en premier.**

## Pièges de ce dépôt

- **Un seul gabarit.** `app/templates/` ne contient que `index.html`. `rendu(request, "x.html")`
  rend toujours `index.html` et passe `page="x"` pour sélectionner la branche de contenu. Créer ou
  modifier un autre gabarit ne produit **rien**. C'est ce qui a rendu inutilisable une branche de
  l'équipe développée sur un `main` périmé.
- **Fins de ligne CRLF.** Un remplacement de texte écrit en `\n` ne trouve rien. Vérifier avant.
- **Deux étages dans `db/schema.sql`** : `t17_couche` / `t17_entite` devaient recevoir la livraison
  brute du géomaticien (attributs d'origine en JSONB) ; `commune`, `batiment`, `carreau_risque`,
  `zone_debordement` portent le modèle métier qu'interroge l'API. L'intention n'est pas un doublon,
  **mais les tables d'arrivée sont VIDES** : `scripts/importer_t17.py` (662 lignes) n'est référencé par
  aucun code ni aucun test, et rien ne lit ces tables. Le chemin vivant est
  `scripts/importer_carte_v0.py` -> `app/services/carte_v0.py`. Ne pas supprimer ce travail sans
  décision d'équipe ; ne pas le présenter non plus comme en service.
- **Tables au nom inattendu** : `point_controle` (et non `point`), `couche_carte` pour les
  métadonnées de couches.

## Règles non négociables

- **Aucune valeur numérique écrite en dur dans le code applicatif.** Toute donnée vient d'une
  couche importée, datée et sourcée. Une branche a déjà contenu des bilans humains chiffrés sans
  source (R-C7).
- **Les chiffres de la carte v0 ne sont pas validés** (DEC-29). `couche_carte.valide` vaut `false` ;
  pages, API et exports CSV portent « provisoire : carte v0 non validée (T55) ». Ne pas retirer ces
  mentions.
- **T51 faite le 26/12/2026** : les contours communaux sont rendus disjoints à l'import par
  `app/services/limites_communales.py`, et quatre tests l'interdisent de revenir. L'ancienne
  règle « ne jamais citer un total par commune » est levée : l'énoncé de R-C1 était faux — chaque
  bâtiment porte un `commune_id` unique et la somme des compteurs égale exactement les 958 210
  bâtiments importés. Les totaux restent cependant **provisoires** tant que T55 n'a pas validé la
  carte (DEC-29).
- **Trois composantes de la veille, jamais fondues dans un score** (T59) : *quand* (prévision,
  calibrée), *où* (terrain, **validation T55 négative**), *pourquoi* (évacuation, couverture
  partielle). Chacune s'affiche avec son état de preuve, lu dans `config/veille.yaml`. Inventer une
  pondération entre elles donnerait une précision que rien ne valide.
- **Une absence de donnée n'est jamais affichée comme une situation calme.** Une commune sans
  prévision ressort « inconnu », pas « vert » — un test l'interdit de changer.
- **Les données personnelles sont supprimées au terme de leur conservation** (DEC-36) :
  `config/retention.yaml` porte les durées, `app/services/retention.py` les applique, `app/cycle.py`
  l'appelle. Avant le 02/01/2027, rien n'était jamais supprimé.
- Afficher sur la carte : « Une susceptibilité n'est pas une prévision », la date de chaque couche,
  et les licences FABDEM V1-2 (CC BY-NC-SA), Google Open Buildings v3, WorldPop,
  © contributeurs OpenStreetMap.
- **Ne jamais lire, afficher ni transmettre `.env`.**
- Une branche par tâche, **partie d'un `main` à jour** (`git fetch` d'abord) — DEC-30. `main` est
  resté figé sept semaines et cela a coûté du travail en double.
- Lancer `pytest` et citer le résultat avant de déclarer une tâche terminée.

## Où en est le projet

Suivi : `../Recadrage_Prevention_2026-11/03_..._Deadlines_v1.2.xlsx` (55 tâches, codes T01–T57,
membres M1–M5 ; M1 = chef d'équipe). Au 26/12/2026 : 11 terminées au fichier, ~32 % réel. **Présentation le 09/01/2027** : le planning du fichier, calé sur une soutenance au 26/03/2027, est caduc. Périmètre et critères d'acceptation figés dans `docs/05-CAHIER-DES-CHARGES/cahier-des-charges-v2.md` (T18).

Audit stratégique du 02/01/2027 (`docs/00-PILOTAGE/AUDIT_STRATEGIQUE_2027-01-02.md`) : le projet
disait « où » et jamais « quand », alors qu'il possédait les deux moitiés. T58–T61 ont joint les
deux. **Résultat mesuré du rejeu (T61) : la veille aurait anticipé 2 épisodes sur 6 avant leur
début, et en aurait détecté 5 sur 6 pendant.** Les modèles globaux ne voient pas les orages
convectifs d'Abidjan à 24 h ; c'est une limite de donnée, pas de code.

Le développement a 2 à 10 semaines d'avance ; **le chemin critique est passé côté donnée et
méthode** : T50 (fiche méthode), T51 (contrôles qualité), T12 (sites constatés), T22 (protocole,
à écrire *avant* T55), T55 (validation). Rien n'est encore validé.
