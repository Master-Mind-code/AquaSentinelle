"""Veille à 72 heures sur les 13 communes du District (T59, 02/01/2027).

Ce module joint les deux moitiés que le projet possédait sans les croiser :

* **quand** — la prévision de pluie (maximum de cinq modèles), avec les seuils calibrés sur
  11 événements constatés, déjà utilisés par ``app/services/score.py`` ;
* **où** — la susceptibilité du terrain par commune (carte v0), dont la validation T55 est
  **négative pour l'inondation** et qui n'est donc citée qu'à titre d'exposition ;
* **pourquoi** — l'état d'évacuation des eaux relevé sur le terrain, que T55 a désigné comme
  l'information manquante.

Aucune pondération n'est appliquée entre les trois : le classement suit la règle déclarée dans
``config/veille.yaml`` (niveau de pluie, puis population exposée). Inventer un score composé
donnerait une précision que rien ne valide.

Lecture seule : ce module n'écrit rien. Tous les paramètres viennent de ``config/veille.yaml``
et tous les seuils de ``config/zones.yaml`` — aucune valeur numérique n'est écrite ici.
"""
from __future__ import annotations

from datetime import date, timedelta
from functools import lru_cache

import yaml
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.services import zones_risque as zr
from app.services.score import part_caniveaux_bouches
from app.settings import ROOT, seuils_zone
from src.risk import ORANGE, ROUGE, VERT, score

SOURCE_PREVISION = "prevision_max"
NIVEAUX_A_SURVEILLER = (ORANGE, ROUGE)
_RANG = {ROUGE: 3, ORANGE: 2, VERT: 1}
SANS_DONNEE = ("Aucune prévision de pluie disponible pour cette commune : la collecte n'a pas encore "
               "tourné, ou l'API de prévision n'a pas répondu. Absence de donnée n'est pas absence "
               "de risque.")


@lru_cache
def config() -> dict:
    return yaml.safe_load((ROOT / "config" / "veille.yaml").read_text(encoding="utf-8"))


def _prevision(cx: Connection, zone_id: str, debut: date, fin: date) -> tuple[float | None, date | None, int]:
    """(pluie maximale prévue en mm, jour du pic, nombre de jours couverts) sur la fenêtre."""
    r = cx.execute(text("""
        SELECT max(pluie_mm) AS mm, count(*) AS jours,
               (SELECT jour FROM mesure_pluie m2
                 WHERE m2.zone_id = m1.zone_id AND m2.source = m1.source AND m2.jour BETWEEN :d AND :f
                 ORDER BY m2.pluie_mm DESC, m2.jour LIMIT 1) AS pic
        FROM mesure_pluie m1
        WHERE zone_id = :z AND source = :s AND jour BETWEEN :d AND :f
        GROUP BY zone_id, source
    """), {"z": zone_id, "s": SOURCE_PREVISION, "d": debut, "f": fin}).first()
    if r is None or r.mm is None:
        return None, None, 0
    return float(r.mm), r.pic, int(r.jours)


def _quand(cx: Connection, commune_id: str, debut: date, fin: date) -> dict:
    """Composante temporelle : ce que la prévision annonce, et avec quels seuils on la lit."""
    mm, pic, jours = _prevision(cx, commune_id, debut, fin)
    cfg = seuils_zone(commune_id)
    seuils = cfg["seuils_prevision_24h_mm"]
    part, nb_frais = part_caniveaux_bouches(cx, commune_id)
    if mm is None:
        return {"niveau": None, "pluie_prevue_mm": None, "jour_pic": None, "jours_couverts": 0,
                "seuils_mm": seuils, "seuils_transposes": cfg["transposes"], "facteurs": [],
                "raison": SANS_DONNEE}
    res = score(mm, seuils, part)
    jour = f"{pic:%d/%m}" if pic else "?"
    if res.niveau == VERT:
        raison = f"{mm:.0f} mm prévus le {jour}, sous le seuil orange de {seuils['orange']:.0f} mm."
    else:
        atteint = seuils["rouge"] if res.niveau == ROUGE else seuils["orange"]
        raison = (f"{mm:.0f} mm prévus le {jour} : seuil {res.niveau} de {atteint:.0f} mm atteint "
                  f"(maximum de cinq modèles).")
    return {"niveau": res.niveau, "pluie_prevue_mm": round(mm, 1), "jour_pic": pic.isoformat() if pic else None,
            "jours_couverts": jours, "seuils_mm": seuils, "seuils_transposes": cfg["transposes"],
            "facteurs": res.facteurs, "raison": raison}


def _pourquoi(cx: Connection, commune_id: str) -> dict:
    """Composante « évacuation des eaux » : mesurée, ou explicitement non mesurée."""
    part, nb_frais = part_caniveaux_bouches(cx, commune_id)
    if not nb_frais:
        return {"mesure": False, "points_frais": 0, "part_bouches_pct": None,
                "raison": "Aucun point de contrôle récent dans cette commune : état d'évacuation non mesuré."}
    return {"mesure": True, "points_frais": nb_frais, "part_bouches_pct": round(100 * (part or 0), 1),
            "raison": (f"{nb_frais} point(s) de contrôle récent(s), "
                       f"{100 * (part or 0):.0f} % classés bouchés.")}


def veille(cx: Connection, aujourdhui: date | None = None) -> dict:
    """Les 13 communes, classées selon la règle déclarée en configuration.

    Renvoie aussi l'état de preuve de chacune des trois composantes, pour qu'aucun chiffre ne
    circule sans ce qu'on sait de sa fiabilité.
    """
    c = config()
    aujourdhui = aujourdhui or date.today()
    fin = aujourdhui + timedelta(days=int(c["horizon_jours"]) - 1)
    entete = zr.communes(cx)
    lignes = []
    for com in entete["communes"]:
        quand = _quand(cx, com["id"], aujourdhui, fin)
        lignes.append({
            "id": com["id"], "nom": com["nom"],
            "a_surveiller": quand["niveau"] in NIVEAUX_A_SURVEILLER,
            "quand": quand,
            "ou": {"population_exposee": com["population_risque"], "population": com["population"],
                   "part_batiments_risque_pct": com["part_risque_pct"],
                   "batiments_tres_eleve": com["batiments_tres_eleve"],
                   "sites_constates": com["sites_constates"]},
            "pourquoi": _pourquoi(cx, com["id"]),
        })
    lignes.sort(key=lambda l: (_RANG.get(l["quand"]["niveau"], 0), l["ou"]["population_exposee"] or 0),
                reverse=True)
    for rang, l in enumerate(lignes, 1):
        l["rang"] = rang
    couverts = max((l["quand"]["jours_couverts"] for l in lignes), default=0)
    return {
        "date": aujourdhui.isoformat(), "horizon_jours": int(c["horizon_jours"]),
        "jours_couverts": couverts, "regle_de_classement": c["classement"],
        "preuves": c["preuves"], "avertissement": zr.AVERTISSEMENT, "statut": entete["statut"],
        "valide": entete["valide"], "validation": entete.get("validation"),
        "a_surveiller": sum(1 for l in lignes if l["a_surveiller"]),
        "sans_donnee": sum(1 for l in lignes if l["quand"]["niveau"] is None),
        "communes": lignes,
    }


def commune(cx: Connection, commune_id: str) -> dict | None:
    """Une commune de la veille, avec les carreaux à regarder d'abord si la veille monte."""
    v = veille(cx)
    ligne = next((l for l in v["communes"] if l["id"] == commune_id), None)
    if ligne is None:
        return None
    limite = int(config()["carreaux_par_commune"])
    carreaux = zr.carreaux_prioritaires(cx, commune_id, limite)["carreaux"]
    return {**{k: val for k, val in v.items() if k != "communes"}, "commune": ligne, "carreaux": carreaux}
