"""Suppression des données personnelles arrivées au terme de leur conservation (DEC-36, T67).

Avant le 02/01/2027, **rien n'était jamais supprimé** : le contact chiffré d'une personne
désabonnée restait en base indéfiniment. Ce module applique les durées de
``config/retention.yaml`` — aucune n'est écrite ici.

Deux temps, volontairement séparés :

* :func:`purger` agit en base, dans la transaction de l'appelant, et **renvoie** la liste des
  fichiers photo à effacer sans y toucher ;
* :func:`effacer_fichiers` fait le travail sur le disque, **après** que la transaction a été validée.

Les mélanger ferait perdre des fichiers si la transaction était annulée : les lignes pointeraient
alors vers des photos disparues.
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


@lru_cache
def config() -> dict:
    return yaml.safe_load((ROOT / "config" / "retention.yaml").read_text(encoding="utf-8"))


def _limite(cle: str, aujourdhui: date) -> date:
    return aujourdhui - timedelta(days=int(config()[cle]))


def purger(cx: Connection, aujourdhui: date | None = None) -> dict:
    """Applique les durées de conservation. Renvoie le bilan et les fichiers à effacer ensuite."""
    aujourdhui = aujourdhui or date.today()
    bilan: dict = {}

    bilan["abonnes_supprimes"] = cx.execute(text("""
        DELETE FROM abonne
        WHERE NOT actif AND desabonne_le IS NOT NULL AND desabonne_le < :limite
    """), {"limite": _limite("abonnes_desabonnes_jours", aujourdhui)}).rowcount

    bilan["demandes_anonymisees"] = cx.execute(text("""
        UPDATE demande_aide SET contact_chiffre = NULL
        WHERE statut = 'close' AND contact_chiffre IS NOT NULL AND maj_le < :limite
    """), {"limite": _limite("demandes_aide_closes_jours", aujourdhui)}).rowcount

    limite_photos = _limite("photos_jours", aujourdhui)
    fichiers = [r[0] for r in cx.execute(text("""
        SELECT photo_chemin FROM observation WHERE photo_chemin IS NOT NULL AND recu_le < :limite
        UNION ALL
        SELECT photo_chemin FROM signalement WHERE photo_chemin IS NOT NULL AND recu_le < :limite
    """), {"limite": limite_photos})]
    for table in ("observation", "signalement"):
        cx.execute(text(f"UPDATE {table} SET photo_chemin = NULL "
                        "WHERE photo_chemin IS NOT NULL AND recu_le < :limite"), {"limite": limite_photos})
    bilan["photos_detachees"] = len(fichiers)

    bilan["journal_purge"] = cx.execute(text("DELETE FROM journal WHERE le < :limite"),
                                        {"limite": _limite("journal_jours", aujourdhui)}).rowcount

    if any(bilan.values()):
        journaliser(cx, "retention", "purge : " + ", ".join(f"{c}={v}" for c, v in bilan.items() if v))
    return {**bilan, "fichiers_a_effacer": fichiers}


def effacer_fichiers(fichiers: list[str]) -> int:
    """Efface les fichiers photo détachés. À appeler APRÈS validation de la transaction.

    Un fichier déjà absent n'est pas une erreur : la base et le disque peuvent diverger, et le but
    est qu'il ne reste rien, pas de se plaindre qu'il ne restait déjà rien.
    """
    dossier = Path(reglages().dossier_photos).resolve()
    efface = 0
    for chemin in fichiers:
        f = (dossier / Path(chemin).name).resolve()
        if dossier not in f.parents:      # jamais d'effacement hors du dossier des photos
            continue
        try:
            f.unlink()
            efface += 1
        except FileNotFoundError:
            pass
    return efface
