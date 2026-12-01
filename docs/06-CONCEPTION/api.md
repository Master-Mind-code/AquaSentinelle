# Interfaces exposées — vue d'ensemble et sécurité

Phase 6 — document 4 sur 4. Produit le 25 octobre 2026, **corrigé le même jour** après découverte de
la console React et du contrat `/api/v1/op`.

> **Document de référence pour l'API de la console opérateur :**
> [API_CONSOLE.md](API_CONSOLE.md), rédigé par l'équipe. Il fait foi sur l'authentification, le CSRF,
> les codes d'erreur et les exemples JSON. **Le présent document ne le remplace pas** : il donne la
> vue d'ensemble des cinq surfaces et le point de sécurité global.
>
> En cas de contradiction : le schéma OpenAPI (`/openapi.json`, `/api/docs`) fait foi, puis
> API_CONSOLE.md, puis ce document.

---

## 1. Les surfaces exposées

Le système présente **deux fronts distincts**, et c'est une décision assumée (DEC-18) :

| Surface | Technologie | Module | Routes | Authentification | Public |
|---|---|---|---|---|---|
| **Pages publiques** | Jinja, rendu serveur | `routes_public.py` | 12 | aucune | Habitants |
| **Parcours citoyen** | Jinja, rendu serveur | `routes_citoyen.py` | 10 | aucune | Habitants |
| **Console opérateur (SPA)** | **React + Vite + TypeScript** | `frontend/`, servi sous `/console/` | — | session + CSRF | Opérateurs |
| **API JSON de la console** | FastAPI, préfixe **`/api/v1/op`** | `routes_api_op.py` | 24 | session + CSRF | La SPA |
| **Console opérateur (Jinja)** | Jinja, rendu serveur | `routes_operateur.py`, `routes_terrain.py` | 36 | session + CSRF | Opérateurs |

**Pourquoi deux consoles.** La SPA React remplace progressivement les pages Jinja de l'espace
opérateur ; celles-ci restent en place tant que la nouvelle console n'est pas validée, afin de ne
jamais casser la démonstration (DEC-18). Les deux lisent les **mêmes requêtes**
(`app/services/console.py`), ce qui limite le risque de divergence.

**Les pages citoyennes restent délibérément en rendu serveur** : QR codes, téléphones modestes, bas
débit. C'est cohérent avec le persona du relais (P2) et l'exigence ENF-05.

⚠️ **Les noms de modules trompent** : `routes_terrain.py` contient des pages **opérateur** (aide,
lieux sûrs, capteurs), tandis que le parcours du **relais de terrain** (`/r/{point_id}`) et le
pluviomètre sont dans `routes_public.py`. Dette architecturale n° 1.

## 2. Points d'entrée sans authentification

| Méthode et chemin | Rôle | Remarque |
|---|---|---|
| `GET /` | Accueil : niveaux par commune | — |
| `GET /carte`, `GET /api/carte` | Carte publique | Signalements vérifiés, lieux sûrs |
| `GET /prevention`, `GET /guide` | Consignes d'action et guide | Cible des liens dans les alertes |
| `GET POST /abonnement` | Inscription et désinscription | Consentement horodaté obligatoire |
| `GET POST /signaler` | Signalement libre avec photo | **Limité en débit** ; vérifié par confirmation à moins de 300 m |
| `GET POST /aide` | Demande d'aide d'urgence | **Affiche le 180 en premier** ; limité en débit |
| `GET /aide/{jeton}` | Suivi d'une demande | **Jeton**, pas de compte |
| `GET POST /r/{point_id}` | **Parcours du relais** | Pré-lié au point par le QR, sans compte |
| `GET POST /pluviometre` | Relevé de pluviomètre | — |
| `GET /api/zones`, `/api/points`, `/api/rivieres` | Données publiques en JSON | — |
| `GET /sante` | Supervision | — |
| `POST /api/capteurs/{id}/mesures` | Mesure de niveau | **Clé par appareil**, comparaison à temps constant |
| `POST /api/sms/entrant` | SMS entrants | Mots-clés d'abonnement, `STOP`, relevé de pluie |

## 3. Sécurité : ce qui est en place

Vérifié dans `app/securite.py`, `app/web.py`, `app/routes_api_op.py`, `app/services/capteurs.py`.

| Mécanisme | Mise en œuvre | Appréciation |
|---|---|---|
| **Mots de passe** | `scrypt` (n = 2¹⁴, r = 8, p = 1), sel aléatoire de 16 octets | Choix moderne et correct |
| **Contacts personnels** | Chiffrement **Fernet**, clé dérivée de `SECRET_KEY` | Aucun numéro en clair en base |
| **Recherche sans déchiffrer** | Empreinte **HMAC-SHA256** | Retrouver un abonné sans exposer son numéro |
| **Session** | Cookie `aqua_session` signé, **httpOnly**, `SameSite=Lax`, `Secure` si `BASE_URL` en https, 8 h | Le JavaScript ne lit jamais le cookie |
| **Anti-fixation de session** | Session vidée puis recréée à la connexion ; le jeton CSRF change | Correct, et rarement pensé |
| **CSRF** | Jeton en session, en-tête `X-CSRF-Token` pour l'API, champ caché pour les formulaires ; comparaison à temps constant | Le « double cookie », plus faible, a été écarté sciemment |
| **Limitation des tentatives** | **5 échecs par IP sur 10 minutes**, puis 429 ; échecs effacés après une réussite | Protège de l'essai répété de mots de passe |
| **Limitation de débit publique** | `POST /signaler` et `POST /aide` limités par appareil | Limite la pollution des données |
| **Clés de capteurs** | 24 octets aléatoires, stockées hachées, `hmac.compare_digest` | Comparaison à temps constant |
| **Rôles** | `Depends(operateur)` et `Depends(admin)` | Deux niveaux |
| **Tests de sécurité** | `tests/test_api_op.py` : accès refusé sans session, CSRF refusé, 401 avant 403, limitation après échecs | **15 tests sur l'API de la console** |

**C'est un niveau de soin inhabituel pour un projet étudiant**, et il doit être dit en soutenance.
Le chiffrement des contacts, l'empreinte HMAC, la protection contre la fixation de session et la
comparaison à temps constant ne sont pas des réflexes courants.

## 4. Ce qui manque encore

| # | Point | Risque | Exigence |
|---|---|---|---|
| 1 | **Le téléversement de photos n'est pas testé** : type, taille, contenu réel du fichier | Dépôt d'un fichier malveillant ou saturation du disque | ENF-12 |
| 2 | **Les routes Jinja opérateur n'ont pas l'équivalent des tests d'autorisation de l'API.** `test_pages_jinja_operateur` vérifie le rendu une fois connecté, pas le refus sans session | Une page ajoutée sans `Depends(operateur)` ne serait détectée par personne | ENF-11 |
| 3 | **Deux consoles opérateur à maintenir** pendant la transition | Une règle d'autorisation corrigée d'un seul côté | DEC-18, transition |
| 4 | **`abonne.canal` autorise `whatsapp` et `voix`** sans implémentation | Abonné enregistré sur un canal qui n'envoie rien | — |
| 5 | **`SECRET_KEY` chiffre les contacts** : la perdre les rend illisibles, la divulguer les expose tous | Perte ou fuite de données personnelles | ENF-16 |
| 6 | **Aucune durée de conservation** des photos, positions et contacts | Obstacle direct à une reprise institutionnelle | ENF-09, R-P3 |

**Le point 2 est le plus rentable** : les tests d'autorisation existent déjà pour l'API JSON ; les
étendre aux 36 routes Jinja est un travail mécanique qui ferme durablement une classe entière
d'erreurs.

## 5. Pour un repreneur

- Point d'entrée : `/api/docs` (Swagger) et `/openapi.json` — le schéma généré fait foi.
- Le contrat détaillé de la console est dans [API_CONSOLE.md](API_CONSOLE.md).
- **`SECRET_KEY` et `ADMIN_MOT_DE_PASSE` sont dans `.env`** : à régénérer avant toute mise en
  service, et à ne jamais réutiliser d'un environnement à l'autre.
- Les photos sont **hors base**, sur le disque (`observation.photo_chemin`) : une sauvegarde doit
  couvrir la base **et** le disque.
- Le build de la console (`frontend/dist`) est servi sous `/console/` et lu à chaud : un
  `npm run build` suffit à le mettre à jour, sans redémarrer l'API.
