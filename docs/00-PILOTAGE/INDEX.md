# AquaSentinelle CI — Index général du projet

**Projet APP3 2026-2027 — ESATIC**
Sujet officiel : *Technologies numériques intelligentes au service de la prévention et de la
gestion des risques d'inondation en Côte d'Ivoire.*

> **Ce fichier est la porte d'entrée du projet.** Toute personne qui arrive sur le projet
> (membre de l'équipe, encadreur, jury) commence ici. Chaque document produit doit être
> référencé dans ce tableau, sinon il n'existe pas.

Dernière mise à jour : **12 décembre 2026** (livrables M4 T19/T20 refaits après revue des branches GitHub; T31 avancée dans l'interface publique).

> 📌 **À lire en premier, depuis le recadrage du 10 novembre 2026 :**
> [compte rendu de pilotage du 1ᵉʳ décembre](COMPTES_RENDUS/2026-12-01.md) ·
> [revue géomatique T46](REVUE_GEOMATIQUE_T46.md) ·
> [décisions DEC-27 à DEC-33](JOURNAL_DECISIONS.md) ·
> [risques R-C1 à R-C10](REGISTRE_RISQUES.md).
>
> Échéance passée, conservée pour mémoire : évaluation de parcours du 27 octobre 2026 —
> [dossier de maîtrise](../09-LIVRAISON-SOUTENANCE/evaluation-parcours-2026-10-27.md).

---

## 1. En une phrase

AquaSentinelle CI est un **outil d'aide à la décision pour la prévention** des inondations et des
glissements de terrain dans les 13 communes du District d'Abidjan. Il répond à une question simple :
*« ma maison est-elle dans une zone basse ou sur une pente à évacuer ? »* — par une carte des zones à
risque au niveau du bâtiment avec une fiche « pourquoi ici », et un tableau de bord des communes à
traiter en priorité pour les services techniques et la protection civile.

> **Ce que ce projet n'est plus, depuis le 10 novembre 2026.** L'axe est la prévention, avec une
> attention portée à l'anticipation à 48 heures (DEC-27). La gestion de crise n'est plus
> développée. Le *carnet de santé des caniveaux* — point peint, QR code, photo cadrée,
> classification par IA — reste en place et testé, mais comme **donnée locale au second plan**,
> plus comme cœur du projet ni comme innovation revendiquée (DEC-28). Les documents des sections 1
> à 9 datent d'avant ce recadrage et sont à relire sous cet angle.

Positionnement assumé : **nous ne sommes pas un système d'alerte concurrent** du Cell Broadcast,
de la SODEXAM ou du PARU. Voir [Positionnement et innovation](../99-SOURCES/README.md).

## 2. Cadre, équipe et échéances

**Visée : professionnelle et transmissible** (DEC-25). Ce projet n'est pas conduit comme un exercice
académique. À l'issue de l'APP3, la suite pourra être poursuivie par l'équipe ou **confiée à une
institution**. Les livrables doivent donc permettre la **reprise par un tiers** — ce qui exige
*davantage* de traçabilité et de documentation qu'un simple rapport de soutenance, pas moins.

Conséquence concrète : s'ajoutent aux livrables académiques une documentation de reprise, les
limites connues écrites, une conformité aux données personnelles (cadre ARTCI), les conditions d'un
déploiement réel, un chiffrage, et une licence. Voir DEC-25 au
[journal de décisions](JOURNAL_DECISIONS.md).

### Équipe — 5 membres

| Membre | Responsabilité |
|---|---|
| **Ebahn** | Chef de groupe. Dossiers et documentation de reprise. Avec Touré : API, recherche, intégration |
| **Touré** | API, recherche, intégration de nouvelles fonctionnalités |
| **Phineas** | Partie IoT |
| **Abdoulaye** | Partie IoT, puis renfort design et graphisme |
| **Fatim** | Design et graphisme |

⚠️ Réserve ouverte (DEC-22) : deux membres sur cinq sont affectés à l'IoT, le bloc que le projet a
lui-même rendu optionnel (DEC-04). Réaffectation vers la couche terrain à arbitrer.

### Échéances

| Échéance | Date | Objet |
|---|---|---|
| **Évaluation de parcours** | **mardi 27 octobre 2026** | Connaître le projet dans son entièreté, fonctionnalités comprises |
| Soutenance collective | environ fin janvier 2027, à confirmer | Rapport structuré + démonstration |

⚠️ Contrainte saisonnière (DEC-19) : sur les 53 inondations datées du projet, **aucune entre
novembre et février**. La campagne de terrain pourra valider le protocole, mais pas l'hypothèse de
recherche.

## 3. État d'avancement par phase

Légende : ✅ fait et documenté · 🟡 fait en substance, document académique manquant ·
🔴 à produire · ⬜ non commencé

| Phase | Objet | État | Document de référence |
|---|---|---|---|
| 0 | Pilotage et gouvernance | 🟡 | [État des lieux](ETAT_DES_LIEUX.md), [Journal de décisions](JOURNAL_DECISIONS.md), [Registre des risques](REGISTRE_RISQUES.md), [Traçabilité](MATRICE_TRACABILITE.md) |
| 1 | Cadrage (problématique, objectifs, périmètre) | 🟡 | [01-CADRAGE](../01-CADRAGE/) — fiche de cadrage à formaliser |
| 2 | Contexte et étude de l'existant | 🟡 | [02-EXISTANT](../02-EXISTANT/) — matière complète, à mettre en forme |
| 3 | Parties prenantes, besoins, exigences | 🟢 | [Parties prenantes](../03-BESOINS/parties-prenantes.md) · [Personas](../03-BESOINS/personas.md) · [Cas d'utilisation](../03-BESOINS/cas-utilisation.md) · [Exigences](../03-BESOINS/exigences.md) |
| 4 | Étude de faisabilité et scénarios | 🟡 | [04-FAISABILITE](../04-FAISABILITE/) |
| 5 | Cahier des charges et planification | 🟡 | [05-CAHIER-DES-CHARGES](../05-CAHIER-DES-CHARGES/) |
| 6 | Conception fonctionnelle et technique | 🟡 | [Architecture historique](../06-CONCEPTION/architecture.md) · [Modèle historique](../06-CONCEPTION/modele-donnees.md) · [Architecture prévention T20](../06-CONCEPTION/architecture-v2.md) · [Modèle prévention T19](../06-CONCEPTION/modele-donnees-v2.md) · [Diagrammes](../06-CONCEPTION/diagrammes.md) · [API et sécurité](../06-CONCEPTION/api.md) |
| 7 | Réalisation du prototype | ✅ | [07-REALISATION](../07-REALISATION/) + code dans `/app`, `/src`, `/scripts` |
| 8 | Tests, validation, évaluation | 🟡 | [08-TESTS](../08-TESTS/) — 48 tests et résultats chiffrés, plan de tests absent |
| 9 | Documentation, livraison, soutenance | 🟡 | [Dossier de maîtrise du 27/10](../09-LIVRAISON-SOUTENANCE/evaluation-parcours-2026-10-27.md) · [09-LIVRAISON-SOUTENANCE](../09-LIVRAISON-SOUTENANCE/) |

**Lecture de ce tableau :** le projet est inversé par rapport à une démarche normale. La
réalisation (phase 7) est très avancée alors que les phases 3 et 6, qui devraient la justifier,
n'existent pas sur le papier. Le diagnostic complet et le plan de redressement sont dans
[ETAT_DES_LIEUX.md](ETAT_DES_LIEUX.md).

## 4. Documents de pilotage permanents

Ces quatre documents vivent pendant tout le projet et sont mis à jour en continu, pas une
seule fois.

| Document | À quoi il sert | Quand on l'ouvre |
|---|---|---|
| [ETAT_DES_LIEUX.md](ETAT_DES_LIEUX.md) | Ce qui est fait, ce qui manque, dans quel ordre rattraper | À chaque début de séance de travail |
| [JOURNAL_DECISIONS.md](JOURNAL_DECISIONS.md) | Chaque choix technique ou de périmètre, sa raison, ses alternatives | Dès qu'une décision est prise ou revue |
| [REGISTRE_RISQUES.md](REGISTRE_RISQUES.md) | Risques académiques, techniques, éthiques, et leur traitement | En revue hebdomadaire |
| [MATRICE_TRACABILITE.md](MATRICE_TRACABILITE.md) | Le lien besoin → exigence → fonctionnalité → code → test | Avant d'écrire la moindre ligne de code nouvelle |

## 5. Organisation des dossiers

    docs/
      00-PILOTAGE/            pilotage permanent (les 4 documents ci-dessus)
      01-CADRAGE/             problématique, objectifs, périmètre, hypothèses
      02-EXISTANT/            contexte ivoirien, dispositifs existants, positionnement
      03-BESOINS/             parties prenantes, personas, cas d'utilisation, exigences EF/ENF
      04-FAISABILITE/         faisabilité technique, financière, données ; scénarios comparés
      05-CAHIER-DES-CHARGES/  cahier des charges, backlog, planning, responsabilités
      06-CONCEPTION/          UML, modèle de données, architecture, maquettes
      07-REALISATION/         décisions de développement, journal d'itérations
      08-TESTS/               stratégie, plan, résultats, bilan de validation
      09-LIVRAISON-SOUTENANCE/ guide utilisateur, doc technique, rapport, support
      99-SOURCES/             documents de travail d'origine et bibliographie

Le code reste à la racine du dépôt (`app/`, `src/`, `scripts/`, `ia/`, `firmware/`, `tests/`).

## 6. Règles de tenue du projet

1. **Un document = un fichier Markdown dans le dépôt.** Les `.docx` et `.pdf` servent à rendre,
   pas à travailler : ils ne se versionnent pas, ne se comparent pas et se perdent.
2. **Tout document est référencé dans cet index**, sinon il est considéré inexistant.
3. **Toute décision passe par le journal de décisions**, avec sa date et son auteur.
4. **Toute nouvelle fonctionnalité part d'une ligne de la matrice de traçabilité**, pas d'une idée
   en séance.
5. **Séparer systématiquement** : fait établi · à vérifier · hypothèse de travail · décision
   validée · recommandation · limite connue.
6. **Aucun chiffre sans source.** Un chiffre sans référence vérifiable ne figure pas dans un
   livrable.
