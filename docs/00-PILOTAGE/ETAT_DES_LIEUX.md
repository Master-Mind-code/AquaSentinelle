# État des lieux du projet — 25 octobre 2026

Document de diagnostic. Il répond à une seule question : **où en est réellement le projet, et
que faut-il rattraper, dans quel ordre ?**

Méthode : lecture de l'ensemble des documents de travail de l'équipe et inspection du dépôt de
code (`aquasentinelle-ci`). Chaque constat ci-dessous est rattaché à sa preuve dans les fichiers.

> **Mise à jour du 25 octobre 2026, après échange avec le chef de groupe.** Le projet est conduit
> dans une **visée professionnelle et transmissible** : la suite pourra être poursuivie par l'équipe
> ou confiée à une institution (DEC-25). Les sections 6 à 8 consignent ce qui a été tranché, ce qui
> reste ouvert, et la contrainte saisonnière qui change la stratégie de validation.

---

## 1. Le constat central

> **Le projet n'est pas en retard. Il est désynchronisé.**

Deux conclusions, qui paraissent contradictoires mais sont toutes les deux exactes :

**La matière intellectuelle est de bon niveau.** Le travail d'analyse du contexte ivoirien est
sourcé, les dispositifs existants sont recensés, l'équipe a identifié elle-même les points où son
projet fait doublon avec l'existant, et a su reformuler son positionnement en conséquence. Les
résultats d'évaluation sont honnêtes, y compris quand ils sont défavorables (la forêt aléatoire
perd contre la règle, l'humidité du sol n'apporte rien, et cela est écrit). Le prototype
fonctionne : environ 12 200 lignes de Python, 48 tests automatiques, base PostGIS, Docker, API.

**La démarche de projet, elle, n'est nulle part.** Il n'existe aucun document qui relie un besoin
identifié à une exigence, une exigence à une fonctionnalité, une fonctionnalité à un test. Les
35 fonctionnalités S1 à S35 ont été réalisées à partir d'une liste de tâches, pas à partir d'une
analyse des besoins formalisée. Aucun diagramme n'a été produit. Aucune partie prenante n'a été
cartographiée.

**Pourquoi c'est un problème académique sérieux.** En soutenance, l'équipe pourra montrer un
système qui tourne, mais ne pourra pas prouver *pourquoi* il fait ce qu'il fait. La première
question du jury sur un projet de ce type est : « d'où vient ce besoin, et comment savez-vous que
votre solution y répond ? » Aujourd'hui, la réponse existe dans la tête de l'équipe, pas dans un
livrable. C'est exactement ce que la phase 3 (besoins) et la phase 6 (conception) servent à
produire.

**Pourquoi ce n'est pas rattrapable en improvisant.** Reconstituer après coup une analyse des
besoins qui colle au code déjà écrit est un exercice de rétro-documentation. Il est légitime et
courant en entreprise, mais il doit être fait explicitement et honnêtement, sinon il produit des
documents qui sonnent faux : des exigences suspectes de n'avoir été écrites qu'après la solution.
La parade est la matrice de traçabilité, construite dans les deux sens.

## 2. Ce qui existe — faits vérifiés

### 2.1 Documents de travail de l'équipe

| Document | Contenu | Valeur pour les livrables |
|---|---|---|
| `Compréhension du Sujet - APP3 _26-27.pdf` | Décomposition des mots-clés du sujet, problématique centrale, 4 axes stratégiques, 4 sources académiques | Base de la **phase 1** (cadrage) |
| `APP3_Inondations_CI_Brainstorming.docx` (30 sept. 2026) | 9 axes d'exploration, sources numérotées, rubriques « non confirmé / zones d'ombre » explicites | Base de la **phase 2** (contexte) |
| `Projets_existants_Inondations_Cote_Ivoire.pdf` (4 oct. 2026) | 6 dispositifs existants : UNDRR/CIMA, PARU, Vigiclimm/SODEXAM, Cell Broadcast, recherche IA/satellite, ONPC | Base de la **phase 2** (existant) |
| `AquaSentinelle_CI_Positionnement_innovation.docx` (4 oct. 2026) | Ce qui devient faible dans le projet face à l'existant, où se situe l'innovation réelle, comment reformuler | Pièce maîtresse de la **soutenance** |
| `Points_de_controle_AquaSentinelle_CI.docx` | Protocole des points de contrôle en 3 couches, vérification par recoupement, anti-vol | Base de la **phase 6** (conception du protocole terrain) |
| `AquaSentinelle_CI_Liste_taches.docx` (4 oct. 2026) | 35 tâches S (software), 9 H (hardware), 10 I (IoT), étapes é1 à é6, priorités de repli | Embryon du **backlog** (phase 5) |

### 2.2 Le prototype

Faits relevés dans le dépôt :

- **Volume** : environ 12 200 lignes de Python hors cache, réparties en `app/` (API et web),
  `src/` (règles métier), `app/services/` (17 modules), `scripts/` (16 scripts d'évaluation et
  d'exploitation), `ia/`, `bot/`, `firmware/`.
- **Socle** : PostgreSQL/PostGIS, FastAPI, Docker Compose, 31 gabarits HTML, carte Leaflet.
- **Tests** : 48 fonctions de test réparties en 6 fichiers (`test_alertes`, `test_evaluation`,
  `test_integration`, `test_regles`, `test_risk`), dont des tests d'intégration exigeant la base.
- **Évaluation chiffrée, avec résultats défavorables assumés** : seuil orange 70 mm, 8 inondations
  sur 11 détectées pour 2,8 jours d'alerte par mois en saison ; forêt aléatoire 4/11 contre 8/11
  pour la règle, donc écartée ; humidité du sol ERA5-Land non intégrée faute d'apport.
- **Extension nationale** : 18 villes, 2 types de risque (pluie urbaine, crue de fleuve via GloFAS),
  38 inondations datées hors Abidjan, seuils transposés selon le climat local.
- **Garde-fous déjà présents dans le code** : validation humaine obligatoire des alertes rouges,
  anti-doublon et plafond d'envois, consentement et chiffrement des numéros d'abonnés, suppression
  des métadonnées et floutage des visages sur les photos, péremption des statuts à 30 jours,
  l'IA de vision ne valide jamais seule. Ces garde-fous sont, en l'état, le meilleur argument
  d'éthique du projet — ils ne sont documentés nulle part ailleurs que dans le code et le README.

## 3. Ce qui manque — par livrable attendu

| Livrable attendu | État | Ce qui manque précisément |
|---|---|---|
| Fiche de cadrage | 🟡 | Objectifs spécifiques mesurables, périmètre **exclu** explicite, contraintes, critères de succès du projet |
| Étude du contexte | 🟡 | Mise en forme académique de la matière existante, hiérarchisation des causes, vérification des chiffres signalés douteux |
| Étude de l'existant et comparatif | 🟡 | Tableau comparatif formel, recherche des projets comparables hors Côte d'Ivoire (PetaBencana, suivi participatif du drainage) — **lacune signalée par l'équipe elle-même** |
| Cartographie des parties prenantes | 🟢 | [Produite](../03-BESOINS/parties-prenantes.md) le 25/10 : 17 acteurs, matrice pouvoir/intérêt, 3 dépendances critiques. **Attentes déduites, aucun entretien mené** |
| Personas et cas d'utilisation | 🟢 | [Produits](../03-BESOINS/personas.md) le 25/10 : 5 personas, [23 cas d'utilisation](../03-BESOINS/cas-utilisation.md) et 2 diagrammes |
| Exigences fonctionnelles et non fonctionnelles | 🟢 | [Produites](../03-BESOINS/exigences.md) le 25/10 : 38 EF et 20 ENF, priorisées MoSCoW, avec critères d'acceptation et confrontation au code. **11 écarts identifiés** |
| Étude de faisabilité | 🟡 | Les arbitrages ont été faits (IoT écarté pour budget et vol), mais ne sont pas écrits comme une étude : pas de chiffrage, pas de matrice de scénarios comparés |
| Cahier des charges | 🟡 | À construire à partir du backlog, avec critères d'acceptation et exigences de qualité |
| Planification | 🔴 | Les étapes é1 à é6 existent mais **sans aucune date** et **la colonne « Responsable » est vide pour les 54 tâches** |
| Diagrammes UML | 🟢 | [Produits](../06-CONCEPTION/diagrammes.md) le 25/10 : cas d'utilisation (phase 3), machine à états, 2 séquences, arbre de décision |
| Modèle de données | 🟢 | [Produit](../06-CONCEPTION/modele-donnees.md) le 25/10 : MCD et dictionnaire des 21 tables et 1 vue |
| Architecture technique justifiée | 🟢 | [Produite](../06-CONCEPTION/architecture.md) le 25/10 : couches, flux, **9 choix justifiés** (DEC-16), 5 dettes constatées. Justifications reconstituées, à confirmer |
| Maquettes | 🟡 | 31 gabarits HTML réalisés, aucune maquette ni parcours utilisateur documenté en amont |
| Plan de tests | 🔴 | 48 tests existent, mais aucune stratégie écrite : que teste-t-on, pourquoi, avec quels critères de réussite |
| Tests d'utilisabilité | 🔴 | **Aucun.** Point faible majeur pour un système destiné à des relais de quartier et à des populations exposées |
| Tests de sécurité | 🔴 | Aucun, alors que le système traite des numéros de téléphone, des photos et des positions GPS |
| Bilan de validation | 🔴 | Les résultats chiffrés existent, le bilan qui les interprète n'existe pas |
| Documentation technique et guide utilisateur | 🔴 | Un seul fichier : `docs/pitch_demo.md` |
| Rapport final et soutenance | ⬜ | Non commencé |

## 4. Points à vérifier (ni faits, ni hypothèses)

À trancher par l'équipe, pas par déduction :

1. **`models/` est vide.** Le README annonce pour S25 un MobileNetV3 avec « entraînement, test
   séparé, export ONNX, inférence dans l'application ». Aucun fichier de modèle n'est présent dans
   le dépôt. Soit le modèle n'a jamais été entraîné, soit il est ignoré par Git, soit il est resté
   sur un poste. **Tant que ce point n'est pas clarifié, S25 ne peut pas être annoncé comme fait.**
2. **Le dépôt ne compte que 2 commits** (`first commit`, puis le design system). Pour un projet de
   groupe noté, l'historique Git est la seule preuve objective de la contribution de chacun. En
   l'état, il n'en apporte aucune.
3. **Un dossier `stitch_aquasentinelle_ci_redesign/` est non suivi** par Git : à intégrer ou à
   supprimer, pas à laisser dans cet état.
4. **Les documents de travail vivent hors du dépôt**, à côté de lui, en `.docx` et `.pdf`.
5. **Chiffres signalés comme douteux par l'équipe elle-même** (coût des inondations de 2018 :
   18 Md FCFA contre 5,045 Md selon les sources ; événements de juin 2026 à Attécoubé relayés par
   un article rédigé par une IA). Ces chiffres ne doivent pas entrer dans un livrable avant
   vérification à la source.

## 5. Plan de redressement — ordre recommandé

L'ordre ci-dessous n'est pas l'ordre des phases : c'est l'ordre du **chemin critique**, celui qui
réduit le plus vite le risque académique.

| Rang | Action | Pourquoi en premier | Phase |
|---|---|---|---|
| 1 | **Récupérer les consignes officielles** (grille d'évaluation, livrables obligatoires, échéances) | Tout le reste se calibre dessus. Produire des livrables non demandés est du temps perdu ; en oublier un est une sanction certaine | — |
| 2 | **Remplir la matrice de traçabilité** dans le sens code → fonctionnalité → besoin | C'est le document qui reconstruit la cohérence entre l'existant et la démarche. Il révèle aussi les fonctionnalités qui ne répondent à aucun besoin (candidates au retrait) | 0 |
| 3 | ✅ **Analyse des parties prenantes et des besoins** — [faite le 25/10](../03-BESOINS/README.md) | Maillon manquant le plus critique. Sans lui, aucune exigence n'est justifiable | 3 |
| 4 | **Formaliser la fiche de cadrage** (phase 1) | Rapide, et c'est la première chose que lit un jury | 1 |
| 5 | ✅ **Diagrammes et dossier de conception** — [faits le 25/10](../06-CONCEPTION/README.md) | Attendu explicitement, absent totalement, et déductible du code existant | 6 |
| 6 | **Mettre en forme l'étude de l'existant** (phase 2) | La matière est déjà là ; c'est un travail de rédaction, pas de recherche | 2 |
| 7 | **Écrire le cahier des charges et le planning daté** (phase 5) | Dépend des phases 3 et 1 | 5 |
| 8 | **Écrire la stratégie et le plan de tests, puis le bilan de validation** (phase 8) | Les résultats existent, il faut le cadre qui les rend lisibles | 8 |
| 9 | **Combler les tests manquants** : utilisabilité auprès de vrais relais, sécurité | Les plus gros points faibles restants, et les plus différenciants | 8 |
| 10 | **Rapport final et soutenance** | En dernier, mais à alimenter en continu | 9 |

**Travail de développement nouveau : suspendu par défaut.** Le prototype couvre déjà largement le
périmètre d'un projet académique. Chaque heure passée à ajouter une fonctionnalité de plus est
une heure qui n'est pas passée à rendre démontrable ce qui existe déjà. Exception : une
fonctionnalité que la phase 3 révélerait comme un besoin prioritaire non couvert.

## 6. Ce qui a été tranché le 25 octobre 2026

| Question | Réponse | Conséquence |
|---|---|---|
| Cadre du projet | **Professionnel et transmissible**, pas seulement académique : la suite pourra être poursuivie par l'équipe ou confiée à une institution (DEC-25) | Six familles de livrables s'ajoutent : documentation de reprise, limites écrites, conformité ARTCI, conditions de déploiement, chiffrage, licence. La rétro-documentation devient **plus** prioritaire, pas moins |
| Échéance immédiate | **Évaluation de parcours le mardi 27 octobre 2026** : connaître le projet dans son entièreté | [Dossier de maîtrise](../09-LIVRAISON-SOUTENANCE/evaluation-parcours-2026-10-27.md) produit, à lire par les 5 membres |
| Soutenance | Environ fin janvier 2027, collective, rapport structuré (date exacte à confirmer) | Horizon de planification d'environ 3 mois |
| Équipe | 5 membres, rôles fixés (DEC-14) | R-O1 ramené au niveau des tâches ; réserve sur l'affectation de 2 membres à l'IoT (DEC-22) |
| Terrain | **Possible** pour peindre des points et photographier. Rencontre des parties prenantes reportée (DEC-13) | La validation du protocole devient possible ; les besoins restent déduits de sources, à annoncer comme tel |

## 7. Ce qui reste à décider

1. **Le sort de S25** (modèle MobileNet absent du dépôt) — **avant mardi** (DEC-15).
2. **Le périmètre du terrain** : quelle commune, combien de points, qui peint, à quelle date (DEC-20).
3. **L'affectation nominative des 54 tâches** aux 5 membres (DEC-21).
4. **La réaffectation éventuelle de la compétence IoT** vers la couche terrain (DEC-22).
5. **La licence et la propriété** du code et des données collectées (DEC-23).
6. **La politique de conservation et de suppression** des données personnelles (DEC-24).

## 8. La contrainte qui change la stratégie de validation

Les 53 inondations datées que contient le projet se répartissent ainsi :

- **Abidjan** (`data/events.csv`, 15 événements dont 11 confirmés) : juin 11, mai 2, juillet 1,
  octobre 1.
- **Hors Abidjan** (`data/events_national.csv`, 38 événements) : juin 12, octobre 9, juillet 6,
  septembre 5, mars 2, mai 2, août 2.

**Aucun événement entre novembre et février.** La campagne de terrain menée d'ici à la soutenance se
déroulera donc dans une fenêtre historiquement sans inondation. Elle ne pourra pas valider
l'hypothèse de recherche (S35), mais elle peut valider le **protocole** : que les relais relèvent,
que la photo cadrée tient en conditions réelles, que la classification est exacte contre un
étiquetage humain, que le recoupement fonctionne, que la peinture résiste.

C'est une distinction à faire explicitement, et elle est à l'avantage du projet : un protocole validé
et prêt à être exécuté à la saison 2027 est un argument de **continuité**, pas un aveu d'échec. Voir
DEC-19.
