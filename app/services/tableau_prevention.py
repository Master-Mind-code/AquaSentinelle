"""Tableau de bord prévention (T30, N6) pour les services techniques des communes et la protection civile.

Il répond à deux questions, à deux moments :
- AVANT la saison des pluies (prévention) : quelles communes et quels carreaux de 100 m traiter en premier,
  combien d'habitants y vivent, pourquoi ils sont exposés, ce qui s'y est déjà produit ;
- dans les 48 HEURES (anticipation) : une forte pluie est-elle prévue sur des zones habitées exposées ?

Le classement est explicable : on trie par habitants en risque élevé ou très élevé, et chaque ligne dit pourquoi
(mécanisme dominant, cause principale). Les chiffres restent provisoires tant que la carte n'est pas validée (T55).
"""
from __future__ import annotations

import csv
import io
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.services import historique
from app.services.zones_risque import _entete, type_risque
from app.settings import seuils_zone
from src.risk import niveau_pluie

REGION = "District d'Abidjan"
NB_CARREAUX = 15
STATUT_EXPORT = "provisoire : carte v0 non validée (T55)"


_cache: dict = {}


def _par_commune(cx: Connection) -> dict[str, dict]:
    """Habitants par niveau et par mécanisme (pente ou zone basse), cause la plus fréquente, en une lecture.
    Parcourt les 958 210 bâtiments (~1 s) : gardé en mémoire tant que la carte n'est pas réimportée."""
    cle = cx.execute(text("SELECT importe_le FROM couche_carte WHERE nom = 'batiments'")).scalar()
    if cle is not None and _cache.get("cle") == cle:
        return _cache["valeur"]
    rows = cx.execute(text("""
        SELECT commune_id,
               round(coalesce(sum(habitants) FILTER (WHERE niveau = 'tres_eleve'), 0)) AS habitants_tres_eleve,
               round(coalesce(sum(habitants) FILTER (WHERE niveau <> 'faible' AND cause LIKE 'pente%'), 0)) AS habitants_pente,
               round(coalesce(sum(habitants) FILTER (WHERE niveau <> 'faible' AND cause NOT LIKE 'pente%'), 0)) AS habitants_zone_basse,
               mode() WITHIN GROUP (ORDER BY cause) FILTER (WHERE niveau <> 'faible') AS cause_principale
        FROM batiment GROUP BY commune_id
    """))
    valeur = {r.commune_id: dict(r._mapping) for r in rows}
    _cache.update(cle=cle, valeur=valeur)
    return valeur


def _zone_alerte_par_commune(cx: Connection) -> dict[str, str]:
    """Zone d'alerte pluie du District la plus proche du centre de chaque commune (lien provisoire, revu en T29)."""
    rows = cx.execute(text("""
        SELECT c.id AS commune_id, z.id AS zone_id
        FROM commune c CROSS JOIN LATERAL (
          SELECT id FROM zone WHERE region = :r ORDER BY centre <-> ST_PointOnSurface(c.contour) LIMIT 1) z
    """), {"r": REGION})
    return {r.commune_id: r.zone_id for r in rows}


def communes_prioritaires(cx: Connection) -> list[dict]:
    rows = cx.execute(text("""
        SELECT c.id, c.nom, c.methode, c.batiments, c.batiments_risque, c.part_risque_pct, c.population, c.population_risque,
               (SELECT count(*) FROM site_constate s WHERE s.commune_id = c.id) AS sites_constates
        FROM commune c ORDER BY c.population_risque DESC, c.nom
    """)).all()
    detail = _par_commune(cx)
    sortie = []
    for rang, r in enumerate(rows, 1):
        d = {"rang": rang, **dict(r._mapping), **{k: v for k, v in detail.get(r.id, {}).items() if k != "commune_id"}}
        pente, basse = d.get("habitants_pente") or 0, d.get("habitants_zone_basse") or 0
        d["part_pente_pct"] = round(100 * pente / (pente + basse), 1) if pente + basse else None
        d["mecanisme"] = None if not pente + basse else "glissement" if pente > basse else "inondation"
        sortie.append(d)
    return sortie


def carreaux_prioritaires(cx: Connection, commune_id: str | None = None, limite: int = NB_CARREAUX) -> list[dict]:
    """Carreaux de 100 m les plus peuplés en zone à risque, avec le quartier le plus proche pour s'y repérer."""
    rows = cx.execute(text("""
        WITH k AS (
          SELECT k.id, k.batiments, k.part_risque_pct, k.population, k.population_risque, k.cause,
                 ST_Centroid(k.contour) AS centre
          FROM carreau_risque k
          WHERE k.taille_m = 100 AND k.population_risque > 0
            AND (CAST(:c AS text) IS NULL OR EXISTS (
                 SELECT 1 FROM commune c WHERE c.id = :c AND ST_Contains(c.contour, ST_Centroid(k.contour))))
          ORDER BY k.population_risque DESC, k.part_risque_pct DESC, k.id LIMIT :n)
        SELECT k.id, k.batiments, k.part_risque_pct, k.population, k.population_risque, k.cause,
               round(ST_Y(k.centre)::numeric, 6) AS lat, round(ST_X(k.centre)::numeric, 6) AS lon,
               c.id AS commune_id, c.nom AS commune, q.nom AS quartier,
               round(ST_Distance(q.position::geography, k.centre::geography)) AS distance_quartier_m
        FROM k
        LEFT JOIN commune c ON ST_Contains(c.contour, k.centre)
        LEFT JOIN LATERAL (SELECT nom, position FROM quartier ORDER BY position <-> k.centre LIMIT 1) q ON true
        ORDER BY k.population_risque DESC, k.part_risque_pct DESC, k.id
    """), {"c": commune_id, "n": limite}).all()
    return [{"rang": i, **dict(r._mapping), "type_risque": type_risque(r.cause)} for i, r in enumerate(rows, 1)]


def anticipation(cx: Connection, communes: list[dict], aujourdhui: date | None = None) -> dict:
    """Pluie PRÉVUE aujourd'hui et demain sur chaque zone d'alerte du District, croisée avec les habitants exposés
    des communes rattachées. Mêmes seuils de prévision que le score d'alerte de l'application."""
    aujourdhui = aujourdhui or date.today()
    jours = [aujourdhui, aujourdhui + timedelta(1)]
    rattachement = _zone_alerte_par_commune(cx)
    par_id = {c["id"]: c for c in communes}
    zones = cx.execute(text("SELECT id, nom FROM zone WHERE region = :r ORDER BY nom"), {"r": REGION}).all()
    prev = {(r.zone_id, r.jour): float(r.pluie_mm) for r in cx.execute(text("""
        SELECT zone_id, jour, pluie_mm FROM mesure_pluie WHERE source = 'prevision_max' AND jour = ANY(:j)
    """), {"j": jours})}
    maj = cx.execute(text("SELECT max(recu_le) FROM mesure_pluie WHERE source = 'prevision_max' AND jour = ANY(:j)"),
                     {"j": jours}).scalar()
    sortie = []
    for z in zones:
        seuils = seuils_zone(z.id)["seuils_prevision_24h_mm"]
        coms = [par_id[c] for c, zid in rattachement.items() if zid == z.id and c in par_id]
        valeurs = [prev.get((z.id, j)) for j in jours]
        connues = [v for v in valeurs if v is not None]
        pic = max(connues) if connues else None
        sortie.append({
            "zone_id": z.id, "zone": z.nom, "seuils": seuils,
            "aujourdhui_mm": valeurs[0], "demain_mm": valeurs[1], "pic_mm": pic,
            "niveau": niveau_pluie(pic, seuils) if pic is not None else None,
            "communes": [c["nom"] for c in sorted(coms, key=lambda c: -c["population_risque"])],
            "population_risque": sum(c["population_risque"] for c in coms),
            "habitants_tres_eleve": sum(c.get("habitants_tres_eleve") or 0 for c in coms),
        })
    sortie.sort(key=lambda z: ({"rouge": 0, "orange": 1, "vert": 2}.get(z["niveau"], 3), -z["population_risque"]))
    concernes = [z for z in sortie if z["niveau"] in ("orange", "rouge")]
    return {"jours": [j.isoformat() for j in jours], "mise_a_jour": maj.isoformat() if maj else None,
            "zones": sortie, "zones_concernees": len(concernes),
            "population_concernee": sum(z["population_risque"] for z in concernes),
            "habitants_tres_eleve_concernes": sum(z["habitants_tres_eleve"] for z in concernes)}


def evenements(cx: Connection) -> dict:
    sites = [dict(r._mapping) for r in cx.execute(text("""
        SELECT s.site, s.type, s.source, c.nom AS commune FROM site_constate s LEFT JOIN commune c ON c.id = s.commune_id
        ORDER BY c.nom, s.site
    """))]
    zones = {r.id: r.nom for r in cx.execute(text("SELECT id, nom FROM zone WHERE region = :r"), {"r": REGION})}
    dates = sorted(({"date": e["date"], "zone": zones[zid], "note": e["note"]}
                    for zid, h in historique.par_zone().items() if zid in zones for e in h["liste"]),
                   key=lambda e: e["date"], reverse=True)
    return {"sites": sites, "dates": dates[:12]}


def tableau_de_bord(cx: Connection, aujourdhui: date | None = None) -> dict:
    communes = communes_prioritaires(cx)
    synthese = {
        "communes": len(communes),
        "batiments": sum(c["batiments"] for c in communes),
        "batiments_risque": sum(c["batiments_risque"] for c in communes),
        "population": sum(c["population"] for c in communes),
        "population_risque": sum(c["population_risque"] for c in communes),
        "habitants_tres_eleve": sum(c.get("habitants_tres_eleve") or 0 for c in communes),
        "habitants_pente": sum(c.get("habitants_pente") or 0 for c in communes),
        "sites_constates": sum(c["sites_constates"] for c in communes),
    }
    p = synthese["population"]
    synthese["part_population_risque_pct"] = round(100 * synthese["population_risque"] / p, 1) if p else None
    return {**_entete(cx), "synthese": synthese, "anticipation": anticipation(cx, communes, aujourdhui),
            "communes": communes, "carreaux": carreaux_prioritaires(cx), "evenements": evenements(cx)}


# --- Exports CSV (séparateur « ; » et BOM UTF-8 : s'ouvrent directement dans Excel en français) ---------

def _cellule(v) -> str:
    """Virgule décimale pour Excel en français ; case vide pour une valeur absente."""
    if v is None:
        return ""
    if isinstance(v, (float, Decimal)):
        return f"{v:g}".replace(".", ",") if isinstance(v, float) else str(v).replace(".", ",")
    return str(v)


def _csv(colonnes: list[tuple[str, str]], lignes: list[dict]) -> str:
    f = io.StringIO()
    f.write("﻿")
    w = csv.writer(f, delimiter=";", lineterminator="\r\n")
    w.writerow([titre for _, titre in colonnes] + ["statut"])
    for ligne in lignes:
        w.writerow([_cellule(ligne.get(c)) for c, _ in colonnes] + [STATUT_EXPORT])
    return f.getvalue()


def csv_communes(cx: Connection) -> str:
    return _csv([("rang", "rang"), ("nom", "commune"), ("population_risque", "habitants en risque élevé ou très élevé"),
                 ("habitants_tres_eleve", "dont très élevé"), ("population", "habitants"),
                 ("part_risque_pct", "part des bâtiments à risque (%)"), ("mecanisme", "mécanisme dominant"),
                 ("part_pente_pct", "part des exposés sur une pente (%)"), ("cause_principale", "cause la plus fréquente"),
                 ("sites_constates", "sites constatés")], communes_prioritaires(cx))


def csv_carreaux(cx: Connection, commune_id: str | None = None, limite: int = 100) -> str:
    return _csv([("rang", "rang"), ("commune", "commune"), ("quartier", "quartier le plus proche"),
                 ("population_risque", "habitants à risque"), ("population", "habitants"),
                 ("part_risque_pct", "part des bâtiments à risque (%)"), ("cause", "cause principale"),
                 ("type_risque", "mécanisme"), ("lat", "latitude"), ("lon", "longitude")],
                carreaux_prioritaires(cx, commune_id, limite))
