"""T13 : base d'événements datés et géolocalisés, et la règle qui protège ses bilans humains.

La règle est simple et c'est elle qui est testée ici : un bilan humain dont la source n'a ni URL
ni date de consultation N'EST JAMAIS RENVOYÉ, nulle part. Le fait qu'un bilan existe est signalé,
sa valeur ne l'est pas. Sans ce test, un chiffre de victimes non sourcé pourrait réapparaître dans
une page, une API ou un export au premier remaniement — c'est le risque R-A6.
"""
import pytest
from sqlalchemy import text

from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")

# (ref, commune, type, morts, blessés, source vérifiable ?, localisé ?)
JEU = [
    ("TST-VERIFIE", "Attécoubé", "glissement", 6, 2, True, True),
    ("TST-NON-VERIFIE", "Yopougon", "mixte", 24, 0, False, True),
    ("TST-SANS-BILAN", "Koumassi", "inondation", 0, 0, False, True),
    ("TST-NON-LOCALISE", "District", "mixte", 18, 0, False, False),
]


@pytest.fixture(scope="module")
def carte(tmp_path_factory):
    """Le tableau de bord n'affiche rien sans carte chargée : il faut la même carte de test
    que pour T30, sinon la page renvoie son état « carte absente » et le test ne prouve rien."""
    from app.db import transaction
    from app.services.carte_v0 import importer
    from tests.carte_fixture import creer_carte
    with transaction() as cx:
        importer(cx, creer_carte(tmp_path_factory.mktemp("carte_evenements")))


@pytest.fixture(scope="module")
def evenements_de_test(carte):
    from app.db import transaction
    with transaction() as cx:
        for ref, com, typ, morts, blesses, verifie, localise in JEU:
            cx.execute(text("""
                INSERT INTO evenement (ref, debut, fin, commune_libelle, lieu, type, morts, blesses,
                                       bilan_verifie, source, source_url, source_consultee, localise, position)
                VALUES (:r, DATE '2024-06-13', DATE '2024-06-14', :c, 'lieu de test', :t, :m, :b,
                        :v, 'SOURCE_TEST', :u, :d, :loc, ST_SetSRID(ST_MakePoint(-4.02, 5.33), 4326))
                ON CONFLICT (ref) DO NOTHING
            """), {"r": ref, "c": com, "t": typ, "m": morts, "b": blesses, "v": verifie,
                   "u": "https://exemple.test/article" if verifie else None,
                   "d": "2026-12-01" if verifie else None, "loc": localise})
    yield
    with transaction() as cx:
        cx.execute(text("DELETE FROM evenement WHERE ref LIKE 'TST-%'"))


def _par_ref():
    from app.db import transaction
    from app.services.tableau_prevention import evenements_dates
    with transaction() as cx:
        return {e["ref"]: e for e in evenements_dates(cx, limite=500)}


def test_un_bilan_non_verifie_n_est_jamais_renvoye(evenements_de_test):
    e = _par_ref()

    # Source opposable : le bilan sort, et rien ne signale qu'il resterait à vérifier.
    verifie = e["TST-VERIFIE"]
    assert (verifie["morts"], verifie["blesses"]) == (6, 2)
    assert verifie["bilan_a_verifier"] is False

    # Source non opposable : le bilan ne sort pas, mais son EXISTENCE est signalée.
    # Ne pas publier n'est pas la même chose que cacher qu'il y a eu des morts.
    non_verifie = e["TST-NON-VERIFIE"]
    assert non_verifie["morts"] is None and non_verifie["blesses"] is None
    assert non_verifie["bilan_a_verifier"] is True

    # Aucune victime : rien à publier, et rien à signaler non plus.
    sans = e["TST-SANS-BILAN"]
    assert sans["morts"] is None and sans["bilan_a_verifier"] is False

    # Un événement au centroïde du District est renvoyé, mais marqué inexploitable en spatial.
    assert e["TST-NON-LOCALISE"]["localise"] is False
    assert e["TST-VERIFIE"]["localise"] is True


def test_aucun_chiffre_non_verifie_dans_la_page_ni_dans_l_api(evenements_de_test):
    """Le même contrôle de bout en bout : ce qui compte est ce qui sort de l'application."""
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)

    api = c.get("/api/risque/evenements").json()
    assert "evenements" in api
    brut = c.get("/api/risque/evenements").text
    assert "24" not in [str(x.get("morts")) for x in api["evenements"]]
    assert all(x["morts"] is None for x in api["evenements"] if x["bilan_a_verifier"])

    page = c.get("/risque/tableau-de-bord", headers={"Accept": "text/html"})
    assert page.status_code == 200
    h = page.text
    assert "Événements datés et géolocalisés" in h
    assert "bilan à vérifier" in h          # l'existence du bilan est dite
    assert "24 mort" not in h and "18 mort" not in h   # sa valeur ne l'est pas
    assert "non localisé" in h              # et l'on dit ce qui n'est pas exploitable
    assert "SOURCE_TEST" in brut            # la source, elle, est toujours citée
