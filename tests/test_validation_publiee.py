"""EP-21 — la non-détection est publiée avec la même visibilité que la détection.

Le protocole T22 engage l'équipe à ne jamais présenter un taux de détection sans ce que la carte
manque. Un taux de détection seul laisse croire à une performance : une carte qui classerait 90 %
du District « à risque » détecterait 90 % des observations sans rien apprendre à personne.

Ces tests tiennent l'engagement à la place de la bonne volonté du rédacteur.
"""
import pytest
from sqlalchemy import text

from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")

# Un résultat de validation factice, aux valeurs reconnaissables : il ne doit pas être confondu
# avec le résultat réel du dépôt, et chaque chiffre attendu dans la page est unique.
FACTICE = {
    "inondation": (20, 7, 0.347, 0.350, 0.650, 1.01, 0.5715,
                   "NON CORROBORÉE — à retirer comme instrument de priorisation"),
    "glissement": (6, 4, 0.347, 0.667, 0.333, 1.92, 0.1140,
                   "non concluante — hypothèse de travail, pas un résultat"),
}


@pytest.fixture
def validation_en_base():
    """Inscrit un résultat de validation, puis le retire : les autres tests doivent retrouver une
    base sans validation, et c'est aussi ce qui permet de vérifier le cas « pas encore validée »."""
    from app.db import transaction
    from app.services.zones_risque import VALIDATION_REFERENCE
    with transaction() as cx:
        for aleas, v in FACTICE.items():
            cx.execute(text("""
                INSERT INTO validation_carte (aleas, seuil, base, agregat, n, detectees,
                    aire_a_risque, detection, non_detection, rapport_attendu, p_valeur,
                    conclusion, protocole)
                VALUES (:aleas, :seuil, :base, :agregat, :n, :det, :aire, :detection,
                        :non_detection, :rapport, :p, :conclusion, 'test')
                ON CONFLICT (aleas, seuil, base, agregat) DO UPDATE SET detection = EXCLUDED.detection
            """), {"aleas": aleas, **VALIDATION_REFERENCE, "n": v[0], "det": v[1], "aire": v[2],
                   "detection": v[3], "non_detection": v[4], "rapport": v[5], "p": v[6],
                   "conclusion": v[7]})
    yield
    with transaction() as cx:
        cx.execute(text("DELETE FROM validation_carte WHERE protocole = 'test'"))


def test_chaque_aleas_porte_la_detection_et_la_non_detection(validation_en_base):
    """Aucun aléa ne peut sortir du service avec l'un des deux chiffres seulement."""
    from app.db import transaction
    from app.services import zones_risque as zr
    with transaction() as cx:
        v = zr.validation(cx)
    assert v is not None
    for aleas, d in v["par_aleas"].items():
        assert d["detection"] is not None, aleas
        assert d["non_detection"] is not None, aleas
        # Les deux taux décrivent le même partage : ils doivent se compléter.
        assert d["detection"] + d["non_detection"] == pytest.approx(1.0, abs=0.01), aleas


def test_un_resultat_non_corrobore_n_est_pas_annonce_comme_valide(validation_en_base):
    """Un rapport à l'attendu de 1,01 ne doit jamais ressortir comme une carte corroborée."""
    from app.db import transaction
    from app.services import zones_risque as zr
    with transaction() as cx:
        v = zr.validation(cx)
    assert v["corroboree"] is False
    assert "NON CORROBORÉE" in v["conclusion_inondation"]


def test_la_page_publie_les_deux_taux_ensemble(carte_chargee, validation_en_base, client):
    """La page du tableau de bord doit porter la non-détection partout où elle porte la détection."""
    page = client.get("/risque/tableau-de-bord").text
    assert "65,0" in page, "la non-détection des inondations doit figurer dans la page"
    assert "35,0" in page, "la détection des inondations doit figurer dans la page"
    assert "Manqué" in page, "la colonne de ce que la carte manque doit être nommée"
    assert "NON CORROBORÉE" in page


def test_l_absence_de_validation_est_dite_et_non_tue(carte_chargee, client):
    """Sans validation en base, la page doit l'annoncer au lieu de ne rien afficher."""
    from app.db import transaction
    with transaction() as cx:
        cx.execute(text("DELETE FROM validation_carte"))
    page = client.get("/risque/tableau-de-bord").text
    assert "n'a pas encore été validée" in page


@pytest.fixture
def carte_chargee(tmp_path_factory):
    from app.db import transaction
    from app.services.carte_v0 import importer
    from tests.carte_fixture import creer_carte
    with transaction() as cx:
        importer(cx, creer_carte(tmp_path_factory.mktemp("carte_validation")))


@pytest.fixture
def client():
    from fastapi.testclient import TestClient

    from app.main import app
    return TestClient(app)
