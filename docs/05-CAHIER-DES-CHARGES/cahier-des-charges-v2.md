# T18 — Cahier des charges v2 · orientation prévention

**Responsable :** M1 (chef d'équipe EBAH) · **Date :** 26 décembre 2026 · **Présentation visée : 9 janvier 2027**
**Relevé du dépôt :** `main` `4ccb764`, vérifié le 26/12/2026 — 126 tests passés sur 129, 11 pages publiques en HTTP 200.

Ce document **fige ce qui sera livré le 9 janvier 2027**, avec un critère d'acceptation vérifiable pour chaque point, et dit explicitement ce qui ne le sera pas. Il remplace, pour le périmètre prévention, le cahier des charges v1 jamais rédigé (dossier `05-CAHIER-DES-CHARGES` resté à l'état d'ossature depuis le 25 octobre 2026).

Il **ne remplace pas** [`docs/03-BESOINS/exigences.md`](../03-BESOINS/exigences.md), qui reste la référence pour la chaîne alerte et caniveaux passée au second plan par DEC-28. Les exigences ci-dessous portent le préfixe **EP** (exigence prévention) pour ne pas se confondre avec les EF/ENF de ce document.

---

## 1. Problématique et objectifs

**Problématique.** À Abidjan, les inondations et glissements de terrain sont traités lorsqu'ils surviennent. Les habitants, les communes et les services n'ont pas d'instrument qui dise **à l'avance, et lieu par lieu, où le danger est le plus probable et qui y est exposé**.

**Axe retenu (DEC-27) :** la **prévention**, avec accentuation sur l'**anticipation**. La gestion de crise n'est plus développée.

### Objectifs mesurables

| # | Objectif | Mesure de l'atteinte |
|---|---|---|
| O1 | Dire, pour chacune des 13 communes du District, le niveau de susceptibilité et la population exposée | Les 13 communes portent une note et un effectif exposé, tracés jusqu'à leur source |
| O2 | Expliquer tout classement affiché, composante par composante | Pour un bâtiment, un carreau ou une commune, le système restitue les composantes et leur poids |
| O3 | Ordonner des lieux d'intervention avant l'événement | Une liste ordonnée de carreaux prioritaires est produite et exportable |
| O4 | Ne jamais présenter comme certain un résultat non validé | Aucun chiffre non vérifié ne sort de l'application — vérifié par test automatique |

**O4 est un objectif, pas une précaution de rédaction.** C'est la différence entre un travail d'étudiant et un instrument utilisable.

---

## 2. Périmètre

### Dans le périmètre

- Les **13 communes du District d'Abidjan** (addendum T45)
- Trois zones d'approfondissement : **Attécoubé, Koumassi, Port-Bouët**, plus le bassin **Bonoumin–Palmeraie** à Cocody
- Aléas : **inondation et glissement de terrain**
- Sources : **données ouvertes et publications en ligne uniquement** — aucun rendez-vous institutionnel (addendum T45)

### Hors périmètre, et pourquoi

| Exclu | Motif |
|---|---|
| Gestion de crise et secours | DEC-27 — l'axe est la prévention |
| Développement de la chaîne caniveaux | DEC-28 — second plan, conservée mais non étendue |
| Prévision météorologique propre | Hors compétence de l'équipe ; on consomme des prévisions, on n'en produit pas |
| Communes hors District | Le périmètre est le District ; les travaux portant sur Bouaké, Man, San-Pédro et Grand-Bassam ont été écartés |
| Mode hors ligne (ENF-04) | Coût élevé, arbitré en faveur des tests d'utilisabilité |

---

## 3. Exigences de prévention

**Conventions.** Priorité MoSCoW : `M` indispensable · `S` important · `C` souhaitable.
Statut : ✅ couvert et vérifié par test automatique · 🟢 couvert, non vérifié automatiquement · 🟡 partiel · ❌ non couvert.

### A. Consultation et explication

| ID | Exigence | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|
| EP-01 | Toute personne consulte la susceptibilité d'un lieu sans inscription | M | Les pages `/risque` et `/carte` répondent sans session | ✅ |
| EP-02 | Le système situe un lieu à partir d'une position et renvoie sa susceptibilité | M | `GET /api/risque/position?lat=&lon=` renvoie la commune et le bâtiment, et refuse en 404 une position hors District | ✅ |
| EP-03 | Chaque classement affiché est explicable composante par composante | M | La fiche indique les composantes, leur valeur et leur poids | ✅ |
| EP-04 | La page dit que la susceptibilité **n'est pas une prévision** | M | La mention est présente sur la page de risque | ✅ |
| EP-05 | Les couches sont consultables aux trois échelles : bâtiment, carreau, quartier | S | `/api/risque/carreaux` et `/quartiers` répondent ; `/batiments` répond sur une emprise de carte (`emprise=ouest,sud,est,nord`, obligatoire) | ✅ |

### B. Priorisation et anticipation

| ID | Exigence | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|
| EP-06 | Les 13 communes sont classées par une note de priorité à coefficients affichés | M | La page indique les coefficients 0,40 susceptibilité / 0,35 exposition / 0,25 antécédents | ✅ |
| EP-07 | **Une composante non mesurée ne vaut pas zéro** : son poids est redistribué et la case affiche « non relevé » | M | Deux tests couvrent le cas mesuré et le cas non relevé | ✅ (DEC-32) |
| EP-08 | Le système produit une liste ordonnée de carreaux prioritaires | M | `GET /api/risque/carreaux/prioritaires` renvoie une liste ordonnée | ✅ |
| EP-09 | Les résultats sont exportables pour un service technique | S | `export/communes.csv` et `export/carreaux.csv` répondent | ✅ |
| EP-10 | Le tableau de bord montre les conditions annoncées à 48 h | S | Le bloc 48 h est présent et daté | ✅ **dépassé par T60** : page `/veille`, horizon porté à 72 h, **par commune** et non plus par zone d'alerte |
| EP-11 | Les seuils d'alerte sont modulés par le relief | S | Comparaison chiffrée avec et sans modulation | ❌ **T29, dépend de T12.** Volontairement non fait : moduler un seuil calibré par une couche dont la validation est négative (T55) dégraderait la seule partie corroborée du projet |
| **EP-30** | **Chacune des 13 communes dispose de son propre point de prévision** | **M** | `SELECT count(*) FROM commune c WHERE EXISTS (SELECT 1 FROM zone z WHERE z.id = c.id)` = 13 | ✅ **T58, 02/01/2027** — avant, la prévision de Bingerville venait d'un point situé à 17 km |
| **EP-31** | **Une veille à 72 h classe les 13 communes selon une règle déclarée, sans score composite** | **M** | `/veille` et `GET /api/risque/veille` répondent ; la règle est lue dans `config/veille.yaml` ; un test interdit toute valeur numérique en dur dans le service | ✅ **T59/T60** |
| **EP-32** | **Chaque composante de la veille porte son état de preuve** | **M** | Les trois états (calibré / validation négative / couverture partielle) sont affichés à côté de la composante ; un test vérifie que le rapport 1,01 y figure | ✅ **T59** |
| **EP-33** | **Une absence de donnée n'est jamais présentée comme une situation calme** | **M** | Une commune sans prévision ressort « inconnu » et non « vert » ; un test le vérifie sur les 13 | ✅ **T59** |
| **EP-34** | **La capacité d'anticipation est mesurée sur les événements passés, et non supposée** | **M** | `scripts/rejouer_evenement.py --tous` est rejouable et distingue « anticipé avant » de « détecté pendant » | ✅ **T61** — résultat : 2 sur 6 épisodes anticipés, 5 sur 6 détectés |

### C. Événements documentés

| ID | Exigence | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|
| EP-12 | Les événements d'inondation et de glissement sont datés et géolocalisés | M | La base contient 10 événements, 7 rattachés à une commune | ✅ |
| EP-13 | **Aucun bilan humain non vérifié n'est publié** — page, API ou export | M | Test automatique : 0 fuite sur les 6 bilans sans source | ✅ (T13) |
| EP-14 | Un événement non localisable est marqué comme tel, pas rattaché par défaut | M | Le champ `localise` est faux pour les événements à l'échelle du District | ✅ |
| EP-15 | Chaque événement est relié à la pluie observée | M | Pluie renseignée pour chaque événement avec sa source | 🟡 **2 sur 10 — T12** |
| EP-16 | Les trois communes sans antécédent documenté sont comblées | S | Abobo, Cocody et Anyama portent au moins un événement sourcé | ❌ **T12** |

### D. Méthode et validation

| ID | Exigence | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|
| EP-17 | La méthode de production de la carte est écrite : sources, versions, licences, paramètres | M | Fiche méthode reproductible par un tiers | 🟡 **T50 + T52.** Seuils, sources et licences écrits dans `config/carte_v0.yaml` et **confrontés automatiquement à la carte : 0 écart sur 958 210 bâtiments**. La carte est donc *vérifiable*. Elle n'est **pas refabricable** : les scripts de production et le modèle de terrain manquent (M2). *L'affirmation antérieure de « 2 069 bâtiments inexpliqués » était fausse et a été retirée le 27/12/2026.* |
| EP-18 | **Les limites communales ne se recouvrent pas** | M | Aire de recouvrement nulle entre communes voisines | ✅ **T51 faite le 26/12/2026** : 3 recouvrements → 0, bâtiments mal situés 59 468 → 1 258, aucun effectif publié modifié |
| EP-19 | La méthode de comparaison est fixée **avant** de regarder les résultats | M | Protocole écrit et daté avant le calcul | ✅ **T22 faite le 26/12/2026**, commit `7570823` antérieur à tout calcul |
| EP-20 | La carte est confrontée aux événements et sites constatés | M | Indicateurs de détection et de non-détection publiés ensemble | ✅ **T55 faite le 26/12/2026** — résultat **négatif pour les inondations** (rapport à l'attendu 1,01), non concluant pour les glissements |
| EP-21 | **Le taux de non-détection est publié avec la même visibilité que le taux de détection** | M | Les deux chiffres figurent ensemble dans toute restitution | ✅ **fait le 26/12/2026** : page, API et exports CSV ; quatre tests l'imposent |
| EP-22 | **Aucun chiffre de la carte v0 n'est présenté comme un fait avant T55** | M | La mention « Chiffres provisoires » est présente partout où un chiffre est affiché | ✅ (DEC-29) |

### E. Besoins des usagers

| ID | Exigence | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|
| EP-23 | L'avis d'habitants est recueilli par questionnaire en ligne | M | Au moins 15 réponses exploitables, dépouillées | ❌ **abandonné par décision du 27/12/2026 (DEC-34)** : questionnaire rédigé, non diffusé, délai intenable avant le 09/01. Lacune assumée |
| EP-24 | Les interfaces sont éprouvées auprès d'utilisateurs réels | M | Test d'utilisabilité auprès de 3 personnes, résultats écrits | ❌ **abandonné pour cette livraison (DEC-34)**, même motif de délai |

### F. Exigences non fonctionnelles retenues pour le 9 janvier

| ID | Exigence | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|
| EP-25 | Le déploiement est reproductible sur une machine neuve | M | `docker compose up` suffit | ✅ vérifié le 26/12 |
| EP-26 | Les règles critiques sont couvertes par des tests automatiques | M | Les règles de score, de publication et de rattachement sont testées | ✅ 126 tests passés |
| EP-27 | Aucune route d'exploitation n'est accessible sans authentification | M | Toute route opérateur redirige sans session | 🟢 |
| EP-28 | Les licences des données sont respectées et citées | M | FABDEM en CC BY-NC-SA : usage non commercial déclaré | ✅ |
| EP-29 | La documentation permet la reprise par un tiers | S | Un tiers installe et exploite à partir des seuls documents | 🟡 |

---

## 4. Bilan de couverture au 2 janvier 2027

| Famille | Couvert (✅ 🟢) | Partiel (🟡) | Non couvert (❌) |
|---|---|---|---|
| A. Consultation et explication (5) | 5 | 0 | 0 |
| B. Priorisation et anticipation (**11**) | **10** | 0 | 1 |
| C. Événements documentés (5) | 3 | 1 | 1 |
| D. Méthode et validation (6) | 5 | 1 | 0 |
| E. Besoins des usagers (2) | 0 | 0 | 2 |
| F. Non fonctionnelles (5) | 3 | 2 | 0 |
| **Total (34)** | **26** | **4** | **4** |

**Cinq exigences ajoutées le 02/01/2027** (EP-30 à EP-34), à la suite de l'audit stratégique : le projet répondait à « où » et jamais à « quand », alors que le thème impose l'anticipation. Elles ne sont pas ajoutées *après coup pour gonfler le bilan* — elles décrivent une lacune que l'audit a nommée et que T58 à T61 ont comblée, chacune avec son critère vérifiable.

**Lecture.** Ce que le logiciel doit *faire*, il le fait : A et B sont couvertes à 15 sur 16. Ce qui manque reste concentré sur **les besoins des usagers (E)**, abandonnés par décision (DEC-34), et sur **la reproductibilité de la carte (D/F)**, qui dépend d'une livraison interne à l'équipe.

**Le chemin critique n'est toujours pas le code.**

### Ce que la couverture ne dit pas

Une exigence couverte n'est pas une exigence qui *marche bien*. EP-31 à EP-34 sont satisfaites, et pourtant la mesure de T61 montre que la veille n'aurait anticipé que **2 épisodes sur 6**. Le cahier des charges vérifie qu'une fonction existe et qu'elle est honnête sur ses limites ; il ne certifie pas une performance. **Les deux tableaux doivent être lus ensemble.**

---

## 5. Critères d'acceptation du projet au 9 janvier 2027

Le projet sera tenu pour présentable si **les sept points suivants sont vrais**, et chacun est vérifiable devant le jury :

1. `docker compose up` sur une machine neuve donne une plateforme qui répond. *(EP-25)*
2. Les 11 pages publiques répondent et affichent des données réelles sur les 13 communes. *(EP-01 à EP-05)*
3. Le classement des communes est expliqué en direct, composante par composante, coefficients affichés. *(EP-06, EP-07)*
4. Aucun bilan humain non vérifié n'apparaît nulle part — démontrable en lançant le test. *(EP-13)*
5. ~~Les limites communales ne se recouvrent plus~~ — **acquis le 26/12/2026.** *(EP-18 / T51)*
6. ~~Un chiffre de validation existe~~ — **acquis le 26/12/2026, et il est négatif pour les inondations.** Le critère est tenu : le chiffre existe, la méthode lui est antérieure, détection et non-détection sont publiées ensemble. Ce qu'il dit est que la carte n'est pas corroborée pour les inondations. *(EP-19, EP-20, EP-21 / T22, T55)*
7. ~~Au moins 15 avis d'habitants sont dépouillés.~~ **Abandonné par décision du 27/12/2026 (DEC-34).** Le questionnaire est rédigé mais ne sera pas diffusé : le délai ne permet pas d'obtenir de réponses exploitables. **C'est le seul des sept critères qui ne sera pas tenu, et la décision est assumée plutôt que subie.** *(EP-23 / T14, T15)*

**Les points 1 à 6 sont acquis**, et revérifiés le 27/12/2026 sur une base reconstruite de zéro après effacement du volume : schéma recréé, carte réimportée en 115 s, T51 appliquée automatiquement (0 recouvrement), validation reproduisant les mêmes chiffres. Le point 7 est abandonné par décision (DEC-34).

### Ce qui sera annoncé comme en cours, sans être caché

- EP-11 — seuils modulés par le relief (T29) : conçu, non mesuré
- EP-16 — Abobo, Cocody et Anyama sans antécédent documenté
- EP-23 et EP-24 — avis des habitants et test d'utilisabilité : **abandonnés par décision (DEC-34)**, à reprendre en premier après la présentation
- EP-29 — documentation de reprise par un tiers

**Annoncer soi-même une lacune coûte moins cher que de la voir découverte.** C'est la position tenue depuis le début du recadrage et elle ne change pas pour la présentation.

---

## 6. Planning des quatorze jours

Date de présentation : **9 janvier 2027**. Le planning du fichier de suivi v1.2, calé sur une soutenance au 26/03/2027, est **caduc**.

| Jours | Qui | Quoi | Sans quoi |
|---|---|---|---|
| ~~27–29 déc.~~ | ~~M2~~ | ~~T51~~ — **fait le 26/12 par M1** ; reste à M2 de corriger la source `couches/communes.geojson` | Fait |
| 27–30 déc. | M5 | **T14/T15 — ouvrir le questionnaire habitants immédiatement** | Il faut du temps pour collecter 15 réponses (point 7) |
| 27–30 déc. | M3 | **T12 — relier les événements à la pluie observée** | Pas de seuil, pas de T55 |
| ~~30 déc.–2 janv.~~ | ~~M3~~ | ~~T22~~ — **fait le 26/12 par M1**, commit `7570823` | Fait |
| 29 déc.–2 janv. | M2 | **T50 — fiche méthode de la carte v0** | La carte n'est pas reproductible (EP-17) |
| ~~2–5 janv.~~ | ~~M2 + M3~~ | ~~T55~~ — **fait le 26/12 par M1** ; résultat négatif pour les inondations, voir `docs/08-TESTS/T55_resultat_validation.md` | Fait |
| 3–5 janv. | M4 | T29 seuils modulés par le relief, si T12 est fait | EP-11 |
| 3–6 janv. | M5 | Dépouiller le questionnaire, T21 fiches de zone | Point 7 |
| 5–7 janv. | M1 | **Rapport de projet (T38, T42)** | Livrable attendu |
| 7–8 janv. | Tous | **Répétition de la démonstration sur machine neuve** | Les quatre pièges de la démonstration sont documentés |
| 8 janv. | M1 | Gel du dépôt, aucun commit après | Une démonstration ne se modifie pas la veille |

**Un seul point de contrôle par jour, le soir, en groupe.** La seule question posée : *qu'est-ce qui est vérifiable aujourd'hui qui ne l'était pas hier ?*

---

## 7. Les trois règles qui ne se contournent pas

1. **Aucun bilan humain non vérifié n'est publié** — page, API ou export. *(DEC-31, EP-13)*
2. ~~Aucun total par commune n'est cité tant que T51 n'est pas fait.~~ **Levée le 26/12/2026** : les contours sont disjoints et la somme des compteurs est exacte. Les totaux par commune restent néanmoins **provisoires** au titre de la règle 3, tant que T55 n'a pas validé la carte. *(EP-18)*
3. **Aucun chiffre de la carte v0 n'est présenté comme un fait** avant T55. *(DEC-29, EP-22)*

Et la règle qui les tient : **un garde-fou qui passe au vert à tort est retiré ou corrigé le jour même** (DEC-33). Un test qui ment est pire que pas de test.

---

*T18 — rédigé le 26 décembre 2026. Débloque T19 (modèle de données v2), T20 (architecture v2), T21 (conception des interfaces) et T23. Voir [l'index du pilotage](../00-PILOTAGE/INDEX.md) et le [point de projet du 26/12](../00-PILOTAGE/POINT_PROJET_2026-12-26.md).*
