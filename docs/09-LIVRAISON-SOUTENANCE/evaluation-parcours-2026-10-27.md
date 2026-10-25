# Dossier de maîtrise — évaluation de parcours du mardi 27 octobre 2026

**À lire par les 5 membres de l'équipe avant mardi.** Objectif de l'exercice : connaître le projet
dans son entièreté, ses fonctionnalités et ce qui va avec. Ce document est fait pour être lu en
une fois, puis relu la veille.

**Règle d'or de l'exercice :** ne jamais présenter comme acquis ce qui ne l'est pas. Un projet dont
l'équipe connaît ses propres limites inspire plus confiance qu'un projet présenté comme parfait.
Annoncez vos faiblesses avant qu'on vous les oppose — c'est votre position la plus forte.

> **Complément disponible depuis le 25 octobre :** l'[analyse des besoins](../03-BESOINS/README.md)
> (parties prenantes, personas, 23 cas d'utilisation, 38 exigences fonctionnelles et 20 non
> fonctionnelles). Si l'évaluation porte sur la **démarche** autant que sur les fonctionnalités,
> c'est là que se trouve la réponse. À retenir en une phrase : *aucune fonctionnalité n'est
> orpheline, mais 11 exigences ne sont couvertes par aucune fonctionnalité* — et nous savons
> lesquelles.

---

## 1. Le projet en 60 secondes

> AquaSentinelle CI est une **couche de données de proximité** pour la prévention des inondations
> en Côte d'Ivoire. Elle mesure ce qu'aucun dispositif national ne mesure aujourd'hui : **l'état
> réel des caniveaux, quartier par quartier, au jour le jour**. Des points de contrôle peints avec
> un QR code sont relevés par des relais de quartier, qui envoient une photo cadrée ; un modèle de
> vision estime le niveau d'obstruction ; et cet état module les seuils d'alerte pluie du quartier.
> Le système couvre 18 villes, croise cinq sources de pluie et prévoit aussi les crues de fleuve
> à sept jours.

**La phrase à ne pas dire :** « nous avons créé un système d'alerte aux inondations ».
**La phrase à dire :** « nous proposons une donnée qui manque aux systèmes d'alerte existants ».

## 2. Le problème, et pourquoi il est réel

Les inondations urbaines d'Abidjan saturent les canalisations en quelques minutes. Les dispositifs
existants savent prévoir la pluie (SODEXAM, Vigiclimm), cartographier l'exposition (plateforme
UNDRR), construire du drainage (PARU) et diffuser une alerte à tout le pays (Cell Broadcast, depuis
2025). **Aucun ne sait si un caniveau donné est bouché ce matin.** Or deux quartiers recevant la
même pluie ne courent pas le même risque selon l'état de leur drainage.

C'est là que se situe notre apport, et c'est la seule chose que nous revendiquons.

## 3. Ce que fait le système — les quatre parcours

À connaître dans l'ordre, parce que c'est la façon la plus simple de raconter le projet.

**Le relais de quartier** scanne le QR code peint sur un point de contrôle, prend une photo cadrée
sur le repère peint, répond à deux ou trois questions (eau stagnante ? déchets visibles ?). Le
serveur horodate la photo, efface ses métadonnées, floute les visages. Un modèle de vision estime
le pourcentage d'obstruction et en déduit une classe : propre, partiel, bouché.

**Le système** collecte la pluie observée et prévue (CHIRPS, Open-Meteo, cinq modèles de prévision,
pluviomètres des relais), calcule chaque heure un score vert / orange / rouge par zone, et abaisse
les seuils jusqu'à 15 % quand des caniveaux en amont sont bouchés. Il prévoit en parallèle les crues
de fleuve à sept jours via GloFAS.

**L'opérateur** voit la carte, valide les signalements, et **doit valider toute alerte rouge** avant
l'envoi — escalade automatique après 15 minutes. L'orange part automatiquement.

**L'habitant** reçoit l'alerte par SMS ou Telegram, consulte la carte publique (niveaux,
signalements vérifiés, lieux sûrs), lit les consignes de prévention, peut signaler un danger avec
photo et position, ou demander de l'aide — **la page renvoie d'abord vers le 180.**

## 4. Les fonctionnalités, par bloc

35 fonctionnalités logicielles, 9 matérielles, 10 IoT optionnelles. Personne ne doit les réciter :
il faut connaître **les blocs** et savoir dans quel bloc tombe une question.

| Bloc | Ce qu'il contient | État |
|---|---|---|
| Collecte de la pluie | CHIRPS, Open-Meteo, IMERG, 5 modèles de prévision, pluviomètres de quartier, rejeu historique | Fait |
| Score de risque | Règles par seuils, abaissement par caniveaux bouchés, traçabilité des entrées et de la version des règles | Fait et testé |
| Crues de fleuve | GloFAS, 6 fleuves, seuils calibrés sur 1984-2025, 7 jours d'avance | Fait |
| Alertes | Messages par niveau et par langue, validation humaine du rouge, escalade, anti-doublon, plafond par abonné, journal des envois | Fait et testé |
| Canaux | SMS (Africa's Talking ou passerelle Android), Telegram, abonnés avec consentement et numéros chiffrés | Fait et testé |
| Points de contrôle | Identifiants, QR codes, planche à imprimer, parcours relais, photo nettoyée, fiabilité des relais, recoupement, péremption à 30 jours | Fait côté logiciel, **rien de posé sur le terrain** |
| IA sur photos | Second regard Gemma (local, Ollama), étiquetage à deux, kappa de Cohen, matrice de confusion | Fait, **mesuré sur 11 photos seulement** |
| MobileNetV3 (S25) | Entraînement, export ONNX, inférence embarquée | ⚠️ **Code présent, aucun modèle dans le dépôt — à clarifier avant mardi** |
| Fonctions citoyennes | Carte publique, signalements recoupés à 300 m, page prévention, demande d'aide avec suivi | Fait et testé |
| Curage préventif | Pluie forte prévue + points bouchés → liste des points à curer avant la pluie | Fait et testé |
| Socle | PostgreSQL/PostGIS, API FastAPI, Docker, 33 tests automatiques | Fait |
| Capteurs IoT | API capteurs avec clé par appareil, alerte de silence, simulateur, programme ESP32 | Code prêt, **aucun capteur posé (choix assumé)** |
| Évaluation de l'hypothèse (S35) | Comparaison avec et sans la variable caniveaux | **Non faite — exige une saison de relevés** |

## 5. Les chiffres à connaître — et leur limite, toujours énoncée avec eux

Ne donnez jamais un de ces chiffres sans la phrase qui le relativise. C'est ce qui vous distinguera.

| Chiffre | Ce qu'il dit | La limite à dire dans la même phrase |
|---|---|---|
| **8 inondations détectées sur 11** au seuil orange 70 mm | La règle fonctionne | 11 événements confirmés seulement (sur 15 documentés) : l'échantillon est trop petit pour conclure |
| **3 inondations sur 11 non détectées** | Notre taux d'échec | À annoncer nous-mêmes : ce sont des orages d'une à deux heures, et un cas à 0 mm de pluie (canal bouché) |
| **2,8 jours d'alerte par mois** en saison | Le coût en fausses alertes | C'est beaucoup : l'usure de la confiance est un risque réel du projet |
| **Règle 8/11 contre forêt aléatoire 4/11** | Nous avons mesuré avant de choisir | À nombre d'alertes égal. C'est pourquoi nous avons gardé la règle |
| **7 crues de fleuve sur 9** détectées | GloFAS fonctionne | Seuil choisi sur ces 9 crues : il reste à revoir. Les barrages ne sont que partiellement modélisés |
| **9 photos sur 11 bien classées**, 6 hors sujet sur 6 détectées | L'IA de vision est prometteuse | 11 photos libres trouvées sur Wikimedia, pas nos photos : à remesurer |
| **18 villes couvertes** | Le projet répond à l'échelle du sujet | Seule Abidjan a des seuils calibrés ; les 17 autres sont transposés et **provisoires** |
| **Latence cible < 60 s** | Objectif de conception | Annoncée mais **jamais mesurée** : à mesurer avant de l'affirmer |

## 6. Les six décisions à savoir défendre

Chacun doit pouvoir expliquer celles-ci. Le détail est dans
[le journal de décisions](../00-PILOTAGE/JOURNAL_DECISIONS.md).

1. **Pourquoi pas d'apprentissage automatique pour le risque ?** (DEC-02) Parce que nous l'avons
   testé et qu'il perd : 4/11 contre 8/11. La règle est aussi explicable et auditable, ce qui
   compte pour une décision d'alerte.
2. **Pourquoi si peu d'IoT, alors que le sujet en parle ?** (DEC-04) Budget, vol, et surtout
   doublon : le PARU installe déjà un réseau de capteurs financé par la Banque mondiale. Nos
   « capteurs », ce sont les relais de quartier.
3. **Pourquoi peindre plutôt qu'installer ?** (DEC-06) Un objet sans valeur de revente ne se vole
   pas. Et le repère peint donne au modèle de vision une référence de taille, ce qu'une photo libre
   n'offre pas.
4. **Pourquoi l'alerte rouge attend un humain ?** (DEC-10) Parce qu'une fausse alerte de masse coûte
   plus cher qu'un délai de 15 minutes.
5. **Pourquoi l'humidité du sol a-t-elle été écartée ?** (DEC-03) +1 événement pour +0,7 fausse
   alerte par mois, et le sol était sec avant le glissement de Mossikro. Non concluant.
6. **Pourquoi se dire complémentaire et non concurrent ?** (DEC-05) Parce que le Cell Broadcast
   fait mieux que nous sur la diffusion, et que nous l'avons constaté nous-mêmes.

## 7. Les limites à annoncer spontanément

- **L'hypothèse centrale du projet n'est pas vérifiée.** Que l'état des caniveaux améliore la
  prévision est une hypothèse testable, pas un résultat. Nous avons construit le protocole pour la
  tester ; nous ne l'avons pas encore testée.
- **Rien n'est posé sur le terrain à ce jour.** Toute la chaîne logicielle existe et est testée,
  mais aucun point de contrôle n'est peint.
- **Tous nos résultats reposent sur de très petits échantillons.**
- **Nous n'avons pas rencontré de parties prenantes.** Nos besoins sont déduits de sources
  documentaires. C'est une limite de méthode, assumée, et prévue pour être comblée.
- **Le prototype n'est pas un système de sécurité publique.** Il ne doit pas être présenté comme
  utilisable en l'état par une population.

## 8. Questions probables et réponses

**« En quoi êtes-vous différents du Cell Broadcast / du PARU / de la SODEXAM ? »**
Nous ne diffusons pas mieux qu'eux et nous ne le prétendons pas. Nous produisons une donnée qu'ils
n'ont pas : l'état du drainage au niveau du quartier. Notre score devient une recommandation de
déclenchement par quartier, et nos relevés indiquent au PARU où curer en priorité.

**« Où est l'intelligence artificielle ? »**
Pas dans la prédiction du risque — nous l'y avons testée et écartée sur mesure. Elle est dans la
vision par ordinateur appliquée aux photos de caniveaux, qui est précisément notre apport.

**« Comment savez-vous qu'un relais ne ment pas ? »**
Un statut « bouché » n'est validé que par deux sources indépendantes ou par un relais dont la
fiabilité passée est bonne (score de Laplace). L'horodatage vient du serveur. Les statuts de plus
de 30 jours passent en gris. Et l'IA ne valide jamais seule : elle renvoie en vérification humaine.

**« Et si vous n'alertez pas et que l'inondation arrive ? »**
C'est notre risque le plus grave et nous le mesurons : 3 cas sur 11. C'est pourquoi nous nous
positionnons en complément d'un dispositif national, jamais en remplacement, et pourquoi la page
d'aide renvoie d'abord vers le 180.

**« Avez-vous le droit de traiter ces données ? »**
Numéros chiffrés, consentement explicite, désabonnement par STOP, métadonnées de photos effacées,
visages floutés. **Ce qui manque et que nous devons dire : une politique écrite de conservation et
de suppression, et une vérification au regard du cadre ARTCI.**

**« Combien ça coûte ? »**
À chiffrer — nous ne l'avons pas fait. La conception vise le très faible coût (peinture et pochoir
plutôt que matériel, passerelle SMS sur téléphone Android plutôt qu'API payante, hébergement
Docker sur une petite machine), mais un chiffrage reste à produire.

**« Qui exploiterait le système ? »**
Question ouverte, et elle est devant nous : soit l'équipe poursuit, soit le dossier est transmis à
une institution. C'est pourquoi nous produisons une documentation de reprise, pas seulement un
rapport.

## 9. Qui répond à quoi, mardi

Chacun doit connaître tout le projet, mais chacun doit **prendre la main** sur son domaine.

| Membre | Rôle dans l'équipe | Prend la main sur |
|---|---|---|
| **Ebahn** (chef de groupe) | Dossiers et documentation de reprise ; API, recherche, intégration | Vision d'ensemble, problématique, positionnement face à l'existant, décisions et leurs justifications, démarche projet |
| **Touré** | API, recherche, intégration | Architecture technique, API, sources de données et leurs limites, score de risque, tests |
| **Phineas** | IoT | Protocole terrain des points de contrôle, conception anti-vol, capteurs et leurs limites, firmware ESP32 |
| **Abdoulaye** | IoT, puis renfort design | Chaîne de la photo (cadrage, repère, horodatage serveur), interfaces du parcours relais |
| **Fatim** | Design et graphisme | Parcours utilisateur par rôle, lisibilité des alertes, accessibilité et contraintes de connexion, design system |

**Point à régler avant mardi.** Deux personnes sur cinq sont affectées à l'IoT, c'est-à-dire au
bloc que le projet a lui-même décidé de rendre optionnel et de sacrifier en premier (DEC-04), et
qui fait doublon avec le PARU. Le glissement d'Abdoulaye vers le design le confirme dans les faits.
Si un évaluateur le remarque, mieux vaut avoir la réponse : soit l'IoT est réellement remis au
centre et il faut le justifier, soit Phineas prend la **couche terrain** (points peints, pochoirs,
protocole, gabarit de cadrage) — ce qui est le cœur de l'innovation et un domaine bien plus
défendable que trois capteurs non posés.

## 10. Ce qu'il ne faut pas dire

- « Notre système alerte les populations d'Abidjan. » → Il le ferait, en prototype. Rien n'est
  déployé, aucune convention n'existe.
- « L'IA prédit les inondations. » → Non. Des règles calculent un score ; l'IA classe des photos.
- « Nous avons 95 % de précision. » → Ce chiffre n'existe pas. Les vrais sont au point 5.
- « Nous avons couvert 18 villes. » → Nous avons des seuils provisoires pour 17 d'entre elles.
- « Les capteurs sont installés. » → Aucun capteur n'est posé, et c'est un choix.
- « Nous avons interrogé les populations. » → Non. Nos besoins sont déduits de sources écrites.

---

## Avant mardi — trois choses à faire

1. **Clarifier S25** (le modèle MobileNet) : entraîné et égaré, ou jamais entraîné ? Si le modèle
   n'existe pas, le dire ainsi plutôt que de laisser le README l'annoncer.
2. **Faire tourner la démonstration une fois en conditions réelles** :
   `docker compose up -d --build`, puis `python scripts/verifier_bout_en_bout.py`. Six dépendances
   externes peuvent tomber ; il vaut mieux le découvrir ce soir que mardi.
3. **Chacun lit ce document en entier**, et chacun s'entraîne à répondre aux questions du point 8
   sur son domaine du point 9.
