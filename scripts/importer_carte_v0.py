"""Importe la carte des zones à risque v0 du géomaticien dans PostGIS (T17).

    python scripts/importer_carte_v0.py "<dossier de la carte v0>"

Le dossier est celui de la démonstration du géomaticien (sous-dossiers couches/ et bati/). On peut aussi
le donner par la variable d'environnement CARTE_V0_DOSSIER. Les tables de la carte sont rechargées en bloc,
dans une seule transaction ; les autres tables (zones, alertes, abonnés…) ne sont pas touchées.
"""
from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db import appliquer_schema, journaliser, transaction  # noqa: E402
from app.services.carte_v0 import importer  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dossier", nargs="?", default=os.environ.get("CARTE_V0_DOSSIER"))
    ap.add_argument("--version", default="v0")
    a = ap.parse_args()
    if not a.dossier:
        ap.error("dossier de la carte manquant (argument ou CARTE_V0_DOSSIER)")
    t = time.perf_counter()
    with transaction() as cx:
        appliquer_schema(cx)
        bilan = importer(cx, Path(a.dossier), a.version)
        journaliser(cx, "carte", f"import carte {a.version} : {bilan['objets']}")
    for nom, n in bilan["objets"].items():
        print(f"  {nom:18} {n:>9,}".replace(",", " "))
    for nom, n in bilan["geometries_ecartees"].items():
        print(f"  {nom} : {n} anneau(x) ou ligne(s) dégénéré(s) écarté(s) (moins de 3 sommets distincts)")
    print(f"Import {a.version} terminé en {time.perf_counter() - t:.0f} s. Couches marquées NON VALIDÉES (T55).")
    if bilan["ecarts"]:
        print("ÉCARTS avec les totaux publiés par commune :")
        for e in bilan["ecarts"]:
            print("  -", e)
        return 1
    print("Contrôle : les bâtiments importés redonnent exactement les totaux publiés par commune.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
