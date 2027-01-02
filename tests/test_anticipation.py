"""T59 : veille à 72 h — le croisement « quand / où / pourquoi ».

Ce que ces tests protègent, et pourquoi :

* **une commune sans prévision ne doit jamais ressortir en vert.** C'est le piège le plus grave
  d'un outil de prévention : une panne de collecte qui s'affiche comme une situation calme.
* **le classement suit la règle déclarée en configuration**, pas une pondération inventée.
* **aucune valeur numérique n'est écrite dans le module** (règle non négociable du dépôt) : les
  seuils viennent de ``config/zones.yaml``, l'horizon de ``config/veille.yaml``.
* **la susceptibilité ne circule jamais sans son résultat de validation.**
"""
import re
from datetime import date, timedelta

import pytest
from sqlalchemy import text

from tests.carte_fixture import creer_carte
from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")

COMMUNES_DE_TEST = ("attecoube", "port-bouet")


@pytest.fixture(scope="module")
def dossier(tmp_path_factory):
    from app.db import transaction
    from app.initialisation import charger_zones
    from app.services.carte_v0 import importer
    d = creer_carte(tmp_path_factory.mktemp("carte_veille"))
    with transaction() as cx:
        charger_zones(cx)
        importer(cx, d)
    return d


def _poser_prevision(cx, zone_id: str, jour: date, mm: float) -> None:
    from app.services.pluie import enregistrer
    enregistrer(cx, zone_id, "prevision_max", jour, mm)


def _effacer_previsions(cx) -> None:
    cx.execute(text("DELETE FROM mesure_pluie WHERE source = 'prevision_max'"))


def test_chaque_commune_a_sa_zone_de_prevision(dossier):
    """T58 : sans zone par commune, la veille ne peut rien dire de 9 communes sur 13."""
    from app.db import transaction
    with transaction() as cx:
        manquantes = [r[0] for r in cx.execute(text(
            "SELECT c.id FROM commune c WHERE NOT EXISTS (SELECT 1 FROM zone z WHERE z.id = c.id)"))]
    assert manquantes == [], f"communes sans zone de prévision : {manquantes}"


def test_sans_prevision_le_niveau_est_inconnu_jamais_vert(dossier):
    """Le test qui compte : une panne de collecte ne doit pas ressembler à une accalmie."""
    from app.db import transaction
    from app.services import anticipation as ant
    with transaction() as cx:
        _effacer_previsions(cx)
        v = ant.veille(cx)
        for ligne in v["communes"]:
            assert ligne["quand"]["niveau"] is None
            assert ligne["a_surveiller"] is False
            assert "Absence de donnée n'est pas absence de risque" in ligne["quand"]["raison"]
        assert v["sans_donnee"] == len(v["communes"])
        cx.rollback()


def test_une_forte_pluie_prevue_fait_monter_la_commune(dossier):
    """Garde-fou qui doit pouvoir échouer : on pose une pluie au-dessus du seuil rouge et on vérifie
    que la commune remonte en tête avec le bon niveau. Un contrôle qui ne peut pas échouer n'en est pas un."""
    from app.db import transaction
    from app.services import anticipation as ant
    from app.settings import seuils_zone
    with transaction() as cx:
        _effacer_previsions(cx)
        seuils = seuils_zone("port-bouet")["seuils_prevision_24h_mm"]
        demain = date.today() + timedelta(days=1)
        _poser_prevision(cx, "port-bouet", demain, seuils["rouge"] + 1)
        _poser_prevision(cx, "attecoube", demain, 0.0)
        v = ant.veille(cx)
        tete = v["communes"][0]
        assert tete["id"] == "port-bouet"
        assert tete["quand"]["niveau"] == "rouge"
        assert tete["a_surveiller"] is True
        assert v["a_surveiller"] == 1
        autre = next(l for l in v["communes"] if l["id"] == "attecoube")
        assert autre["quand"]["niveau"] == "vert"
        assert autre["a_surveiller"] is False
        cx.rollback()


def test_a_niveau_egal_la_population_exposee_departage(dossier):
    """La règle déclarée : niveau de pluie d'abord, population exposée ensuite."""
    from app.db import transaction
    from app.services import anticipation as ant
    with transaction() as cx:
        _effacer_previsions(cx)
        demain = date.today() + timedelta(days=1)
        for z in COMMUNES_DE_TEST:
            _poser_prevision(cx, z, demain, 0.0)
        v = ant.veille(cx)
        niveaux = [l["quand"]["niveau"] for l in v["communes"]]
        assert set(niveaux) == {"vert"}
        expos = [l["ou"]["population_exposee"] for l in v["communes"]]
        assert expos == sorted(expos, reverse=True), "à niveau égal, la population exposée doit départager"
        cx.rollback()


def test_les_trois_composantes_portent_leur_etat_de_preuve(dossier):
    """Aucun chiffre ne circule sans ce qu'on sait de sa fiabilité."""
    from app.db import transaction
    from app.services import anticipation as ant
    with transaction() as cx:
        v = ant.veille(cx)
    assert set(v["preuves"]) == {"quand", "ou", "pourquoi"}
    assert "NON CORROBORÉE" in v["preuves"]["ou"], "la susceptibilité doit dire qu'elle n'est pas corroborée"
    assert "1,01" in v["preuves"]["ou"], "le rapport à l'attendu doit être cité"
    assert "cinq modèles" in v["preuves"]["quand"]
    assert "information manquante" in v["preuves"]["pourquoi"]
    assert v["valide"] is False
    assert "n'est pas une prévision" in v["avertissement"]
    for ligne in v["communes"]:
        assert set(ligne) >= {"quand", "ou", "pourquoi", "rang", "a_surveiller"}
        assert "raison" in ligne["pourquoi"]


def test_aucune_valeur_numerique_ecrite_en_dur_dans_le_module():
    """Règle non négociable du dépôt : les seuils et l'horizon viennent de la configuration."""
    import io
    import tokenize
    from pathlib import Path
    source = Path("app/services/anticipation.py").read_text(encoding="utf-8")
    # On lit les JETONS : un nombre dans une chaîne ("utf-8") ou dans un commentaire n'est pas une
    # valeur du code. Seuls les littéraux numériques comptent.
    nombres = {t.string for t in tokenize.generate_tokens(io.StringIO(source).readline)
               if t.type == tokenize.NUMBER}
    autorises = {"0", "1", "2", "3", "100"}   # index, rangs d'ordre, conversion en pourcentage
    assert nombres <= autorises, f"valeurs numériques écrites en dur : {sorted(nombres - autorises)}"
    assert "seuils_zone(" in source, "les seuils doivent être lus en configuration"
    assert "veille.yaml" in source, "l'horizon doit être lu en configuration"


def test_detail_commune_donne_les_carreaux_a_regarder(dossier):
    from app.db import transaction
    from app.services import anticipation as ant
    with transaction() as cx:
        d = ant.commune(cx, "port-bouet")
        inconnue = ant.commune(cx, "commune-qui-nexiste-pas")
    assert inconnue is None
    assert d["commune"]["id"] == "port-bouet"
    assert isinstance(d["carreaux"], list)
    assert len(d["carreaux"]) <= int(ant.config()["carreaux_par_commune"])


def test_api_veille_repond_et_avertit(dossier):
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)
    r = client.get("/api/risque/veille")
    assert r.status_code == 200
    j = r.json()
    assert j["valide"] is False
    assert "T55" in j["statut"]
    assert j["regle_de_classement"][0] == "niveau_pluie_decroissant"
    assert client.get("/api/risque/veille/port-bouet").status_code == 200
    assert client.get("/api/risque/veille/inconnue").status_code == 404
