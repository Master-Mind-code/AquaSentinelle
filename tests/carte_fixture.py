"""Petite carte v0 de test : deux communes, cinq bâtiments, écrite au format compact du géomaticien.

L'encodeur ci-dessous est l'inverse exact de src/carte_v0.py ; il sert aussi à tester le décodeur.
"""
from __future__ import annotations

import base64
import json
import struct
import zlib
from pathlib import Path


def _varint(v: int) -> bytes:
    out = bytearray()
    while True:
        b = v & 127
        v >>= 7
        out.append(b | (128 if v else 0))
        if not v:
            return bytes(out)


def _zz(v: int) -> bytes:
    return _varint(2 * v if v >= 0 else -2 * v - 1)


def _ecrire(chemin: Path, brut: bytes) -> None:
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(base64.b64encode(zlib.compress(brut)).decode("ascii"), encoding="ascii")


def ecrire_collection(chemin: Path, genre: str, props: list[str], entites: list[tuple[list[int], list]],
                      o=(-4.36, 5.18), r=1e-6, **meta_plus) -> None:
    meta = {"genre": genre, "o": list(o), "r": r, "props": props, "n": len(entites), **meta_plus}
    m = json.dumps(meta).encode()
    corps = bytearray()
    x = y = 0

    def anneau(pts):
        nonlocal x, y
        corps.extend(_varint(len(pts)))
        for lon, lat in pts:
            X, Y = round((lon - o[0]) / r), round((lat - o[1]) / r)
            corps.extend(_zz(X - x) + _zz(Y - y))
            x, y = X, Y

    for valeurs, parties in entites:
        for v in valeurs:
            corps.extend(_varint(v))
        corps.extend(_varint(len(parties)))
        for p in parties:
            if genre == "polygone":
                corps.extend(_varint(len(p)))
                for a in p:
                    anneau(a)
            else:
                anneau(p)
    _ecrire(chemin, b"AQG2" + struct.pack("<I", len(m)) + m + bytes(corps))


def ecrire_batiments(chemin: Path, batiments: list[dict], o=(-4.36, 5.18)) -> None:
    """batiments : dicts {com, code, fl, att: 7 entiers, contour: [(lon, lat)...]}."""
    n = len(batiments)
    tete = b"AQB2" + struct.pack("<I", n) + struct.pack("<dd", *o)
    cols = bytes(len(b["contour"]) for b in batiments) + bytes(b["code"] for b in batiments) + \
        bytes(b["fl"] for b in batiments) + bytes(b["com"] for b in batiments)
    att = struct.pack(f"<{7 * n}H", *[b["att"][c] for c in range(7) for b in batiments])
    corps = bytearray()
    fx = fy = x = y = 0
    for b in batiments:
        for j, (lon, lat) in enumerate(b["contour"]):
            X, Y = round((lon - o[0]) / 1e-6), round((lat - o[1]) / 1e-6)
            if j == 0:
                corps.extend(_zz(X - fx) + _zz(Y - fy))
                fx, fy = X, Y
            else:
                corps.extend(_zz(X - x) + _zz(Y - y))
            x, y = X, Y
    _ecrire(chemin, tete + cols + att + bytes(corps))


def carre(lon: float, lat: float, d: float) -> list[tuple[float, float]]:
    return [(lon, lat), (lon + d, lat), (lon + d, lat + d), (lon, lat + d), (lon, lat)]


# Attécoubé (relief) et Port-Bouët (plate) : deux carrés éloignés
ATT, PB = (-4.040, 5.330), (-3.950, 5.250)
COMMUNES = ["Attécoubé", "Port-Bouët"]
VIDE = 65535


def _bat(com, code, lon, lat, hab, fl=0, pente=VIDE, hand=VIDE):
    # att : habitants×10, pente×10, HAND×10, bassin×100, hauteur×10, altitude×10+1000, inutilisé
    return {"com": com, "code": code, "fl": fl, "att": [hab * 10, pente, hand, 250, 60, 1000 + 120, VIDE],
            "contour": carre(lon, lat, 0.0002)[:-1]}  # contour ouvert, comme dans les fichiers du géomaticien


BATIMENTS = [
    _bat(0, 0, ATT[0] + 0.001, ATT[1] + 0.001, 12, pente=180),        # très élevé : pente forte (glissement)
    _bat(0, 4, ATT[0] + 0.003, ATT[1] + 0.003, 8, pente=65),          # élevé : pente moyenne
    _bat(0, 8, ATT[0] + 0.006, ATT[1] + 0.006, 5),                    # faible
    _bat(1, 2, PB[0] + 0.001, PB[1] + 0.001, 20, fl=1 | 4, hand=5),   # très élevé : zone basse au bord de la lagune
    _bat(1, 8, PB[0] + 0.006, PB[1] + 0.006, 6, fl=2 | 4),            # faible, construit après 2016
]


def _refuser_hors_base_de_test() -> None:
    """Garde-fou : la carte de test ne doit JAMAIS être importée dans la base de démonstration.

    L'import de carte vide les tables avant de charger. Appeler cette fixture depuis un script lancé
    à la main, sans passer par conftest, écrase donc les 958 210 bâtiments de la démonstration par
    les 5 bâtiments du jeu d'essai — c'est arrivé le 27/12/2026 et il a fallu 131 s pour réimporter.
    Une erreur qu'un garde-fou peut empêcher ne doit pas reposer sur l'attention de celui qui code.
    """
    import os
    url = os.environ.get("DATABASE_URL", "")
    if "aquasentinelle_test" not in url:
        raise RuntimeError(
            "La carte de test ne peut être importée que dans aquasentinelle_test. "
            f"DATABASE_URL vise actuellement : {url or '(non défini)'}. "
            "Lancer les tests par pytest, qui bascule sur la base de test, et non ce module à la main."
        )


def creer_carte(dossier: Path) -> Path:
    _refuser_hors_base_de_test()
    c = dossier / "couches"
    c.mkdir(parents=True, exist_ok=True)

    def commune(nom, coin, methode, b, br, bt, pop, popr):
        return {"type": "Feature", "properties": {
            "nom": nom, "osm_id": 1, "methode": methode, "batiments": b, "a_risque": br, "tres_eleve": bt,
            "part_risque": round(100 * br / b, 1), "population": pop, "pop_risque": popr},
            "geometry": {"type": "MultiPolygon", "coordinates": [[[list(p) for p in carre(*coin, 0.01)]]]}}
    (c / "communes.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": [
        commune("Attécoubé", ATT, "relief", 3, 2, 1, 25, 20),
        commune("Port-Bouët", PB, "plate", 2, 1, 1, 26, 20)]}), encoding="utf-8")

    def point(props, lon, lat):
        return {"type": "Feature", "properties": props, "geometry": {"type": "Point", "coordinates": [lon, lat]}}
    (c / "sites_constates.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": [
        point({"site": "Mossikro", "commune": "Attécoubé", "type": "glissement", "source": "État 2022"},
              ATT[0] + 0.0011, ATT[1] + 0.0011),
        point({"site": "Vridi", "commune": "Port-Bouët", "type": "inondation", "source": "ONPC 2025"},
              PB[0] + 0.0055, PB[1] + 0.0055)]}), encoding="utf-8")
    (c / "quartiers.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": [
        point({"nom": "Mossikro", "type": "quartier", "rang": 2, "zoom_min": 13, "commune": "Attécoubé", "osm": "n1"},
              ATT[0] + 0.002, ATT[1] + 0.002),
        point({"nom": "Vridi Cité", "type": "quartier", "rang": 2, "zoom_min": 13, "commune": "Port-Bouët", "osm": "n2"},
              PB[0] + 0.002, PB[1] + 0.002),
        point({"nom": "Hors commune", "type": "lieu-dit", "rang": 3, "zoom_min": 15, "commune": None, "osm": "n3"},
              -4.2, 5.4)]}), encoding="utf-8")

    causes = ["", "fond de talweg", "pente forte (glissement)", "zone basse au bord de la lagune"]
    for taille, d in ((100, 0.0009), (250, 0.00225)):
        ecrire_collection(c / f"carreaux_{taille}m.txt", "polygone", ["b", "r", "p", "pr", "c"], [
            ([2, 50, 20, 12, 2], [[carre(ATT[0] + 0.0005, ATT[1] + 0.0005, d)]]),
            ([1, 100, 20, 20, 3], [[carre(PB[0] + 0.0005, PB[1] + 0.0005, d)]]),
        ], r=1e-5, causes=causes)
    ecrire_collection(c / "zones_debordement.txt", "polygone", ["niveau"], [
        ([2], [[carre(PB[0], PB[1], 0.004)]])])
    ecrire_collection(c / "cours_eau.txt", "ligne", ["bassin_x10"], [
        ([25], [[(ATT[0], ATT[1] + 0.005), (ATT[0] + 0.01, ATT[1] + 0.005)]])])

    ecrire_batiments(dossier / "bati" / "b_00_00.txt", BATIMENTS[:3])
    ecrire_batiments(dossier / "bati" / "b_01_00.txt", BATIMENTS[3:])
    (dossier / "bati" / "index.json").write_text(json.dumps({"communes": COMMUNES, "pas": 0.02, "morceaux": [
        {"f": "b_00_00.txt", "n": 3}, {"f": "b_01_00.txt", "n": 2}]}), encoding="utf-8")
    return dossier
