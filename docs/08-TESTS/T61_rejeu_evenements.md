# T61 — Rejeu des événements documentés : la chaîne détecte, elle anticipe rarement

Date : 2 janvier 2027. Script rejouable : `python scripts/rejouer_evenement.py --tous`.

## Ce qui a été fait

Pour chaque événement de la base T13, le script interroge l'**archive des prévisions réellement
émises** par les cinq modèles (`historical-forecast-api.open-meteo.com`) sur la fenêtre
J-2 → fin de l'événement, puis leur applique **exactement** les seuils et le code de décision de la
veille en service (`config/zones.yaml`, `src/risk.py`). Aucune donnée n'est inventée, aucune n'est
écrite en base, aucun seuil n'a été modifié pour ce rejeu.

Deux questions sont posées séparément, et c'est le cœur de ce document :

| Question | Ce qu'elle veut dire |
|---|---|
| **Anticipé ?** | la veille serait-elle passée en orange ou rouge **avant** le début de l'événement |
| **Détecté ?** | la veille serait-elle passée en orange ou rouge **pendant** l'événement |

Une veille de prévention qui ne sait que détecter pendant le sinistre n'aide personne.

## Résultat mesuré

| Référence | Début | Type | Anticipé avant | Détecté pendant |
|---|---|---|---|---|
| EVT-2026-0628 | 28/06/2026 | glissement | non | orange |
| EVT-2026-0628a | 28/06/2026 | glissement | non | orange |
| EVT-2026-0628b | 28/06/2026 | inondation | non | orange |
| EVT-2026-0628c | 28/06/2026 | mixte | non | orange |
| EVT-2024-0613 | 13/06/2024 | mixte | non | orange |
| EVT-2024-0321 | 21/03/2024 | inondation | **orange à J-2** | non |
| EVT-2023-0609 | 09/06/2023 | inondation | non | orange |
| EVT-2022-0619 | 19/06/2022 | inondation | **orange à J-2** | orange |
| EVT-2022-0615 | 15/06/2022 | glissement | non | orange |

**Par enregistrement : anticipés 2/9, détectés 8/9.**
**Par épisode météorologique distinct : anticipés 2/6, détectés 5/6.**

Le second compte est le seul honnête : quatre enregistrements décrivent le **même** épisode du
28/06/2026 dans quatre communes. Deux enregistrements du même jour ne sont pas deux observations
indépendantes, et les compter séparément gonflerait le dénominateur sans ajouter une seule
observation météorologique.

**Un événement écarté.** EVT-2018-0618 (18/06/2018) : l'archive ne renvoie aucune prévision pour
cette période. Il ne compte **ni comme anticipé ni comme manqué**. La première version du script le
comptait comme « resté vert », ce qui donnait 2/10 au lieu de 2/9 — corrigé le jour même, et le
script distingue désormais trois états : prévu, pas de donnée archivée, archive injoignable.

## L'écart avec la calibration affichée, et pourquoi il existe

`config/zones.yaml` porte depuis le 04/10/2026 : « 30 mm (max de 5 modèles) → 4/7 détectés ».
Ce chiffre comptait la détection **sur les jours de l'événement, jour J compris**. En exigeant une
alerte **avant** que l'événement commence, le compte tombe à 2 sur 6 épisodes.

Les deux chiffres sont justes ; ils ne mesurent pas la même chose. Le premier mesure si la pluie a
été vue. Le second mesure si elle a été vue **à temps**. Seul le second décrit une capacité de
prévention, et c'est celui-là qu'il faut annoncer.

## Cause, et ce qui ne la corrigera pas

Le cas le plus net est EVT-2024-0613 (13–22/06/2024, Yopougon et Attécoubé) :

| Jour | Prévu (max des 5 modèles) | Observé (CHIRPS) |
|---|---:|---:|
| 11/06 | 14,2 mm | 21 mm |
| **12/06 (veille)** | **3,4 mm** | 11 mm |
| **13/06 (jour J)** | **30,2 mm** | **77 mm** |
| 14/06 | 36,5 mm | **133 mm** |

La veille de l'événement, les cinq modèles annonçaient **3,4 mm**. Le lendemain il en est tombé 77,
puis 133. Ce n'est pas un défaut de seuil ni de code : **les modèles globaux ne voient pas les
orages convectifs d'Abidjan à 24 heures d'échéance.** C'est précisément pour cela que le seuil
orange de prévision est fixé à 30 mm et non à 70 mm comme celui de l'observé — on compense une
sous-estimation connue.

Ce que cela demanderait pour changer : un modèle à maille fine sur le golfe de Guinée, ou un radar
météorologique. Ni l'un ni l'autre n'est disponible ici, et **aucune ligne de code n'y suppléera**.

## Ce que ce rejeu ne prouve pas

Les seuils de prévision ont été calibrés sur 11 événements confirmés, et les événements rejoués ici
peuvent faire partie de cet échantillon. **Le rejeu illustre le fonctionnement de la chaîne ; il ne
la valide pas.** Une validation demanderait des événements tenus hors de la calibration, ce que la
taille de l'échantillon interdit aujourd'hui.

## Conséquence pour ce que le projet annonce

La veille doit être présentée pour ce qu'elle est : **une veille de surveillance, pas une
prévision**. Elle dit « cette commune est à surveiller » quand les modèles passent un seuil bas,
calibré sur leur sous-estimation connue. Sur les épisodes documentés, elle aurait donné cette
indication **avant** le sinistre dans 2 cas sur 6, et **pendant** dans 5 sur 6.

C'est une capacité réelle et limitée. L'annoncer ainsi est défendable ; l'annoncer comme une
prévision ne le serait pas.
