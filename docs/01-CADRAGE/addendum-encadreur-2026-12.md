# T45 — Addendum à la note de cadrage, à envoyer à l'encadreur

**État : à jour au 27/12/2026, prêt à envoyer. Reste au chef d'équipe à l'envoyer et à archiver la réponse.**

> **Avant d'envoyer :** remplacer `[nom complet]`, vérifier la date, joindre le dossier de recadrage
> (`02_AquaSentinelle_Dossier_Recadrage_Prevention.pdf`) et, si possible, le rapport de projet
> (`docs/09-LIVRAISON-SOUTENANCE/RAPPORT_DE_PROJET.md`). Après envoi : archiver le mail et la réponse
> dans `docs/99-SOURCES/`, puis passer T45 à « Terminé » dans le fichier de suivi.
>
> **Ce qui a changé depuis la version du 01/12.** Le texte initial annonçait trois limites. L'une est
> corrigée, une autre a été documentée, et surtout **nous avons depuis validé notre carte et le
> résultat est négatif pour les inondations.** Un encadreur doit l'apprendre de nous, pas le découvrir
> en soutenance : c'est l'objet du point 5 ci-dessous, et c'est la principale raison d'envoyer ce
> message sans attendre.

---

## Message

**Objet :** AquaSentinelle CI — addendum à la note de cadrage et point d'étape avant la présentation

Bonjour Monsieur / Madame,

Merci pour la validation de notre note de cadrage. Nous aurions dû vous adresser cet addendum à la
mi-novembre : nous ne l'avons pas fait dans les temps, et nous le regrettons. Nous préférons vous
l'envoyer complété du point d'étape plutôt que de vous présenter ces éléments pour la première fois
le 9 janvier.

L'orientation retenue n'a pas changé — **la prévention, avec une attention portée à l'anticipation**.

**1. Périmètre.** Notre géomaticien a cartographié les **13 communes du District d'Abidjan** (relief
FABDEM V1-2, bâtiments Google Open Buildings v3, population WorldPop 2026, OpenStreetMap). Nous
couvrons donc tout le District, avec trois zones étudiées en détail : Attécoubé (glissements de
terrain), Koumassi et Port-Bouët (zones plates et basses), et le bassin Bonoumin-Palmeraie à Cocody.
La licence du relief étant non commerciale, notre carte ne peut pas être exploitée commercialement,
et nous l'indiquons.

**2. Données.** Nous ne sollicitons ni la SODEXAM, ni l'ONPC, ni le PARU : l'équipe n'a pas les moyens
d'organiser ces rendez-vous dans le délai. Nous utilisons uniquement leurs publications en ligne et
des données ouvertes, chacune datée et inscrite à un registre des sources (19 références à ce jour).

**3. Avancement.** L'application est en service et vérifiée : 11 pages publiques, 15 points d'accès à
l'API de prévention, 958 210 bâtiments classés, 65 213 carreaux, 2 063 018 habitants situés en zone
exposée. La suite de tests automatiques compte 137 tests, dont 134 passent ; les 3 échecs viennent
d'une version de bibliothèque installée sur notre poste et non du code, et nous ne les avons pas
contournés en modifiant le programme.

**4. Ce que nous avons corrigé depuis novembre.** Nous vous annoncions trois limites. Deux ont été
traitées :

- *Les limites de communes se recouvraient* (environ 36 km² entre Abobo et Anyama). **Corrigé.** En
  instrumentant le problème, nous avons d'ailleurs constaté que notre propre analyse initiale était
  fausse : nous croyions que des bâtiments étaient comptés deux fois dans les totaux, ce qui n'était
  pas le cas. Nous nous étions interdit pour rien de citer des chiffres exacts.
- *Les seuils de notre méthode n'étaient pas documentés.* **Désormais documentés**, et reconstitués
  par la mesure sur les 958 210 bâtiments plutôt que de mémoire. Leur test de sensibilité reste à
  faire.
- *8 communes sur 13 n'ont aucun site d'inondation ou de glissement relevé.* **Toujours vrai**, et
  c'est ce qui limite le plus la portée de nos résultats.

**5. Le résultat principal de notre travail, et il est négatif.** Nous avons écrit un protocole de
validation **avant** de calculer quoi que ce soit, en fixant d'avance les indicateurs et les trois
conclusions admissibles, dont celle où notre carte devrait être retirée. Nous l'avons ensuite
appliqué sans le modifier. Son résultat :

> **Notre carte de susceptibilité n'est pas corroborée pour les inondations.** Sur 20 positions
> documentées, elle en désigne 35 % et en manque 65 %, pour un rapport à l'attendu de **1,01** —
> c'est-à-dire exactement ce que donnerait une répartition au hasard. Pour les glissements de
> terrain le résultat va dans le bon sens, mais six positions ne permettent pas de conclure.

Nous avons cherché à faire mentir ce résultat et n'y sommes pas parvenus : il tient dans les quatre
manières de compter que nous avons essayées, y compris la plus favorable à notre carte.

**Nous pensons savoir pourquoi, et c'est l'apport de ce projet.** Notre carte classe le terrain par
le **relief** — pente, hauteur au-dessus du cours d'eau, bassin versant. Ce sont les facteurs d'un
glissement de terrain, et c'est le seul aléa où elle tient. Or une **inondation urbaine à Abidjan**
ne vient pas d'abord de ce que le terrain est bas : elle vient de ce que **l'eau ne s'évacue pas**.
Aucun critère de notre carte ne porte sur l'évacuation. Il nous manque la moitié du problème, et nous
savons où elle se trouve : c'est ce que mesurait la chaîne de suivi des caniveaux que nous avions
construite avant le recadrage, et que nous conservons pour cette raison.

**6. Une remarque qui nous a été faite, et ce que nous en avons tiré.** Lors d'une présentation, il
nous a été demandé si notre projet n'était pas « un peu lourd ». Nous l'avons vérifié par la mesure
plutôt que par l'intuition, et la réponse est oui : notre application sert 102 points d'accès, dont
15 seulement servent l'objectif que nous annonçons. La cause est que notre recadrage a **ajouté** la
prévention sans **retirer** le système d'alerte déjà construit. Nous avons donc clarifié notre
périmètre en trois niveaux — ce que nous revendiquons, ce que nous conservons au second plan, et ce
qui est présent mais que nous ne démontrons pas — et nous nommons explicitement ce qui est vide ou
absent dans notre dépôt. Nous ne supprimons pas pour autant la partie « caniveaux », pour la raison
exposée au point 5.

**7. Ce qu'il nous reste.** Recueillir l'avis d'habitants par questionnaire en ligne, rendre la
production de notre carte reproductible par un tiers, et éprouver nos seuils en sensibilité. Nous
présenterons ces points comme engagés et non comme acquis.

Nous restons disponibles pour en discuter avant le 9 janvier, et toute remarque de votre part nous
sera utile — en particulier sur la manière de présenter un résultat négatif devant un jury.

Cordialement,
**[nom complet]**, chef d'équipe AquaSentinelle CI
*Projet APP3 2026-2027 — ESATIC*

---

## Suivi

| Étape | Date | Statut |
|---|---|---|
| Rédaction de l'addendum | 01/12/2026 | Fait |
| Mise à jour après T51, T50, T22, T55 et l'audit de périmètre | 27/12/2026 | Fait |
| Envoi à l'encadreur | — | **à faire par le chef d'équipe** |
| Réponse reçue et archivée dans `docs/99-SOURCES/` | — | à faire |

**Pourquoi l'envoyer maintenant et non après la présentation.** Un encadreur qui découvre un résultat
négatif en soutenance peut légitimement se demander depuis quand nous le savions. Envoyé avant, le
même résultat montre que nous l'avons cherché, établi et annoncé nous-mêmes.
