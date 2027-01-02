# T42 — Support de présentation et réponses aux questions difficiles

Date : 2 janvier 2027. À lire avec `RAPPORT_DE_PROJET.md` (le fond) et `carte-des-pages.md` (la démo).

**Durée visée : 15 minutes de présentation, 10 de questions.** Onze planches. Chaque planche porte
ce qu'il faut dire, et ce qu'il ne faut surtout pas dire.

---

## Planche 1 — Titre

> **AquaSentinelle CI**
> Veille à 72 heures sur les 13 communes du District d'Abidjan
> *Prévention et anticipation des risques d'inondation*

**À dire :** le thème, et le recadrage en une phrase. « On nous a fait observer que gestion et
prévention sont deux métiers. Nous avons choisi la prévention, avec l'anticipation comme axe. »

**À ne pas dire :** « système d'alerte ». Ce n'en est pas un, et l'ONPC en a déjà un.

---

## Planche 2 — Le problème, avec ses sources

| Fait | Source |
|---|---|
| **24 décès** dans le District d'Abidjan du 13 au 22 juin 2024 | ONPC, cité par *Le Monde*, 24/06/2024 |
| **214 mm de pluie en 24 h** à Yopougon, 205 mm à Cocody | SODEXAM, cité par *Le Monde*, 24/06/2024 |
| Le seuil dit « normal » est de **50 mm en 24 h** | SODEXAM, même source |
| Plus de **16 000 sinistrés**, 439 familles déplacées | ONPC |
| **271 personnes secourues** pendant l'épisode | ONPC, cité par Africanews, 25/06/2024 |

**À dire :** « Quatre fois le seuil normal en une journée. Le problème n'est pas de savoir que la
pluie tombe — c'est de savoir **où elle fera des dégâts, et assez tôt pour agir.** »

**À ne pas dire :** aucun chiffre de notre propre base d'événements. Six des dix bilans qu'elle
contient n'ont pas de source consultable, et nous nous sommes interdit de les publier. Les chiffres
ci-dessus viennent de sources publiées, citées, datées. **Cette discipline est un argument, pas une
contrainte** — et il faut le dire si la question vient.

---

## Planche 3 — Ce que nous avons choisi de ne pas faire

Quatre mots que le projet distingue partout, et que tout le monde confond :

| | Question | Horizon |
|---|---|---|
| Susceptibilité | où le terrain est-il défavorable ? | aucun |
| **Veille** | **quelles communes surveiller dans les 72 h ?** | **24–72 h** |
| Prévision | combien de millimètres tombera-t-il ? | nous la **consommons** |
| Alerte | faut-il prévenir la population maintenant ? | immédiat, **pas notre rôle** |

**À dire :** « Nous livrons les deux premières. Nous ne produisons pas de prévision
météorologique et nous ne nous substituons pas à l'ONPC. »

---

## Planche 4 — Le produit : la veille *(démonstration en direct)*

**Ouvrir `/veille`.** Treize communes, classées, datées. Pour chacune : la pluie prévue, la
population exposée selon le terrain, l'état d'évacuation des eaux, et **la raison en une ligne**.

**À dire pendant que l'écran est affiché :**
- « Le classement suit une règle écrite dans un fichier de configuration, pas dans le code : niveau
  de pluie prévu d'abord, population exposée ensuite. N'importe qui peut la lire et la contester. »
- « Il n'y a **pas de score unique**. Trois composantes, trois sources, trois niveaux de preuve,
  affichés côte à côte. Un chiffre unique cacherait lequel des trois porte la décision. »
- « Une commune sans prévision ressort **"inconnu"**, jamais "vert". Une panne de collecte ne doit
  pas ressembler à une accalmie. Un test l'interdit de changer. »

**Piège de démonstration :** en janvier, nous sommes en saison sèche et **tout est vert**. Le dire
avant que le jury le remarque, puis enchaîner sur la planche 6, qui montre la veille en situation.

---

## Planche 5 — Les trois composantes et leur état de preuve

| | Ce qu'elle apporte | État de preuve |
|---|---|---|
| **Quand** — prévision | maximum de 5 modèles (ECMWF, GFS, ICON, Météo-France, UKMO) | **calibrée** sur 11 événements constatés |
| **Où** — terrain | 958 210 bâtiments classés, population exposée | **validation négative pour l'inondation** |
| **Pourquoi** — évacuation | points de contrôle des caniveaux | **couverture partielle**, assumée |

**À dire :** « Nous affichons l'état de preuve **à côté de chaque chiffre**. Y compris quand il est
mauvais. C'est la partie du projet dont nous sommes le plus fiers, et c'est celle qui a le moins
d'effet visuel. »

---

## Planche 6 — Nous avons écrit notre protocole avant de calculer, et publié notre résultat négatif

**C'est la planche qui distingue ce projet. Prendre le temps.**

Le protocole de validation a été écrit, daté et versionné **avant le moindre calcul** —
l'historique du dépôt le prouve, commit par commit. Il fixait d'avance les indicateurs, les seuils
et **les trois conclusions admissibles, dont celle où la carte doit être retirée.**

| Aléa | Observations | Détecté | **Manqué** | Rapport à l'attendu | Conclusion |
|---|---|---|---|---|---|
| **Inondations** | 20 positions | 35,0 % | **65,0 %** | **1,01** | **Non corroborée** |
| Glissements | 6 positions | 66,7 % | 33,3 % | 1,92, inconstant | Non concluant |

**À dire :** « Un rapport de 1,01 signifie *exactement ce que donnerait le hasard*. Notre carte ne
distingue pas les lieux inondés des autres. Nous aurions pu ne pas faire cette mesure : personne ne
nous l'avait demandée. »

Puis, immédiatement, **l'explication** : « La carte classe le terrain par le relief. Or une
inondation urbaine à Abidjan dépend d'abord de l'évacuation des eaux — et notre fiche méthode
confirme qu'**aucun critère de la carte ne porte sur l'évacuation**. Le résultat négatif ne dit pas
que nous nous sommes trompés de méthode : il dit **quelle information manque**, et c'est
précisément celle que notre chaîne caniveaux mesure déjà. »

**Trois vérifications que nous avons faites avant de conclure**, parce que la première hypothèse
était que nous avions mal compté :
- les observations non détectées sont dans des carreaux de **192 bâtiments en moyenne**, contre 29
  sur l'ensemble du District : ce ne sont pas des zones vides ;
- en prenant la part **la moins** favorable entre carreaux superposés au lieu de la plus favorable,
  le résultat empire ;
- quatre manières de compter donnent le même verdict.

---

## Planche 7 — Qu'aurait dit la veille avant les sinistres passés ? *(mesuré, pas supposé)*

`scripts/rejouer_evenement.py --tous` interroge l'**archive des prévisions réellement émises** avant
chaque événement documenté, et leur applique le code de décision en service.

| | Par épisode distinct |
|---|---|
| **Anticipé** — la veille serait montée **avant** le début | **2 sur 6** |
| **Détecté** — la veille serait montée **pendant** | **5 sur 6** |

**À dire :** « Le chiffre que nous affichions avant cette mesure était "4 détectés sur 7". Il était
juste, mais il comptait le **jour même**. En exigeant une alerte avant que l'événement commence — ce
qu'une veille de prévention doit faire — le compte tombe à 2 sur 6. Nous avons corrigé notre propre
chiffre. »

**Le cas qui explique tout :** le 12 juin 2024, veille de l'épisode à 24 décès, les cinq modèles
annonçaient **3,4 mm**. Il en est tombé **77 le lendemain, puis 133**.

> « Les modèles météorologiques globaux ne voient pas les orages convectifs d'Abidjan à 24 heures
> d'échéance. Ce n'est pas un défaut de notre code et aucune ligne de code n'y suppléera. Il
> faudrait un modèle à maille fine sur le golfe de Guinée, ou un radar météorologique. »

**C'est aussi pourquoi** notre seuil de prévision est à 30 mm et non à 70 mm comme celui de la pluie
observée : on compense une sous-estimation connue et mesurée.

---

## Planche 8 — Ce qu'il faudrait pour déployer, dit par nous

Trois conditions, aucune cachée :

1. **Licence.** Toute la couche terrain dérive de FABDEM, sous **CC BY-NC-SA 4.0** : non commercial,
   partage à l'identique. Un État **ne pourrait pas** verser cette carte dans un portail de donnée
   ouverte sous sa propre licence. Le remplacement existe et est ouvert — GEDTM30, terrain nu à
   30 m, CC BY 4.0, précision comparable — mais la substitution demande les scripts de production.
2. **Reproductibilité.** Les scripts de production de la carte et le modèle de terrain ne sont pas
   dans la livraison. La carte est **vérifiable** — un audit automatique confronte les 958 210
   bâtiments à leurs seuils déclarés, **0 écart** — mais elle n'est pas **refabricable** par un tiers.
3. **Données personnelles.** Les durées de conservation sont écrites et **appliquées** par un
   mécanisme automatique. Mais le cadre de l'ARTCI n'a pas été consulté : ce n'est pas une
   conformité établie.

**À dire :** « Nous préférons vous dire ces trois points nous-mêmes. »

---

## Planche 9 — Ce qui est à nous

| | |
|---|---|
| La méthode de validation et son protocole pré-enregistré | **à nous** |
| La chaîne applicative : 162 tests, reconstruction complète prouvée | **à nous** |
| La veille et le croisement des trois composantes | **à nous** |
| Le relief, les bâtiments, la population, les prévisions | **données ouvertes, citées et datées** |
| La carte de susceptibilité v0 | produite par notre géomaticien, **non reproductible en l'état** |

---

## Planche 10 — Ce que nous ferions ensuite, par ordre d'effet

1. **Ajouter un facteur d'évacuation des eaux à la carte** — l'information que notre propre
   validation désigne comme manquante. C'est le seul changement qui peut rendre la carte corroborée.
2. **Rebâtir la couche terrain sur GEDTM30** pour lever la contrainte de licence.
3. **Affiner l'échéance** : un modèle à maille fine changerait l'anticipation ; du code, non.
4. Relier chaque événement à la pluie observée (2 sur 10 aujourd'hui) pour élargir l'échantillon
   de validation — aujourd'hui 20 positions pour les inondations, c'est peu et nous le disons.

---

## Planche 11 — Clôture

> **Ce projet ne présente pas une carte qui marche. Il présente une méthode qui tient.**
>
> Protocole écrit avant les résultats. Résultat négatif publié. Chiffres corrigés quand ils étaient
> faux, y compris les nôtres. Limites nommées avant qu'on nous les demande.
>
> Une veille de surveillance à 72 heures sur les 13 communes, qui dit ce qu'elle sait — et ce
> qu'elle ne sait pas.

---

# T65 — Les questions difficiles, et les réponses

Les réponses sont courtes **exprès**. Une réponse longue à une question dure passe pour une excuse.

### « Votre carte ne marche pas. Pourquoi la montrer ? »

« Parce qu'elle répond à la question "où", et que le rejeu montre que notre capacité d'anticipation
repose sur la pluie, pas sur elle. Nous l'affichons en second rang, avec sa validation négative
écrite à côté. Et elle reste utile pour le glissement de terrain, où l'échantillon est seulement
trop petit pour conclure. La retirer reviendrait à cacher une mesure que nous avons faite. »

### « Pourquoi pas d'intelligence artificielle ? »

« Nous en avons fait une, et nous l'avons écartée sur mesure. Une forêt aléatoire contre des règles
de seuils sur la pluie : **la règle gagne, 8 détections sur 11 contre 4**. Et pour la partie
spatiale, nous avons **29 observations positives pour 65 213 carreaux** — une observation pour
2 249. Aucun apprentissage supervisé ne tient avec ça ; ce serait de l'apparence de méthode.
Le choix de ne pas utiliser un outil est aussi un résultat d'ingénierie. »

### « Qu'est-ce qui est vraiment à vous ? »

Planche 9, mot pour mot. Ne pas broder.

### « À qui appartient la donnée ? »

« Trois régimes distincts, et ce n'est pas un choix : le code sous licence permissive, **sous
réserve du règlement de l'école sur les travaux d'étudiants, que nous n'avons pas vérifié** ; la
carte sous CC BY-NC-SA, imposée par sa source ; la base d'événements sous CC BY. La sauvegarde de
la base n'est jamais transmise : elle contient des contacts chiffrés. »

### « Combien de vies votre outil aurait-il sauvées ? »

« Nous ne le savons pas et nous ne l'estimerons pas. Ce que nous pouvons dire est mesuré : sur six
épisodes documentés, la veille serait montée avant le début dans deux cas. Mettre un nombre de vies
derrière ce chiffre serait une invention, et vous auriez raison de ne pas nous croire. »

### « Vous parlez de 13 communes. Et le reste du pays ? »

« Hors périmètre, et c'est écrit dans notre cahier des charges. Du travail existe sur 18 villes et
sur les crues de fleuve, mais il n'est pas démontré et nous ne le revendiquons pas. Étendre
demanderait de refaire la couche terrain ailleurs — ce qui est justement ce que nous ne savons pas
encore refaire nous-mêmes. »

### « Vos capteurs, ils fonctionnent ? »

« Zéro capteur déployé. Le code existe, il est hors périmètre démontré et c'est écrit dans notre
README. Nous n'en avons pas besoin : ce qui manque n'est pas la mesure de l'eau, c'est la mesure de
l'évacuation, et elle se fait à pied. »

### « Trois échecs dans vos tests. »

« Trois sur 165, et ils viennent du poste, pas du code : plusieurs versions d'OpenCV y coexistent et
c'est la 5 qui est chargée, alors que notre fichier de dépendances interdit la 5 parce qu'elle a
retiré la fonction de détection des visages. **Nous n'avons pas modifié le code pour les faire
passer**, parce que cela aurait désactivé le floutage. »

### « Qu'est-ce qui vous a le plus coûté ? »

« Deux choses, et ce sont des erreurs à nous. Notre dépôt principal est resté figé sept semaines
pendant que chacun travaillait sur sa branche : du travail en double. Et notre registre de risques
a porté pendant des semaines une interdiction fondée sur un fait faux, ce qui nous a empêchés de
citer des chiffres qui étaient justes. Les deux sont au journal des décisions. »

### « Pourquoi devrions-nous vous choisir ? »

« Parce que vous pouvez vérifier tout ce que nous venons de dire. Le protocole est daté avant les
résultats, l'audit de la carte est rejouable en une commande, la base se reconstruit depuis zéro, et
nos erreurs sont écrites avec leur date. C'est ce que vous demanderez à un prestataire le jour où
vous aurez à rendre des comptes sur une décision de prévention. »
