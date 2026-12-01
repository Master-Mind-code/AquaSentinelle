"""T26 : API publique « zones à risque » sur la petite carte de test (tests/carte_fixture.py)."""
import pytest
from sqlalchemy import text

from tests.carte_fixture import ATT, PB, creer_carte
from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")


def _importer(dossier):
    from app.db import transaction
    from app.services.carte_v0 import importer
    with transaction() as cx:
        importer(cx, dossier)


@pytest.fixture(scope="module")
def dossier(tmp_path_factory):
    d = creer_carte(tmp_path_factory.mktemp("carte_api"))
    _importer(d)
    return d


@pytest.fixture
def client(dossier):
    from fastapi.testclient import TestClient
    from app.main import app
    return TestClient(app)


def _avertit(r):
    """Toute réponse dit que la carte n'est pas validée et qu'une susceptibilité n'est pas une prévision."""
    assert r["valide"] is False
    assert "n'est pas une prévision" in r["avertissement"]
    assert "T55" in r["statut"]


def test_meta_sources_licences_dates(client):
    r = client.get("/api/risque/meta").json()
    assert r["chargee"] is True
    _avertit(r)
    noms = {c["nom"] for c in r["couches"]}
    assert {"batiments", "communes", "carreaux", "sites_constates"} <= noms
    assert all(c["licence"] and c["date_donnees"] for c in r["couches"])


def test_communes_classees_par_population_exposee(client):
    r = client.get("/api/risque/communes").json()
    _avertit(r)
    assert [c["id"] for c in r["communes"]] == ["attecoube", "port-bouet"]  # égalité : ordre alphabétique
    a = r["communes"][0]
    assert a["rang"] == 1 and a["sites_constates"] == 1 and "contour" not in a
    avec = client.get("/api/risque/communes?geometrie=true").json()["communes"][0]
    assert avec["contour"]["type"] == "MultiPolygon"


def test_fiche_commune(client):
    r = client.get("/api/risque/communes/attecoube").json()
    assert r["commune"]["nom"] == "Attécoubé" and r["commune"]["methode"] == "relief"
    causes = {(c["niveau"], c["cause"]): c for c in r["causes"]}
    assert causes[("tres_eleve", "pente forte (glissement)")]["type_risque"] == "glissement"
    assert causes[("tres_eleve", "pente forte (glissement)")]["habitants"] == 12
    assert [s["site"] for s in r["sites_constates"]] == ["Mossikro"]
    assert client.get("/api/risque/communes/inconnue").status_code == 404


def test_carreaux_prioritaires(client):
    r = client.get("/api/risque/carreaux/prioritaires").json()["carreaux"]
    assert [c["commune_id"] for c in r] == ["port-bouet", "attecoube"]  # 20 habitants à risque avant 12
    assert r[0]["type_risque"] == "inondation" and r[1]["type_risque"] == "glissement"
    seul = client.get("/api/risque/carreaux/prioritaires?commune=attecoube").json()["carreaux"]
    assert len(seul) == 1 and seul[0]["rang"] == 1
    assert client.get("/api/risque/carreaux/prioritaires?limite=0").status_code == 422


def test_ma_maison_sur_une_pente(client):
    lon, lat = ATT[0] + 0.0011, ATT[1] + 0.0011  # dans le bâtiment très exposé d'Attécoubé
    r = client.get(f"/api/risque/position?lat={lat}&lon={lon}").json()
    _avertit(r)
    b = r["batiment"]
    assert (b["niveau"], b["type_risque"], b["libelle_niveau"]) == ("tres_eleve", "glissement", "Très élevé")
    assert any("forte (15° ou plus)" in x for x in b["raisons"])
    assert r["commune"]["id"] == "attecoube" and r["zone_debordement"] is None
    assert r["site_constate_le_plus_proche"]["site"] == "Mossikro"
    assert r["site_constate_le_plus_proche"]["distance_m"] < 50


def test_ma_maison_en_zone_basse(client):
    r = client.get(f"/api/risque/position?lat={PB[1] + 0.0011}&lon={PB[0] + 0.0011}").json()
    b = r["batiment"]
    assert (b["niveau"], b["type_risque"]) == ("tres_eleve", "inondation")
    assert r["zone_debordement"] == "moins de 1 m au-dessus du cours d'eau"
    assert any("0,5 m au-dessus" in x for x in b["raisons"])
    assert any("zone de débordement" in x for x in b["raisons"])


def test_position_sans_batiment_proche(client):
    r = client.get(f"/api/risque/position?lat={ATT[1] + 0.009}&lon={ATT[0] + 0.009}").json()
    assert r["batiment"] is None and r["commune"]["id"] == "attecoube"
    assert r["environs"]["batiments"] == 0


def test_position_hors_district(client):
    assert client.get("/api/risque/position?lat=7.69&lon=-5.03").status_code == 404  # Bouaké
    assert client.get("/api/risque/position?lat=95&lon=0").status_code == 422


def test_fiche_batiment(client):
    r = client.get("/api/risque/batiments/1").json()
    assert r["batiment"]["commune"] == "Attécoubé" and r["batiment"]["raisons"]
    assert client.get("/api/risque/batiments/999999").status_code == 404


def test_quartiers_recherche_sans_accent_et_environs(client):
    r = client.get("/api/risque/quartiers?q=cite").json()["quartiers"]
    assert [q["nom"] for q in r] == ["Vridi Cité"]
    assert len(client.get("/api/risque/quartiers?commune=attecoube").json()["quartiers"]) == 1
    q = client.get(f"/api/risque/quartiers/{r[0]['id']}").json()
    env = q["environs"]
    # bâtiment très exposé à ~160 m du centre du quartier : compté ; l'autre est à ~630 m : hors du rayon
    assert env["rayon_m"] == 400 and env["batiments"] == 1 and env["batiments_tres_eleve"] == 1
    assert env["type_risque"] == "inondation" and "limites officielles" in q["note"]
    assert client.get("/api/risque/quartiers/999999").status_code == 404


def test_sites_par_commune(client):
    assert len(client.get("/api/risque/sites").json()["sites"]) == 2
    assert [s["type"] for s in client.get("/api/risque/sites?commune=port-bouet").json()["sites"]] == ["inondation"]


def _emprise(coin, d=0.01):
    return f"{coin[0]},{coin[1]},{coin[0] + d},{coin[1] + d}"


def test_carreaux_par_emprise(client):
    r = client.get(f"/api/risque/carreaux?emprise={_emprise(ATT)}").json()
    _avertit(r)
    assert r["type"] == "FeatureCollection" and r["tronque"] is False
    assert [f["properties"]["part_risque_pct"] for f in r["features"]] == [50]
    assert r["features"][0]["geometry"]["type"] == "MultiPolygon"
    assert len(client.get(f"/api/risque/carreaux?emprise={_emprise(ATT)}&taille=250").json()["features"]) == 1
    assert client.get(f"/api/risque/carreaux?emprise={_emprise(ATT)}&taille=50").status_code == 422


def test_batiments_par_emprise(client):
    r = client.get(f"/api/risque/batiments?emprise={_emprise(PB)}").json()
    assert sorted(f["properties"]["niveau"] for f in r["features"]) == ["faible", "tres_eleve"]
    assert r["features"][0]["geometry"]["type"] == "Polygon"


@pytest.mark.parametrize("emprise", ["a,b,c,d", "-4.0,5.3,-4.1,5.4", "-4.2,5.3,-4.0,5.5", "-6,7,-5.99,7.01"])
def test_emprise_refusee(client, emprise):
    # mal formée, inversée, trop grande pour les bâtiments, hors du District
    assert client.get(f"/api/risque/batiments?emprise={emprise}").status_code == 400


def test_page_publique(client):
    r = client.get("/risque", headers={"Accept": "text/html"})
    assert r.status_code == 200
    h = r.text
    assert "Zones à risque" in h and "n'est pas une prévision" in h and "Chiffres provisoires" in h
    assert "CC BY-NC-SA" in h and 'id="carte"' in h and "risque.js" in h
    assert 'href="/risque"' in client.get("/", headers={"Accept": "text/html"}).text  # lien dans le menu


def test_carte_non_chargee_503(client, dossier):
    from app.db import transaction
    with transaction() as cx:
        cx.execute(text("DELETE FROM couche_carte"))
    try:
        assert client.get("/api/risque/communes").status_code == 503
        assert client.get("/api/risque/meta").json()["chargee"] is False
        page = client.get("/risque", headers={"Accept": "text/html"})
        assert page.status_code == 200 and "pas encore chargée" in page.text
    finally:
        _importer(dossier)
