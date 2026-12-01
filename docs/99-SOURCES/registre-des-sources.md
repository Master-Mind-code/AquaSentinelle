# T08 — Registre des sources ouvertes

**État : v0.5 — ossature et règles posées, archivage daté à faire.**
Échéance initiale 13/11/2026. Ce document n'est pas encore le livrable attendu : il fixe le format,
recense les sources déjà utilisées dans le projet et dit lesquelles doivent encore être archivées.

Depuis D4 / DEC-27, l'équipe ne solliciterait aucun rendez-vous institutionnel : **toute donnée
vient d'une publication en ligne.** Ce registre est donc la seule preuve de provenance du projet.
S'il est incomplet, les affirmations du rapport ne sont pas vérifiables.

---

## 1. Règle d'inscription

Aucune source n'entre dans un livrable sans ces six colonnes remplies :

| Colonne | Pourquoi |
|---|---|
| **Référence** | identifiant court, cité dans les documents (`[S-12]`) |
| **Émetteur** | qui publie, et à quel titre |
| **Titre et URL** | adresse exacte de la page ou du fichier |
| **Date de publication** | une donnée sans date n'est pas datable, donc pas opposable |
| **Date de consultation** | une page en ligne change ou disparaît |
| **Copie archivée** | fichier dans `docs/99-SOURCES/archives/`, nommé `S-NN_AAAA-MM-JJ_<sujet>.pdf` |

Deux colonnes de plus pour le suivi : **statut** (`lu` / `non lu` / `à recouper`) et **usage**
(quelle affirmation ou quel chiffre cette source soutient).

> **Règle de désaccord.** Quand deux sources donnent deux chiffres différents, on cite **les deux**
> avec leurs dates, et on ne tranche pas sans une source primaire. Cas déjà connus : le coût des
> inondations de 2018 (18 milliards contre 5,045 milliards FCFA) et le montant du PARU (155 contre
> 188,7 milliards). Voir R-A6.

## 2. Sources de données déjà utilisées par l'application

Celles-ci sont acquises et citées dans le code et sur les cartes. Leur licence est affichée.

| Réf. | Émetteur | Jeu de données | Version / date | Licence | Archivée |
|---|---|---|---|---|---|
| S-01 | University of Bristol (Hawker et al.) | FABDEM V1-2 — relief sans bâtiments ni arbres | V1-2 | **CC BY-NC-SA** — usage non commercial, partage à l'identique | à faire |
| S-02 | Google Research | Open Buildings v3 — empreintes de bâtiments | v3, données 2023 | CC BY-4.0 / ODbL | à faire |
| S-03 | WorldPop (University of Southampton) | Population maillée | 2026 | CC BY-4.0 | à faire |
| S-04 | OpenStreetMap | Limites administratives, cours d'eau nommés, quartiers | consultée 11/2026 | ODbL — © contributeurs OpenStreetMap | à faire |
| S-05 | CHC / UCSB | CHIRPS — pluie observée | en continu | libre | à faire |
| S-06 | Open-Meteo | Prévisions de pluie | en continu | CC BY-4.0 | à faire |
| S-07 | Copernicus / CEMS | GloFAS — débits de fleuves | en continu | libre, attribution | à faire |
| S-08 | NASA | GPM IMERG — pluie satellite | en continu | libre | à faire |
| S-09 | ESA | Sentinel-1 — zones inondées (prévu T11) | juin 2026 | libre, attribution | non acquise |

**Action :** la licence FABDEM (CC BY-NC-SA) interdit l'usage commercial et impose le partage à
l'identique. Cela doit être tranché avec DEC-23 (licence du projet) avant toute transmission à une
institution : une institution qui voudrait exploiter commercialement le résultat ne pourrait pas.

## 3. Sources institutionnelles et documentaires à archiver

Recensées dans les documents de travail de l'équipe, **pas encore archivées**. C'est le cœur du
travail restant sur T08.

| Réf. | Émetteur | À récupérer | Priorité |
|---|---|---|---|
| S-10 | ONPC (Office national de la protection civile) | Bilans des inondations, communiqués, sites touchés et dates | **haute** — alimente T12, le point le plus bloquant |
| S-11 | SODEXAM | Bulletins de vigilance, communiqués de saison des pluies | haute — sert de référence aux seuils et à l'argument « la vigilance SODEXAM prime » |
| S-12 | PARU / Banque mondiale | Documents de projet, périmètre des travaux de drainage, montants | haute — nécessaire pour établir le non-doublon (R-A5) |
| S-13 | District d'Abidjan, mairies | Travaux de drainage, arrêtés, zones déclarées inconstructibles | moyenne |
| S-14 | Ministères (Construction, Hydraulique, Environnement) | Textes et plans relatifs aux zones à risque | moyenne |
| S-15 | Presse ivoirienne | Événements datés, bilans humains, localisations | **haute, à recouper systématiquement** — un bilan de presse non recoupé ne vaut pas preuve (voir R-C7) |
| S-16 | MDPI (2026) | Étude du bassin Bonoumin-Palmeraie, 12 facteurs, ALOS 12,5 m | **haute** — c'est notre seule comparaison externe (zone d'approfondissement 3) |
| S-17 | INS Côte d'Ivoire | RGPH 2021 — population par commune | **haute** — nécessaire au contrôle T51 des habitants par bâtiment |
| S-18 | UNDRR / CIMA | Profil de risque Côte d'Ivoire | moyenne |
| S-19 | PetaBencana (Jakarta) et comparables africains | Dispositifs participatifs comparables | moyenne — comble la lacune signalée par l'équipe (R-A5) |

Les trois articles scientifiques déjà en possession de l'équipe (`17497-Article Text…`,
`991-Article Text…`, `pub_392_09-1.pdf`) sont à relier à ces références et à verser dans
`docs/99-SOURCES/articles/`, puis à passer en statut `lu` ou `non lu` (T48).

## 4. Ce qui reste à faire sur T08

1. Créer `docs/99-SOURCES/archives/` et y verser une copie PDF datée de chaque source consultée.
2. Archiver en premier S-10, S-11, S-16 et S-17 : elles débloquent T12, T51 et T55.
3. Compléter les colonnes « date de publication » et « usage » pour chaque source déjà citée.
4. Rapatrier les six documents de travail `.docx` / `.pdf` dans le dépôt (risque R-O4).

**Tant que le point 1 n'est pas fait, T08 reste « En cours ».** Le critère de validation de la tâche
est explicite : *chaque source : URL, date de publication, date de consultation, copie archivée.*

---
*Ossature créée le 1ᵉʳ décembre 2026 par M1. Voir [le registre des risques](../00-PILOTAGE/REGISTRE_RISQUES.md)
et [la bibliographie](README.md) (T48).*
