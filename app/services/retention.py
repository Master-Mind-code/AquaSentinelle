"""Suppression des données personnelles arrivées au terme de leur conservation (DEC-36, T67).

Avant le 02/01/2027, **rien n'était jamais supprimé** : le contact chiffré d'une personne
désabonnée restait en base indéfiniment. Ce module applique les durées de
``config/retention.yaml`` — aucune n'est écrite ici.

Quatre pièges, trouvés par une revue de sécurité le 02/01/2027 sur la première version de ce
module, et traités ici. Ils sont documentés parce qu'ils sont faciles à réintroduire :

1. **Le chemin des photos n'est pas un nom de fichier.** ``observation.photo_chemin`` vaut
   ``"<point_id>/<uuid>.jpg"`` et une photo de signalement est rangée sous ``signalements/``.
   La première version réduisait le chemin à son nom et avalait le ``FileNotFoundError`` : elle
   **n'aurait effacé aucun fichier** tout en déclarant l'avoir fait. Un contrôle qui passe au vert
   sans rien faire est traité comme un défaut bloquant (DEC-33).
2. **Une clé étrangère peut annuler toute la purge.** ``envoi.abonne_id`` référence ``abonne`` sans
   ``ON DELETE`` : un abonné ayant reçu un seul message faisait échouer le ``DELETE``, donc la
   transaction entière, donc la purge de tout le monde. Les envois sont détachés d'abord, et chaque
   catégorie tourne dans son propre point de reprise.
3. **Effacer un contact ne suffit pas à anonymiser une demande d'aide.** La description libre, le
   repère de lieu et la position d'une personne bloquée chez elle l'identifient aussi sûrement que
   son numéro.
4. **Un signalement n'est pas anonyme.** ``signalement.relais_id`` le relie à une personne
   identifiée. Le fichier de configuration affirmait le contraire : c'était faux, et corrigé.

Une seconde revue, le même jour, en a relevé trois de plus, également traités :

5. **Le journal gardait la position d'une personne en détresse.** `aide.creer()` y écrivait la
   position GPS à cinq décimales. La demande est anonymisée à 90 jours, le journal conservé un an :
   la position y survivait 275 jours. Le journal ne porte plus que la zone.
6. **Le pseudo d'un relais est le nom d'utilisateur Telegram**, donc un identifiant direct. Il est
   remplacé par `relais-<id>`, et non conservé comme l'affirmait la première version.
7. **Détacher une photo avant de l'avoir effacée la rendait orpheline** : le fichier restait sur le
   disque et plus rien ne permettait de le retrouver. L'ordre est inversé, voir ci-dessous.

**Trois temps, dans cet ordre, et l'ordre est le correctif :** :func:`purger` agit en base ;
:func:`photos_a_effacer` dit quels fichiers sont au terme **sans rien détacher** ;
:func:`effacer_fichiers` travaille sur le disque **après** validation ; :func:`detacher_photos`
ne met à nul que les références des fichiers réellement partis. Un fichier qu'on n'a pas su
effacer garde sa référence et sera repris au cycle suivant.
"""
from __future__ import annotations

from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import yaml
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import journaliser
from app.settings import ROOT, reglages

DOSSIER_SIGNALEMENTS = "signalements"


@lru_cache
def config() -> dict:
    return yaml.safe_load((ROOT / "config" / "retention.yaml").read_text(encoding="utf-8"))


def _limite(cle: str, aujourdhui: date) -> date:
    return aujourdhui - timedelta(days=int(config()[cle]))


def _abonnes(cx: Connection, limite: date) -> int:
    """Supprime la ligne entière. Les envois sont détachés d'abord, sinon la clé étrangère
    ferait échouer la purge de tout le monde à cause d'un seul abonné ayant reçu un message."""
    cx.execute(text("""
        UPDATE envoi SET abonne_id = NULL WHERE abonne_id IN (
            SELECT id FROM abonne WHERE NOT actif AND desabonne_le IS NOT NULL AND desabonne_le < :limite)
    """), {"limite": limite})
    return cx.execute(text("""
        DELETE FROM abonne WHERE NOT actif AND desabonne_le IS NOT NULL AND desabonne_le < :limite
    """), {"limite": limite}).rowcount


def _demandes_aide(cx: Connection, limite: date) -> int:
    """Anonymise une demande close : contact, description, repère de lieu et position.

    Ce qui reste — situation, zone, dates, statut — suffit à rendre compte de l'activité du
    service sans dire qui a demandé de l'aide, ni d'où.
    """
    return cx.execute(text("""
        UPDATE demande_aide
        SET contact_chiffre = NULL, description = NULL, lieu_texte = NULL,
            position = NULL, precision_m = NULL, note = NULL
        WHERE statut = 'close' AND maj_le < :limite
          AND (contact_chiffre IS NOT NULL OR description IS NOT NULL OR lieu_texte IS NOT NULL
               OR position IS NOT NULL OR note IS NOT NULL)
    """), {"limite": limite}).rowcount


def photos_a_effacer(cx: Connection, aujourdhui: date | None = None) -> list[str]:
    """Chemins des photos arrivées au terme, RELATIFS AU DOSSIER DES PHOTOS, tels qu'il faut les
    ouvrir : le chemin d'une observation porte déjà son sous-dossier, celui d'un signalement non.

    **Cette fonction ne détache rien.** La référence en base est le seul moyen de retrouver un
    fichier pour réessayer : la détacher avant d'avoir réussi à l'effacer rendrait la photo
    orpheline — présente sur le disque, inaccessible, jamais reprise. Le détachement se fait après,
    par :func:`detacher_photos`, et seulement pour les fichiers réellement partis.
    """
    limite = _limite("photos_jours", aujourdhui or date.today())
    return [r[0] for r in cx.execute(text("""
        SELECT photo_chemin FROM observation WHERE photo_chemin IS NOT NULL AND recu_le < :limite
        UNION ALL
        SELECT :prefixe || photo_chemin FROM signalement
        WHERE photo_chemin IS NOT NULL AND recu_le < :limite
    """), {"limite": limite, "prefixe": DOSSIER_SIGNALEMENTS + "/"})]


def detacher_photos(cx: Connection, partis: list[str]) -> int:
    """Met `photo_chemin` à nul pour les seuls fichiers qui ne sont plus sur le disque.

    Un fichier qu'on n'a pas su effacer garde sa référence et sera repris au cycle suivant.
    """
    if not partis:
        return 0
    prefixe = DOSSIER_SIGNALEMENTS + "/"
    sans_prefixe = [c[len(prefixe):] for c in partis if c.startswith(prefixe)]
    n = cx.execute(text("UPDATE observation SET photo_chemin = NULL WHERE photo_chemin = ANY(:c)"),
                   {"c": partis}).rowcount
    if sans_prefixe:
        n += cx.execute(text("UPDATE signalement SET photo_chemin = NULL WHERE photo_chemin = ANY(:c)"),
                        {"c": sans_prefixe}).rowcount
    journaliser(cx, "retention", f"photos detachees apres effacement : {n}")
    return n


def _signalements(cx: Connection, limite: date) -> int:
    """Délie un signalement ancien de la personne qui l'a envoyé.

    La carte publique garde le type, la position et la date — ce qui fait son utilité. Ce qui
    disparaît, c'est le lien vers le relais et la description libre, qui peuvent désigner quelqu'un.
    Le recoupement des signalements ne travaille que sur les signalements récents : il n'est pas
    affecté.
    """
    return cx.execute(text("""
        UPDATE signalement SET relais_id = NULL, description = NULL
        WHERE recu_le < :limite AND (relais_id IS NOT NULL OR description IS NOT NULL)
    """), {"limite": limite}).rowcount


def _relais_inactifs(cx: Connection, limite: date) -> int:
    """Anonymise un relais sans aucune activité depuis sa durée de conservation.

    **Le pseudo part aussi, et c'est une correction.** La première version le conservait en
    affirmant qu'il « ne désigne personne » : faux. `bot/telegram_bot.py` enregistre comme pseudo
    le `username` Telegram, ou à défaut le prénom — un identifiant direct. Il est remplacé par
    `relais-<id>`, valeur neutre qui satisfait la contrainte NOT NULL.

    Ce qui reste : les compteurs de fiabilité, dont le recoupement des signalements se sert et qui
    ne désignent personne.
    """
    return cx.execute(text("""
        UPDATE relais
        SET contact_chiffre = NULL, contact_empreinte = NULL, telegram_id = NULL,
            pseudo = 'relais-' || id
        WHERE (contact_chiffre IS NOT NULL OR contact_empreinte IS NOT NULL
               OR telegram_id IS NOT NULL OR pseudo <> 'relais-' || id)
          AND cree_le < :limite
          AND NOT EXISTS (SELECT 1 FROM observation o WHERE o.relais_id = relais.id AND o.recu_le >= :limite)
          AND NOT EXISTS (SELECT 1 FROM signalement s WHERE s.relais_id = relais.id AND s.recu_le >= :limite)
          AND NOT EXISTS (SELECT 1 FROM releve_pluviometre p WHERE p.relais_id = relais.id AND p.recu_le >= :limite)
    """), {"limite": limite}).rowcount


def _journal_aide_historique(cx: Connection) -> int:
    """Retire le lieu des lignes de journal « aide » écrites AVANT la correction du 02/01/2027.

    Corriger `aide.creer()` ne protège que les demandes à venir : les lignes déjà écrites portent
    encore la position GPS à cinq décimales ou le repère en clair. Une correction qui ne traite pas
    l'existant n'est qu'une moitié de correction.

    Idempotent : une ligne déjà caviardée ne correspond plus au motif. La fonction peut donc tourner
    à chaque cycle sans effet ni coût, et n'a pas besoin d'une migration à lancer une seule fois —
    qu'on oublierait de lancer sur une base déjà déployée.
    """
    return cx.execute(text(r"""
        UPDATE journal SET message = regexp_replace(message, ' \(.*\)$', '')
        WHERE type = 'aide' AND message ~ '^demande [0-9]+ : [^(]+ \(.+\)$'
    """)).rowcount


def purger(cx: Connection, aujourdhui: date | None = None) -> dict:
    """Applique les durées de conservation. Renvoie le bilan et les fichiers à effacer ensuite.

    Chaque catégorie tourne dans son propre point de reprise : l'échec de l'une ne doit pas
    empêcher les autres, sans quoi un seul incident suspend toute la politique de conservation.
    """
    aujourdhui = aujourdhui or date.today()
    bilan: dict = {}
    taches = (
        ("abonnes_supprimes", lambda: _abonnes(cx, _limite("abonnes_desabonnes_jours", aujourdhui))),
        ("demandes_anonymisees", lambda: _demandes_aide(cx, _limite("demandes_aide_closes_jours", aujourdhui))),
        ("signalements_delies", lambda: _signalements(cx, _limite("signalements_jours", aujourdhui))),
        ("relais_anonymises", lambda: _relais_inactifs(cx, _limite("relais_inactifs_jours", aujourdhui))),
        ("journal_purge", lambda: cx.execute(text("DELETE FROM journal WHERE le < :limite"),
                                            {"limite": _limite("journal_jours", aujourdhui)}).rowcount),
        ("journal_aide_caviarde", lambda: _journal_aide_historique(cx)),
    )
    for nom, action in taches:
        point = cx.begin_nested()
        try:
            bilan[nom] = action()
            point.commit()
        except Exception as e:
            point.rollback()
            bilan[nom] = f"echec: {type(e).__name__}"
    # Sous point de reprise comme les autres : une lecture qui échoue ne doit pas emporter les
    # catégories déjà traitées. Regression introduite le 02/01/2027 en séparant lecture et
    # détachement, relevée le jour même.
    point = cx.begin_nested()
    try:
        fichiers = photos_a_effacer(cx, aujourdhui)
        bilan["photos_au_terme"] = len(fichiers)
        point.commit()
    except Exception as e:
        point.rollback()
        fichiers = []
        bilan["photos_au_terme"] = f"echec: {type(e).__name__}"

    journaliser(cx, "retention", "purge : " + ", ".join(f"{c}={v}" for c, v in bilan.items()))
    return {**bilan, "fichiers_a_effacer": fichiers}


def effacer_fichiers(fichiers: list[str]) -> dict:
    """Efface les fichiers photo détachés. À appeler APRÈS validation de la transaction.

    Renvoie les effacements et les ÉCHECS : une photo qu'on n'a pas su effacer reste sur le disque
    alors que la base ne la connaît plus. Taire ce cas ferait croire la purge complète.
    Un fichier déjà absent n'est pas un échec : le but est qu'il ne reste rien.
    """
    dossier = Path(reglages().dossier_photos).resolve()
    efface, absents, echecs, partis = 0, 0, [], []
    for chemin in fichiers:
        f = (dossier / chemin).resolve()
        if not f.is_relative_to(dossier):   # un chemin venu de la base ne sort jamais du dossier
            echecs.append(chemin)
            continue
        try:
            f.unlink()
            efface += 1
            partis.append(chemin)
        except FileNotFoundError:
            absents += 1
            partis.append(chemin)          # deja absent : le but est qu'il ne reste rien
        except OSError:
            echecs.append(chemin)          # garde sa reference : repris au cycle suivant
    return {"effaces": efface, "deja_absents": absents, "echecs": len(echecs), "partis": partis}
