# Carte des pages de la plateforme

À quoi sert chaque page, pour qui, et laquelle montrer en soutenance. Établi le 1ᵉʳ décembre 2026
à partir des routes du dépôt, après l'intégration de la base d'événements (T13).

**Lancer la plateforme :**

```bash
docker compose up -d db                 # PostGIS sur le port 5434
python -m uvicorn app.main:app --reload # http://127.0.0.1:8000
```

**Trois publics, trois entrées :** l'habitant, le service technique d'une commune, l'opérateur.
Depuis le recadrage, c'est la deuxième qui porte le projet.

---

## 1. Prévention — le cœur du projet depuis le 10 novembre

Ces deux pages sont ce que le recadrage a produit. Ce sont elles qu'il faut montrer en premier.

| Page | Pour qui | À quoi elle sert |
|---|---|---|
| **`/risque`** — Carte des zones à risque | habitant, élu, service technique | Répond à « ma maison est-elle dans une zone basse ou sur une pente ? ». Communes colorées par part de bâtiments à risque jusqu'au zoom 13, carreaux de 100 m aux zooms 14-15, **chaque bâtiment à partir du zoom 16**. Toucher la carte ouvre la fiche « pourquoi ici » : cause du classement, pente, hauteur au-dessus du cours d'eau, bassin amont. Recherche de quartier sans accent, bouton « Ma position ». Porte l'avertissement « une susceptibilité n'est pas une prévision », les dates et les licences de chaque couche |
| **`/risque/tableau-de-bord`** — Tableau de bord prévention | services techniques, protection civile | Deux temps. **Les prochaines 48 heures** : pluie prévue par zone croisée avec les habitants exposés. **Avant la saison** : les 13 communes classées par note de priorité à coefficients affichés, les carreaux de 100 m où agir d'abord avec un quartier repère, les sites constatés, et la base d'événements datés. Exports CSV lisibles dans Excel en français |

## 2. Habitant — l'application d'origine, conservée

| Page | À quoi elle sert |
|---|---|
| `/` | Accueil : niveau d'alerte (vert, orange, rouge) de 18 villes, mis à jour toutes les heures |
| `/prevention` | Consignes avant, pendant et après une inondation |
| `/carte` | Carte des signalements et des lieux sûrs de repli |
| `/signaler` | Signaler un problème, géolocalisé, avec photo |
| `/aide` | Demande d'aide d'urgence. **Renvoie d'abord vers le 180**, volontairement : sans convention avec l'ONPC, personne ne surveille ces demandes en continu (R-E4). `/aide/{jeton}` suit une demande |
| `/abonnement` | Abonnement aux alertes par SMS ou Telegram, avec consentement et STOP |
| `/pluviometre` | Relevé d'un pluviomètre par un habitant |
| `/guide` | Guide d'utilisation en vidéo |
| `/r/{point_id}` | Page atteinte en scannant le QR code d'un point de contrôle peint sur un caniveau. **Second plan depuis DEC-28** |

## 3. Opérateur — derrière la connexion

`/connexion` puis `/operateur`. Toutes ces pages renvoient vers la connexion sans session valide.

| Page | À quoi elle sert |
|---|---|
| `/operateur` | Tableau de bord d'exploitation : état des zones, ce qui attend une décision |
| `/operateur/alertes` | File des alertes. **Une alerte rouge n'est envoyée qu'après validation humaine** (DEC-10) ; le vert et l'orange partent seuls |
| `/operateur/signalements` | Signalements des habitants à vérifier |
| `/operateur/aide` | Demandes d'aide reçues et leur suivi |
| `/operateur/points` · `/operateur/planche-qr` | Points de contrôle et planche de QR codes à imprimer |
| `/operateur/etiquetage` · `/etiquetage/accord` | Étiquetage des photos et **accord entre annotateurs (kappa de Cohen)** : la mesure qui dit si l'étiquetage est fiable |
| `/operateur/scores` | Scores de risque calculés, règle par règle |
| `/operateur/simulation` | Simuler une pluie pour dérouler la chaîne d'alerte. **La page de la démonstration** |
| `/operateur/capteurs` · `/operateur/lieux` | Capteurs IoT et lieux sûrs |
| `/operateur/abonnes` · `/operateur/comptes` · `/operateur/journal` | Abonnés, comptes opérateurs, journal des actions |

## 4. API

Lisibles sans connexion, documentées sur `/api/docs`.

| Route | Renvoie |
|---|---|
| `/api/risque/meta` | Sources, licences, dates des couches, **statut de validation** |
| `/api/risque/communes` · `/communes/{id}` | Les 13 communes, chiffres et causes du risque |
| `/api/risque/carreaux` · `/carreaux/prioritaires` | Carreaux de 100 m, par emprise de carte ou par priorité |
| `/api/risque/batiments` | Contours des bâtiments et leur niveau, par emprise |
| `/api/risque/quartiers` | Recherche de quartier sans accent |
| `/api/risque/sites` | Sites d'inondation ou de glissement constatés |
| **`/api/risque/evenements`** | **Base d'événements datés et géolocalisés (T13, nouveau)** |
| `/api/risque/tableau-de-bord` | Tout le tableau de bord en une requête |
| `/api/risque/export/communes.csv` · `/export/carreaux.csv` | Exports pour Excel |
| `/api/zones` · `/api/points` · `/api/carte` · `/api/rivieres` | Données de l'application d'origine |
| `/sante` | État du service |

Une console opérateur en React existe aussi dans `frontend/`, lancée séparément (`npm run dev`).

---

## Scénario de démonstration proposé (objectif ② de la semaine)

Sept minutes, dans cet ordre. Il raconte le recadrage sans avoir à l'expliquer.

1. **`/risque`** — « voici Abidjan ». Zoomer jusqu'au bâtiment sur Attécoubé. Toucher une maison :
   la fiche dit *pourquoi* elle est classée. C'est ce que personne d'autre ne fait.
2. **Montrer l'avertissement** « une susceptibilité n'est pas une prévision » et la mention
   « provisoire : carte v0 non validée ». Le dire avant qu'on ne le demande.
3. **`/risque/tableau-de-bord`** — les 48 prochaines heures, puis les communes prioritaires.
   Survoler une note : les trois composantes apparaissent. Montrer un « non relevé » et expliquer
   pourquoi une mesure absente ne vaut pas zéro.
4. **La base d'événements** en bas de page : 10 événements datés, et les bilans humains qui ne sont
   pas publiés tant que leur source n'est pas opposable.
5. **`/operateur/simulation`** — déclencher une pluie, l'alerte rouge part en attente de validation.
6. **Valider l'alerte** dans `/operateur/alertes` : le SMS part. La chaîne complète en direct.
7. **`/aide`** — montrer que la page renvoie d'abord au 180. Assumer la limite comme un choix.

**Ce qu'il reste à trancher avant (objectif ④) :** DEC-17, le mode de démonstration. Les étapes 1
à 4 fonctionnent hors ligne sur la base locale ; les étapes 5 et 6 dépendent d'Open-Meteo et de la
passerelle SMS. Une coupure réseau coupe la démonstration en deux (R-T2).

**Et une dépendance découverte le 1ᵉʳ décembre :** la plateforme a besoin de Docker Desktop en
marche. Sur le poste de développement, il s'est arrêté deux fois en quinze minutes, et chaque arrêt
rend les pages à données indisponibles pendant que les pages statiques continuent de répondre. À
vérifier sur la machine de présentation, et à inscrire dans la liste des besoins.

**Quatre pièges à connaître avant de présenter**, tous rencontrés le 1ᵉʳ décembre :

1. **La connexion opérateur se bloque 10 minutes après plusieurs échecs.** C'est la protection
   anti-force brute, elle fonctionne comme prévu — mais si l'on répète la démonstration deux fois de
   suite en se trompant de mot de passe, les étapes 5 et 6 deviennent impossibles pendant dix
   minutes. **Répéter la veille, pas juste avant de passer**, et avoir le mot de passe sous les yeux.
2. **Ne pas laisser deux serveurs sur le port 8000.** Un `uvicorn` lancé à la main sur `127.0.0.1`
   capte les requêtes avant le conteneur Docker, qui écoute sur `0.0.0.0`. On croit alors tester la
   pile Docker alors qu'on teste autre chose, avec un autre environnement Python. Vérifier avec
   `netstat -ano | findstr :8000` qu'un seul processus écoute.
3. **La plateforme a besoin de Docker, donc de WSL.** Quand WSL ne répond plus, Docker Desktop
   démarre ses processus mais le moteur n'arrive jamais. Le symptôme : les pages statiques répondent,
   celles à données renvoient 500. Remède : `wsl --shutdown`, puis relancer Docker Desktop.
4. **La partie opérateur ne fonctionne pas en `http://localhost`.** Quand `BASE_URL` est en https
   — ce qui est le cas dès qu'on passe par le tunnel — l'application marque son cookie de session
   `secure`, et un navigateur ne renvoie jamais un cookie `secure` sur une adresse en http. Résultat :
   **aucune connexion opérateur, et tous les formulaires échouent en 400**, alors que les pages
   publiques répondent normalement. C'est le piège le plus trompeur des quatre, parce que la
   plateforme a l'air de marcher. **La démonstration se fait par l'adresse https du tunnel, pas par
   `localhost`.** Vérifié le 1ᵉʳ décembre : cookie forcé à la main, la connexion repasse aussitôt.
   C'est le même besoin que la géolocalisation, qui exige déjà HTTPS (R-T5).

---
*Voir [l'index du projet](../00-PILOTAGE/INDEX.md) et
[le compte rendu de pilotage](../00-PILOTAGE/COMPTES_RENDUS/2026-12-01.md).*
