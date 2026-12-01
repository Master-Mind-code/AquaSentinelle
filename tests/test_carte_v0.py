"""T17 : lecture de la carte v0 (sans base) et import dans PostGIS (avec la base de test)."""
import pytest
from sqlalchemy import text

from src import carte_v0 as cv
from tests.carte_fixture import ATT, BATIMENTS, creer_carte
from tests.conftest import base_injoignable


@pytest.fixture(scope="module")
def dossier(tmp_path_factory):
    return creer_carte(tmp_path_factory.mktemp("carte_v0"))


# --- Décodage (sans base) --------------------------------------------------------------------------

def test_identifiant_des_communes():
    assert cv.identifiant("Port-Bouët") == "port-bouet"
    assert cv.identifiant("Attécoubé") == "attecoube"


def test_niveau_selon_la_cause():
    assert [cv.niveau_batiment(c) for c in (0, 3, 4, 7, 8)] == ["tres_eleve", "tres_eleve", "eleve", "eleve", "faible"]


def test_batiments_decodes_a_l_identique(dossier):
    bats = list(cv.iterer_batiments(dossier))
    assert len(bats) == len(BATIMENTS)
    b0 = bats[0]
    assert (b0.commune, b0.niveau, b0.cause) == ("Attécoubé", "tres_eleve", "pente forte (glissement)")
    assert b0.habitants == 12 and b0.pente_deg == 18 and b0.hauteur_cours_eau_m is None
    assert b0.altitude_m == 12 and b0.bassin_amont_km2 == 2.5
    assert b0.contour[0] == pytest.approx((ATT[0] + 0.001, ATT[1] + 0.001))
    # indicateurs : débordement, et « construit après 2016 » seulement s'il a été mesuré
    assert bats[3].zone_debordement and bats[3].construit_apres_2016 is False
    assert bats[4].construit_apres_2016 is True and bats[0].construit_apres_2016 is None


def test_collection_et_ewkt(dossier):
    col = cv.lire_collection(dossier / "couches" / "carreaux_100m.txt")
    assert col.polygone and len(col.entites) == 2 and col.entites[0].props == {"b": 2, "r": 50, "p": 20, "pr": 12, "c": 2}
    ewkt = cv.ewkt_polygone([[(0, 0), (1, 0), (1, 1)]])
    assert ewkt == "SRID=4326;POLYGON((0 0, 1 0, 1 1, 0 0))"  # anneau refermé


def test_anneaux_degeneres_ecartes():
    bon = [(0, 0), (1, 0), (1, 1)]
    trou_plat = [(0.2, 0.2), (0.3, 0.3), (0.2, 0.2)]  # 2 sommets distincts : refusé par PostGIS
    assert cv.polygones_valides([[bon, trou_plat]]) == [[bon]]
    assert cv.polygones_valides([[trou_plat, bon]]) == []  # contour extérieur dégénéré : polygone retiré


def test_format_inconnu_refuse(tmp_path):
    from tests.carte_fixture import _ecrire
    _ecrire(tmp_path / "x.txt", b"ZZZZ" + bytes(20))
    with pytest.raises(ValueError):
        cv.lire_collection(tmp_path / "x.txt")


# --- Import dans PostGIS ---------------------------------------------------------------------------

avec_base = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")


@avec_base
def test_import_complet_et_controle(dossier):
    from app.db import transaction
    from app.services.carte_v0 import importer
    with transaction() as cx:
        bilan = importer(cx, dossier)
    assert bilan["ecarts"] == []
    assert bilan["objets"] == {"communes": 2, "batiments": 5, "carreaux": 4, "zones_debordement": 1,
                               "cours_eau": 1, "sites_constates": 2, "quartiers": 3}
    with transaction() as cx:
        assert cx.execute(text("SELECT count(*) FROM batiment WHERE NOT ST_IsValid(contour)")).scalar_one() == 0
        niveaux = dict(cx.execute(text("SELECT niveau, count(*) FROM batiment GROUP BY niveau")).all())
        assert niveaux == {"tres_eleve": 2, "eleve": 1, "faible": 2}
        # chaque bâtiment est bien dans sa commune
        assert cx.execute(text("""SELECT count(*) FROM batiment b JOIN commune c ON c.id = b.commune_id
                                  WHERE NOT ST_Within(b.contour, c.contour)""")).scalar_one() == 0
        # aucune couche n'est présentée comme validée (T55 non faite), chacune a sa licence et sa date
        couches = cx.execute(text("SELECT nom, valide, licence, date_donnees, empreinte FROM couche_carte")).all()
        assert len(couches) == 7 and not any(c.valide for c in couches)
        assert all(c.licence and c.date_donnees and len(c.empreinte) == 64 for c in couches)
        assert "CC BY-NC-SA" in next(c.licence for c in couches if c.nom == "batiments")
        hors = cx.execute(text("SELECT commune_id FROM quartier WHERE nom = 'Hors commune'")).scalar_one()
        assert hors is None


@avec_base
def test_reimport_sans_doublon(dossier):
    from app.db import transaction
    from app.services.carte_v0 import importer
    for _ in range(2):
        with transaction() as cx:
            importer(cx, dossier)
    with transaction() as cx:
        assert cx.execute(text("SELECT count(*) FROM batiment")).scalar_one() == 5
        assert cx.execute(text("SELECT min(id) FROM batiment")).scalar_one() == 1


@avec_base
def test_dossier_invalide_ne_touche_pas_la_carte(dossier, tmp_path):
    from app.db import transaction
    from app.services.carte_v0 import importer
    with transaction() as cx:
        importer(cx, dossier)
    with pytest.raises(FileNotFoundError):
        with transaction() as cx:
            importer(cx, tmp_path / "vide")
    with transaction() as cx:
        assert cx.execute(text("SELECT count(*) FROM batiment")).scalar_one() == 5
