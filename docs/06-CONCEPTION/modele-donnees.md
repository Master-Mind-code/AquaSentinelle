# Modèle de données

Phase 6 — document 2 sur 4. Produit le 25 octobre 2026.
Dérivé de `db/schema.sql` (293 lignes) : **21 tables et 1 vue**, PostgreSQL avec l'extension PostGIS.

---

## 1. Modèle conceptuel

```mermaid
erDiagram
    ZONE ||--o{ POINT_CONTROLE : "découpe en"
    ZONE ||--o| RIVIERE : "possède une station"
    ZONE ||--o{ RELAIS : "rattache"
    ZONE ||--o{ ABONNE : "dessert"
    ZONE ||--o{ CAPTEUR : "héberge"
    ZONE ||--o{ LIEU_SUR : "contient"
    ZONE ||--o{ MESURE_PLUIE : "reçoit"
    ZONE ||--o{ MESURE_DEBIT : "reçoit"
    ZONE ||--o{ RELEVE_PLUVIOMETRE : "reçoit"
    ZONE ||--o{ SCORE_RISQUE : "est évaluée par"
    ZONE ||--|| ETAT_ZONE : "a pour dernier niveau"
    ZONE ||--o{ ALERTE : "fait l'objet de"
    ZONE ||--o{ SIGNALEMENT : "localise"
    ZONE ||--o{ DEMANDE_AIDE : "localise"

    POINT_CONTROLE ||--o{ OBSERVATION : "est relevé par"
    RELAIS ||--o{ OBSERVATION : "produit"
    RELAIS ||--o{ RELEVE_PLUVIOMETRE : "déclare"
    RELAIS ||--o{ SIGNALEMENT : "peut produire"
    OBSERVATION ||--o{ ETIQUETTE : "est annotée par"

    CAPTEUR ||--o{ MESURE_NIVEAU : "émet"

    SCORE_RISQUE ||--o{ ALERTE : "justifie"
    ALERTE ||--o{ ENVOI : "produit"
    ABONNE ||--o{ ENVOI : "destinataire de"
```

Les tables `operateur` et `journal` n'ont pas de lien de clé étrangère : la première porte les
comptes d'exploitation, la seconde le journal technique.

## 2. Lecture du modèle en une phrase

**`zone` est le pivot de tout le système.** Treize tables y font référence. Une zone est une commune
ou une ville, elle porte sa langue, son contour géographique et ses seuils, et c'est à son niveau
que sont calculés les scores et déclenchées les alertes. Toute évolution du découpage territorial
touche donc l'ensemble du modèle.

## 3. Dictionnaire des données, par domaine

### 3.1 Référentiel géographique

| Table | Rôle | Colonnes notables |
|---|---|---|
| **zone** | Commune ou ville couverte, pivot du modèle | `id` (texte, ex. `attecoube`), `nom`, `contour` (MultiPolygon 4326), `centre` (Point, obligatoire), `langue` (défaut `fr`), `telegram_chat` (canal public), `region`, `type` (défaut `urbaine`) |
| **point_controle** | Point de contrôle peint, position fixe connue | `id` (texte, ex. `ATT-023`), `zone_id`, `position` (Point), `description` (repère peint, accès, tronçon), `actif`, `demo` (point fictif de démonstration), `cree_le` |
| **riviere** | Station virtuelle GloFAS d'une zone fluviale, une par zone | `zone_id` (clé primaire), `nom`, `position`, `seuil_orange` (crue annuelle, m³/s), `seuil_rouge` (crue de retour 5 ans), `calibre_le` |
| **lieu_sur** | Lieu de refuge saisi par un opérateur | `type` ∈ {regroupement, ecole, mairie, sante, lieu_de_culte, autre}, `position`, `capacite`, `actif`, `demo` |

### 3.2 Acteurs

| Table | Rôle | Colonnes notables |
|---|---|---|
| **relais** | Volontaire qui relève les points | `pseudo`, `contact_chiffre` (**jamais en clair**), `contact_empreinte` (HMAC unique, permet de retrouver un relais sans déchiffrer), `telegram_id`, `fiabilite` (réel 0 à 1, défaut 0.5), `nb_observations`, `nb_confirmees`, `nb_rejetees`, `consentement` |
| **abonne** | Destinataire d'alertes pour une zone | `contact_chiffre`, `contact_empreinte`, `canal` ∈ {telegram, sms, whatsapp, voix, console}, `langue`, `consentement_le` (**obligatoire**), `actif`, `desabonne_le`. Unicité sur (zone, canal, empreinte) |
| **operateur** | Compte d'exploitation | `identifiant` unique, `mot_de_passe_hash`, `role` ∈ {admin, operateur}, `telegram_chat` (pour l'escalade), `actif` |
| **capteur** | Capteur de niveau, option IoT | `id` (ex. `CAP-ATT-01`), `cle_hash` (une clé d'API par appareil), `seuil_orange_cm`, `seuil_rouge_cm`, `simule`, `dernier_signal` (détection du silence) |

### 3.3 Données de terrain

| Table | Rôle | Colonnes notables |
|---|---|---|
| **observation** | Un relevé de point : photo cadrée et réponses | `point_id`, `relais_id`, `source` ∈ {relais, operateur, capteur, demo}, `recu_le` (**horodatage du serveur**), `photo_chemin`, `eau_stagnante`, `dechets_visibles`, `avis_relais`, `classe_ia`, `confiance_ia`, `classe` (**classe retenue**), `statut` ∈ {a_valider, valide, rejete}, `motif`, `valide_par`, `valide_le` |
| | *Colonnes du second regard IA* | `modele_ia`, `obstruction_pct_ia`, `justification_ia`, `est_caniveau_ia`, `personne_visible_ia`, `ia_analyse_le`, `ia_tentatives` |
| **etiquette** | Annotation humaine pour l'évaluation du modèle | Clé (observation, étiqueteur) — **un étiqueteur ne peut annoter qu'une fois** ; `classe` ∈ {propre, partiel, bouche, **inutilisable**} |
| **releve_pluviometre** | Relevé matinal d'un pluviomètre de quartier | `jour`, `pluie_mm` (contrainte 0 à 400), `statut`, `motif`, `valide_par` |
| **signalement** | Signalement libre d'un habitant | `type` ∈ {route_inondee, zone_inondee, danger, caniveau, autre}, `position` (**index spatial GiST**), `precision_m` (précision GPS annoncée), `expire_le` (**48 h**), `statut` ∈ {a_valider, valide, rejete, resolu} |
| **demande_aide** | Demande d'aide d'urgence | `jeton` unique (**suivi sans compte**), `situation` ∈ {eau_monte, bloque, blesse, glissement, autre}, `nb_personnes`, `position` ou `lieu_texte` (repli sans GPS), `contact_chiffre`, `statut` ∈ {recue, transmise, traitee, close} |

### 3.4 Mesures

| Table | Rôle | Colonnes notables |
|---|---|---|
| **mesure_pluie** | Pluie par zone, jour et source | `source` (`chirps_max`, `openmeteo`, `prevision_max`, `simulation`, `imerg_early`…), `jour`, `pluie_mm`. **Unicité (zone, source, jour)** : une source ne peut pas se contredire pour un même jour |
| **mesure_debit** | Débit journalier GloFAS | Clé (zone, jour, `prevision`) — la **prévision** et la **réanalyse** du même jour coexistent, ce qui permet de comparer après coup |
| **mesure_niveau** | Mesure d'un capteur | `niveau_cm`, `batterie_v`, `le` |

### 3.5 Décision et diffusion

| Table | Rôle | Colonnes notables |
|---|---|---|
| **score_risque** | Un score calculé, conservé | `niveau` ∈ {vert, orange, rouge}, `pluie_24h_mm`, `source`, **`entrees` (jsonb)** — toutes les entrées du calcul, **`version_regles`** — la version des règles appliquée |
| **etat_zone** | Dernier niveau **annoncé** par zone | Mémoire de la règle « n'envoyer que sur changement de niveau » |
| **alerte** | Une alerte, de sa décision à sa diffusion | `score_id` (lien vers sa justification), `niveau`, `texte`, `statut` ∈ {en_attente, escaladee, envoyee, rejetee, annulee}, `validee_par`, `validee_le`, `escaladee_le`, `envoyee_le`, `nb_destinataires`, **`latence_ms`** (du calcul du score au dernier envoi réussi) |
| **envoi** | Un envoi vers un destinataire | `statut` ∈ {ok, echec, **bloque_doublon**, **bloque_plafond**}, `detail`, `canal`. Les blocages anti-abus sont **tracés comme des envois**, ce qui permet de les compter |
| **journal** | Journal technique | `type` (collecte, score, alerte, escalade, erreur…), `message` |

### 3.6 Vue dérivée

**`statut_point`** — statut courant de chaque point actif : dernière observation **validée**, avec
`perime = true` si elle date de plus de 30 jours ou si le point n'a jamais été relevé. La vue expose
aussi `lat`/`lon` extraits de la géométrie, ce qui évite à l'application de manipuler du PostGIS.

C'est **la seule source du calcul de l'état des caniveaux** : `score.part_caniveaux_bouches` compte
les points `bouche` parmi les points non périmés de la zone.

## 4. Règles d'intégrité remarquables

1. **Aucune donnée personnelle en clair.** `relais`, `abonne` et `demande_aide` stockent un contact
   chiffré ; `contact_empreinte` (HMAC) permet de retrouver une personne sans déchiffrer.
2. **Le consentement est obligatoire et horodaté** pour un abonné (`consentement_le` non nul).
3. **Une source de pluie ne peut pas se contredire** pour une même zone et un même jour.
4. **Un étiqueteur ne peut étiqueter qu'une fois** la même observation — condition pour que le calcul
   d'accord inter-annotateurs ait un sens.
5. **Toute alerte garde le lien vers le score qui l'a justifiée**, et ce score garde ses entrées et
   la version des règles. Une alerte reste explicable après un changement de règles.
6. **La péremption est calculée, jamais stockée.** Un statut ne « devient » pas périmé par un
   traitement : il l'est ou non au moment où on le lit. Aucun risque d'oubli de mise à jour.

## 5. Observations et écarts

| # | Constat | Conséquence |
|---|---|---|
| 1 | **`alerte` ne possède pas de colonne `motif`**, alors que `observation`, `releve_pluviometre` et `signalement` en ont une | Un rejet d'alerte rouge n'est pas explicable après coup → exigence **EF-14**, non couverte |
| 2 | **`abonne.canal` autorise `whatsapp` et `voix`** sans implémentation correspondante | Un abonné pourrait être enregistré sur un canal qui n'envoie rien |
| 3 | **Aucune durée de conservation n'est inscrite dans le modèle.** Seul `signalement.expire_le` limite un affichage, sans supprimer la donnée | Aucune suppression automatique des photos, positions et contacts → **ENF-09**, et obstacle direct à une reprise institutionnelle (R-P3) |
| 4 | **`observation.photo_chemin` pointe vers le disque**, hors base | Une sauvegarde de la base seule perd les photos : à dire dans la procédure d'exploitation |
| 5 | **Pas de migrations versionnées** : les évolutions sont des `ALTER TABLE ... IF NOT EXISTS` | Impossible de connaître la version d'une base existante |

## 6. Ce qu'il faudrait ajouter pour une mise en service réelle

Non pas pour le prototype, mais pour la reprise (DEC-25) :

- une colonne `motif` sur `alerte` (EF-14) ;
- une politique de conservation : durée de vie des photos, des positions et des contacts, avec une
  tâche de suppression (ENF-09) ;
- un outil de migration versionnée ;
- la trace de l'origine de chaque donnée personnelle et de son consentement, exportable sur demande.
