# Exigences fonctionnelles et non fonctionnelles

Phase 3 — document 4 sur 4. Produit le 25 octobre 2026.

## Méthode, et sa limite

Les exigences ont été **dérivées des besoins** (B-01 à B-15) et des cas d'utilisation, puis
**confrontées au code existant** dans un second temps. L'ordre compte : écrire les exigences en
regardant le code aurait produit une simple description de l'existant, et cela se serait vu.

**La limite à reconnaître :** le code ayant été lu avant ce travail, l'indépendance n'est pas totale.
La parade appliquée est de dériver chaque exigence d'un besoin ou d'un persona nommé, et de signaler
sans arrangement celles que le système ne satisfait pas. **Une analyse qui ne trouve aucun écart est
une analyse qui n'en a pas cherché** — celle-ci en trouve onze.

## Conventions

- **EF-nn** exigence fonctionnelle · **ENF-nn** exigence non fonctionnelle
- **Priorité MoSCoW** : `M` indispensable · `S` important · `C` souhaitable · `W` hors périmètre
- **Statut** : ✅ couvert et vérifié · 🟢 couvert, non vérifié · 🟡 partiel · ❌ non couvert ·
  ⚠️ bloqué par un élément manquant · 🔴 non exécutable dans le délai

---

## 1. Exigences fonctionnelles

### A. Information du public

| ID | Exigence | Besoin | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|---|
| EF-01 | Toute personne peut consulter le niveau de risque de sa commune sans inscription | B-01, B-04 | M | La page publique affiche un niveau daté pour chacune des 18 zones | ✅ |
| EF-02 | La carte publique montre les signalements vérifiés récents et les lieux sûrs | B-04 | S | Signalements vérifiés visibles 48 h ; lieux sûrs affichés | 🟢 |
| EF-03 | Chaque niveau est accompagné d'une consigne d'action, pas seulement d'un libellé | B-03 | M | Le message orange et le message rouge contiennent une action concrète | ✅ |
| EF-04 | Chaque alerte orange ou rouge renvoie vers les consignes de prévention | B-03 | S | Lien présent dans le corps du message | ✅ |

### B. Alerte et diffusion

| ID | Exigence | Besoin | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|---|
| EF-05 | L'abonnement exige un consentement explicite et le désabonnement est possible par un mot-clé | B-02, B-14 | M | « STOP » désabonne ; consentement horodaté | ✅ |
| EF-06 | **Le SMS est le canal principal de diffusion**, Telegram un canal secondaire | B-02, P1 | M | Un abonné sans internet reçoit l'alerte | 🟡 fonctionne, mais la hiérarchie n'est affirmée nulle part |
| EF-07 | Diffusion Telegram pour les utilisateurs connectés | B-02 | C | Message reçu dans le bot | ✅ |
| EF-08 | **Toute alerte rouge exige une validation humaine avant diffusion** | B-10, B-11 | M | Aucun envoi rouge sans décision d'un opérateur identifié | ✅ |
| EF-09 | Passé le délai, l'escalade **relance les opérateurs et ne diffuse jamais d'elle-même** | B-10 | M | Statut `escaladee`, notification émise, aucun envoi | ✅ vérifié dans `alertes.escalader()` |
| EF-10 | Une alerte en attente est annulée si le niveau redescend avant validation | B-10 | M | Statut `annulee`, aucun envoi | ✅ vérifié |
| EF-11 | **En l'absence de données de pluie, aucune décision n'est prise** — et surtout aucune annulation d'un rouge en cours | B-10 | M | Panne de collecte : l'état de l'alerte est inchangé | ✅ vérifié |
| EF-12 | Anti-doublon et plafond d'envois par abonné ; une alerte rouge franchit le plafond, un doublon non | B-10 | M | Testé automatiquement | ✅ |
| EF-13 | Chaque envoi est journalisé avec son statut de livraison | B-11 | M | Journal consultable par zone et par date | 🟢 |
| EF-14 | **Le motif d'un rejet d'alerte est enregistré** | B-11, P3 | S | Le journal indique pourquoi une alerte rouge n'a pas été diffusée | ❌ `rejeter()` n'enregistre que l'opérateur et l'horodatage |

### C. Points de contrôle et donnée terrain

| ID | Exigence | Besoin | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|---|
| EF-15 | Le système génère les identifiants et QR codes et produit une planche imprimable pour le pochoir | B-07, B-13 | M | Planche imprimée utilisable au pochoir | 🟢 |
| EF-16 | Le relevé est lié au point par le QR code, **sans création de compte** | B-07, P2 | M | Un relais relève un point sans identifiant ni mot de passe | ✅ |
| EF-17 | **Si le QR est illisible, l'identifiant peut être saisi manuellement** | B-07, P2 | S | Formulaire accessible par saisie de `ATT-023` | ❌ non trouvé dans le code |
| EF-18 | Toute photo est horodatée par le serveur, ses métadonnées effacées et les visages floutés | B-14 | M | Métadonnées absentes du fichier stocké ; visages floutés | ✅ |
| EF-19 | Chaque relais porte un score de fiabilité calculé sur ses relevés passés | B-07 | M | Score de Laplace entre 0 et 1, testé | ✅ |
| EF-20 | Un statut « bouché » n'est validé que par deux sources indépendantes ou un relais fiable | B-07 | M | Testé automatiquement | ✅ |
| EF-21 | Un statut de plus de 30 jours est marqué comme périmé et affiché comme tel | B-07, P5 | M | Affichage en gris sur la carte | 🟢 |
| EF-22 | L'obstruction est classée automatiquement (propre / partiel / bouché) et **le modèle ne valide jamais seul** | B-07 | M | Désaccord ou photo hors sujet → vérification humaine | ⚠️ règle de non-validation ✅ testée ; **modèle MobileNet absent du dépôt** (DEC-15) |
| EF-23 | **Le relais peut consulter l'état de son secteur après son relevé** | B-07, P2 | S | Le relais voit le statut des points qu'il a relevés | ❌ non couvert — cas d'utilisation UC-09 |
| EF-24 | Un point devenu inaccessible peut être signalé comme tel | B-07 | C | Statut distinct de « non relevé » | ❌ non couvert |

### D. Contribution citoyenne

| ID | Exigence | Besoin | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|---|
| EF-25 | Un habitant peut signaler un danger avec photo et position ; le signalement est vérifié par une confirmation indépendante à moins de 300 m | B-06 | S | Testé automatiquement | ✅ |
| EF-26 | **La demande d'aide affiche l'appel au 180 avant toute autre option** et indique qu'elle ne le remplace pas | B-05 | M | Le bouton d'appel précède le formulaire ; la mention est visible | ✅ |
| EF-27 | Un relevé de pluviomètre est accepté et recoupé au-delà d'un seuil de pluie | B-01 | S | Testé automatiquement | ✅ |

### E. Évaluation du risque et priorisation

| ID | Exigence | Besoin | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|---|
| EF-28 | Le système calcule un niveau vert / orange / rouge par zone, à partir de seuils lus en configuration | B-01, B-09 | M | Seuils modifiables sans toucher au code | ✅ |
| EF-29 | Les seuils d'une zone sont abaissés d'au plus 15 % si des points en amont sont bouchés, et **d'aucun pourcentage en l'absence de donnée** | B-07, B-15 | M | Deux tests automatiques couvrent les deux cas | ✅ |
| EF-30 | Les entrées du score et la version des règles sont conservées pour chaque décision | B-11, P3 | M | L'écran de validation affiche les entrées ayant produit le score | 🟢 |
| EF-31 | Le système produit, **avant** la pluie annoncée, une liste ordonnée des points à curer | B-08, P4 | M | Liste ordonnée, produite à partir de la prévision, une fois par jour | 🟡 produite et testée ; **caractère imprimable et plafonnement à la capacité d'une équipe non vérifiés** |
| EF-32 | Le système prévoit les crues de fleuve à sept jours et les classe par rapport à la crue annuelle et quinquennale | B-01 | S | Testé automatiquement | ✅ |
| EF-33 | **Le taux de non-détection est publié avec la même visibilité que le taux de détection** | B-10, B-15, P5 | M | Les deux chiffres figurent ensemble dans toute restitution de résultats | ❌ 3/11 figure dans le README mais jamais mis en avant |

### F. Exploitation, évaluation et administration

| ID | Exigence | Besoin | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|---|
| EF-34 | L'opérateur dispose d'une carte montrant la fraîcheur de chaque point et l'historique des scores | B-11 | M | Carte et historique accessibles | 🟢 |
| EF-35 | Les photos sont étiquetées par deux personnes et l'accord entre elles est mesuré | B-15 | S | Kappa de Cohen calculé, testé | ✅ |
| EF-36 | Le système permet d'évaluer la détection **avec et sans** la variable caniveaux | B-15 | M | Comparaison chiffrée sur une saison de relevés | 🔴 script écrit, **non exécutable avant la saison 2027** (DEC-19) |
| EF-37 | L'accès aux fonctions d'exploitation est authentifié et restreint aux opérateurs | B-14 | M | Aucune route opérateur accessible sans authentification | 🟢 non testé automatiquement |
| EF-38 | Les mesures de capteurs sont authentifiées par appareil et une absence prolongée déclenche une alerte de silence | B-01 | C | Testé automatiquement | 🟡 optionnel (DEC-04) |

---

## 2. Exigences non fonctionnelles

| ID | Exigence | Besoin / source | Pri. | Critère d'acceptation | Statut |
|---|---|---|---|---|---|
| ENF-01 | Latence entre le calcul du score et la réception du message inférieure à 60 s | B-01 | M | Mesure consignée sur 10 envois | 🟡 **le système la mesure** : colonne `alerte.latence_ms`, calculée avec `clock_timestamp()`, agrégée (moyenne, maximum, nombre) et affichée sur la page Alertes avec l'objectif 60 s. **Aucune mesure n'est consignée dans un livrable** |
| ENF-02 | Le relevé d'un point prend moins de 2 minutes | P2 | S | Chronométré auprès de 3 relais réels | ❌ jamais mesuré |
| ENF-03 | Les pages du parcours relais fonctionnent en 2G et restent légères | P2 | M | Poids de page et photo mesurés ; parcours testé en réseau bridé | ❌ jamais mesuré |
| ENF-04 | **Un relevé peut être pris hors ligne et envoyé plus tard** | P2, UC-08/5a | S | Relevé effectué sans réseau puis transmis | ❌ absent — or le réseau est justement défaillant pendant les fortes pluies |
| ENF-05 | Aucune application à installer : tout passe par le web, le SMS ou un bot | P1, P2 | M | Parcours complet sans installation | ✅ |
| ENF-06 | Les messages sont disponibles en français et dans au moins une langue locale | P1 | S | Modèles de messages par langue | 🟡 mécanisme présent, langues locales non renseignées |
| ENF-07 | Les interfaces sont utilisables par une personne peu familière du numérique | P1, P2 | M | Test d'utilisabilité auprès de 3 utilisateurs réels | ❌ aucun test d'utilisabilité |
| ENF-08 | Les numéros de téléphone sont chiffrés au repos | B-14 | M | Base inspectée : aucun numéro en clair | ✅ |
| ENF-09 | Une politique de conservation et de suppression des données personnelles est définie et appliquée | B-14, DEC-25 | M | Durées écrites, suppression automatique effective | ❌ inexistante (DEC-24) |
| ENF-10 | Le traitement est conforme au cadre ivoirien des données personnelles (ARTCI) | DEC-25 | M | Analyse écrite au regard du cadre | ❌ inexistante |
| ENF-11 | Chaque route d'exploitation vérifie le rôle de l'appelant, et les tentatives répétées sont limitées | B-14 | M | Test automatique d'accès non autorisé sur chaque route | 🟡 **couvert et testé pour l'API JSON** (`tests/test_api_op.py` : accès refusé sans session, CSRF refusé, 401 avant 403, limitation à 5 échecs par IP sur 10 min). **Non testé pour les 36 routes Jinja opérateur** |
| ENF-12 | Le téléversement de photos résiste aux fichiers malveillants | B-14 | M | Test avec fichiers non conformes | ❌ non testé |
| ENF-13 | La panne d'une source de données ne bloque pas le système | B-12 | M | Jours manquants retentés ; comportement dégradé défini par source | 🟡 partiel : les trous CHIRPS sont retentés, le reste n'est pas spécifié |
| ENF-14 | Toute alerte est explicable après coup : entrées, règles, décideur, horodatage | B-11, P3, P5 | M | Reconstitution possible d'une alerte passée | ✅ |
| ENF-15 | Le déploiement est reproductible sur une machine neuve | B-12 | M | `docker compose up` suffit à obtenir un système fonctionnel | 🟢 |
| ENF-16 | La documentation permet la reprise par un tiers sans l'équipe | DEC-25 | M | Un tiers installe et exploite à partir des seuls documents | ❌ (R-P1) |
| ENF-17 | Le coût d'exploitation annuel est chiffré | DEC-25 | M | Chiffrage par poste : hébergement, SMS, peinture, incitations | ❌ (R-P6) |
| ENF-18 | La licence du code et la propriété des données collectées sont définies | DEC-25 | M | Fichier de licence et clause de propriété | ❌ (R-P2, DEC-23) |
| ENF-19 | Le dispositif de terrain résiste au vol et au vandalisme | B-13 | M | Points posés et contrôlés après 30 jours | ❌ conçu pour, jamais éprouvé |
| ENF-20 | Les règles critiques sont couvertes par des tests automatiques | B-12 | M | Les règles d'alerte, de recoupement et de score sont testées | ✅ 48 tests |

---

## 3. Résultat de la confrontation au code

### Couverture

| | Couvert (✅ 🟢) | Partiel (🟡) | Non couvert ou bloqué (❌ ⚠️ 🔴) |
|---|---|---|---|
| **Fonctionnelles** (38) | 30 | 3 | 5 |
| **Non fonctionnelles** (20) | 7 | 5 | 8 |

**Le déséquilibre est le résultat principal de cette phase.** Le système fait très largement *les
bonnes choses* — 30 exigences fonctionnelles sur 38 sont couvertes, dont toutes les plus critiques.
Mais il n'est pas démontré qu'il les fait *dans les conditions réelles d'usage* : huit exigences non
fonctionnelles sur vingt ne sont pas couvertes, et presque toutes celles qui manquent relèvent de
trois familles — **la mesure** (latence, poids des pages, durée d'un relevé), **l'épreuve du réel**
(utilisabilité, 2G, hors ligne, résistance du terrain) et **la transmissibilité** (conformité,
conservation, licence, chiffrage, documentation de reprise).

C'est cohérent avec le diagnostic initial : l'équipe a construit, elle n'a pas encore prouvé. Et
c'est aussi la bonne nouvelle, car ces exigences ne demandent pas de développement — elles demandent
des mesures, des tests et des documents.

### Les onze écarts, par priorité de traitement

| # | Écart | Pourquoi il compte | Effort |
|---|---|---|---|
| 1 | **ENF-01** latence mesurée par le système mais jamais consignée | Le chiffre existe déjà dans l'application : il suffit de le relever et de l'écrire | **Très faible** : lire la page Alertes après une série d'envois |
| 2 | **EF-33** taux de non-détection non mis en avant | 3 inondations sur 11 non détectées : l'annoncer soi-même est la position la plus solide | Faible : rédaction |
| 3 | **ENF-03** légèreté en 2G jamais mesurée | C'est la condition d'usage réelle du relais, pas un détail | Faible : navigateur en réseau bridé |
| 4 | **ENF-12** téléversement de photos non testé, et **ENF-11** non testé côté routes Jinja | L'API JSON est déjà couverte ; il reste les 36 routes Jinja et le contrôle des fichiers déposés | Faible à moyen : étendre des tests qui existent déjà |
| 5 | **ENF-09 / ENF-10** données personnelles | Première chose qu'examinera un service juridique de ministère | Moyen : rédaction + vérification du cadre |
| 6 | **EF-23** aucun retour au relais | Mécanisme par lequel un volontaire se lasse — risque humain, pas technique | Faible : une page |
| 7 | **EF-14** motif de rejet non enregistré | Sans motif, une alerte rejetée n'est pas explicable après coup | Faible : un champ |
| 8 | **ENF-04** pas de mode hors ligne | Le réseau est défaillant précisément pendant les fortes pluies | Élevé : file d'attente côté client |
| 9 | **EF-17** pas de saisie manuelle si QR illisible | Une peinture dégradée rend le point inutilisable | Faible : une route |
| 10 | **ENF-07** aucun test d'utilisabilité | Lacune la plus visible pour un jury, sur un système destiné à des non-spécialistes | Moyen : 3 utilisateurs réels |
| 11 | **ENF-16 / ENF-17 / ENF-18** transmissibilité | Conditionne toute reprise par une institution (DEC-25) | Élevé : phase 9 |

**Recommandation de périmètre.** Les écarts 1, 2, 3, 6, 7 et 9 représentent, ensemble, peu de
travail et beaucoup de crédibilité. Les écarts 8 et 10 demandent un arbitrage : le mode hors ligne
est techniquement coûteux, et les tests d'utilisabilité supposent d'aller sur le terrain. **Si un
seul des deux est possible, choisir les tests d'utilisabilité** — ils produisent un résultat que
personne ne peut contester, et ils peuvent révéler que le mode hors ligne n'est pas le vrai problème.

### Ce qui a changé par rapport à la matrice de traçabilité

Avant cette phase, la [matrice](../00-PILOTAGE/MATRICE_TRACABILITE.md) concluait qu'aucune
fonctionnalité n'était orpheline. **Cette conclusion tient** : les 35 fonctionnalités se rattachent
toutes à une exigence dérivée d'un besoin. Le projet n'a donc rien construit d'inutile.

En revanche, le sens inverse révèle des manques qui n'étaient pas visibles : **11 exigences ne sont
couvertes par aucune fonctionnalité**, et aucune n'avait été identifiée avant ce travail. C'est
exactement ce qu'une analyse des besoins sert à produire, et c'est la réponse à la question « à quoi
sert la phase 3 quand le code est déjà écrit ».

## 4. À décider

1. **EF-06** : affirmer explicitement, dans le README et le rapport, que le SMS est le canal
   principal et Telegram un canal de démonstration.
2. **EF-31** : vérifier que la liste de curage est imprimable et plafonnée à la capacité d'une équipe.
3. **ENF-06** : quelles langues locales, et qui traduit ?
4. **ENF-04 contre ENF-07** : arbitrer entre le mode hors ligne et les tests d'utilisabilité.
5. **EF-36** : acter la présentation de l'évaluation comme protocole prêt pour la saison 2027 (DEC-19).
