"""T61 : la lecture d'un jour de rejeu. Un jour sans prévision n'est pas un jour calme.

Ce test existe à cause d'un défaut réel, trouvé et corrigé le 02/01/2027 : une prévision absente
était lue comme « vert », si bien que l'événement du 18/06/2018 — pour lequel l'archive ne renvoie
rien — comptait comme « resté vert » et donnait un bilan de 2/10 au lieu de 2/9. Une absence de
donnée n'est pas une absence de pluie, et un dénominateur faussé fausse tout ce qui en découle.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from rejouer_evenement import lecture_du_jour  # noqa: E402

SEUILS = {"orange": 30.0, "rouge": 80.0}   # valeurs de test, pas celles de production


def test_pas_de_donnee_ne_vaut_pas_vert():
    for absent in (None, float("nan")):
        niveau, libelle = lecture_du_jour(absent, SEUILS)
        assert niveau is None, "une prévision absente ne doit porter aucun niveau"
        assert libelle == "pas de donnee".replace("donnee", "donn\u00e9e")


def test_les_trois_niveaux_suivent_les_seuils():
    assert lecture_du_jour(0.0, SEUILS)[0] == "vert"
    assert lecture_du_jour(SEUILS["orange"] - 0.1, SEUILS)[0] == "vert"
    assert lecture_du_jour(SEUILS["orange"], SEUILS)[0] == "orange"
    assert lecture_du_jour(SEUILS["rouge"] - 0.1, SEUILS)[0] == "orange"
    assert lecture_du_jour(SEUILS["rouge"], SEUILS)[0] == "rouge"


def test_le_libelle_distingue_l_absence_du_calme():
    """Un opérateur qui lit la sortie doit voir la difference d'un coup d'œil."""
    assert lecture_du_jour(0.0, SEUILS)[1] != lecture_du_jour(None, SEUILS)[1]
