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


def test_mesure_non_relevee_ne_vaut_pas_zero():
    """Une commune sans site constaté ne doit pas être pénalisée par ce manque : le coefficient des antécédents
    est reporté sur les deux autres mesures. Sans cela, la commune la moins documentée reculerait au classement,
    ce qui est exactement l'inverse du but d'un tableau de bord de prévention."""
    from app.services.tableau_prevention import PONDERATION, _noter

    releve = {"id": "a", "nom": "Avec relévé", "part_risque_pct": 50.0, "population_risque": 1000,
              "sites_constates": 4}
    sans = {"id": "b", "nom": "Sans relévé", "part_risque_pct": 50.0, "population_risque": 1000,
            "sites_constates": 0}
    notees = {c["id"]: c for c in _noter([dict(releve), dict(sans)])}
    avec, sans_releve = notees["a"], notees["b"]

    # mêmes susceptibilité et exposition : la composante manquante ne doit pas creuser d'écart
    assert avec["notes"]["susceptibilite"] == sans_releve["notes"]["susceptibilite"] == 100
    assert avec["notes"]["exposition"] == sans_releve["notes"]["exposition"] == 100
    assert sans_releve["notes"]["antecedents"] is None
    assert sans_releve["mesures_relevees"] == ["exposition", "susceptibilite"]
    assert avec["score_priorite"] == sans_releve["score_priorite"] == 100.0

    # le coefficient des antécédents est bien reporté au prorata sur les deux mesures restantes
    attendu = PONDERATION["susceptibilite"] / (PONDERATION["susceptibilite"] + PONDERATION["exposition"])
    assert sans_releve["coefficients_retenus"]["susceptibilite"] == round(attendu, 3)
    assert "antecedents" not in sans_releve["coefficients_retenus"]


def test_mesure_absente_partout_ne_departage_personne():
    """Si aucune commune n'a de relévé, la note se calcule sur les deux autres mesures pour tout le monde."""
    from app.services.tableau_prevention import _noter

    communes = _noter([
        {"id": "a", "nom": "A", "part_risque_pct": 40.0, "population_risque": 100, "sites_constates": 0},
        {"id": "b", "nom": "B", "part_risque_pct": 20.0, "population_risque": 50, "sites_constates": 0}])
    assert all(c["notes"]["antecedents"] is None for c in communes)
    assert [c["id"] for c in communes] == ["a", "b"]  # A reste devant : il est plus exposé
    assert communes[0]["score_priorite"] == 100.0


def test_note_de_priorite_explicable(carte):
    """La note doit être reconstituable à la main : trois composantes ramenées à 100 sur la commune la plus forte,
    puis la somme pondérée. Sans cela, un rang ne serait pas défendable en revue."""
    from app.services.tableau_prevention import PONDERATION
    d = _tdb()
    communes = d["communes"]
    assert d["ponderation"] == PONDERATION
    assert sum(PONDERATION.values()) == 1.0

    # Chaque mesure vaut 100 pour la commune qui la porte le plus haut.
    for mesure, champ in [("susceptibilite", "part_risque_pct"), ("exposition", "population_risque"),
                          ("antecedents", "sites_constates")]:
        tete = max(communes, key=lambda c: c[champ] or 0)
        assert tete["notes"][mesure] == 100, mesure
        assert mesure in tete["mesures_relevees"], mesure

    # La note est la moyenne pondérée des composantes RELEVÉES, et la raison affichée est celle qui pèse le plus.
    for c in communes:
        connues = {m: n for m, n in c["notes"].items() if n is not None}
        assert sorted(connues) == c["mesures_relevees"], c["nom"]
        total = sum(PONDERATION[m] for m in connues)
        attendu = round(sum(PONDERATION[m] * n for m, n in connues.items()) / total, 1)
        assert c["score_priorite"] == attendu, c["nom"]
        assert c["raison_principale"] == max(connues, key=lambda m: PONDERATION[m] * connues[m])
        # les coefficients retenus se rapportent toujours à 1 : la note reste sur une échelle de 0 à 100
        assert round(sum(c["coefficients_retenus"].values()), 3) == 1.0, c["nom"]

    # Le classement suit la note, du plus prioritaire au moins prioritaire, et les rangs se suivent.
    assert [c["rang"] for c in communes] == list(range(1, len(communes) + 1))
    notes = [c["score_priorite"] for c in communes]
    assert notes == sorted(notes, reverse=True)


def test_note_affichee_et_exportee(carte):
    """La note ne doit jamais apparaître sans ses coefficients ni sans la réserve sur les antécédents."""
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)

    h = c.get("/risque/tableau-de-bord", headers={"Accept": "text/html"}).text
    assert "Note de priorité" in h and "0,40" in h and "0,35" in h and "0,25" in h
    assert "elle ne mesure pas un risque absolu" in h
    assert "pas un historique exhaustif" in h  # réserve sur les sites constatés

    lignes = c.get("/api/risque/export/communes.csv").content.decode("utf-8-sig").splitlines()
    entete = lignes[0].split(";")
    assert entete[:3] == ["rang", "commune", "note de priorité (0 à 100)"]
    assert "dont susceptibilité (coef. 0,40)" in entete
    # aucune note n'est écrite avec le point décimal anglais : le fichier s'ouvre tel quel dans Excel en français
    notes = [cel for ligne in lignes[1:] for cel in ligne.split(";")[2:6]]
    assert notes and all("." not in cel for cel in notes), notes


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
