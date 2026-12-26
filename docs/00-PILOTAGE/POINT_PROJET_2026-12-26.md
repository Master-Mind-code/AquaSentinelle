# AquaSentinelle CI — Point complet de projet

**Date du relevé : 26 décembre 2026** · Établi par M1 (chef d'équipe) · Tout ce qui suit a été vérifié sur le dépôt et sur l'application en marche le jour même. Ce qui n'a pas pu être vérifié est dit comme tel.

---

## 1. En une phrase

L'application de prévention **fonctionne et sert de vraies données sur les 13 communes** ; ce qui manque n'est plus du code, c'est **la méthode, la validation et les documents de conception** — et une partie du travail déjà fait **dort sur des branches au lieu d'être dans `main`**.

---

## 2. Ce qui marche, vérifié le 26/12/2026

### L'application tourne
Pile Docker démarrée, base PostGIS saine, 11 pages publiques interrogées une à une :

`/` · `/risque` · `/risque/tableau-de-bord` · `/carte` · `/prevention` · `/signaler` · `/aide` · `/abonnement` · `/pluviometre` · `/guide` · `/connexion`

→ **11 réponses HTTP 200**, contenu attendu présent sur chacune.

### Les tests passent
`python -m pytest` → **126 tests passés, 3 échecs**.

Les 3 échecs sont tous le même problème et **ne viennent pas de notre code** : la machine a OpenCV 5.1 installé alors que le projet exige `opencv-python-headless>=4.9,<5`. Cela ne touche que le module photo (second plan). **Il ne faut pas « corriger » cela dans le code** : c'est l'environnement de la machine qu'il faut aligner.

### Les données réellement en base

| Donnée | Quantité |
|---|---|
| Communes du District | 13 |
| Bâtiments (Google Open Buildings v3) | 958 210 |
| Carreaux de risque | 65 213 |
| Événements datés et géolocalisés | 10 |
| Habitants exposés estimés (WorldPop 2026) | 2 063 018 |

Classement de priorité servi par le tableau de bord : **Yopougon 81,7 · Port-Bouët 73,1 · Koumassi 65,4 · Abobo 52,1**.

### Les garde-fous tiennent
Trois règles que nous nous sommes données sont **vérifiées par des tests automatiques**, pas seulement promises :

1. **Aucun bilan humain non vérifié n'est publié** — ni dans la page, ni dans l'API, ni dans un export. 6 des 10 événements de M3 portent un nombre de victimes sans référence consultable : ces chiffres sont en base mais **ne sortent jamais**. Fuites constatées : **0**.
2. **Aucun total par commune n'est présenté comme un compte exact**, tant que les recouvrements de limites communales ne sont pas corrigés (T51).
3. **Une composante non mesurée n'est pas comptée comme zéro.** Les communes sans antécédent relevé affichent « non relevé » et leur poids est redistribué. Sans cela, Yopougon — la commune la plus exposée du District — tombait à la 3ᵉ place par un simple artefact de calcul.

---

## 3. Ce que chacun a livré

| Membre | Rôle | Ce qui est dans le dépôt | État |
|---|---|---|---|
| **M1 — EBAH** | Pilotage | Revue géomatique T46, addendum encadreur T45 (rédigé), compte rendu T32, registre des sources T08 (19 références), inventaire du code T07, intégration de la base d'événements T13, carte des pages + scénario de démonstration, correction du contrôle bout en bout | Dans `main` sauf T13 |
| **M2 — PHINE** | Géomatique | Carte v0 des 13 communes (FABDEM, Google Open Buildings, WorldPop) — 2 commits sur `main` | Carte produite, **non documentée ni validée** |
| **M3 — ABDOULAY** | Données / modèle | Base `events_floods_abidjan.xlsx` — 10 événements | Intégrée par M1 (T13), **sur branche** |
| **M4 — NETHANIA** | Back-end | Import PostGIS T17, API zones à risque T26, puis le 12/12 : architecture v2 (T20), modèle de données v2 (T19), prévention au premier plan (T31) | T17/T26 dans `main`, **T19/T20/T31 sur branche** |
| **M5 — FATIM** | Front / UX | Carte publique T28, tableau de bord T30 | Dans `main` |

**À noter pour M4 :** les deux livrables du 12/12 sont sérieux. Ils annoncent eux-mêmes leurs limites (dépendance à T18, chiffres provisoires jusqu'à T55, recouvrements T51) au lieu de les masquer. C'est exactement la rigueur attendue au jury.

**À noter pour M3 :** la branche poussée contient le dépôt entier re-téléversé ; la seule différence réelle avec `main` est le fichier Excel des événements. L'apport utile est donc bien la base d'événements — le reste est du bruit à ne pas fusionner.

---

## 4. Le problème le plus urgent : du travail fait qui n'est nulle part

`main` est à `8f6a173`. **Trois ensembles de travail terminés ou avancés sont hors de `main` :**

| Branche | Contenu | Risque |
|---|---|---|
| `feat/t13-base-evenements` | Base d'événements T13, carte des pages, scénario de démonstration, correction du contrôle bout en bout | Non fusionnée — et 1 commit encore non poussé |
| `branche-nethania` | T19 modèle de données v2, T20 architecture v2, T31 prévention au premier plan | Non fusionnée depuis le 12/12 |
| `abdoulayetoure8709-patch-1` | Le fichier Excel des événements | Déjà intégré par ailleurs |

**Conséquence concrète :** si quelqu'un clone `main` aujourd'hui, il n'a ni la base d'événements, ni les documents de conception v2. Au jury, ce qui n'est pas dans `main` n'existe pas.

**Action immédiate (M1) :** fusionner `feat/t13-base-evenements` et `branche-nethania` dans `main`. Ensuite **tout le monde repart du nouveau `main`** avant d'écrire une ligne.

---

## 5. Où nous en sommes, chiffré

Fichier de suivi v1.2 — 55 tâches :

- **Terminées : 11** (T01, T02, T03, T07, T09, T10, T17, T26, T28, T30, T46)
- **En cours : 8** (T45, T47, T08, T16, T05, T50, T48, T32)
- **À faire : 36**

Avancement moyen inscrit au fichier : **26,3 %**. En tenant compte de ce qui a été fait depuis le 01/12 mais pas encore coché (T13 terminé, T19/T20/T31 rédigés sur branche), l'avancement réel est de l'ordre de **32 %**.

### Par axe — c'est là que se lit la vérité

| Axe | Avancement | Lecture |
|---|---|---|
| Fonctionnalités logicielles | ~70 % | **En avance.** Le développement a 2 à 10 semaines d'avance sur le planning. |
| Pilotage et traçabilité | ~60 % | Journal, registre des risques, sources : tenus. |
| Documents de conception | ~40 % | T19/T20 rédigés, mais **T18 (cahier des charges v2) toujours à faire** — tout en dépend. |
| **Données et méthode** | **~20 %** | T50, T51, T52, T12, T22 : rien n'est fixé. |
| **Validation** | **0 %** | T55 : aucun chiffre de la carte n'est encore validé. |
| Besoins et conception UX | 0 % | T06, T14, T15, T21 : pas commencés. |

**Le chemin critique n'est plus le code. C'est la donnée, la méthode et la validation.**

---

## 6. Sur quoi nous serons solides au jury

1. **Nous savons ce que nous ne savons pas, et le logiciel le dit à l'écran.** « Chiffres provisoires », « non relevé », « bilan à vérifier », « la susceptibilité n'est pas une prévision » : ces mentions sont dans les pages. Un jury sanctionne un chiffre faux présenté comme sûr, pas une incertitude annoncée.
2. **Tout est reproductible et tracé.** 19 références sourcées, licences respectées (FABDEM en CC BY-NC-SA, donc usage non commercial), scripts d'import versionnés.
3. **La démonstration tient sur de vraies données**, pas sur des captures d'écran : 958 210 bâtiments, 13 communes, 2 millions d'habitants situés.
4. **Le classement est explicable.** On peut dire devant le jury pourquoi Yopougon est premier, composante par composante, et quelle part du score est manquante.

## 7. Ce qui peut nous coûter cher

1. **Aucune validation (T55).** Nous ne pouvons pas encore prouver que la carte dit vrai. C'est la première question du jury.
2. **Les limites communales se recouvrent** (Abobo/Anyama ≈ 36,1 km² en double). Tant que T51 n'est pas fait, aucun total par commune n'est défendable.
3. **La pluie n'est renseignée que sur 2 événements sur 10** : impossible de calibrer un seuil d'alerte.
4. **T18 (cahier des charges v2) bloque T19, T20, T21 et T23.**
5. **Les besoins usagers ne sont pas recueillis** (T06, T14, T15). Un projet de prévention sans avis d'habitant est attaquable.

---

## 8. Ce qu'il reste à faire, par personne

### M1 — EBAH (chef d'équipe)
- Fusionner les branches dans `main` et prévenir tout le monde
- **T18 — cahier des charges v2** : bloque quatre tâches, c'est la priorité
- T45 : envoyer l'addendum à l'encadreur (rédigé, pas envoyé)
- T08 : finir le registre des sources · T16, T47, T48 · T23 · rapport de projet

### M2 — PHINE (géomatique)
- **T50 — fiche méthode de la carte v0** : sources, versions, licences, paramètres
- **T51 — corriger les recouvrements de limites communales** (bloque tous les totaux)
- T52 — rendre la production reproductible · T55 — **valider la carte** · T56, T57, T11, T54

### M3 — ABDOULAY (données / modèle)
- **T12 — relier chaque événement à la pluie observée** (2/10 aujourd'hui)
- **T22 — fixer la méthode à l'avance** : règles pondérées contre forêt aléatoire, critères écrits avant de regarder les résultats
- Compléter la base : sources consultables pour les 6 événements à bilan non vérifié ; Abobo, Cocody et Anyama n'ont encore aucun événement documenté
- T04 · T25 · T33 · T37

### M4 — NETHANIA (back-end)
- Faire fusionner T19 et T20 dans `main`
- T29 — seuils d'alerte modulés par le relief (dépend de T12) · T31 · T35 · T39

### M5 — FATIM (front / UX)
- **T14, T15 — recueillir l'avis des habitants** (questionnaire en ligne) : rien n'est commencé et c'est long
- T06 · T21 — fiches de zone · T36 — tests d'utilisabilité · T40

---

## 9. Un point de calendrier à trancher en groupe

Le fichier de suivi v1.2 pose comme hypothèse une **soutenance le 26/03/2027**, avec une pause du 21/12/2026 au 03/01/2027. Les échéances des tâches en découlent (phase 5 en février, phase 6 en mars).

Or la date de présentation annoncée est **beaucoup plus proche**. Si la présentation a lieu début janvier 2027, **le planning du fichier est caduc** et il faut immédiatement :

- distinguer ce qui doit être **fait** de ce qui sera **annoncé comme en cours** devant le jury ;
- concentrer l'effort sur T18, T50, T51, T55 et T12 — le reste peut être présenté comme travail engagé.

**Il faut que la date exacte soit confirmée avant de replanifier quoi que ce soit.**

---

## 10. Les trois règles que personne ne contourne

1. **Aucun bilan humain non vérifié n'est publié** — page, API ou export.
2. **Aucun total par commune n'est cité** tant que T51 n'est pas fait.
3. **Aucun chiffre de la carte v0 n'est présenté comme un fait** avant T55.

Ces trois règles sont ce qui nous protège au jury. Les tenir coûte moins cher que de les défendre après coup.
