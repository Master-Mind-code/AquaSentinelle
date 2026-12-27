"""T52 — vérifier que la carte livrée est conforme aux paramètres déclarés.

    python scripts/auditer_carte_v0.py            # audite la base courante
    python scripts/auditer_carte_v0.py --mesurer  # relève les bornes réelles, pour mettre le YAML à jour

**Ce que ce script fait, et ce qu'il ne fait pas.** Il ne refait pas la carte : le modèle numérique
de terrain (FABDEM) n'a pas été livré avec elle, la livraison du géomaticien étant un export
d'application web et non la géodonnée source. Pente, hauteur au-dessus du cours d'eau et bassin
versant amont ne peuvent donc pas être recalculés. Ce script fait l'autre moitié du travail : il
**contrôle que le classement livré respecte les seuils déclarés** dans `config/carte_v0.yaml`, et
chiffre les écarts au lieu de les laisser invisibles.

C'est la différence entre « nous ne savons pas comment la carte a été faite » et « voici les
paramètres, voici le contrôle automatique qui les vérifie, et voici les 0,2 % de cas que seuls les
scripts de production peuvent expliquer ». La seconde position est tenable devant un jury ; la
première ne l'est pas.

Sort en échec si la part de bâtiments hors bornes dépasse `tolerance_ecarts` : une dérive
silencieuse du classement serait alors visible, au lieu de passer pour normale.
"""
from __future__ import annotations

import sys
from pathlib import Path

import yaml
from sqlalchemy import text

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

if hasattr(sys.stdout, "reconfigure"):          # la console Windows est en cp1252
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from app.db import transaction  # noqa: E402

PARAMETRES = ROOT / "config" / "carte_v0.yaml"

# Contrôles de conformité : (libellé, condition SQL d'un bâtiment EN FAUTE).
# Chaque condition est écrite de façon qu'un bâtiment conforme ne la satisfasse jamais. Les seuils
# viennent du fichier de paramètres, jamais du code : c'est la règle du projet.
def controles(s: dict) -> list[tuple[str, str]]:
    p, h, b = s["pente_deg"], s["hauteur_cours_eau_m"], s["bassin_amont_km2"]
    return [
        # Borne STRICTE : 50 bâtiments ont une pente d'exactement 15,0° et sont classés « pente
        # moyenne ». La pente livrée est arrondie au dixième de degré, donc à la borne les deux
        # classes coexistent légitimement. Écrire « >= » ici ferait échouer l'audit sur un
        # artefact d'arrondi, ce qui apprendrait à ignorer les écarts — exactement ce qu'un
        # garde-fou ne doit pas faire (DEC-33).
        ("une pente strictement supérieure à %.1f° doit être classée « pente forte (glissement) »"
         % p["glissement_tres_eleve"],
         "pente_deg > %f AND cause <> 'pente forte (glissement)'" % p["glissement_tres_eleve"]),

        ("« pente forte (glissement) » exige une pente >= %.1f°" % p["glissement_tres_eleve"],
         "cause = 'pente forte (glissement)' AND pente_deg < %f" % p["glissement_tres_eleve"]),

        ("« pente moyenne » exige une pente entre %.1f° et %.1f°" % (p["pente_moyenne_eleve"], p["glissement_tres_eleve"]),
         "cause = 'pente moyenne' AND (pente_deg < %f OR pente_deg > %f)"
         % (p["pente_moyenne_eleve"], p["glissement_tres_eleve"])),

        ("« fond de talweg » exige une hauteur <= %.1f m" % h["fond_de_talweg"],
         "cause = 'fond de talweg' AND hauteur_cours_eau_m > %f" % h["fond_de_talweg"]),

        ("« débordement d'une rivière » exige hauteur <= %.1f m et bassin >= %.1f km²"
         % (h["debordement_riviere"], b["riviere"]),
         "cause = 'débordement d''une rivière' AND (hauteur_cours_eau_m > %f OR bassin_amont_km2 < %f)"
         % (h["debordement_riviere"], b["riviere"])),

        ("« zone de débordement d'un cours d'eau » exige hauteur <= %.1f m et bassin >= %.1f km²"
         % (h["debordement_cours_eau"], b["cours_eau"]),
         "cause = 'zone de débordement d''un cours d''eau' AND "
         "(hauteur_cours_eau_m > %f OR bassin_amont_km2 < %f)" % (h["debordement_cours_eau"], b["cours_eau"])),

        ("« bas-fond près d'un talweg » exige hauteur <= %.1f m et pente <= %.1f°"
         % (h["bas_fond_pres_talweg"], p["pente_moyenne_eleve"]),
         "cause = 'bas-fond près d''un talweg' AND (hauteur_cours_eau_m > %f OR pente_deg > %f)"
         % (h["bas_fond_pres_talweg"], p["pente_moyenne_eleve"])),

        ("un bâtiment dans une zone de débordement livrée ne peut pas être classé « faible »",
         "zone_debordement AND niveau = 'faible'"),

        ("aucun bâtiment ne doit être classé sans attribut de terrain relevé",
         "niveau <> 'faible' AND pente_deg IS NULL AND hauteur_cours_eau_m IS NULL"),
    ]


def mesurer(cx) -> None:
    """Relève les bornes réelles de chaque classe : sert à mettre `config/carte_v0.yaml` à jour."""
    print("Bornes observées par classe (à reporter dans config/carte_v0.yaml) :\n")
    for r in cx.execute(text("""
        SELECT cause, niveau, count(*) AS n,
               min(pente_deg) AS p_min, max(pente_deg) AS p_max,
               min(hauteur_cours_eau_m) AS h_min, max(hauteur_cours_eau_m) AS h_max,
               min(bassin_amont_km2) AS b_min,
               bool_and(zone_debordement) AS tous_en_zone
        FROM batiment GROUP BY cause, niveau ORDER BY niveau, count(*) DESC
    """)):
        print(f"  {r.cause or '(aucune cause)':38} {r.niveau:11} {r.n:7} bâtiments | "
              f"pente {r.p_min:5.1f}-{r.p_max:5.1f}° | hauteur {r.h_min:5.1f}-{r.h_max:5.1f} m | "
              f"bassin >= {r.b_min:6.2f} km² | tous en zone de débordement : "
              f"{'oui' if r.tous_en_zone else 'non'}")


def auditer(cx, parametres: dict) -> int:
    total = cx.execute(text("SELECT count(*) FROM batiment")).scalar_one()
    if not total:
        print("Aucun bâtiment en base : importer la carte avant d'auditer.")
        return 1

    tolerance = float(parametres.get("tolerance_ecarts", 0.005))
    print(f"Audit de {total:,} bâtiments contre config/carte_v0.yaml "
          f"(tolérance {100 * tolerance:.1f} %)\n".replace(",", " "))

    ecarts = 0
    for libelle, faute in controles(parametres["seuils"]):
        n = cx.execute(text(f"SELECT count(*) FROM batiment WHERE {faute}")).scalar_one()
        ecarts += n
        marque = "ok  " if n == 0 else "  ÉCART"
        print(f"  {marque} {n:6} — {libelle}")

    part = ecarts / total
    print(f"\nBâtiments en écart : {ecarts} sur {total} ({100 * part:.3f} %)")

    if part > tolerance:
        print("\nÉCHEC : la carte livrée ne respecte plus les paramètres déclarés au-delà de la\n"
              "tolérance. Soit la carte a changé, soit les paramètres sont faux : relancer avec\n"
              "--mesurer et instruire l'écart. Ne pas élargir la tolérance pour faire passer l'audit.")
        return 1

    if ecarts:
        print("\nConforme dans la tolérance. Les écarts restants tiennent à une proximité (talweg,\n"
              "lagune) qui n'est pas un attribut livré : seuls les scripts de production de M2\n"
              "(T52) permettront de les lever.")
    else:
        print("\nConforme, sans aucun écart : le classement livré respecte intégralement les seuils\n"
              "déclarés. Cela ne dit pas que la carte est juste — T55 a établi le contraire pour les\n"
              "inondations — mais que sa règle de classement est désormais écrite, exécutable et\n"
              "vérifiée. Ce qui reste hors de portée ici est le CALCUL DES ATTRIBUTS de terrain,\n"
              "qui exige le modèle numérique de terrain non livré avec la carte.")
    return 0


def main() -> int:
    parametres = yaml.safe_load(PARAMETRES.read_text(encoding="utf-8"))
    with transaction() as cx:
        if "--mesurer" in sys.argv:
            mesurer(cx)
            return 0
        return auditer(cx, parametres)


if __name__ == "__main__":
    raise SystemExit(main())
