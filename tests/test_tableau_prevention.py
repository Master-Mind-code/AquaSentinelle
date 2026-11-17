"""T30 : tableau de bord prévention (anticipation sur 48 h, classement explicable, exports) sur la carte de test."""
from datetime import date

import pytest
from sqlalchemy import text

from tests.carte_fixture import creer_carte
from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")
JOUR = date(2030, 1, 15)  # date sans aucune autre donnée de pluie dans la base de test


@pytest.fixture(scope="module")
def carte(tmp_path_factory):
    from app.db import transaction
    from app.services.carte_v0 import importer
    with transaction() as cx:
        importer(cx, creer_carte(tmp_path_factory.mktemp("carte_tdb")))


@pytest.fixture
def pluie(carte):
    """Pluie PRÉVUE demain sur la zone d'alerte d'Attécoubé ; retirée après le test."""
    from app.db import transaction

    def poser(mm):
        with transaction() as cx:
            cx.execute(text("""INSERT INTO mesure_pluie (zone_id, source, jour, pluie_mm) VALUES ('attecoube', 'prevision_max', :j, :mm)
                               ON CONFLICT (zone_id, source, jour) DO UPDATE SET pluie_mm = EXCLUDED.pluie_mm"""),
                       {"j": date(2030, 1, 16), "mm": mm})
    yield poser
    with transaction() as cx:
        cx.execute(text("DELETE FROM mesure_pluie WHERE jour BETWEEN '2030-01-01' AND '2030-12-31'"))


def _tdb():
    from app.db import transaction
    from app.services.tableau_prevention import tableau_de_bord
    with transaction() as cx:
        return tableau_de_bord(cx, JOUR)


def test_synthese_et_classement_explicable(carte):
    d = _tdb()
    assert d["valide"] is False and "T55" in d["statut"]
    s = d["synthese"]
    assert (s["communes"], s["population_risque"], s["habitants_tres_eleve"], s["sites_constates"]) == (2, 40, 32, 2)
    assert s["habitants_pente"] == 20  # 12 (pente forte) + 8 (pente moyenne) à Attécoubé
    att = next(c for c in d["communes"] if c["id"] == "attecoube")
    assert att["mecanisme"] == "glissement" and att["part_pente_pct"] == 100
    pb = next(c for c in d["communes"] if c["id"] == "port-bouet")
    assert pb["mecanisme"] == "inondation" and pb["cause_principale"] == "zone basse au bord de la lagune"


def test_carreaux_avec_repere(carte):
    k = _tdb()["carreaux"]
    assert [x["commune_id"] for x in k] == ["port-bouet", "attecoube"]
    assert k[0]["quartier"] == "Vridi Cité" and k[1]["quartier"] == "Mossikro"
    assert k[1]["type_risque"] == "glissement"


def test_pas_de_pluie_prevue(carte):
    a = _tdb()["anticipation"]
    assert a["jours"] == ["2030-01-15", "2030-01-16"]
    assert a["mise_a_jour"] is None and a["zones_concernees"] == 0
    assert all(z["niveau"] is None for z in a["zones"])


def test_pluie_moderee_sous_le_seuil(pluie):
    pluie(12)
    a = _tdb()["anticipation"]
    z = next(z for z in a["zones"] if z["zone_id"] == "attecoube")
    assert (z["demain_mm"], z["niveau"]) == (12, "vert") and a["zones_concernees"] == 0


def test_forte_pluie_prevue_sur_une_zone_exposee(pluie):
    pluie(45)  # au-dessus du seuil orange de prévision (30 mm), sous le rouge (80 mm)
    a = _tdb()["anticipation"]
    z = a["zones"][0]  # les zones en orange ou rouge passent en tête
    assert (z["zone_id"], z["niveau"], z["pic_mm"], z["aujourdhui_mm"]) == ("attecoube", "orange", 45, None)
    assert "Attécoubé" in z["communes"]
    assert a["zones_concernees"] == 1
    assert a["population_concernee"] == z["population_risque"] >= 20
    assert a["habitants_tres_eleve_concernes"] >= 12


def test_api_page_et_exports(carte):
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    r = c.get("/api/risque/tableau-de-bord").json()
    assert {"synthese", "anticipation", "communes", "carreaux", "evenements"} <= set(r)

    csv = c.get("/api/risque/export/communes.csv")
    assert csv.headers["content-type"].startswith("text/csv") and "attachment" in csv.headers["content-disposition"]
    lignes = csv.content.decode("utf-8-sig").splitlines()
    assert lignes[0].startswith("rang;commune;") and lignes[0].endswith(";statut")
    assert len(lignes) == 3 and "provisoire" in lignes[1]

    k = c.get("/api/risque/export/carreaux.csv?commune=attecoube").content.decode("utf-8-sig").splitlines()
    assert len(k) == 2 and ";Mossikro;" in k[1] and ",3" in k[1].split(";")[8]  # latitude avec virgule décimale
    assert c.get("/api/risque/export/carreaux.csv?commune=../../x").status_code == 422

    page = c.get("/risque/tableau-de-bord", headers={"Accept": "text/html"})
    assert page.status_code == 200
    h = page.text
    assert "Tableau de bord prévention" in h and "Les prochaines 48 heures" in h and "Chiffres provisoires" in h
    assert "c&#39;est elle qui prime" in h or "c'est elle qui prime" in h
    assert "/risque?lat=" in h and "Aucun site encore recensé" not in h  # les 2 communes de test ont un site


def test_page_filtre_par_commune(carte):
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    h = c.get("/risque/tableau-de-bord?commune=attecoube", headers={"Accept": "text/html"}).text
    assert "les plus peuplés en zone à risque à Attécoubé" in h and "près de Mossikro" in h and "près de Vridi" not in h
    assert "export/carreaux.csv?commune=attecoube" in h
    inconnue = c.get("/risque/tableau-de-bord?commune=zz<b>piege", headers={"Accept": "text/html"})
    assert inconnue.status_code == 200 and "du District</h2>" in inconnue.text
    assert "piege" not in inconnue.text  # une valeur inconnue n'est jamais recopiée dans la page
