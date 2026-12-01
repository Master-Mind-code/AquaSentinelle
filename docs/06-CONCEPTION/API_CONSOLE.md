# API de la console opérateur — contrat `/api/v1/op`

**Décision de référence :** DEC-18 (console opérateur en SPA React + Vite dans `frontend/`).
**Code :** `app/routes_api_op.py` (routeur), `app/services/console.py` (requêtes partagées avec les pages Jinja),
`app/main.py` (montage du routeur et service du build). **Tests :** `tests/test_api_op.py`.
**Schéma OpenAPI exact :** `/openapi.json` ou `/api/docs` (Swagger), étiquette « console opérateur ». Les modèles
Pydantic du routeur génèrent ce schéma : en cas de doute, il fait foi sur ce document.

Les pages Jinja de l'espace opérateur (`/operateur/...`) restent en place et inchangées pour l'utilisateur :
elles lisent désormais les mêmes requêtes (`app/services/console.py`) que l'API.

---

## 1. Authentification et CSRF

### Session

- La session est **la même que celle des pages Jinja** : cookie `aqua_session` signé par Starlette
  (`SessionMiddleware`), **httpOnly**, `SameSite=Lax`, `Secure` dès que `BASE_URL` commence par `https`,
  durée 8 h. Le JavaScript ne lit jamais ce cookie ; le navigateur l'envoie tout seul (même origine).
- Une connexion par l'API ouvre aussi l'accès aux pages Jinja et aux photos protégées
  (`/operateur/photos/...`), et inversement.
- `POST /session` reprend exactement la logique de `POST /connexion` : vérification scrypt, compte actif,
  **limitation à 5 échecs par IP sur 10 minutes** (429 ensuite), journal `connexion` (suffixe « (console) »),
  effacement des échecs après une réussite. La session est vidée puis recréée à la connexion
  (pas de fixation de session) : **le jeton CSRF change**, il faut prendre celui de la réponse.
- Identifiant inconnu : un scrypt est calculé sur un hachage factice, pour que le temps de réponse ne révèle
  pas si le compte existe (même réponse 401, même durée).
- **Le compte est relu en base à chaque requête** (API et pages Jinja) : un compte désactivé (`actif = false`)
  perd l'accès à la requête suivante (401, session vidée ; redirection vers `/connexion` côté Jinja) ; un
  changement de rôle s'applique sans reconnexion (`GET /session` renvoie le rôle courant).

### CSRF : jeton synchronisé dans l'en-tête `X-CSRF-Token`

1. Au chargement, la SPA appelle `GET /api/v1/op/session` (accessible sans être connecté) et garde `csrf` en mémoire.
2. Toute requête qui modifie l'état (`POST`, `DELETE`, y compris la connexion et la déconnexion) envoie
   l'en-tête `X-CSRF-Token: <csrf>`.
3. Après `POST /session`, remplacer le jeton par celui de la réponse.

**Pourquoi ce choix.** Le jeton est stocké **côté serveur dans la session** (c'est le même que celui des formulaires
Jinja) et comparé en temps constant. Un autre site ne peut ni le lire (politique de même origine) ni poser un
en-tête personnalisé sans pré-vol CORS (refusé : aucune politique CORS n'est ouverte). On n'a pas retenu le
« double cookie » (jeton dans un cookie lisible par JS) : il est plus faible face à un sous-domaine capable
d'écrire des cookies, et il aurait fallu un second cookie non httpOnly. `SameSite=Lax` reste une défense
supplémentaire, pas la seule. La connexion elle-même exige le jeton (protection contre la « CSRF de connexion »).

### Codes d'erreur

Toutes les erreurs sont en JSON : `{"detail": "message lisible en français"}` (422 : format FastAPI standard,
`detail` est alors une liste).

| Code | Quand |
|---|---|
| 401 | Pas de session opérateur (ou identifiants incorrects sur `POST /session`). La SPA renvoie vers l'écran de connexion. |
| 403 | Jeton CSRF absent ou invalide. La session est vérifiée **avant** le CSRF : sans session, c'est 401. Aussi : annulation d'une décision prise par un **autre** opérateur. |
| 404 | Objet inconnu (alerte, observation, zone…). |
| 409 | Élément **déjà traité** : alerte déjà validée, rejetée ou annulée ; observation, signalement ou relevé qui n'est plus « à vérifier » (autre opérateur, recoupement automatique, IA). La décision n'est **pas** réécrite : recharger la liste. Annulation impossible : rien à annuler, décision automatique, délai de 120 s dépassé, état antérieur inconnu, ou décision déjà prise en compte par un score (§ 3 bis). |
| 422 | Corps invalide (décision inconnue, champ manquant). |
| 429 | Trop d'échecs de connexion depuis cette IP (10 min). |

---

## 2. Tableau des endpoints

Préfixe commun : `/api/v1/op`. Rôle : **op** = tout opérateur connecté (`operateur` ou `admin`) ;
**op + CSRF** = opérateur connecté et en-tête `X-CSRF-Token`. Aucun endpoint de cette version n'est réservé aux admins.

| Méthode | Chemin | Rôle | Écran consommateur | Réponse (résumé) |
|---|---|---|---|---|
| GET | `/session` | public | Connexion, démarrage SPA | `EtatSession` : `connecte`, `operateur` {identifiant, nom, role} ou null, `csrf` |
| POST | `/session` | CSRF | Connexion | corps `{identifiant, mot_de_passe}` → `EtatSession` (nouveau `csrf`) ; 401, 429 |
| DELETE | `/session` | CSRF | Toutes (menu) | 204 |
| GET | `/tableau-de-bord` | op | Centre de commandement | `TableauDeBord` : `zones[]`, `repartition`, `compteurs`, `alertes_en_attente[]`, `a_curer[]`, `derniere_collecte`, `crues_prevues`, `points_suivis`, `capteurs` (résumé), `rivieres[]`, `planificateur_minutes`, `planificateur_actif` |
| GET | `/compteurs` | op | Navigation (pastilles) | `{alertes, signalements, aide}` — léger, à interroger souvent |
| GET | `/zones` | op | Commandement, filtres | `Zone[]` |
| GET | `/zones/{zone_id}/scores` | op | Détail d'une zone / courbes | `ScoresZone` : 60 derniers `historique[]` (avec `entrees`), `pluie` {source: [{jour, mm}]} sur 45 j, `riviere`, `debits[]` |
| GET | `/rivieres` | op | Commandement, Cartographie | `Riviere[]` (seuils, `pic_prevu` 7 j, `jour_pic`, `en_crue`, `niveau`) |
| GET | `/capteurs` | op | Commandement, Cartographie | `Capteur[]` (dernière mesure, `niveau`, `muet`) — jamais la clé d'API |
| GET | `/alertes` | op | Centre d'alertes | `CentreAlertes` : `en_attente[]` (rouges à valider), `historique[]` (100 dernières), `latence`, `escalade_minutes` ; chaque `en_attente[]` porte `escalade_prevue_le` et `entrees` typé (`Entrees`) |
| GET | `/alertes/{id}` | op | Centre d'alertes (détail) | `DetailAlerte` : `alerte`, `envois[]` (un par abonné et canal), `entrees` (explication du score, **aussi pour une alerte traitée**) |
| POST | `/alertes/{id}/decision` | op + CSRF | Centre d'alertes | corps `{decision: "valider" \| "rejeter"}` → `ResultatAlerte` : `alerte`, `diffusion` (bilan, si validée) ; 404, 409 |
| GET | `/carte` | op | Cartographie du risque | `Carte` : `zones[]`, `contours[]` (GeoJSON), `points[]`, `capteurs[]` actifs, `rivieres[]`, `lieux[]` actifs, `signalements[]` non expirés (à valider + validés), `demandes_aide[]` ouvertes géolocalisées, `historique` {zone_id: inondations documentées} |
| GET | `/points` | op | Cartographie, gestion des points | `PointControle[]` (statut courant, photo) |
| GET | `/lieux` | op | Cartographie, lieux sûrs | `LieuSur[]` (actifs et inactifs) |
| GET | `/verifications` | op | Vérification photos & IA | `FileVerification` : `observations[]` (avec `ia`, `lat`, `lon`, `description` du point), `signalements[]`, `releves[]`, `decisions_recentes[]` (observations + signalements + relevés, champ `type`), `relais[]` |
| GET | `/ia/etat` | op | Vérification photos & IA | `{mobilenet, vision, modele_vision}` — **jusqu'à ~4 s** si Ollama ne répond pas : appel séparé, non bloquant |
| POST | `/observations/{id}/decision` | op + CSRF | Vérification photos & IA | corps `{decision: "valide" \| "rejete", classe?: "propre" \| "partiel" \| "bouche"}` → `{id, statut}` ; 404, **409 si déjà traitée** |
| POST | `/signalements/{id}/decision` | op + CSRF | Vérification photos & IA | corps `{decision: "valide" \| "rejete" \| "resolu"}` → `{id, statut}` ; 404, **409** (`valide`/`rejete` : depuis « à vérifier » seulement ; `resolu` : depuis « à vérifier » ou « validé ») |
| POST | `/releves/{id}/decision` | op + CSRF | Vérification photos & IA | corps `{decision: "valide" \| "rejete"}` → `{id, statut}` ; 404, **409 si déjà traité** |
| POST | `/observations/{id}/annulation` | op + CSRF | Vérification (« Annuler », DEC-26) | sans corps → `ResultatAnnulation` `{type, id, statut, decision_annulee}` (`statut` : état restauré, `a_valider`, ou `valide` pour un signalement « résolu » après validation) ; 403, 404, 409 |
| POST | `/signalements/{id}/annulation` | op + CSRF | Vérification (« Annuler », DEC-26) | idem |
| POST | `/releves/{id}/annulation` | op + CSRF | Vérification (« Annuler », DEC-26) | idem |
| GET | `/aide` | op | Rapports & terrain | `DemandeAide[]` (ouvertes d'abord, 100 au plus) |
| POST | `/aide/{id}/statut` | op + CSRF | Rapports & terrain | corps `{statut: "recue" \| "transmise" \| "traitee" \| "close", note?}` → `{id, statut}` |
| GET | `/journal?type=` | op | Journal | `{types[], lignes[]}` (300 dernières) |
| GET | `/abonnes` | op | Abonnés | `[{zone_id, zone, canal, actifs, desabonnes, canal_telegram_zone}]` — aucun contact |

Hors préfixe, déjà existants et utilisables par la SPA avec la même session :

| Méthode | Chemin | Usage |
|---|---|---|
| GET | `/operateur/photos/{point}/{fichier}.jpg` | Photo d'un point (champ `photo` des points et observations) |
| GET | `/operateur/photos-signalements/{fichier}.jpg` | Photo d'un signalement libre (champ `photo`) |
| GET | `/operateur/points/{point}/qr.png` | QR code d'un point |
| GET | `/api/zones`, `/api/rivieres`, `/api/points`, `/api/carte` | API publiques (sans session) |

### Valeurs à connaître

- `niveau` : `vert` \| `orange` \| `rouge` (ou `null` si aucune donnée). Dans `Zone`, `niveau` = niveau **annoncé**
  (dernier diffusé), à défaut le dernier niveau **calculé** ; les deux sont fournis à part.
- `pluie_24h_mm` d'une zone ou d'un score est **la valeur retenue par le score**, dont l'unité dépend de la source :
  lire `unite` (`mm` pluie, `m³/s` débit GloFAS, `cm` hauteur d'un capteur `CAP-...`).
- Statuts d'alerte : `en_attente` → `escaladee` (après `ESCALADE_MINUTES`) → `envoyee` \| `rejetee` \| `annulee`
  (le niveau est redescendu avant validation).
- Une alerte rouge n'est **jamais** diffusée sans `POST /alertes/{id}/decision` `valider` (DEC-10) ;
  `validee_par` porte l'identifiant de l'opérateur. Orange et retour au vert partent automatiquement.
- Rivière : `niveau` = pic prévu sur 7 jours comparé aux seuils (`rouge` ≥ crue de 5 ans, `orange` ≥ crue
  annuelle, sinon `vert`) ; `inconnu` sans prévision ou sans seuil orange calibré. `jour_pic` : jour de ce pic.
- Envois (`Envoi.statut`) : exactement `ok`, `echec`, `bloque_doublon`, `bloque_plafond` (contrainte CHECK de la
  table `envoi`). Base de démonstration au 26/10/2026 : 4 envois, tous `echec` (canal `sms`). Le canal vaut
  `telegram`, `sms`, `whatsapp`, `voix`, `console` ou `telegram_canal` (canal public de la zone, `abonne_id` null).
- **Pas de durée par envoi** (`duree_ms` non exposé) : la table `envoi` n'a qu'une colonne `le`, remplie par
  `now()`, c'est-à-dire l'heure de **début de la transaction** de diffusion ; elle est identique pour tous les
  envois d'une alerte. Une durée calculée serait fausse. Seule la `latence_ms` de l'alerte (du calcul du score au
  dernier envoi) est mesurée. Pour l'avoir par envoi, il faudrait horodater chaque envoi avec `clock_timestamp()`
  avant et après l'appel au fournisseur (modification de schéma, hors périmètre de cette version).
- Dates : ISO 8601 en UTC (`2026-10-25T14:39:44.598130Z`) ; jours : `AAAA-MM-JJ`. Coordonnées : WGS 84, degrés.

---

## 3. Exemples JSON réels

Relevés sur la base de test (`aquasentinelle_test`) le 25 octobre 2026. Listes tronquées à deux éléments ;
l'adresse publique des textes d'alerte est remplacée par `https://exemple.ci`.

### Démarrage puis connexion

```http
GET /api/v1/op/session
```
```json
{ "connecte": false, "operateur": null, "csrf": "Ba0ZVZShBp_ZAdDavJcaqIIwn32dm2UjV3aWXFhoiPY" }
```

```http
POST /api/v1/op/session
X-CSRF-Token: Ba0ZVZShBp_ZAdDavJcaqIIwn32dm2UjV3aWXFhoiPY
Content-Type: application/json

{ "identifiant": "api-test", "mot_de_passe": "••••••••" }
```
```json
{
  "connecte": true,
  "operateur": { "identifiant": "api-test", "nom": "Opérateur de test", "role": "operateur" },
  "csrf": "hlCUZumsHevYkYh6uMrF8oxncCAFnPV7tFX_GsR8d50"
}
```
Échec : `401 {"detail": "Identifiant ou mot de passe incorrect."}` ; sans session sur un autre endpoint :
`401 {"detail": "Session opérateur requise."}`.

### Centre de commandement — `GET /tableau-de-bord`

```json
{
  "zones": [
    { "id": "anyama", "nom": "Anyama", "region": "District d'Abidjan", "type": "urbaine",
      "lat": 5.495, "lon": -4.0517, "niveau": "rouge", "niveau_annonce": null, "niveau_calcule": "rouge",
      "pluie_24h_mm": 70.0, "source": "CAP-TEST-01", "unite": "cm", "calcule_le": "2026-10-25T14:39:04.481105Z" },
    { "id": "tiassale", "nom": "Tiassalé", "region": "Agnéby-Tiassa", "type": "fluviale",
      "lat": 5.898, "lon": -4.823, "niveau": "orange", "niveau_annonce": "orange", "niveau_calcule": "orange",
      "pluie_24h_mm": 450.0, "source": "glofas", "unite": "m³/s", "calcule_le": "2026-10-25T14:39:04.280217Z" }
  ],
  "repartition": { "rouge": 1, "orange": 2, "vert": 1 },
  "compteurs": { "alertes": 1, "signalements": 10, "aide": 34 },
  "alertes_en_attente": [
    { "id": 69, "zone_id": "abobo", "zone": "Abobo", "niveau": "rouge", "statut": "en_attente",
      "texte": "ALERTE ROUGE - Abobo. Risque d'inondation et de glissement de terrain. Quittez les bas-fonds et les pentes instables et rejoignez un point sûr. Appelez les secours en cas de danger. Consignes : https://exemple.ci/prevention",
      "cree_le": "2026-10-25T14:39:44.598130Z", "escaladee_le": null, "pluie_24h_mm": 150.0,
      "entrees": { "crue": null, "facteurs": ["pluie 24 h : 150 mm"], "lecture_retenue": "observee",
        "pluie_prevue_mm": 5.0, "pluie_observee_mm": 150.0, "source_observee": "simulation",
        "seuils_observes": { "rouge": 100, "orange": 70 }, "seuils_prevision": { "rouge": 80, "orange": 30 },
        "seuils_transposes": false, "points_a_statut_frais": 1, "part_caniveaux_bouches": 0.0 } }
  ],
  "a_curer": [],
  "derniere_collecte": null,
  "crues_prevues": 1,
  "points_suivis": { "a_jour": 1, "total": 7 },
  "capteurs": { "total": 1, "actifs": 0, "muets": 0, "en_alerte": 0 },
  "rivieres": [
    { "zone_id": "tiassale", "nom": "Bandama", "ville": "Tiassalé", "lat": 5.875, "lon": -4.875,
      "seuil_orange": 333.0, "seuil_rouge": 595.0, "pic_prevu": 450.0, "jour_pic": "2026-10-29",
      "en_crue": true, "niveau": "orange" },
    { "zone_id": "aboisso", "nom": "Bia", "ville": "Aboisso", "lat": 5.325, "lon": -3.275,
      "seuil_orange": null, "seuil_rouge": null, "pic_prevu": null, "jour_pic": null,
      "en_crue": false, "niveau": "inconnu" }
  ],
  "planificateur_minutes": 60,
  "planificateur_actif": true
}
```
`a_curer[]` (quand non vide) : `{zone_id, nom, prevu_mm, points: ["ANY-001"], depuis}` — forte pluie prévue
et caniveaux bouchés : curage prioritaire.

**Fraîcheur** : `planificateur_minutes` est la période du cycle collecte → score → alertes
(`PLANIFICATEUR_MINUTES`). Une zone dont `calcule_le` date de plus de `planificateur_minutes` (plus une marge)
n'a pas été recalculée au dernier cycle. Si `planificateur_actif` est `false`, aucun cycle automatique ne tourne
(seulement le cycle manuel) : ne pas afficher de « retard ».

### Centre d'alertes — `GET /alertes`

```json
{
  "en_attente": [ { "id": 69, "zone_id": "abobo", "zone": "Abobo", "niveau": "rouge", "statut": "en_attente", "...": "comme ci-dessus" } ],
  "historique": [
    { "id": 68, "zone_id": "tiassale", "zone": "Tiassalé", "niveau": "orange", "statut": "envoyee",
      "texte": "ALERTE ORANGE - Tiassalé. Montee des eaux du fleuve attendue dans les prochains jours. …",
      "cree_le": "2026-10-25T14:39:04.257033Z", "validee_par": null, "validee_le": null, "escaladee_le": null,
      "envoyee_le": "2026-10-25T14:39:04.295088Z", "nb_destinataires": 0, "latence_ms": 15, "echecs": 0, "bloques": 0 },
    { "id": 67, "zone_id": "abobo", "zone": "Abobo", "niveau": "rouge", "statut": "annulee", "texte": "…",
      "cree_le": "2026-10-25T14:39:04.053852Z", "validee_par": null, "validee_le": null, "escaladee_le": null,
      "envoyee_le": null, "nb_destinataires": null, "latence_ms": null, "echecs": 0, "bloques": 0 }
  ],
  "latence": { "moyenne_ms": 9.0, "max_ms": 26, "n": 29 },
  "escalade_minutes": 15
}
```
`latence` ne compte que les alertes automatiques (sans validation humaine). `escalade_minutes`
(`ESCALADE_MINUTES`) est exposé ici plutôt que dans `GET /session` : c'est un paramètre du centre d'alertes, lu
avec la liste. Chaque alerte `en_attente` porte en plus `escalade_prevue_le` (= `cree_le` + `escalade_minutes`,
`null` une fois `escaladee`) : le compte à rebours n'a rien à recalculer. L'escalade réelle a lieu au passage
suivant du planificateur, donc jusqu'à `planificateur_minutes` plus tard.

### Validation d'une alerte rouge — `POST /alertes/69/decision`

```http
POST /api/v1/op/alertes/69/decision
X-CSRF-Token: hlCUZumsHevYkYh6uMrF8oxncCAFnPV7tFX_GsR8d50
Content-Type: application/json

{ "decision": "valider" }
```
```json
{
  "alerte": { "id": 69, "zone_id": "abobo", "zone": "Abobo", "niveau": "rouge", "statut": "envoyee",
    "texte": "ALERTE ROUGE - Abobo. …", "cree_le": "2026-10-25T14:39:44.598130Z",
    "validee_par": "api-test", "validee_le": "2026-10-25T14:39:44.723176Z", "escaladee_le": null,
    "envoyee_le": "2026-10-25T14:39:44.732313Z", "nb_destinataires": 0, "latence_ms": 105, "echecs": 0, "bloques": 0 },
  "diffusion": { "ok": 0, "echec": 0, "bloque_doublon": 0, "bloque_plafond": 0 }
}
```
Second appel : `409 {"detail": "alerte 69 déjà traitée (envoyee)"}`. Un rejet renvoie `statut: "rejetee"` et
`diffusion: null`. La validation diffuse **dans la requête** (SMS, Telegram) : prévoir un indicateur de chargement.

Deux transactions (`alertes.valider_et_diffuser`) : (1) l'alerte passe à `envoyee` sous verrou de ligne et c'est
**validé en base avant tout envoi** ; (2) diffusion et journal des envois. Deux validations simultanées : une seule
diffuse, l'autre reçoit 409. Si la diffusion échoue en cours de route (base coupée, erreur imprévue), l'alerte reste
`envoyee` avec `envoyee_le` vide, une ligne `erreur` « diffusion interrompue » est journalisée et la requête
répond 500 : une nouvelle validation est refusée (409), donc **aucun renvoi automatique** ni double SMS ; un
renvoi éventuel est une décision manuelle (hors API v1). DEC-10 (seul un humain valide une rouge) et
l'anti-doublon (table `envoi`) sont inchangés. Les erreurs des canaux sont stockées dans `envoi.detail` sous la
forme « TypeException: message » **nettoyé** : jeton Telegram (`bot<jeton>` → `bot***`), clés et identifiants
des passerelles SMS, secrets configurés ; même nettoyage pour le journal (`journal.message`) et la journalisation
Python (filtre posé sur les gestionnaires racine et uvicorn).

### Cartographie du risque — `GET /carte` (extraits)

```json
{
  "zones": [ { "id": "abobo", "nom": "Abobo", "lat": 5.4167, "lon": -4.0167, "niveau": "rouge", "unite": "mm", "...": "…" } ],
  "contours": [],
  "points": [
    { "point_id": "ABO-001", "zone_id": "abobo", "lat": 5.419, "lon": -4.02, "description": "Démo : caniveau, gare",
      "classe": "partiel", "recu_le": "2026-10-25T14:39:01.681234Z", "perime": false, "demo": true,
      "photo": "/operateur/photos/ABO-001/d9171a82ea714afeacde4040f43b5aa9.jpg" },
    { "point_id": "ANY-001", "zone_id": "anyama", "lat": 5.493, "lon": -4.054, "description": "Démo : fossé, derrière les rails",
      "classe": null, "recu_le": null, "perime": true, "demo": true, "photo": null }
  ],
  "capteurs": [],
  "rivieres": [ { "zone_id": "tiassale", "nom": "Bandama", "pic_prevu": 450.0, "en_crue": true, "...": "…" } ],
  "lieux": [
    { "id": 4, "nom": "Démo : lycée, site de regroupement", "type": "ecole", "zone_id": "abobo", "zone": "Abobo",
      "lat": 5.425, "lon": -4.015, "capacite": 600, "description": null, "actif": true, "demo": true }
  ],
  "signalements": [
    { "id": 45, "type": "route_inondee", "libelle": "Route inondée", "description": "boulevard coupé",
      "lat": 5.34, "lon": -4.03, "statut": "valide", "zone": "Attécoubé",
      "recu_le": "2026-10-25T14:39:04.307684Z", "expire_le": "2026-10-27T14:39:04.307684Z", "photo": null }
  ],
  "demandes_aide": [
    { "id": 33, "situation": "bloque", "libelle": "Personnes bloquées par l'eau", "statut": "transmise",
      "nb_personnes": 3, "description": "toit", "lieu_texte": "", "lat": 5.3365, "lon": -4.039, "precision_m": 20.0,
      "zone": "Attécoubé", "recu_le": "2026-10-25T14:39:04.408602Z", "maj_le": "2026-10-25T14:39:04.408602Z", "traite_par": "op-test", "note": "Pompiers prévenus" }
  ]
}
```
`contours` est vide tant que `zone.contour` n'est pas renseigné en base : dessiner alors un cercle autour de
`lat/lon`. Format d'un contour : `{zone_id, geojson}` où `geojson` est un `MultiPolygon` GeoJSON.

### Vérification photos & IA — `GET /verifications` (extraits)

```json
{
  "observations": [
    { "id": 53, "point_id": "YOP-002", "zone_id": "yopougon", "lat": 5.329, "lon": -4.081,
      "description": "Démo : sortie de buse", "demo": true, "recu_le": "2026-10-05T23:23:47.503449Z",
      "photo": "/operateur/photos/YOP-002/b35e9bdac1bb4525b6ed8bc7dd853ae1.jpg",
      "avis_relais": "propre", "eau_stagnante": false, "dechets_visibles": false, "classe": "propre",
      "motif": "désaccord net entre le relais (propre) et l'IA (bouche) : vérification requise",
      "pseudo": "ia-test", "fiabilite": 0.5,
      "ia": { "classe": "bouche", "confiance": 0.65, "modele": "faux-modele", "obstruction_pct": 80,
              "justification": "grille couverte de déchets", "est_caniveau": true, "personne_visible": false,
              "analyse_le": "2026-10-05T23:23:47.525275Z" } }
  ],
  "signalements": [
    { "id": 46, "type": "route_inondee", "libelle": "Route inondée", "description": "", "lat": 5.36, "lon": -4.03,
      "precision_m": 12.0, "zone": "Abidjan (centre)", "recu_le": "2026-10-25T14:39:04.307684Z",
      "expire_le": "2026-10-27T14:39:04.307684Z", "photo": null,
      "motif": "signalement isolé : vérification d'un opérateur ou d'un 2e témoin requise", "pseudo": "sig-2", "fiabilite": 0.5 }
  ],
  "releves": [],
  "decisions_recentes": [
    { "type": "observation", "id": 76, "point_id": "ATT-002", "zone_id": "attecoube", "libelle": "Point ATT-002",
      "classe": "bouche", "statut": "rejete", "motif": "décision de api-test", "valide_par": "api-test",
      "recu_le": "2026-10-25T14:38:57.488481Z", "decide_le": "2026-10-25T14:38:57.601200Z",
      "annulable_jusqu_au": "2026-10-25T14:40:57.601200Z", "pseudo": "api-verif" }
  ],
  "relais": [ { "pseudo": "curage-test", "fiabilite": 0.9, "nb_observations": 34, "nb_confirmees": 0, "nb_rejetees": 0 } ]
}
```
`ia.classe` est `null` tant qu'aucun modèle n'a vu la photo (Ollama arrêté, pas de MobileNet) : afficher
« avis IA en attente ». L'IA ne valide jamais seule ; la décision reste celle de l'opérateur.

```http
POST /api/v1/op/observations/76/decision
X-CSRF-Token: …

{ "decision": "rejete" }
```
```json
{ "id": 76, "statut": "rejete" }
```

`GET /ia/etat` → `{ "mobilenet": false, "vision": false, "modele_vision": "gemma4:e4b" }`

### Scores d'une zone — `GET /zones/abobo/scores` (extrait)

```json
{
  "zone_id": "abobo",
  "historique": [
    { "id": 188, "niveau": "rouge", "pluie_24h_mm": 150.0, "source": "simulation", "unite": "mm",
      "calcule_le": "2026-10-25T14:39:44.627511Z", "version_regles": "r1", "entrees": { "facteurs": ["pluie 24 h : 150 mm"], "...": "…" } }
  ],
  "pluie": { "prevision_max": [ { "jour": "2026-10-07", "mm": 5.0 }, { "jour": "2026-10-11", "mm": 5.0 } ] },
  "riviere": null,
  "debits": []
}
```

---

### 3 bis. Compléments (phase 2 : retours des écrans)

#### Explication typée d'un score — `Entrees`

`AlerteEnAttente.entrees` et `DetailAlerte.entrees` (alerte **traitée** comprise) sont un modèle `Entrees` : mêmes
clés que le JSON stocké dans `score_risque.entrees` (rétrocompatible), plus `source`, `valeur_retenue`, `unite`
(colonnes du score) et deux sous-objets. Toutes les clés sont optionnelles (scores anciens).
`GET /alertes/101` (alerte de crue déjà envoyée), champ `entrees` :

```json
{ "lecture_retenue": "debit", "source": "glofas", "valeur_retenue": 450.0, "unite": "m³/s",
  "pluie_observee_mm": null, "source_observee": null, "pluie_prevue_mm": null,
  "part_caniveaux_bouches": null, "points_a_statut_frais": 0,
  "seuils_observes": { "orange": 45.0, "rouge": 64.0 }, "seuils_prevision": { "orange": 28.0, "rouge": 82.0 },
  "seuils_transposes": true,
  "facteurs": ["Bandama : 450 m³/s prévus le 29/10 (crue annuelle 333, crue de 5 ans 595)"],
  "crue": { "riviere": "Bandama", "debit_max_m3s": 450.0, "jour_pic": "2026-10-29", "seuil_orange": 333.0, "seuil_rouge": 595.0 },
  "capteur": null, "prevision": null }
```

- `lecture_retenue` : `observee` | `prevision` | `debit` | `capteur` (la lecture la plus grave l'emporte).
- **Capteur** (`lecture_retenue = "capteur"`) : `capteur` = `{id, nom, niveau_cm, seuil_orange_cm, seuil_rouge_cm}`.
  L'identifiant vient de `score_risque.source` et la hauteur de `pluie_24h_mm`. **Les seuils sont ceux d'aujourd'hui**
  (table `capteur`) : ceux du moment du calcul ne sont stockés que dans le texte de `facteurs`
  (« capteur CAP-X : 90 cm (orange 40, rouge 80) »). `nom` est `null` si le capteur a été supprimé.
- **Prévision** : `prevision` = `{pluie_prevue_mm, source: "prevision_max", seuils}` dès qu'une pluie prévue est
  connue. **Non stockés, donc non fournis** : le modèle météo qui a donné ce maximum (on garde le maximum de
  5 modèles) et le jour prévu (aujourd'hui ou demain).
- **Crue** : `crue` comme avant (`jour_pic` du pic GloFAS).

#### Rivières, carte, abonnés

- `Riviere.niveau` (`vert` | `orange` | `rouge` | `inconnu`) et `Riviere.jour_pic` : voir § 2 « Valeurs à connaître ».
- `Carte.historique` : même requête que `GET /api/carte` (public), `app/services/historique.par_zone()`
  (`data/events.csv` et `data/events_national.csv`), indexée par identifiant de zone ; seules les zones qui ont
  un historique y figurent.
  ```json
  "historique": { "abidjan-centre": { "nombre": 9, "derniere": "2025-06-14",
      "liste": [ { "date": "2021-10-22", "note": "6 morts (Attécoubé-Mossikro, Yopougon) -confirmée" } ] } }
  ```
- `GET /abonnes` :
  ```json
  [ { "zone_id": "abobo", "zone": "Abobo", "canal": "console", "actifs": 1, "desabonnes": 0, "canal_telegram_zone": false } ]
  ```
  `canal_telegram_zone` : `zone.telegram_chat` renseigné ; chaque alerte de la zone y est alors aussi publiée
  (envoi `telegram_canal`). Seules les zones qui ont au moins un abonné apparaissent.

#### Vérification : décisions récentes et annulation (DEC-26)

`decisions_recentes[]` mêle les 30 dernières décisions sur les observations, les signalements et les relevés,
triées par `decide_le` (à défaut `recu_le`) :

```json
{ "type": "signalement", "id": 64, "point_id": null, "zone_id": "attecoube", "libelle": "Route inondée",
  "classe": null, "statut": "valide", "motif": "décision de api-test", "valide_par": "api-test",
  "recu_le": "2026-10-26T07:04:46.771944Z", "decide_le": "2026-10-26T07:04:50.102030Z",
  "annulable_jusqu_au": "2026-10-26T07:06:50.102030Z", "pseudo": "sig-2" }
```

- `type` : `observation` | `signalement` | `releve` ; `point_id` et `classe` : observations seulement ;
  `libelle` : « Point ATT-002 », libellé du type de signalement, ou « Relevé 90 mm du 26/10/2026 ».
- `decide_le` : colonne de la décision (`observation.valide_le`, `signalement.decide_le`,
  `releve_pluviometre.decide_le`). `null` pour une décision automatique prise à la réception, ou pour une
  décision antérieure à l'ajout de ces colonnes.
- `annulable_jusqu_au` : `decide_le + 120 s` si la décision est celle de l'opérateur connecté, sinon `null`.
  Indicatif : le serveur tranche (horloge de la base, conséquences).

```http
POST /api/v1/op/signalements/64/annulation
X-CSRF-Token: …
```
```json
{ "type": "signalement", "id": 64, "statut": "a_valider", "decision_annulee": "valide" }
```
Signalement « résolu » après validation : `{"type": "signalement", "id": 64, "statut": "valide", "decision_annulee": "resolu"}`.

Règles (constante `ANNULATION_SECONDES = 120`, `app/services/annulation.py`) :

| Cas | Réponse |
|---|---|
| Élément inconnu | 404 |
| Déjà « à vérifier » (rien à annuler, ou déjà annulé) | 409 |
| Décision automatique (recoupement, relais fiable) | 409 |
| Décision d'un autre opérateur | 403 |
| Plus de 120 s après la décision, ou moment de décision / état antérieur inconnu (décision antérieure aux colonnes de traçabilité ; annulation déjà annulée) | 409 |
| Observation ou relevé **validé** dont la zone a été recalculée depuis (le score, donc peut-être une alerte, en a tenu compte) | 409 |
| Sinon | 200 : **état d'avant la décision restauré exactement** (voir ci-dessous) |

État restauré (colonnes de traçabilité remplies par chaque décision, `db/schema.sql`) :
- observation : `a_valider`, `valide_par` et `valide_le` effacés, **classe déclarée** (`classe_avant_decision` :
  une requalification est annulée) et **motif d'origine** (`motif_avant_decision`, qui expliquait la mise en
  vérification) ;
- relevé : `a_valider`, `valide_par` et `decide_le` effacés, motif d'origine ;
- signalement : statut, auteur, motif et moment d'avant la décision (`statut_avant_decision`,
  `valide_par_avant_decision`, `motif_avant_decision`, `decide_le_avant_decision`). Une décision « résolu » prise
  sur un signalement **validé** revient donc à « validé » (la validation et son +1 de fiabilité restent) ; prise
  sur un signalement « à vérifier », elle y revient. Un seul niveau d'annulation : l'état d'avant la validation
  n'est plus connu ensuite (409).
- Décision prise avant l'ajout de ces colonnes (base existante migrée) : observation dans les 120 s, classe
  laissée telle quelle et motif « décision … annulée » ; signalement et relevé : non annulables (409).

Analyse de réversibilité (ce que défait l'annulation) :
- **Compteurs du relais** (`nb_confirmees` / `nb_rejetees`) décrémentés et `fiabilite` recalculée : réversible.
- **Observation validée** : entre dans `statut_point`, donc dans `part_caniveaux_bouches` du score et la liste
  de curage. Tant qu'aucun score n'a été calculé pour la zone, rien n'en a découlé : réversible. Après, refus.
  Une observation **rejetée** n'a aucun effet sur les scores : toujours réversible dans le délai.
  La classe déclarée et le motif d'origine sont restaurés (requalification annulée).
- **Relevé validé** : alimente `mesure_pluie` (source `pluviometre`), donc le score. L'annulation recalcule la
  pluie « pluviometre » du jour ; refus si un score de la zone a été calculé depuis.
- **Signalement** : ne nourrit ni score ni alerte, seulement la carte publique (affichage) : réversible
  (`valide`, `rejete` ou `resolu`).
- Journal : une ligne `annulation : <type> <id> (décision « … ») par <opérateur>` (types `observation`,
  `signalement`, `pluviometre`).
- Compteurs : une décision ne part que d'un état accepté (UPDATE conditionnel `WHERE statut = 'a_valider'`,
  ou `'valide'` pour « résolu ») ; une redécision est refusée (409), donc les compteurs du relais ne sont modifiés
  qu'une fois par décision, et l'annulation retire exactement ce que la décision avait ajouté.

**Concurrence.**
- Deux opérateurs décident le même élément en même temps : le second attend le verrou de ligne puis ne trouve
  plus l'élément « à vérifier » → 409 ; compteurs de fiabilité incrémentés une seule fois.
- Calcul de score et annulation : `cycle.traiter_zone` et l'annulation d'une observation ou d'un relevé prennent le
  même verrou transactionnel de zone (`pg_advisory_xact_lock(hashtext('zone:' || zone_id))`, `services/decision.py`)
  avant de lire. Un score ne peut donc pas être calculé entre le contrôle « aucun score depuis la décision » et la
  remise à l'état antérieur : soit l'annulation passe d'abord et le score ne voit pas la validation, soit le score
  passe d'abord et l'annulation est refusée (409). Le score est horodaté par `clock_timestamp()` après ses lectures
  et la décision par `now()` (début de sa transaction) : un score qui a pu voir la décision est toujours postérieur.
- Pages Jinja : mêmes services ; un élément déjà traité répond 409 avec le message, jamais 500.

## 4. Intégration côté front

- **Build servi par FastAPI** : `frontend/dist` est servi sur `/console` ; toute route `/console/...` qui n'est pas
  un fichier renvoie `index.html` (routage côté navigateur). Un fichier `assets/...` manquant renvoie 404
  (jamais du HTML à la place d'un script). `index.html` : `Cache-Control: no-cache` ; `assets/` : cache d'un an
  (noms à empreinte). Sans build, `/console` répond 404 et le reste de l'application tourne normalement ; un
  nouveau `npm run build` est pris en compte sans redémarrer.
- **Vite** : régler `base: '/console/'` dans `vite.config.ts` et le `basename` du routeur sur `/console`.
- **Développement** (`npm run dev`, port 5173) : passer par le proxy de Vite pour rester en même origine
  (cookie et CSRF fonctionnent sans CORS) :
  ```ts
  server: { proxy: { '/api': 'http://localhost:8000', '/operateur': 'http://localhost:8000' } }
  ```
  En local, garder `BASE_URL=http://localhost:8000` : avec une adresse `https`, le cookie est marqué `Secure`.
- **Client HTTP** : `credentials: 'same-origin'` (défaut de `fetch`), en-tête `X-CSRF-Token` sur toute méthode
  autre que GET ; sur 401, vider le cache (TanStack Query) et aller à l'écran de connexion ; sur 403, rappeler
  `GET /session` pour reprendre un jeton puis réessayer une fois.
- **Rafraîchissement conseillé** : `/compteurs` toutes les 15 à 30 s ; `/tableau-de-bord` et `/alertes` toutes les
  60 s (le cycle de calcul tourne toutes les `planificateur_minutes`, fourni par `/tableau-de-bord`) ; `/ia/etat` à l'ouverture de l'écran seulement.
- **Types TypeScript** : générables depuis `/openapi.json` (par exemple `npx openapi-typescript
  http://localhost:8000/openapi.json -o src/api/schema.d.ts`).

## 5. Écarts avec les maquettes Stitch et points ouverts

- Les maquettes montrent des données que le système ne produit pas : radar SODEXAM, intensité en mm/h, marée,
  saturation des sols, « taux de concordance IA ce mois », équipes CODIS assignées, numéros d'incident
  `#ALT-2026-...`. L'API n'expose que ce qui existe ; ces blocs sont à retirer ou à afficher « non disponible ».
- Non couverts par l'API v1 (restent sur les pages Jinja) : simulation de pluie et cycle manuel
  (`/operateur/simulation`), création de points et planche QR, étiquetage à deux et accord inter-annotateurs,
  création de capteurs et de lieux, bascule actif/inactif, gestion des comptes (admin).
- La limitation des connexions est en mémoire, par processus (comme pour les pages Jinja) : elle se remet à zéro
  au redémarrage et n'est pas partagée entre plusieurs processus uvicorn (un seul processus en démonstration ;
  pour plusieurs processus, il faudrait un stockage partagé, table PostgreSQL ou Redis : non fait).
- **Derrière un proxy inverse (nginx, Caddy, Traefik)**, la limitation compte par adresse IP du **client** à
  condition qu'uvicorn fasse confiance à l'en-tête `X-Forwarded-For` **du proxy seulement** :
  ```
  uvicorn app.main:app --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips 127.0.0.1
  ```
  (`--forwarded-allow-ips` = adresse du proxy, jamais `*` si le port d'uvicorn est joignable directement : un
  client pourrait sinon forger `X-Forwarded-For` et contourner la limitation.) Le proxy doit **remplacer**
  l'en-tête, pas le compléter (nginx : `proxy_set_header X-Forwarded-For $remote_addr;` et
  `proxy_set_header X-Forwarded-Proto $scheme;`). Sans `--proxy-headers`, toutes les connexions semblent venir
  du proxy : 5 échecs de n'importe qui bloquent tout le monde pendant 10 minutes. Le journal `connexion`
  enregistre la même adresse.
