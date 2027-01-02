"""Chaque icône demandée par le gabarit doit exister dans le sprite.

Une icône absente ne casse rien : le navigateur rend un <svg> vide et la page reste valide. C'est
exactement pour cela qu'il faut un test — le défaut est invisible à l'œil comme aux tests de page.
Relevé du 02/01/2027 : cinq appels pointaient vers des identifiants inexistants (chart, droplet,
arrow-left, et deux fois alerte, dans le tableau de bord prévention).
"""
import re
from pathlib import Path


def test_toutes_les_icones_du_gabarit_existent_dans_le_sprite():
    sprite = Path("app/static/icones.svg").read_text(encoding="utf-8")
    disponibles = set(re.findall(r'id="([^"]+)"', sprite))
    demandees = set(re.findall(r"icone\('([^']+)'", Path("app/templates/index.html").read_text(encoding="utf-8")))
    manquantes = sorted(demandees - disponibles)
    assert manquantes == [], f"icônes demandées mais absentes du sprite : {manquantes}"
