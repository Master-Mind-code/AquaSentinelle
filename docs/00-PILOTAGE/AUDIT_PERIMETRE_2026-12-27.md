# Audit de périmètre — « le projet n'est-il pas un peu lourd ? »

**27 décembre 2026 · 13 jours avant la présentation · Relevé sur `main` `3392acd`**

Un professeur a posé, après une présentation : *« Est-ce que le projet ne serait pas un peu lourd compte tenu de tout ce que vous êtes en train de mettre en place ? »*

Ce document y répond par la mesure, pas par l'intuition. **La réponse courte : oui, et la mesure le prouve — mais pas là où on l'attendrait.** Le projet n'est pas trop complexe dans son idée ; il porte **deux systèmes au lieu d'un**, parce que le recadrage a ajouté un axe sans en retirer aucun.

---

## 1. Ce que le professeur a probablement voulu dire

Trois lectures sont possibles. Nous avons cherché laquelle la mesure soutient.

| Lecture | Ce qu'elle impliquerait | La mesure la soutient-elle ? |
|---|---|---|
| **A.** « Votre architecture est trop compliquée » | Technologies superflues, surdimensionnement | **Non.** La pile est banale et éprouvée : FastAPI, PostGIS, Jinja. Aucun composant exotique, aucun microservice, une seule base. |
| **B.** « Vous n'y arriverez pas dans les délais » | Problème de faisabilité | **En partie.** 25 tâches sur 55 restent à faire à 13 jours. Mais le code n'est pas le goulot : il est en avance. |
| **C.** « Je n'arrive pas à voir ce qu'est votre projet » | Problème de **périmètre et de lisibilité**, pas de technique | **Oui, et c'est la lecture que les chiffres imposent.** |

**La lecture C est la bonne**, et voici pourquoi.

## 2. La mesure

### Le projet sert 102 routes. 15 servent son objectif annoncé.

| Zone | Routes | Lignes |
|---|---|---|
| `routes_api_op.py` — console opérateur (JSON) | 27 | 1 032 |
| `routes_operateur.py` — console opérateur (pages) | 26 | 369 |
| `routes_risque.py` — **prévention** | **15** | **171** |
| `routes_citoyen.py` | 12 | 182 |
| `routes_public.py` | 12 | 185 |
| `routes_terrain.py` — relais, QR, relevés | 10 | 142 |
| **Total** | **102** | **2 081** |

### Les services : 37 % servent la prévention

Sur 2 705 lignes de services, l'axe prévention en représente **995** (`zones_risque` 340, `tableau_prevention` 326, `carte_v0` 187, `limites_communales` 142). Les 1 710 autres servent la chaîne alerte et caniveaux, officiellement passée **au second plan** par DEC-28 — mais toujours maintenue, testée, documentée et embarquée.

### Trois poids morts avérés

| Élément | Mesure | Verdict |
|---|---|---|
| **`onnxruntime`** dans l'image Docker | Le modèle `models/caniveaux.onnx` **n'existe nulle part dans le dépôt**. `ia.py` n'importe la bibliothèque que si le fichier existe : elle n'est **jamais importée à l'exécution**. | Dépendance installée pour un modèle inexistant |
| **`scripts/importer_t17.py`** | **662 lignes**. Remplit les tables d'arrivée `t17_couche` / `t17_entite`, que nous avons trouvées **vides**. **Aucun code, aucun test ne le référence** ; rien ne lit ces tables. | Construit, documenté, revu — et hors du chemin vivant |
| **Capteurs IoT** (`capteurs.py`, 94 lignes) | DEC-04 les a rendus optionnels, « 0 à 3 unités ». **Zéro déployé.** | Fonctionnel, jamais éprouvé |

### Quatre scripts hors du périmètre des 13 communes

`evaluer_villes.py`, `evaluer_crues.py`, `caler_previsions.py`, `transposer_seuils.py` — 283 lignes consacrées à des villes hors du District (Bouaké, Man, San-Pédro, Grand-Bassam). Le périmètre a été fixé aux 13 communes par l'addendum T45.

### Deux fichiers de dépendances, non documentés

`requirements-app.txt` (installé par l'image) et `requirements.txt` (analyse + pytest). **Aucun document ne dit lequel installer.** C'est très probablement l'origine de R-C10 : le poste de développement a plusieurs paquets OpenCV, dont la version 5 que le projet interdit, et nos 3 seuls tests en échec viennent de là.

---

## 3. Le vrai diagnostic

**Le recadrage du 10 novembre a ajouté la prévention sans rien retirer.** DEC-28 a mis la chaîne caniveaux « au second plan ». En pratique, « second plan » a voulu dire : *on la garde, on la maintient, on la teste, on en porte les dépendances, mais on n'en parle plus.*

C'est le pire des deux mondes : **tout le coût, aucun bénéfice.** Le professeur voit un projet qui met en place un système d'alerte complet — SMS, Telegram, console opérateur, relais de quartier, QR codes, photos floutées, capteurs, crues de fleuve — pendant que l'équipe lui parle d'une carte de susceptibilité. Il ne peut pas dire ce qu'est le projet, parce que le projet ne le dit pas lui-même.

**Et il y a pire, que nous devons nous dire :** le seul élément dont le projet puisse démontrer le fonctionnement — la carte — vient d'être établi comme **non corroboré pour les inondations** (T55). Nous sommes donc en train de présenter beaucoup de choses qui marchent sans servir l'objectif, et une chose qui sert l'objectif sans marcher.

## 4. Mais la conclusion n'est pas celle qu'on croit

**Il ne faut surtout pas supprimer la chaîne caniveaux.**

La validation T55 a établi que la carte échoue sur les inondations parce qu'elle décrit le relief, alors qu'une inondation urbaine à Abidjan dépend de **l'évacuation des eaux**. La fiche méthode T50 l'a confirmé : **tous les critères de la carte, sans exception, portent sur le relief ou la proximité de l'eau ; aucun sur l'évacuation.**

Or l'information manquante, c'est exactement ce que mesure la chaîne caniveaux : obstruction, capacité, relevés de terrain.

**L'erreur n'a donc pas été de construire la chaîne caniveaux. Elle a été de la rétrograder dans le discours tout en la gardant dans le code.** Le bon geste n'est pas de la couper : c'est de la **remettre à sa place**, comme la réponse au résultat de validation.

Cela change la réponse au professeur. Le projet n'est pas lourd parce qu'il fait trop de choses : il est lourd parce qu'il **n'a pas dit laquelle était la sienne**.

---

## 5. Ce qu'on garde, simplifie, reporte, supprime

| Élément | Décision | Pourquoi |
|---|---|---|
| Carte de susceptibilité, API risque, tableau de bord | **Conserver** — c'est le cœur | L'objectif annoncé |
| Garde-fous de publication (bilans non vérifiés, mentions provisoires, non-détection) | **Conserver absolument** | C'est ce qui nous distingue, et c'est testé |
| Chaîne caniveaux (points, relais, QR, obstruction) | **Conserver et re-promouvoir** | Porte l'information que T55 montre manquante |
| Floutage des visages et suppression des EXIF (`photos.py`) | **Conserver** | Protection réelle des personnes ; la retirer serait une régression |
| Validation humaine des alertes rouges, anti-doublon, escalade | **Conserver** | Règles critiques, testées, peu coûteuses |
| **`onnxruntime`** | **Supprimer de l'image** | Jamais importée ; le modèle n'existe pas. À réintroduire le jour où le modèle est livré |
| **`scripts/importer_t17.py`** et les tables d'arrivée | **Conserver le code, déclarer hors périmètre démontré** | 662 lignes revues et documentées : les supprimer à 13 jours serait détruire du travail. Mais il faut dire qu'elles sont vides |
| Capteurs IoT | **Reporter** (évolution future) | Zéro unité déployée, DEC-04 les avait déjà rendus optionnels |
| 4 scripts hors des 13 communes | **Archiver** dans `scripts/hors-perimetre/` | Hors périmètre depuis l'addendum T45, mais ils documentent un travail réel |
| Prévision de crue de fleuve (GloFAS) | **Reporter** | Hors de l'objectif « ma maison est-elle en zone basse » |
| Bot Telegram | **Conserver** | Fonctionne, testé, coût nul, utile en démonstration |
| Deux fichiers de dépendances | **Documenter**, ne pas fusionner | Leur rôle diffère ; c'est l'absence de documentation qui nuit |

**Rien d'essentiel n'est sacrifié au nom de la simplification.** Les seules suppressions portent sur une dépendance inutilisée et sur le rangement de scripts hors périmètre.

---

## 6. Feuille de route jusqu'au 9 janvier

### P0 — Bloquant

| # | Tâche | État | Critère de validation |
|---|---|---|---|
| P0-1 | **Diffuser le questionnaire habitants** (M5) | Rédigé, non diffusé | 15 réponses exploitables au 5 janvier. **Seul critère d'acceptation des 7 encore non tenu**, et le seul qu'aucun effort tardif ne rattrape |
| P0-2 | **Décider et écrire le périmètre présenté** (M1 + tous) | Ce document le propose | Une phrase que les 5 membres disent à l'identique : ce que le projet est, et ce qu'il n'est pas |

### P1 — Essentiel

| # | Tâche | État | Critère |
|---|---|---|---|
| P1-1 | Retirer `onnxruntime` de l'image | **Fait le 27/12** | L'image se construit, les tests passent |
| P1-2 | Documenter les deux fichiers de dépendances | **Fait le 27/12** | Un développeur neuf sait lequel installer |
| P1-3 | **T52 — livrer les scripts de production de la carte** (M2) | À faire | Un tiers peut refaire la carte. Sans cela elle n'est pas reproductible, et c'est notre plus grande lacune technique |
| P1-4 | Déclarer dans le README ce qui est au second plan et ce qui est vide | **Fait le 27/12** | Les tables d'arrivée et les capteurs sont nommés comme tels |
| P1-5 | Répéter la démonstration sur machine neuve | À faire | `docker compose up` puis les 7 étapes du scénario, sans intervention |

### P2 — Amélioration

| # | Tâche |
|---|---|
| P2-1 | T54 — éprouver les seuils de la carte en sensibilité (M2) |
| P2-2 | T12 — relier chaque événement à la pluie observée, 2 sur 10 aujourd'hui (M3) |
| P2-3 | Archiver les 4 scripts hors périmètre |
| P2-4 | Trancher la licence du code et la propriété des données (DEC-23) |
| P2-5 | Écrire la politique de conservation des données personnelles (DEC-24, cadre ARTCI) |

### P3 — Évolution future, à annoncer comme telle

| # | Perspective |
|---|---|
| P3-1 | **Ajouter un facteur d'évacuation des eaux à la carte** — la réponse au résultat de T55, et la première chose à faire après la présentation |
| P3-2 | Remplir les tables d'arrivée T17, ou les retirer |
| P3-3 | Déployer les capteurs IoT |
| P3-4 | Étendre les observations aux 8 communes sans aucune donnée |
| P3-5 | Modèle de vision pour l'obstruction, quand il y aura des photos en nombre |

---

## 7. La réponse à donner au professeur

Quatre phrases, à dire telles quelles :

> *« Vous avez raison, et nous l'avons mesuré : notre application sert 102 routes, dont 15 seulement servent notre objectif annoncé. La cause est identifiée — notre recadrage de novembre a ajouté la prévention sans retirer le système d'alerte que nous avions déjà construit, et nous avons gardé tout le coût de ce système sans en revendiquer le bénéfice.*
>
> *Nous ne le supprimons pas pour autant, et c'est le résultat le plus intéressant de notre projet : notre validation montre que notre carte échoue sur les inondations parce qu'elle ne décrit que le relief, et l'information qui lui manque — l'évacuation des eaux — est précisément celle que cette chaîne mesure.*
>
> *Ce que nous corrigeons aujourd'hui, c'est la lisibilité : nous disons ce qui est au cœur, ce qui est au second plan, et ce qui est vide. Nous avons retiré une dépendance d'intelligence artificielle installée pour un modèle qui n'existe pas dans notre dépôt, et nous déclarons hors périmètre démontré 662 lignes d'import qui alimentent des tables vides.*
>
> *Le projet n'était pas trop lourd parce qu'il faisait trop de choses. Il était trop lourd parce qu'il n'avait pas dit laquelle était la sienne. »*

Cette réponse est tenable parce que **chaque chiffre qu'elle contient est vérifiable sur le dépôt**, et parce qu'elle reconnaît le problème au lieu de le défendre.

---

*Mesures faites le 27 décembre 2026. Voir le [cahier des charges v2](../05-CAHIER-DES-CHARGES/cahier-des-charges-v2.md), [T50](../02-EXISTANT/T50_fiche_methode_carte_v0.md), [T55](../08-TESTS/T55_resultat_validation.md) et le [rapport de projet](../09-LIVRAISON-SOUTENANCE/RAPPORT_DE_PROJET.md).*
