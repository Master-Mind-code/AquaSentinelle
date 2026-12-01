# Diagrammes dynamiques

Phase 6 — document 3 sur 4. Produit le 25 octobre 2026.

Les diagrammes de **cas d'utilisation** figurent en [phase 3](../03-BESOINS/cas-utilisation.md), et
le **modèle de données** dans [modele-donnees.md](modele-donnees.md). Ce document décrit le
comportement : états, séquences et décision.

Tous les diagrammes sont dérivés du code et vérifiés ligne à ligne. Les références de fichier
permettent de les recontrôler après toute modification.

---

## 1. Cycle de vie d'une alerte

Source : `app/services/alertes.py`, contrainte `CHECK` de la table `alerte`.

```mermaid
stateDiagram-v2
    [*] --> en_attente : niveau ROUGE, validation humaine requise
    [*] --> envoyee : niveau ORANGE, diffusion automatique

    en_attente --> escaladee : délai dépassé, relance des ADMINS seulement
    en_attente --> envoyee : validation par un opérateur
    en_attente --> rejetee : rejet par un opérateur
    en_attente --> annulee : le niveau redescend avant validation

    escaladee --> envoyee : validation par un opérateur
    escaladee --> rejetee : rejet par un opérateur
    escaladee --> annulee : le niveau redescend

    envoyee --> [*]
    rejetee --> [*]
    annulee --> [*]
```

**Trois points que ce diagramme rend visibles et qui n'étaient écrits nulle part :**

1. **`escaladee` n'est pas un état d'envoi.** L'escalade relance les administrateurs ; elle ne
   diffuse jamais d'elle-même. Une alerte rouge que personne ne valide n'est **jamais** envoyée.
2. **`annulee` existe** : si le niveau redescend pendant que l'alerte attend validation, elle est
   annulée sans envoi. C'est ce qui évite d'alerter sur un épisode déjà passé.
3. **Une panne de collecte ne produit aucune transition.** Sans donnée de pluie, le système ne décide
   rien — et surtout n'annule pas un rouge en attente.

## 2. Séquence — cycle horaire, de la collecte à la diffusion

Source : `app/cycle.py`, `app/services/{pluie,score,alertes}.py`, `src/risk.py`.

```mermaid
sequenceDiagram
    autonumber
    participant PL as Planificateur
    participant PLUIE as services/pluie
    participant EXT as Sources externes
    participant SC as services/score
    participant RISK as src/risk<br/>(règle pure)
    participant AL as services/alertes
    participant DB as PostgreSQL
    participant OP as Opérateur
    participant CAN as Canaux SMS / Telegram

    PL->>PLUIE: collecter()
    PLUIE->>EXT: CHIRPS, Open-Meteo, IMERG, GloFAS
    EXT-->>PLUIE: pluies et débits
    PLUIE->>DB: INSERT mesure_pluie, mesure_debit

    loop pour chaque zone, transaction séparée
        PL->>SC: calculer(zone)
        SC->>DB: part de caniveaux bouchés<br/>(vue statut_point, non périmés)
        SC->>DB: pluie observée, pluie prévue, débit, capteur
        SC->>RISK: score(pluie, seuils, part_bouches)
        RISK-->>SC: niveau + facteurs
        Note over SC: 4 lectures possibles :<br/>observée, prévision, débit, capteur<br/>→ on retient LA PLUS GRAVE
        SC->>DB: INSERT score_risque<br/>(entrees jsonb + version_regles)

        PL->>AL: traiter_score(score)
        alt aucune donnée de pluie
            AL-->>PL: rien — aucune décision, aucune annulation
        else niveau ROUGE
            AL->>DB: INSERT alerte (statut = en_attente)
            AL->>OP: notification VALIDATION REQUISE
            OP->>AL: valider ou rejeter
            AL->>CAN: diffuser (si validée)
        else niveau ORANGE, en hausse
            AL->>DB: INSERT alerte (statut = envoyee)
            AL->>CAN: diffuser immédiatement
        end
    end

    loop pour chaque abonné de la zone
        AL->>DB: verdict anti-abus<br/>(doublon ? plafond du jour ?)
        alt autorisé
            AL->>CAN: envoyer le message
            AL->>DB: INSERT envoi (ok ou echec)
        else bloqué
            AL->>DB: INSERT envoi (bloque_doublon ou bloque_plafond)
        end
    end
    AL->>DB: UPDATE alerte : envoyee_le, nb_destinataires,<br/>latence_ms = clock_timestamp() - score.calcule_le

    PL->>AL: escalader() — rouges en attente trop anciens
    PL->>PL: curage préventif, surveillance des capteurs muets
```

**Ce que la séquence révèle.** Les envois bloqués par l'anti-abus sont **enregistrés** comme des
envois, avec leur motif de blocage. Le système sait donc combien de messages il a choisi de ne pas
envoyer — c'est une donnée de qualité qui n'est aujourd'hui exploitée nulle part, alors qu'elle
mesure directement le risque de lassitude décrit par le persona P1.

## 3. Séquence — relevé d'un point de contrôle

Source : `app/routes_public.py` (`/r/{point_id}`), `app/services/{photos,points,ia_vision}.py`,
`src/recoupement.py`.

```mermaid
sequenceDiagram
    autonumber
    participant R as Relais
    participant WEB as Application
    participant PH as services/photos
    participant DB as PostgreSQL
    participant IA as Modèle de vision<br/>(Ollama, local)
    participant REC as src/recoupement<br/>(règle pure)

    R->>WEB: scan du QR → GET /r/ATT-023
    WEB-->>R: formulaire déjà lié au point<br/>(aucun compte à créer)
    R->>WEB: POST photo + eau stagnante ? + déchets ?
    WEB->>PH: nettoyer(photo)
    PH->>PH: effacer les métadonnées<br/>flouter les visages
    PH-->>WEB: fichier nettoyé
    WEB->>DB: INSERT observation<br/>(recu_le = horodatage SERVEUR)
    WEB-->>R: confirmation

    Note over IA: en arrière-plan, ~2 s
    IA->>DB: lire la photo
    IA->>IA: estimer le % d'obstruction,<br/>détecter hors sujet et personnes
    IA->>DB: UPDATE classe_ia, confiance_ia,<br/>obstruction_pct_ia, justification_ia

    WEB->>REC: classe_retenue(avis_relais, classe_ia, fiabilité)
    alt photo hors sujet ou désaccord net
        REC-->>DB: statut = a_valider → vérification humaine
        Note over REC: le modèle ne tranche JAMAIS seul
    else accord
        REC-->>DB: classe retenue, statut = valide
    end
    Note over DB: « bouché » n'est validé que par<br/>2 sources OU un relais fiable
```

## 4. Décision du score — arbre d'activité

Source : `app/services/score.py`.

```mermaid
flowchart TD
    A[Début du calcul<br/>pour une zone] --> B[Lire la part de caniveaux<br/>bouchés parmi les points<br/>NON périmés]
    B --> C{Des lectures<br/>disponibles ?}

    C -->|Pluie observée<br/>hier ou aujourd'hui| D[Seuils observés<br/>abaissés selon les caniveaux]
    C -->|Pluie prévue<br/>aujourd'hui ou demain| E[Seuils de prévision<br/>abaissés selon les caniveaux]
    C -->|Débit de fleuve<br/>pic sur 7 jours| F[Seuils de crue<br/>SANS effet des caniveaux]
    C -->|Capteur de niveau| G[Seuils du capteur]
    C -->|aucune| H[niveau = nul<br/>aucune décision]

    D --> I[Retenir la lecture<br/>LA PLUS GRAVE]
    E --> I
    F --> I
    G --> I

    I --> J[Enregistrer le score<br/>avec ses entrées et<br/>la version des règles]
    J --> K[Transmettre à la<br/>décision d'alerte]
```

**Le point de conception le plus subtil du projet est ici** : les caniveaux bouchés abaissent les
seuils des lectures de **pluie**, mais pas ceux de la **crue de fleuve**. Le code le justifie — une
crue de fleuve ne dépend pas de l'état des caniveaux d'un quartier. C'est juste, et cela ne figurait
dans aucun document.

## 5. Traçabilité des diagrammes

| Diagramme | Source dans le code | À revérifier si l'on modifie |
|---|---|---|
| États d'une alerte | `services/alertes.py`, `CHECK` de `alerte.statut` | La machine à états ou les statuts autorisés |
| Séquence du cycle | `cycle.py`, `services/{pluie,score,alertes}.py` | L'ordre des étapes ou la gestion des transactions |
| Séquence du relevé | `routes_public.py`, `services/{photos,ia_vision}.py`, `src/recoupement.py` | Le parcours du relais ou les règles de recoupement |
| Arbre de décision | `services/score.py`, `src/risk.py` | Les lectures prises en compte ou leur arbitrage |

**Règle à tenir :** toute modification de ces fichiers oblige à revérifier le diagramme
correspondant. Un diagramme faux est plus nuisible que pas de diagramme.
