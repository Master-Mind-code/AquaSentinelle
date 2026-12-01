# Cas d'utilisation

Phase 3 — document 3 sur 4. Produit le 25 octobre 2026.

Les diagrammes sont écrits en Mermaid, c'est-à-dire **en texte** : ils se versionnent, se comparent
d'une version à l'autre et se corrigent sans logiciel de dessin. GitHub et la plupart des éditeurs
Markdown les affichent directement.

---

## 1. Acteurs

### Acteurs principaux — ils déclenchent les cas d'utilisation

| Acteur | Description | Persona |
|---|---|---|
| **Habitant** | Toute personne consultant l'information publique, sans inscription | P1 |
| **Abonné** | Habitant inscrit aux alertes, ayant donné son consentement | P1 |
| **Relais de quartier** | Volontaire désigné, relève les points de contrôle | P2 |
| **Opérateur** | Agent habilité : valide les alertes rouges et les signalements | P3 |
| **Responsable de curage** | Agent d'assainissement, consomme la liste de priorisation | P4 |
| **Étiqueteur** | Membre de l'équipe annotant les photos pour l'évaluation du modèle | — |
| **Administrateur** | Gère les comptes opérateurs, les zones et les points | — |

### Acteurs secondaires — sollicités par le système

| Acteur | Description |
|---|---|
| **Sources de pluie** | CHIRPS, Open-Meteo, IMERG, cinq modèles de prévision |
| **Source hydrologique** | GloFAS (débit prévu à 7 jours) |
| **Modèle de vision** | Gemma via Ollama, en second regard ; MobileNetV3 visé en production |
| **Passerelle de diffusion** | Africa's Talking, passerelle Android, Telegram |
| **Capteur de niveau** | ESP32 immergé — optionnel (DEC-04) |
| **Planificateur** | Déclencheur temporel horaire — acteur temps |

## 2. Vue d'ensemble — public et terrain

```mermaid
flowchart LR
    H([Habitant])
    A([Abonné])
    R([Relais de quartier])

    subgraph PUB [Information du public]
        UC01[UC-01 Consulter le niveau<br/>de risque de sa commune]
        UC02[UC-02 Consulter la<br/>carte publique]
        UC03[UC-03 Consulter les<br/>consignes de prévention]
        UC04[UC-04 S'abonner ou<br/>se désabonner]
    end

    subgraph CIT [Contribution citoyenne]
        UC05[UC-05 Signaler un danger<br/>avec photo et position]
        UC06[UC-06 Demander de l'aide<br/>en urgence]
        UC07[UC-07 Déclarer un relevé<br/>de pluviomètre]
    end

    subgraph TER [Relevé terrain]
        UC08[UC-08 Relever un<br/>point de contrôle]
        UC09[UC-09 Consulter l'état<br/>de son secteur]
    end

    H --> UC01
    H --> UC02
    H --> UC03
    H --> UC04
    H --> UC05
    H --> UC06
    A --> UC04
    R --> UC07
    R --> UC08
    R --> UC09
    UC06 -.->|renvoie d'abord vers| T180[[Appel au 180]]
```

## 3. Vue d'ensemble — exploitation et système

```mermaid
flowchart LR
    OP([Opérateur])
    CU([Responsable de curage])
    ET([Étiqueteur])
    AD([Administrateur])
    PL([Planificateur<br/>horaire])

    subgraph EXP [Exploitation]
        UC10[UC-10 Valider une<br/>alerte rouge]
        UC11[UC-11 Valider un<br/>signalement citoyen]
        UC12[UC-12 Consulter carte,<br/>scores et historique]
        UC15[UC-15 Consulter le<br/>journal des envois]
    end

    subgraph EVAL [Évaluation et administration]
        UC13[UC-13 Étiqueter des photos<br/>à deux et mesurer l'accord]
        UC14[UC-14 Gérer les points<br/>et éditer la planche QR]
    end

    subgraph SYS [Traitements automatiques]
        UC17[UC-17 Collecter les<br/>données de pluie]
        UC18[UC-18 Calculer le<br/>score de risque]
        UC19[UC-19 Émettre et<br/>escalader une alerte]
        UC20[UC-20 Classifier une<br/>photo d'obstruction]
        UC21[UC-21 Prévoir une<br/>crue de fleuve]
        UC23[UC-23 Périmer les statuts<br/>de plus de 30 jours]
    end

    UC16[UC-16 Obtenir la liste<br/>de curage préventif]

    OP --> UC10
    OP --> UC11
    OP --> UC12
    OP --> UC15
    ET --> UC13
    AD --> UC14
    CU --> UC16
    PL --> UC17
    PL --> UC18
    PL --> UC19
    PL --> UC21
    PL --> UC23

    UC18 -.->|include| UC17
    UC19 -.->|include| UC18
    UC16 -.->|include| UC18
    UC10 -.->|précède obligatoirement| UC19
    UC20 -.->|alimente| UC18
```

## 4. Inventaire complet des cas d'utilisation

| ID | Cas d'utilisation | Acteur | Besoin | Fonctionnalité | Couvert |
|---|---|---|---|---|---|
| UC-01 | Consulter le niveau de risque de sa commune | Habitant | B-01, B-04 | S26, page publique | ✅ |
| UC-02 | Consulter la carte publique | Habitant | B-04 | Carte publique | ✅ |
| UC-03 | Consulter les consignes de prévention | Habitant | B-03 | Page prévention | ✅ |
| UC-04 | S'abonner ou se désabonner aux alertes | Habitant, Abonné | B-02, B-14 | S16 | ✅ |
| UC-05 | Signaler un danger avec photo et position | Habitant | B-06 | Signalements | ✅ |
| UC-06 | Demander de l'aide en urgence | Habitant | B-05 | Aide | ✅ |
| UC-07 | Déclarer un relevé de pluviomètre | Relais | B-01 | Pluviomètre | ✅ |
| UC-08 | Relever un point de contrôle | Relais | **B-07** | S18–S22 | ✅ logiciel, ❌ terrain |
| UC-09 | Consulter l'état de son secteur | Relais | B-07 | — | ❌ **manquant (P2)** |
| UC-10 | Valider une alerte rouge | Opérateur | B-10, B-11 | S12, S28 | ✅ |
| UC-11 | Valider un signalement citoyen | Opérateur | B-06, B-11 | S27 | ✅ |
| UC-12 | Consulter carte, scores et historique | Opérateur | B-11 | S26, S29 | ✅ |
| UC-13 | Étiqueter des photos à deux, mesurer l'accord | Étiqueteur | B-15 | S24 | ✅ |
| UC-14 | Gérer les points et éditer la planche QR | Administrateur | B-07, B-13 | S18 | ✅ |
| UC-15 | Consulter le journal des envois | Opérateur | B-11 | S17 | ✅ |
| UC-16 | Obtenir la liste de curage préventif | Resp. curage | **B-08** | Curage | ✅ |
| UC-17 | Collecter les données de pluie | Planificateur | B-01 | S1–S4 | ✅ |
| UC-18 | Calculer le score de risque | Planificateur | B-01, B-09 | S6–S8 | ✅ |
| UC-19 | Émettre et escalader une alerte | Planificateur | B-02, B-10 | S11–S15 | ✅ |
| UC-20 | Classifier une photo d'obstruction | Modèle de vision | **B-07** | S25, IA vision | ⚠️ modèle absent |
| UC-21 | Prévoir une crue de fleuve | Planificateur | B-01 | GloFAS | ✅ |
| UC-22 | Recevoir une mesure de capteur | Capteur | B-01 | Capteurs | 🟡 optionnel |
| UC-23 | Périmer les statuts de plus de 30 jours | Planificateur | B-07 | S23 | ✅ |

**Un cas d'utilisation manquant est apparu : UC-09.** Le relais alimente le système sans jamais en
voir le résultat. Ce n'est pas un détail d'ergonomie : c'est le mécanisme par lequel un volontaire
se lasse ou persiste. Il n'avait été identifié ni dans la liste de tâches, ni dans le code.

---

## 5. Cas d'utilisation détaillés

Trois cas sont décrits en détail, parce que ce sont ceux qui portent le risque : celui qui produit la
donnée originale du projet, celui qui engage une responsabilité, et celui qui touche à la vie des
personnes.

### UC-08 — Relever un point de contrôle

| | |
|---|---|
| **Acteur principal** | Relais de quartier (P2) |
| **Acteurs secondaires** | Modèle de vision, serveur d'horodatage |
| **Besoin** | B-07 — connaître l'état réel des caniveaux |
| **Préconditions** | Le point existe, est peint et porte un QR code lisible. Le relais a un téléphone avec appareil photo. |
| **Déclencheur** | Le relais passe devant un point de son secteur, lors d'une tournée ou après une pluie. |

**Scénario nominal**

1. Le relais scanne le QR code peint sur le point.
2. Le système ouvre le formulaire, **déjà lié à l'identifiant du point** — aucune saisie de lieu,
   aucun compte à créer.
3. Le relais cadre la photo sur le repère peint, à l'aide du gabarit, et la prend.
4. Le relais répond aux questions fermées : eau stagnante ? déchets visibles ?
5. Le relais envoie.
6. Le système **horodate la photo avec l'heure du serveur**, efface les métadonnées du fichier et
   floute les visages détectés.
7. Le système enregistre le relevé, associé au point et au relais.
8. Le modèle de vision estime le pourcentage d'obstruction en arrière-plan et en déduit une classe
   (< 15 % propre, < 60 % partiel, sinon bouché).
9. Le système applique les règles de recoupement (voir règles de gestion).
10. Le système confirme au relais que le relevé est pris en compte.

**Scénarios alternatifs**

- **3a. Le QR code est illisible** (peinture dégradée, obscurité) → saisie manuelle de
  l'identifiant du point, imprimé en clair à côté du QR. **Non trouvé dans le code** — exigence
  EF-17, non couverte.
- **5a. Pas de réseau au moment de l'envoi** → le relevé devrait être conservé sur le téléphone et
  renvoyé plus tard. *Non implémenté — voir ENF-04.*
- **8a. Le modèle juge la photo hors sujet** → le relevé est mis en vérification humaine et n'entre
  pas dans le score.
- **8b. Le modèle est en désaccord net avec la réponse du relais** → vérification humaine
  également. **Le modèle ne tranche jamais seul** (DEC-09).

**Exceptions**

- **E1. Le point est devenu inaccessible** (travaux, danger) → doit pouvoir être signalé comme tel
  plutôt que laissé sans relevé. *Non implémenté.*
- **E2. Photo manifestement truquée ou ancienne** → l'horodatage serveur limite le risque, sans
  l'éliminer ; le recoupement reste le garde-fou.

**Postconditions.** Le point porte un statut daté. Si le statut est « bouché » et qu'il est validé,
les seuils d'alerte de la zone en aval peuvent être abaissés d'au plus 15 %.

**Règles de gestion**

- **RG-01** — Un statut « bouché » n'est validé que par **deux sources indépendantes**, ou par un
  seul relais dont la fiabilité mesurée est bonne (score de Laplace).
- **RG-02** — L'horodatage fait foi côté **serveur**, jamais côté téléphone.
- **RG-03** — Un statut de plus de **30 jours** est considéré comme périmé et affiché en gris.
- **RG-04** — Aucune majoration du risque n'est appliquée **en l'absence** de donnée sur les caniveaux.

---

### UC-10 — Valider une alerte rouge

| | |
|---|---|
| **Acteur principal** | Opérateur (P3) |
| **Besoin** | B-10, B-11 |
| **Préconditions** | Le score d'une zone atteint le rouge. Une alerte est en attente de validation. |
| **Déclencheur** | Le système place l'alerte en attente et notifie les opérateurs. |

**Scénario nominal**

1. Le système calcule un score rouge et **n'envoie rien**.
2. Le système crée une alerte en attente et démarre un délai de 15 minutes.
3. L'opérateur ouvre l'écran de validation.
4. Le système affiche **les entrées qui ont produit le score** : pluie observée, pluie prévue, points
   bouchés en amont avec leurs photos, version des règles appliquée.
5. L'opérateur juge et valide.
6. Le système envoie le message aux abonnés de la zone, par SMS et Telegram.
7. Le système enregistre la décision, horodatée et attribuée, ainsi que les statuts de livraison.

**Scénarios alternatifs**

- **5a. L'opérateur rejette l'alerte** → aucun envoi. Le rejet enregistre l'opérateur et
  l'horodatage, **mais pas le motif** : vérifié dans `alertes.rejeter()`, exigence EF-14 non
  couverte.
- **5b. Aucun opérateur ne répond dans le délai** → l'alerte passe au statut `escaladee` et les
  opérateurs sont **relancés**. Vérifié dans `alertes.escalader()` : **l'escalade ne diffuse jamais
  d'elle-même.** C'est le bon comportement et il est à inscrire tel quel dans le dossier de
  conception, car rien ne le documentait jusqu'ici.
- **5c. Le niveau redescend avant la validation** → l'alerte en attente passe au statut `annulee`
  et aucun message n'est envoyé.
- **5d. La collecte de pluie est en panne** → aucune décision n'est prise, et une alerte rouge en
  attente **n'est pas annulée**. Garde-fou présent dans le code et jamais documenté : c'est
  précisément le comportement prudent attendu.
- **6a. La passerelle de diffusion est indisponible** → les envois échoués doivent être identifiables
  dans le journal et rejouables.

**Postconditions.** L'alerte est envoyée ou rejetée, et la décision est traçable et explicable.

**Règles de gestion**

- **RG-05** — Toute alerte **rouge** exige une validation humaine. L'**orange** part automatiquement.
- **RG-06** — Pas deux messages identiques à un même abonné dans un délai donné (anti-doublon).
- **RG-07** — Plafond d'envois par abonné et par jour. Une alerte rouge **franchit** le plafond, un
  doublon non.

---

### UC-06 — Demander de l'aide en urgence

| | |
|---|---|
| **Acteur principal** | Habitant en difficulté |
| **Besoin** | B-05 |
| **Préconditions** | Aucune. Accessible sans inscription. |
| **Déclencheur** | L'habitant est en danger ou témoin d'une personne en danger. |

**Scénario nominal**

1. L'habitant ouvre la page d'aide.
2. **Le système affiche d'abord « Appeler le 180 »**, avant toute autre option.
3. S'il poursuit, l'habitant transmet sa position et une description courte.
4. Le système enregistre la demande et ouvre une page de suivi.
5. Les opérateurs voient la demande sur leur écran.

**Scénarios alternatifs**

- **3a. La position GPS est indisponible** (navigateur hors HTTPS, ou refus) → l'habitant désigne
  sa position en touchant la carte.

**Règles de gestion**

- **RG-08** — La page indique explicitement que **la demande ne remplace pas le 180** et que, sans
  convention avec l'ONPC ou les pompiers, personne ne surveille les demandes en continu.

**Pourquoi ce cas est traité ici malgré sa simplicité.** C'est le seul cas d'utilisation où une
mauvaise conception peut coûter une vie — en donnant à quelqu'un l'illusion que des secours ont été
prévenus. Le choix de renvoyer d'abord vers le 180 et de l'écrire noir sur blanc est, de tout le
projet, la décision la plus importante sur le plan éthique. **Elle ne doit jamais être « améliorée »
en mettant le formulaire en avant pour fluidifier le parcours.**

---

## 6. Ce que cette phase a révélé

1. **UC-09 manque** : le relais n'a aucun retour sur l'effet de son travail (P2).
2. **Le mode hors ligne du relevé n'existe pas** (UC-08, alternative 5a) alors que le réseau est
   justement défaillant pendant les fortes pluies.
3. **Le motif de rejet d'une alerte n'est pas enregistré** (UC-10, alternative 5a) : vérifié dans
   `alertes.rejeter()`. Une alerte rejetée n'est donc pas explicable après coup → EF-14.
4. **La saisie manuelle de l'identifiant d'un point n'existe pas** si le QR est illisible → EF-17.
5. **Un point devenu inaccessible ne peut pas être signalé comme tel** → EF-24.
6. **Deux garde-fous existent dans le code sans être documentés nulle part** : l'escalade relance
   les opérateurs sans jamais diffuser elle-même, et une panne de collecte n'annule pas une alerte
   rouge en attente. Ce sont des décisions de conception prudentes ; faute d'être écrites, elles
   pourraient être « corrigées » par erreur lors d'une évolution future. À inscrire en phase 6.

Les écarts complets, chiffrés et priorisés, figurent dans [les exigences](exigences.md), section 3.
