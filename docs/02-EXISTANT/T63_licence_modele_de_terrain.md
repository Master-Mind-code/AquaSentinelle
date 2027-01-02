# T63 — La licence du modèle de terrain, et ce qu'elle interdit à un déploiement public

Date : 2 janvier 2027. Sources vérifiées ce jour, pas citées de mémoire.

## Le fait

Toute la classification de pente, de hauteur au-dessus du cours d'eau et de bassin amont de la
carte v0 dérive de **FABDEM V1-2**, publié par l'université de Bristol et Fathom.

> **FABDEM V1-2 est sous licence Creative Commons CC BY-NC-SA 4.0** — attribution, **usage non
> commercial**, **partage à l'identique**. Pour un usage commercial, le dépôt renvoie à Fathom
> (`fabdem@fathom.global`).
> Source : dépôt de données de l'université de Bristol, `readme.txt` du jeu FABDEM V1-2
> (`data.bris.ac.uk/datasets/s5hqmjcdj8yo2ibzi9b4ew3sn`), consulté le 02/01/2027.

**Nuance à connaître avant qu'on nous la oppose :** la page du dépôt porte CC BY-NC-SA 4.0 et son
`license.txt` est bien ce texte, tandis que le champ « licence » de la notice indique
« Non-Commercial Government Licence ». Les deux sont non commerciales, mais la page ne réconcilie
pas les deux mentions. Nous retenons la plus explicite, CC BY-NC-SA 4.0, et nous le disons.

## Pourquoi c'est un obstacle réel, et pas une formalité

Trois conséquences, dans l'ordre de gravité pour un déploiement d'État :

1. **Le partage à l'identique contamine la carte.** La carte v0 est une œuvre dérivée de FABDEM.
   Diffusée, elle doit l'être sous la même licence ou une licence compatible. Autrement dit,
   **l'État ne pourrait pas placer cette carte sous sa propre politique de donnée ouverte**, ni la
   verser telle quelle dans un portail national sous une autre licence.
2. **« Non commercial » n'est pas défini par la licence de façon rassurante pour un service
   public.** Un usage administratif interne est défendable ; mais la redistribution à des bureaux
   d'études, à des concessionnaires d'assainissement ou à des opérateurs privés de réseau — qui est
   exactement l'usage utile d'une carte de prévention — entre dans une zone juridiquement
   incertaine. C'est le type de point qu'une direction juridique soulève **après** la signature.
3. **La dépendance est structurelle, pas périphérique.** Retirer FABDEM, c'est retirer les trois
   attributs de terrain qui produisent le classement. Il ne reste rien de la carte.

## Ce qu'il faudrait faire, et ce que cela coûte

| Voie | Licence | Faisabilité | Effet |
|---|---|---|---|
| **A. Rebâtir sur GEDTM30 v1.2** | **CC BY 4.0** | dépend de M2 (MNT + scripts absents) | lève entièrement la contrainte |
| B. Licence commerciale FABDEM auprès de Fathom | à négocier | hors de portée d'une équipe étudiante | lève la contrainte, coût inconnu |
| C. Copernicus DEM GLO-30 | ouverte, usage commercial permis | faisable | **dégrade le produit** : c'est un modèle de *surface* |
| D. Ne rien faire, et le dire | — | immédiat | honnête, mais bloque un déploiement réel |

**La voie A est la bonne, et il faut savoir pourquoi.** GEDTM30 (*Global Ensemble Digital Terrain
Model*, 30 m) est un modèle de **terrain nu** — bâtiments et végétation retirés, comme FABDEM —
produit par la fondation OpenGeoHub par fusion de Copernicus DEM, ALOS World3D et MERIT DEM,
entraînée sur environ 30 milliards de points d'altitude sol d'ICESat-2 et GEDI. Publié dans *PeerJ*
en 2025 sous **CC BY 4.0**, sans clause non commerciale ni partage à l'identique.
Sources : notice OpenTopography du jeu GEDTM30 (`doi:10.5069/G9BV7DT1`) et l'article
Ho, Witjes & Hengl (2025), *PeerJ* 13, e19673, consultées le 02/01/2027.

L'article compare directement les trois modèles : *« GEDTM30, FathomDEM et FABDEM maintiennent tous
une erreur moyenne inférieure à 1 m pour la plupart des couvertures du sol »*, l'exception étant la
végétation basse dense pour GEDTM30 — une couverture peu présente dans le tissu urbain d'Abidjan.
**La substitution ne coûterait donc probablement pas en précision là où nous en avons besoin.**

*Réserve honnête sur cette recommandation :* le catalogue CREODIAS annonce GEDTM30 en
**CC-BY-SA-4.0** et non CC BY 4.0. Les sources faisant autorité — l'article lui-même et
OpenTopography — portent CC BY 4.0. Avant tout engagement, **il faut faire trancher ce point par la
source primaire** (Zenodo, `zenodo.org/records/15689805`). Nous ne l'avons pas fait : nous le disons.

**Pourquoi la voie C dégrade.** Copernicus GLO-30 est un modèle de *surface* : ses altitudes
incluent les toits et la canopée. Dans un tissu urbain dense — c'est-à-dire exactement Abidjan — une
pente calculée sur les toits n'a pas de sens physique pour l'écoulement de l'eau. FABDEM et GEDTM30
existent précisément pour corriger cela.

## Chiffrage de l'effort (voie A)

| Étape | Charge estimée | Bloquant |
|---|---|---|
| Télécharger GEDTM30 sur l'emprise du District | ½ journée | non |
| Recalculer pente, hauteur au-dessus du cours d'eau, bassin amont | 2 à 3 jours | **oui : les scripts de production ne sont pas livrés (M2)** |
| Réimporter et relancer l'audit de conformité | ½ journée | non — `scripts/auditer_carte_v0.py` existe |
| Revalider la carte (T55) sur les sites constatés | 1 jour | non — `scripts/valider_carte_t55.py` est rejouable |

**Non faisable avant la remise du 16/01/2027**, et il ne faut pas le promettre. Le verrou n'est pas
la donnée de remplacement — elle est identifiée, ouverte et téléchargeable — mais **l'absence des
scripts de production de la carte**, qui est la même cause que l'irreproductibilité (B4 de l'audit
stratégique).

## Ce qu'on dit, et quand

À la soutenance, sans attendre la question : la chaîne de terrain repose sur une donnée **non
commerciale à partage à l'identique**, ce qui **bloquerait un déploiement national en l'état** ; la
donnée de remplacement existe, elle est ouverte, et le seul obstacle à la substitution est interne à
l'équipe. Dire cela nous-mêmes vaut infiniment mieux que se le faire dire.

## À inscrire dans le dépôt

Les mentions de licence affichées sur la carte (FABDEM V1-2 CC BY-NC-SA, Google Open Buildings v3,
WorldPop, © contributeurs OpenStreetMap) restent obligatoires et ne doivent pas être retirées.
Ce document ne les remplace pas : il dit ce qu'elles impliquent.
