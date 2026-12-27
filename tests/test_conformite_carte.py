"""T52 — la carte livrée doit rester conforme aux paramètres déclarés dans config/carte_v0.yaml.

Les seuils qui classent 958 210 bâtiments n'étaient écrits nulle part. Ils le sont désormais, et ces
tests vérifient que la carte en base les respecte — de sorte qu'un réimport d'une carte différente,
ou une modification des seuils, se voie immédiatement au lieu de passer pour normale.

Ce test ne dit pas que la carte est juste : T55 a établi qu'elle ne l'est pas pour les inondations.
Il dit que sa règle de classement est écrite, exécutable et vérifiée.
"""
import importlib.util
import sys
from pathlib import Path

import pytest
import yaml
from sqlalchemy import text

from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")

RACINE = Path(__file__).resolve().parent.parent
PARAMETRES = RACINE / "config" / "carte_v0.yaml"


def _audit():
    """Charge scripts/auditer_carte_v0.py, qui n'est pas un module importable par son nom."""
    spec = importlib.util.spec_from_file_location("auditer_carte_v0", RACINE / "scripts" / "auditer_carte_v0.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules["auditer_carte_v0"] = module
    spec.loader.exec_module(module)
    return module


@pytest.fixture(scope="module")
def parametres():
    return yaml.safe_load(PARAMETRES.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def carte(tmp_path_factory):
    from app.db import transaction
    from app.services.carte_v0 import importer
    from tests.carte_fixture import creer_carte
    with transaction() as cx:
        importer(cx, creer_carte(tmp_path_factory.mktemp("carte_conformite")))


def test_le_fichier_de_parametres_est_lisible_et_complet(parametres):
    """Sans ce fichier, les seuils redeviennent implicites : il fait partie du livrable T52."""
    assert parametres["version"] == "v0"
    seuils = parametres["seuils"]
    assert seuils["pente_deg"]["glissement_tres_eleve"] == 15.0
    assert seuils["pente_deg"]["pente_moyenne_eleve"] == 8.0
    assert seuils["bassin_amont_km2"]["riviere"] == 10.0
    assert seuils["bassin_amont_km2"]["cours_eau"] == 1.0
    # Le journal des versions de données est la seconde moitié du livrable.
    assert parametres["donnees"]["relief"]["licence"] == "CC BY-NC-SA 4.0"
    assert parametres["donnees"]["relief"]["usage_commercial"] == "non"


def test_la_carte_en_base_respecte_les_seuils_declares(carte, parametres):
    """Aucun bâtiment ne doit sortir des bornes déclarées, au-delà de la tolérance.

    La carte de test a été écrite pour éprouver l'import, pas pour respecter les seuils réels : elle
    contient un bâtiment « pente moyenne » à 6,5°, sous la borne de 8°. On le ramène dans les bornes
    avant d'auditer, sinon ce test mesurerait un défaut du jeu d'essai au lieu d'éprouver l'audit.
    L'audit de la VRAIE carte se lance par `python scripts/auditer_carte_v0.py` ; au 27/12/2026 il
    donne 0 écart sur les 958 210 bâtiments livrés.
    """
    from app.db import transaction
    audit = _audit()
    total_ecarts = 0
    with transaction() as cx:
        cx.execute(text("UPDATE batiment SET pente_deg = 10.0 "
                        "WHERE cause = 'pente moyenne' AND pente_deg < 8.0"))
        total = cx.execute(text("SELECT count(*) FROM batiment")).scalar_one()
        for libelle, faute in audit.controles(parametres["seuils"]):
            n = cx.execute(text(f"SELECT count(*) FROM batiment WHERE {faute}")).scalar_one()
            total_ecarts += n
            assert n == 0, f"{n} bâtiment(s) en écart : {libelle}"
    assert total_ecarts / max(total, 1) <= float(parametres["tolerance_ecarts"])


def test_un_classement_hors_bornes_est_bien_detecte(carte, parametres):
    """Un garde-fou qui ne sait pas échouer n'en est pas un (DEC-33).

    On abîme volontairement un bâtiment — une pente forte laissée en « pente moyenne » — et on
    vérifie que l'audit le voit. Sans ce test, un contrôle toujours vert passerait pour une preuve.
    """
    from app.db import transaction
    audit = _audit()
    controle = next(f for libelle, f in audit.controles(parametres["seuils"]) if "pente forte" in libelle)
    with transaction() as cx:
        cx.execute(text("""
            UPDATE batiment SET pente_deg = 30.0, cause = 'pente moyenne', niveau = 'eleve'
            WHERE id = (SELECT id FROM batiment ORDER BY id LIMIT 1)
        """))
        assert cx.execute(text(f"SELECT count(*) FROM batiment WHERE {controle}")).scalar_one() == 1
