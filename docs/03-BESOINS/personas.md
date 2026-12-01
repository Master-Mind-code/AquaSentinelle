# Personas

Phase 3 — document 2 sur 4. Produit le 25 octobre 2026.

## Avertissement de méthode

Ces personas sont des **hypothèses de travail**, construites à partir des sources documentaires du
projet. Aucun n'est issu d'un entretien (DEC-13). Ils ne sont pas là pour décorer le rapport : leur
seule utilité est de **changer des décisions de conception**. Chaque fiche se termine donc par ce
que le persona impose au système — et quand il n'impose rien, c'est qu'il ne sert à rien.

Les prénoms sont fictifs. Les éléments de situation marqués **(source)** proviennent des documents
du projet ; le reste est déduit.

---

## P1 — Awa, habitante d'un quartier exposé

**Situation.** La quarantaine, vit dans un quartier précaire d'Attécoubé, en contrebas d'une pente.
À Attécoubé, une étude de terrain recense 505 maisons et environ 9 500 personnes menacées dans cinq
quartiers **(source)**. Elle est locataire : le loyer y est bas **parce que** la zone est inondable.
Elle a déjà vu l'eau entrer chez elle.

**Équipement.** Un téléphone simple, pas un smartphone. Pas de forfait internet. Elle reçoit et
envoie des SMS, et passe des appels.

**Ce qu'elle fait aujourd'hui.** Elle regarde le ciel, écoute la radio, et observe ce que font les
voisins. Quand l'eau monte, elle surélève ce qu'elle peut et attend.

**Ce dont elle a besoin.** Savoir la veille au soir, ou au moins quelques heures avant, qu'une pluie
dangereuse arrive. Savoir quoi faire concrètement — pas « soyez vigilants », mais où aller et quoi
mettre à l'abri. Et ne pas recevoir cinq alertes qui ne se réalisent pas, après quoi elle cessera de
les lire.

**Sa frustration.** Les messages officiels parlent de millimètres de pluie et de vigilance, sans dire
ce qu'elle doit faire, elle, dans son quartier.

**Ce qu'elle impose au système.**
- Le canal doit fonctionner **sans internet et sans application à installer** → le SMS n'est pas un
  repli, c'est le canal principal ; Telegram est un canal secondaire.
- Le message doit contenir **une consigne d'action**, pas seulement un niveau.
- Le nombre d'alertes doit être **plafonné**, et une fausse alerte doit être considérée comme un
  défaut, pas comme une précaution.
- La langue doit pouvoir ne pas être le français.

**La question qu'elle pose au projet, et qui reste ouverte.** Si elle sait qu'une inondation arrive
mais qu'elle n'a nulle part où aller, l'alerte lui sert-elle ? C'est à vérifier auprès d'un vrai
habitant (entretien n° 3 de la cartographie des parties prenantes). Si la réponse est non, le projet
doit le reconnaître et appuyer davantage sur les lieux sûrs et la coordination avec les secours.

---

## P2 — Yao, relais de quartier

**Situation.** 22 ans, vit dans le quartier, connu des habitants, désigné par le chef de quartier.
C'est un volontaire : il n'est pas employé par le projet.

**Équipement.** Un smartphone Android d'entrée de gamme. Un forfait de données limité, qu'il
économise. Le réseau est souvent en 3G, parfois en 2G.

**Ce qu'il fait.** Il passe aux points de contrôle de son secteur, scanne le QR code peint, prend
une photo cadrée sur le repère, répond à deux ou trois questions.

**Ce dont il a besoin.** Que ça prenne moins de deux minutes par point. Que ça ne vide pas son
forfait. Qu'il n'ait pas de compte à créer ni de mot de passe à retenir. Et qu'on reconnaisse son
travail — du crédit de communication ou du mobile money.

**Sa frustration.** Faire un travail invisible dont il ne voit jamais le résultat.

**Ce qu'il impose au système.**
- Le parcours doit fonctionner **en 2G et sur un écran de petite taille** → pages légères, photo
  compressée avant envoi.
- **Pas de compte à créer** : le QR code porte déjà l'identité du point ; l'identification du relais
  doit rester minimale.
- **Il doit voir l'effet de son relevé** — au minimum une confirmation, idéalement le statut de son
  secteur.
- Le dispositif ne doit pas le rendre responsable d'une erreur de classification : c'est le
  recoupement et la vérification humaine qui tranchent, pas lui.

**Le risque qu'il porte, et qui est le plus grand du projet.** Yao est le maillon le plus fragile.
S'il se lasse, ou si l'incitation récompense le **nombre** de signalements plutôt que leur
**justesse**, les données deviennent fausses, et un système qui abaisse des seuils d'alerte sur des
données fausses est pire qu'un système sans données. Toute incitation doit donc porter sur la
régularité et la fiabilité mesurée, jamais sur le volume.

---

## P3 — Madame Koné, opératrice de validation

**Situation.** Agent municipal ou membre de l'équipe d'exploitation. Elle reçoit une demande de
validation lorsqu'une alerte rouge est en attente, et elle a 15 minutes avant l'escalade.

**Équipement.** Un ordinateur, parfois un téléphone. Connexion correcte mais pas garantie.

**Ce dont elle a besoin.** Comprendre **pourquoi** le score est au rouge, en quelques secondes :
quelle pluie observée, quelle pluie prévue, quels points bouchés en amont, quelles photos. Et savoir
que sa décision sera tracée — pour pouvoir l'expliquer après coup.

**Sa frustration, et sa vraie peur.** Être tenue responsable d'une fausse alerte envoyée à des
milliers de personnes, ou de l'inverse. Dans le doute, elle ne validera pas. Un système qui ne lui
donne pas de quoi décider produit donc, en pratique, des alertes manquées.

**Ce qu'elle impose au système.**
- L'écran de validation doit afficher **les entrées du score et la version des règles**, pas
  seulement le résultat → c'est la justification de S8, qui n'en avait pas d'écrite.
- Les photos justificatives doivent être visibles à cet endroit, pas ailleurs.
- Chaque décision doit être **horodatée et attribuée**.
- L'escalade après 15 minutes doit être **visible et prévisible** : elle doit savoir ce qui se passe
  si elle ne répond pas.

---

## P4 — Monsieur Diarra, responsable d'équipe de curage

**Situation.** Encadre une équipe d'assainissement avec des moyens limités : quelques personnes,
un véhicule, une journée. Il doit choisir où intervenir.

**Équipement.** Un smartphone. Pas de formation SIG.

**Ce dont il a besoin.** Une **liste de points à curer**, par ordre de priorité, avant la pluie
annoncée. Pas une carte thématique à interpréter, pas un tableau de bord : une liste, avec les
identifiants des points et comment s'y rendre.

**Sa frustration.** Les outils qu'on lui propose sont faits pour des analystes.

**Ce qu'il impose au système.**
- La sortie doit être **une liste ordonnée et imprimable**, pas une visualisation → c'est la
  justification de la fonction « curage préventif ».
- Elle doit être produite **avant** la pluie, donc à partir de la prévision, pas de l'observation.
- Elle doit être limitée à ce qu'une équipe peut traiter dans la journée : une liste de 200 points
  ne vaut pas mieux que pas de liste.

**Ce qu'il apporte au projet, et qu'on sous-estime.** C'est le seul utilisateur pour lequel le
système produit une **action immédiate et vérifiable** — curer un point avant la pluie. Les autres
parcours produisent de l'information. Celui-ci produit un effet mesurable, et c'est probablement
l'argument le plus concret face au PARU et à une mairie.

---

## P5 — Un décideur institutionnel (ONPC ou tutelle)

**Situation.** Reçoit, parmi d'autres signaux, une recommandation de déclenchement par quartier.
Sa responsabilité est engagée par la décision d'alerter.

**Ce dont il a besoin.** Savoir d'où vient le signal, sur quelles données il repose, quel est son
taux d'erreur **dans les deux sens**, et qui répond si le système se trompe.

**Ce qu'il impose au système.**
- Le taux de **non-détection** doit être publié aussi clairement que le taux de détection.
- La provenance et l'ancienneté de chaque donnée doivent être visibles (d'où la péremption à 30 jours).
- Le système doit se présenter comme **un signal parmi d'autres**, jamais comme une autorité.
- Les conditions d'un usage réel — convention, responsabilité, exploitation — doivent être écrites
  (risque R-P4, aujourd'hui non couvert).

---

## Ce que les personas ont changé

Récapitulatif des conséquences de conception, à reprendre dans le dossier de conception (phase 6) :

| Décision de conception | Imposée par | État dans le système |
|---|---|---|
| Le SMS est le canal principal, pas un repli | P1 | Implémenté (S15), mais le README présente Telegram et SMS au même niveau — à corriger |
| Le message porte une consigne d'action | P1 | Implémenté (S11, page prévention liée aux alertes) |
| Plafonnement du nombre d'alertes | P1 | Implémenté (S13) |
| Parcours relais sans compte, léger, en 2G | P2 | Implémenté (S19) ; **la légèreté en 2G n'a jamais été mesurée** |
| Retour visible au relais après un relevé | P2 | Partiel (page de remerciement) ; le statut du secteur ne lui est pas montré |
| Incitation fondée sur la fiabilité, pas le volume | P2 | **Non traité** — à écrire comme règle avant toute incitation |
| Écran de validation montrant les entrées du score | P3 | Implémenté (S8, S28) |
| Traçabilité horodatée des décisions d'opérateur | P3 | Implémenté (S17) |
| Liste de curage ordonnée et imprimable | P4 | Implémenté ; **le caractère imprimable et le plafonnement par capacité d'équipe sont à vérifier** |
| Publication du taux de non-détection | P5 | **Non traité** — 3/11 figure dans le README mais n'est pas mis en avant |
| Conditions d'usage réel écrites | P5 | **Non traité** (risque R-P4) |

Quatre lacunes apparaissent ainsi, dont aucune n'était identifiée avant ce travail : l'incitation
aux relais, le retour au relais, la mise en avant du taux de non-détection, et les conditions
d'exploitation.
