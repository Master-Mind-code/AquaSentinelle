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

Deux temps, volontairement séparés : :func:`purger` agit en base et **renvoie** les fichiers à
effacer sans y toucher ; :func:`effacer_fichiers` fait le travail sur le disque, **après**
validation de la transaction. Les mélanger perdrait des fichiers si la transaction était annulée.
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


def _photos(cx: Connection, limite: date) -> list[str]:
    """Détache les photos et renvoie leur chemin RELATIF AU DOSSIER DES PHOTOS, tel qu'il faut
    l'ouvrir : le chemin d'une observation porte déjà son sous-dossier, celui d'un signalement non."""
    fichiers = [r[0] for r in cx.execute(text("""
        SELECT photo_chemin FROM observation WHERE photo_chemin IS NOT NULL AND recu_le < :limite
        UNION ALL
        SELECT :prefixe || photo_chemin FROM signalement
        WHERE photo_chemin IS NOT NULL AND recu_le < :limite
    """), {"limite": limite, "prefixe": DOSSIER_SIGNALEMENTS + "/"})]
    for table in ("observation", "signalement"):
        cx.execute(text(f"UPDATE {table} SET photo_chemin = NULL "
                        "WHERE photo_chemin IS NOT NULL AND recu_le < :limite"), {"limite": limite})
    return fichiers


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
    """Efface le contact d'un relais sans aucune activité depuis sa durée de conservation.

    Le pseudo et les compteurs de fiabilité restent : ils ne désignent personne et le recoupement
    s'en sert. Ce qui part, c'est ce qui permet de joindre la personne.
    """
    return cx.execute(text("""
        UPDATE relais SET contact_chiffre = NULL, contact_empreinte = NULL, telegram_id = NULL
        WHERE (contact_chiffre IS NOT NULL OR contact_empreinte IS NOT NULL OR telegram_id IS NOT NULL)
          AND cree_le < :limite
          AND NOT EXISTS (SELECT 1 FROM observation o WHERE o.relais_id = relais.id AND o.recu_le >= :limite)
          AND NOT EXISTS (SELECT 1 FROM signalement s WHERE s.relais_id = relais.id AND s.recu_le >= :limite)
          AND NOT EXISTS (SELECT 1 FROM releve_pluviometre p WHERE p.relais_id = relais.id AND p.recu_le >= :limite)
    """), {"limite": limite}).rowcount


def purger(cx: Connection, aujourdhui: date | None = None) -> dict:
    """Applique les durées de conservation. Renvoie le bilan et les fichiers à effacer ensuite.

    Chaque catégorie tourne dans son propre point de reprise : l'échec de l'une ne doit pas
    empêcher les autres, sans quoi un seul incident suspend toute la politique de conservation.
    """
    aujourdhui = aujourdhui or date.today()
    bilan: dict = {}
    fichiers: list[str] = []
    taches = (
        ("abonnes_supprimes", lambda: _abonnes(cx, _limite("abonnes_desabonnes_jours", aujourdhui))),
        ("demandes_anonymisees", lambda: _demandes_aide(cx, _limite("demandes_aide_closes_jours", aujourdhui))),
        ("signalements_delies", lambda: _signalements(cx, _limite("signalements_jours", aujourdhui))),
        ("relais_anonymises", lambda: _relais_inactifs(cx, _limite("relais_inactifs_jours", aujourdhui))),
        ("journal_purge", lambda: cx.execute(text("DELETE FROM journal WHERE le < :limite"),
                                            {"limite": _limite("journal_jours", aujourdhui)}).rowcount),
    )
    for nom, action in taches:
        point = cx.begin_nested()
        try:
            bilan[nom] = action()
            point.commit()
        except Exception as e:
            point.rollback()
            bilan[nom] = f"echec: {type(e).__name__}"
    point = cx.begin_nested()
    try:
        fichiers = _photos(cx, _limite("photos_jours", aujourdhui))
        bilan["photos_detachees"] = len(fichiers)
        point.commit()
    except Exception as e:
        point.rollback()
        bilan["photos_detachees"] = f"echec: {type(e).__name__}"

    journaliser(cx, "retention", "purge : " + ", ".join(f"{c}={v}" for c, v in bilan.items()))
    return {**bilan, "fichiers_a_effacer": fichiers}


def effacer_fichiers(fichiers: list[str]) -> dict:
    """Efface les fichiers photo détachés. À appeler APRÈS validation de la transaction.

    Renvoie les effacements et les ÉCHECS : une photo qu'on n'a pas su effacer reste sur le disque
    alors que la base ne la connaît plus. Taire ce cas ferait croire la purge complète.
    Un fichier déjà absent n'est pas un échec : le but est qu'il ne reste rien.
    """
    dossier = Path(reglages().dossier_photos).resolve()
    efface, absents, echecs = 0, 0, []
    for chemin in fichiers:
        f = (dossier / chemin).resolve()
        if not f.is_relative_to(dossier):   # un chemin venu de la base ne sort jamais du dossier
            echecs.append(chemin)
            continue
        try:
            f.unlink()
            efface += 1
        except FileNotFoundError:
            absents += 1
        except OSError:
            echecs.append(chemin)
    return {"effaces": efface, "deja_absents": absents, "echecs": len(echecs)}
