"""Lecture de la carte des zones à risque v0 du géomaticien (format compact de sa démonstration Leaflet).

Les fichiers .txt sont des octets compressés (zlib) puis encodés en base64. Deux formats :
- « AQG2 » : collection de polygones ou de lignes avec des propriétés entières (zones de débordement,
  cours d'eau, carreaux de 100 m et 250 m) ;
- « AQB2 » : morceau de bâtiments (contour + cause + 7 attributs), indexé par bati/index.json.

Aucune dépendance à la base : ce module est testable seul. L'import dans PostGIS est dans
app/services/carte_v0.py. Ce format est provisoire : la livraison T57 (GeoPackage) le remplacera.
"""
from __future__ import annotations

import base64
import json
import struct
import unicodedata
import zlib
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator

# Cause du classement d'un bâtiment (code 0 à 8) ; codes 0-3 : très élevé, 4-7 : élevé, 8 : faible.
CAUSES_BATIMENT = (
    "pente forte (glissement)", "fond de talweg", "zone basse au bord de la lagune", "débordement d'une rivière",
    "pente moyenne", "bas-fond près d'un talweg", "zone basse, cuvette ou canal",
    "zone de débordement d'un cours d'eau", "",
)
VIDE = 65535  # attribut non mesuré

Anneau = list[tuple[float, float]]  # (lon, lat)


def niveau_batiment(code: int) -> str:
    if code <= 3:
        return "tres_eleve"
    if code <= 7:
        return "eleve"
    return "faible"


def identifiant(nom: str) -> str:
    """« Port-Bouët » -> « port-bouet » (même forme que les zones de config/zones.yaml)."""
    s = unicodedata.normalize("NFKD", nom).encode("ascii", "ignore").decode().lower()
    return "-".join("".join(c if c.isalnum() else " " for c in s).split())


def octets(chemin: Path) -> bytes:
    return zlib.decompress(base64.b64decode(Path(chemin).read_text(encoding="ascii").strip()))


class _Lecteur:
    """Entiers variables (7 bits par octet) et entiers signés en zigzag, comme dans la démonstration."""

    def __init__(self, u8: bytes, p: int):
        self.u8, self.p = u8, p

    def u(self) -> int:
        v, m = 0, 1
        while True:
            b = self.u8[self.p]
            self.p += 1
            v += (b & 127) * m
            m *= 128
            if not b & 128:
                return v

    def s(self) -> int:
        v = self.u()
        return -(v + 1) // 2 if v % 2 else v // 2


@dataclass
class Entite:
    props: dict[str, int]
    parties: list  # polygone : liste de polygones (liste d'anneaux) ; ligne : liste d'anneaux


@dataclass
class Collection:
    meta: dict
    entites: list[Entite]

    @property
    def polygone(self) -> bool:
        return self.meta["genre"] == "polygone"


def lire_collection(chemin: Path) -> Collection:
    u8 = octets(chemin)
    if u8[:4] != b"AQG2":
        raise ValueError(f"{chemin} : format inattendu {u8[:4]!r} (AQG2 attendu)")
    lm = struct.unpack_from("<I", u8, 4)[0]
    meta = json.loads(u8[8:8 + lm].decode("utf-8"))
    lec = _Lecteur(u8, 8 + lm)
    ox, oy = meta["o"]
    r = meta["r"]
    noms = meta["props"]
    poly = meta["genre"] == "polygone"
    x = y = 0

    def anneau() -> Anneau:
        nonlocal x, y
        pts = []
        for _ in range(lec.u()):
            x += lec.s()
            y += lec.s()
            pts.append((round(ox + x * r, 7), round(oy + y * r, 7)))
        return pts

    entites = []
    for _ in range(meta["n"]):
        props = {n: lec.u() for n in noms}
        parties = []
        for _ in range(lec.u()):
            parties.append([anneau() for _ in range(lec.u())] if poly else anneau())
        entites.append(Entite(props, parties))
    return Collection(meta, entites)


@dataclass
class Batiment:
    commune: str
    code: int
    habitants: float | None
    pente_deg: float | None
    hauteur_cours_eau_m: float | None
    bassin_amont_km2: float | None
    hauteur_m: float | None
    altitude_m: float | None
    zone_debordement: bool
    construit_apres_2016: bool | None  # None : non mesuré
    contour: Anneau

    @property
    def niveau(self) -> str:
        return niveau_batiment(self.code)

    @property
    def cause(self) -> str:
        return CAUSES_BATIMENT[self.code] if self.code < len(CAUSES_BATIMENT) else ""


def _val(a: int, div: float, dec: int = 0) -> float | None:
    return None if a == VIDE else round((a - dec) / div, 2)


def lire_batiments(chemin: Path, communes: list[str]) -> list[Batiment]:
    u8 = octets(chemin)
    if u8[:4] != b"AQB2":
        raise ValueError(f"{chemin} : format inattendu {u8[:4]!r} (AQB2 attendu)")
    n = struct.unpack_from("<I", u8, 4)[0]
    ox, oy = struct.unpack_from("<dd", u8, 8)
    p = 24
    nv, code, fl, com = (u8[p + k * n:p + (k + 1) * n] for k in range(4))
    p += 4 * n
    att = struct.unpack_from(f"<{7 * n}H", u8, p)
    lec = _Lecteur(u8, p + 14 * n)
    fx = fy = x = y = 0
    res = []
    for i in range(n):
        pts = []
        for j in range(nv[i]):
            dx, dy = lec.s(), lec.s()
            if j == 0:  # le premier sommet est relatif au premier sommet du bâtiment précédent
                x, y = fx + dx, fy + dy
                fx, fy = x, y
            else:
                x, y = x + dx, y + dy
            pts.append((round(ox + x * 1e-6, 7), round(oy + y * 1e-6, 7)))
        a = lambda c: att[c * n + i]  # noqa: E731 - attributs rangés par colonne
        f = fl[i]
        res.append(Batiment(
            commune=communes[com[i]], code=code[i],
            habitants=_val(a(0), 10), pente_deg=_val(a(1), 10), hauteur_cours_eau_m=_val(a(2), 10),
            bassin_amont_km2=_val(a(3), 100), hauteur_m=_val(a(4), 10), altitude_m=_val(a(5), 10, 1000),
            zone_debordement=bool(f & 1), construit_apres_2016=bool(f & 2) if f & 4 else None, contour=pts,
        ))
    return res


def iterer_batiments(dossier: Path) -> Iterator[Batiment]:
    idx = json.loads((Path(dossier) / "bati" / "index.json").read_text(encoding="utf-8"))
    for m in idx["morceaux"]:
        yield from lire_batiments(Path(dossier) / "bati" / m["f"], idx["communes"])


# --- Géométries au format EWKT (accepté tel quel par PostGIS, y compris dans un COPY) ---------------

def _ferme(a: Anneau) -> Anneau:
    return a if a[0] == a[-1] else [*a, a[0]]


def _coords(a: Anneau) -> str:
    return ", ".join(f"{x} {y}" for x, y in a)


def anneau_valide(a: Anneau) -> bool:
    """Au moins 3 sommets distincts : sinon PostGIS refuse l'anneau (cas rares de trous dégénérés)."""
    return len(set(a)) >= 3


def polygones_valides(polygones: list[list[Anneau]]) -> list[list[Anneau]]:
    """Retire les trous dégénérés ; un polygone dont le contour extérieur est dégénéré est retiré."""
    return [[rs[0], *[a for a in rs[1:] if anneau_valide(a)]] for rs in polygones if rs and anneau_valide(rs[0])]


def ewkt_polygone(anneaux: list[Anneau]) -> str:
    return "SRID=4326;POLYGON(" + ", ".join(f"({_coords(_ferme(a))})" for a in anneaux) + ")"


def ewkt_multipolygone(polygones: list[list[Anneau]]) -> str:
    return "SRID=4326;MULTIPOLYGON(" + ", ".join(
        "(" + ", ".join(f"({_coords(_ferme(a))})" for a in rs) + ")" for rs in polygones) + ")"


def ewkt_multiligne(lignes: list[Anneau]) -> str:
    return "SRID=4326;MULTILINESTRING(" + ", ".join(f"({_coords(l)})" for l in lignes) + ")"
