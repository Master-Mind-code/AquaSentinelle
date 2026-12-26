"""Import de la carte des zones à risque v0 dans PostGIS (T17).

Une seule transaction : en cas d'erreur, l'ancienne carte reste en place. Les tables de la carte sont
vidées puis rechargées (une version de carte à la fois) ; aucune autre table n'est touchée.
Toutes les couches sont marquées « non validées » (valide = false) : la validation est la tâche T55.
"""
from __future__ import annotations

import hashlib
import json
from collections import Counter
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.engine import Connection

from src import carte_v0 as cv

from . import limites_communales

TABLES = ("batiment", "site_constate", "quartier", "carreau_risque", "zone_debordement", "cours_eau", "commune")

FABDEM = "FABDEM V1-2 (Univ. Bristol, CC BY-NC-SA 4.0, usage non commercial)"
OSM = "© contributeurs OpenStreetMap (ODbL)"
BATI = "Google Open Buildings v3 (CC BY 4.0)"
POP = "WorldPop Global2 2026 (CC BY 4.0)"

# nom de couche -> (fichiers, sources, licence, date des données)
COUCHES = {
    "communes": (["couches/communes.geojson"], "Limites OpenStreetMap ; bâti et population agrégés par commune",
                 f"{OSM} ; {BATI} ; {POP}", "limites 2026 ; bâti 2023 ; population 2026"),
    "batiments": (["bati"], "Bâtiments classés par le relief", f"{BATI} ; {FABDEM} ; {POP}",
                  "bâti 2023 ; relief FABDEM V1-2 ; population 2026"),
    "carreaux": (["couches/carreaux_100m.txt", "couches/carreaux_250m.txt"], "Agrégation des bâtiments par carreau",
                 f"{BATI} ; {FABDEM} ; {POP}", "bâti 2023 ; population 2026"),
    "zones_debordement": (["couches/zones_debordement.txt"], "Calcul sur le relief (hauteur au-dessus du cours d'eau)",
                          FABDEM, "relief FABDEM V1-2"),
    "cours_eau": (["couches/cours_eau.txt"], "Calcul sur le relief (bassin d'au moins 1 km²)", FABDEM,
                  "relief FABDEM V1-2"),
    "sites_constates": (["couches/sites_constates.geojson"], "ONPC 2025, État 2022, District 2024, presse",
                        "sources publiques citées site par site", "2022 à 2025"),
    "quartiers": (["couches/quartiers.geojson"], "Noms de quartiers OpenStreetMap", OSM, "2026"),
}


def empreinte(dossier: Path, chemins: list[str]) -> str:
    h = hashlib.sha256()
    for c in chemins:
        p = dossier / c
        for f in sorted(p.rglob("*")) if p.is_dir() else [p]:
            if f.is_file():
                h.update(f.relative_to(dossier).as_posix().encode())
                h.update(f.read_bytes())
    return h.hexdigest()


def _geojson(dossier: Path, nom: str) -> list[dict]:
    return json.loads((dossier / "couches" / nom).read_text(encoding="utf-8"))["features"]


def _copier(cx: Connection, table: str, colonnes: list[str], lignes) -> int:
    """COPY rapide (psycopg 3) dans la transaction en cours ; les géométries arrivent en EWKT."""
    brut = cx.connection.driver_connection
    n = 0
    with brut.cursor() as cur, cur.copy(f"COPY {table} ({', '.join(colonnes)}) FROM STDIN") as cp:
        for ligne in lignes:
            cp.write_row(ligne)
            n += 1
    return n


def importer(cx: Connection, dossier: Path, version: str = "v0") -> dict:
    dossier = Path(dossier)
    if not (dossier / "couches" / "communes.geojson").is_file():
        raise FileNotFoundError(f"{dossier} : couches/communes.geojson introuvable (dossier de la carte v0 attendu)")
    cx.execute(text("TRUNCATE " + ", ".join(TABLES) + " RESTART IDENTITY"))
    nb: dict[str, int] = {}

    # 1. Communes (et leurs totaux, qui servent de contrôle)
    communes = {}
    for f in _geojson(dossier, "communes.geojson"):
        p = f["properties"]
        cid = cv.identifiant(p["nom"])
        communes[p["nom"]] = cid
        cx.execute(text("""
            INSERT INTO commune (id, nom, osm_id, methode, contour, batiments, batiments_risque, batiments_tres_eleve,
                                 part_risque_pct, population, population_risque)
            VALUES (:id, :nom, :osm, :m, ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(:g), 4326)), :b, :br, :bt, :pr, :pop, :popr)
        """), {"id": cid, "nom": p["nom"], "osm": p.get("osm_id"), "m": p["methode"], "g": json.dumps(f["geometry"]),
               "b": p["batiments"], "br": p["a_risque"], "bt": p["tres_eleve"], "pr": p["part_risque"],
               "pop": p["population"], "popr": p["pop_risque"]})
    nb["communes"] = len(communes)

    # 2. Bâtiments
    compte: Counter = Counter()

    def lignes_bat():
        for b in cv.iterer_batiments(dossier):
            compte[(b.commune, b.niveau)] += 1
            yield (communes[b.commune], b.niveau, b.cause, b.habitants, b.pente_deg, b.hauteur_cours_eau_m,
                   b.bassin_amont_km2, b.hauteur_m, b.altitude_m, b.zone_debordement, b.construit_apres_2016,
                   cv.ewkt_polygone([b.contour]))
    nb["batiments"] = _copier(cx, "batiment", [
        "commune_id", "niveau", "cause", "habitants", "pente_deg", "hauteur_cours_eau_m", "bassin_amont_km2",
        "hauteur_m", "altitude_m", "zone_debordement", "construit_apres_2016", "contour"], lignes_bat())

    # 3. Carreaux, zones de débordement, cours d'eau. Les géométries dégénérées (anneau de moins de 3 sommets
    # distincts, ligne de moins de 2) sont écartées et comptées dans le bilan, pour que la perte soit visible.
    ecartes: Counter = Counter()

    def multi(nom: str, e: cv.Entite) -> str | None:
        polys = cv.polygones_valides(e.parties)
        retires = sum(len(rs) for rs in e.parties) - sum(len(rs) for rs in polys)
        if retires:
            ecartes[nom] += retires
        return cv.ewkt_multipolygone(polys) if polys else None

    def lignes_carreaux():
        for taille in (100, 250):
            col = cv.lire_collection(dossier / "couches" / f"carreaux_{taille}m.txt")
            causes = col.meta["causes"]
            for e in col.entites:
                v = e.props
                if (g := multi("carreaux", e)) is not None:
                    yield (taille, v["b"], v["r"], v["p"], v["pr"], causes[v["c"]], g)
    nb["carreaux"] = _copier(cx, "carreau_risque", ["taille_m", "batiments", "part_risque_pct", "population",
                                                    "population_risque", "cause", "contour"], lignes_carreaux())

    deb = cv.lire_collection(dossier / "couches" / "zones_debordement.txt")
    nb["zones_debordement"] = _copier(cx, "zone_debordement", ["niveau", "contour"], (
        (e.props["niveau"], g) for e in deb.entites if (g := multi("zones_debordement", e)) is not None))

    def lignes_cours():
        ce = cv.lire_collection(dossier / "couches" / "cours_eau.txt")
        for e in ce.entites:
            lignes = [l for l in e.parties if len(set(l)) >= 2]
            ecartes["cours_eau"] += len(e.parties) - len(lignes)
            if lignes:
                yield (e.props["bassin_x10"] / 10, cv.ewkt_multiligne(lignes))
    nb["cours_eau"] = _copier(cx, "cours_eau", ["bassin_km2", "trace"], lignes_cours())

    # 5. Sites constatés et quartiers (petits fichiers GeoJSON)
    for f in _geojson(dossier, "sites_constates.geojson"):
        p = f["properties"]
        cx.execute(text("""
            INSERT INTO site_constate (site, commune_id, type, source, position)
            VALUES (:s, :c, :t, :src, ST_SetSRID(ST_GeomFromGeoJSON(:g), 4326))
        """), {"s": p["site"], "c": communes.get(p.get("commune")), "t": p["type"], "src": p["source"],
               "g": json.dumps(f["geometry"])})
    nb["sites_constates"] = len(_geojson(dossier, "sites_constates.geojson"))
    quartiers = _geojson(dossier, "quartiers.geojson")
    for f in quartiers:
        p = f["properties"]
        cx.execute(text("""
            INSERT INTO quartier (nom, type, rang, commune_id, osm, position)
            VALUES (:n, :t, :r, :c, :o, ST_SetSRID(ST_GeomFromGeoJSON(:g), 4326))
        """), {"n": p["nom"], "t": p.get("type"), "r": p.get("rang"), "c": communes.get(p.get("commune")),
               "o": p.get("osm"), "g": json.dumps(f["geometry"])})
    nb["quartiers"] = len(quartiers)

    # 5 bis. T51 : les limites OpenStreetMap livrées se recouvrent. Les rendre disjointes avant
    # tout contrôle, sinon une recherche par point peut renvoyer deux communes. Cela ne modifie
    # aucun effectif publié : chaque bâtiment porte un commune_id unique venu de la source.
    corrections_limites = limites_communales.contours_disjoints(cx)

    # 6. Contrôle : les bâtiments importés doivent redonner les totaux publiés par commune
    ecarts = []
    for r in cx.execute(text("SELECT nom, batiments, batiments_risque, batiments_tres_eleve FROM commune")):
        tot = sum(v for (c, _), v in compte.items() if c == r.nom)
        risque = compte[(r.nom, "tres_eleve")] + compte[(r.nom, "eleve")]
        if (tot, risque, compte[(r.nom, "tres_eleve")]) != (r.batiments, r.batiments_risque, r.batiments_tres_eleve):
            ecarts.append(f"{r.nom} : {tot}/{risque}/{compte[(r.nom, 'tres_eleve')]} importés, "
                          f"{r.batiments}/{r.batiments_risque}/{r.batiments_tres_eleve} publiés")

    # 7. Métadonnées : sources, licences, dates ; NON validé tant que T55 n'est pas faite
    for nom, (fichiers, sources, licence, date) in COUCHES.items():
        cx.execute(text("""
            INSERT INTO couche_carte (nom, version, sources, licence, date_donnees, valide, nb_objets, empreinte, importe_le)
            VALUES (:n, :v, :s, :l, :d, false, :nb, :e, now())
            ON CONFLICT (nom) DO UPDATE SET version = EXCLUDED.version, sources = EXCLUDED.sources,
              licence = EXCLUDED.licence, date_donnees = EXCLUDED.date_donnees, valide = false,
              nb_objets = EXCLUDED.nb_objets, empreinte = EXCLUDED.empreinte, importe_le = now()
        """), {"n": nom, "v": version, "s": sources, "l": licence, "d": date, "nb": nb[nom],
               "e": empreinte(dossier, fichiers)})
    return {"version": version, "objets": nb, "ecarts": ecarts,
            "limites_corrigees": corrections_limites,
            "geometries_ecartees": {k: v for k, v in ecartes.items() if v}}
