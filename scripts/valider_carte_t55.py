"""T55 — validation de la carte v0, selon le protocole T22 figé avant tout calcul.

    python scripts/valider_carte_t55.py

Ce script est la seule source du tableau de `docs/08-TESTS/T55_resultat_validation.md`. Il ne décide
rien : les seuils (25, 50, 75), les indicateurs et les trois conclusions admissibles sont arrêtés
dans `docs/08-TESTS/T22_protocole_de_validation.md`, écrit et commité avant que le moindre chiffre
ne soit calculé. Le modifier pour obtenir un autre résultat invaliderait la validation.

Deux partis pris, explicites parce qu'ils jouent sur le résultat :

1. **Positions distinctes, pas observations.** 29 observations se tiennent sur 27 positions ; les
   glissements en comptent 8 pour 6 positions. Le test binomial suppose des observations
   indépendantes, et deux observations au même endroit n'en sont pas. Le calcul sur les 29
   observations est donné aussi, parce qu'il est plus favorable à la carte et qu'il ne la sauve pas.
2. **Carreaux superposés.** Les couches de 100 m et 250 m se recouvrent : une position tombe dans
   plusieurs carreaux. Retenir la part la plus élevée favorise la carte ; le script calcule les deux
   et publie les deux.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# La console Windows est en cp1252 : sans cela, le script meurt sur un accent au lieu de rendre
# son résultat. Il doit pouvoir être relancé tel quel devant un jury.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from app.db import transaction  # noqa: E402

SEUILS = (25, 50, 75)

# Commits du protocole, tous deux antérieurs au premier calcul : c'est ce qui rend la validation
# opposable. Toute exécution enregistre cette référence avec son résultat.
PROTOCOLE = "docs/08-TESTS/T22_protocole_de_validation.md @ 7570823, rectifié @ 80c122d"

# Les observations de validation : sites constatés par l'équipe et événements datés localisables.
_OBSERVATIONS = """
    SELECT s.type AS aleas, s.position AS g FROM site_constate s
    UNION ALL
    SELECT e.type, e.position FROM evenement e WHERE e.localise
"""


def probabilite_au_moins(k: int, n: int, p: float) -> float:
    """P(X >= k) pour X binomiale(n, p) : le test unilatéral du protocole.

    Unilatéral parce que l'hypothèse testée est « la carte fait mieux que le hasard », et non
    « la carte diffère du hasard ».
    """
    return sum(math.comb(n, i) * p**i * (1 - p) ** (n - i) for i in range(k, n + 1))


def part_d_aire_a_risque(cx, seuil: int) -> float:
    """Part de l'aire couverte par les carreaux qui est classée à risque.

    C'est le dénominateur sans lequel un taux de détection ne veut rien dire : une carte qui
    classerait 90 % du District « à risque » détecterait 90 % des observations sans rien apprendre.
    """
    return float(cx.execute(text("""
        SELECT sum(ST_Area(contour::geography)) FILTER (WHERE part_risque_pct >= :s)
             / sum(ST_Area(contour::geography)) FROM carreau_risque
    """), {"s": seuil}).scalar_one())


def _parts(cx, geom, agregat: str) -> int | None:
    return cx.execute(text(
        f"SELECT {agregat}(part_risque_pct) FROM carreau_risque c WHERE ST_Intersects(c.contour, :g)"
    ), {"g": geom}).scalar()


def mesurer(cx, *, dedoublonner: bool, agregat: str) -> dict:
    requete = (f"SELECT min(aleas) AS aleas, g FROM ({_OBSERVATIONS}) o GROUP BY g"
               if dedoublonner else f"SELECT aleas, g FROM ({_OBSERVATIONS}) o")
    observations = [(r.aleas, _parts(cx, r.g, agregat)) for r in cx.execute(text(requete))]
    aires = {s: part_d_aire_a_risque(cx, s) for s in SEUILS}

    resultat = {}
    for nom, lot in (("ensemble", observations),
                     ("inondation", [o for o in observations if o[0] == "inondation"]),
                     ("glissement", [o for o in observations if o[0] == "glissement"])):
        n = len(lot)
        lignes = []
        for s in SEUILS:
            k = sum(1 for _, part in lot if part is not None and part >= s)
            detection = k / n if n else 0.0
            lignes.append({
                "seuil": s, "n": n, "detectees": k,
                "aire_a_risque": aires[s],
                "detection": detection,
                "non_detection": 1 - detection,
                # Le seul des quatre indicateurs qui soit interprétable seul.
                "rapport_a_l_attendu": detection / aires[s] if aires[s] else float("nan"),
                "p": probabilite_au_moins(k, n, aires[s]) if n else float("nan"),
            })
        resultat[nom] = lignes
    return resultat


def conclusion(rapport: float, p: float) -> str:
    """Les trois bandes arrêtées au point 5 du protocole, avant tout calcul."""
    if rapport >= 2 and p < 0.05:
        return "informative sur les communes observées"
    if rapport < 1.2:
        return "NON CORROBORÉE — à retirer comme instrument de priorisation"
    return "non concluante — hypothèse de travail, pas un résultat"


def enregistrer(cx, base: str, agregat: str, resultat: dict) -> None:
    """Écrit le résultat en base, pour que la page, l'API et les exports le lisent au lieu de le
    réécrire en dur. Remplace la ligne précédente : il n'y a qu'un résultat courant par variante."""
    for aleas, lignes in resultat.items():
        for l in lignes:
            cx.execute(text("""
                INSERT INTO validation_carte (aleas, seuil, base, agregat, n, detectees,
                    aire_a_risque, detection, non_detection, rapport_attendu, p_valeur,
                    conclusion, protocole, calcule_le)
                VALUES (:aleas, :seuil, :base, :agregat, :n, :det, :aire, :detection,
                        :non_detection, :rapport, :p, :conclusion, :protocole, now())
                ON CONFLICT (aleas, seuil, base, agregat) DO UPDATE SET
                    n = EXCLUDED.n, detectees = EXCLUDED.detectees,
                    aire_a_risque = EXCLUDED.aire_a_risque, detection = EXCLUDED.detection,
                    non_detection = EXCLUDED.non_detection, rapport_attendu = EXCLUDED.rapport_attendu,
                    p_valeur = EXCLUDED.p_valeur, conclusion = EXCLUDED.conclusion,
                    protocole = EXCLUDED.protocole, calcule_le = now()
            """), {"aleas": aleas, "seuil": l["seuil"], "base": base, "agregat": agregat,
                   "n": l["n"], "det": l["detectees"], "aire": l["aire_a_risque"],
                   "detection": l["detection"], "non_detection": l["non_detection"],
                   "rapport": l["rapport_a_l_attendu"], "p": l["p"],
                   "conclusion": conclusion(l["rapport_a_l_attendu"], l["p"]),
                   "protocole": PROTOCOLE})


def main() -> None:
    a_blanc = "--a-blanc" in sys.argv
    with transaction() as cx:
        for dedoublonner in (True, False):
            for agregat in ("max", "min"):
                base = "positions distinctes" if dedoublonner else "observations"
                print(f"\n=== {base} · part du carreau retenue : {agregat} ===")
                resultat = mesurer(cx, dedoublonner=dedoublonner, agregat=agregat)
                if not a_blanc:
                    enregistrer(cx, base, agregat, resultat)
                for nom, lignes in resultat.items():
                    print(f"  {nom} (n = {lignes[0]['n']})")
                    for l in lignes:
                        print(f"    seuil {l['seuil']:<2} | aire {100*l['aire_a_risque']:5.1f} % | "
                              f"détection {100*l['detection']:5.1f} % ({l['detectees']}/{l['n']}) | "
                              f"non-détection {100*l['non_detection']:5.1f} % | "
                              f"rapport {l['rapport_a_l_attendu']:4.2f} | p = {l['p']:.4f}")
                    principal = next(l for l in lignes if l["seuil"] == 50)
                    print(f"    -> au seuil 50 : {conclusion(principal['rapport_a_l_attendu'], principal['p'])}")


if __name__ == "__main__":
    main()
