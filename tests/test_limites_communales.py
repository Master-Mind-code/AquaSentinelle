"""T51 — les contours communaux ne doivent pas se recouvrir (EP-18).

Les limites OpenStreetMap livrées avec la carte v0 se recouvraient : 36,1 km² entre Abobo et
Anyama, 3,0 km² entre Bingerville et Cocody, un éclat entre Bingerville et Koumassi. Conséquence,
59 468 bâtiments tombaient dans le contour dessiné d'une commune qui n'était pas la leur, et la
question « dans quelle commune suis-je ? » avait deux réponses sur une partie du District.

Ces tests sont le garde-fou : ils doivent échouer si des limites non corrigées sont réimportées.
"""
import pytest
from sqlalchemy import text

from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")


@pytest.fixture
def carte(tmp_path_factory):
    """Importe la carte de test. Non partagée entre tests : l'un d'eux abîme volontairement les
    limites pour vérifier qu'une amputation excessive est refusée."""
    from app.db import transaction
    from app.services.carte_v0 import importer
    from tests.carte_fixture import creer_carte
    with transaction() as cx:
        importer(cx, creer_carte(tmp_path_factory.mktemp("carte_limites")))


def test_aucun_recouvrement_apres_import(carte):
    """Après import, plus aucune paire de communes ne partage d'aire (EP-18)."""
    from app.db import transaction
    from app.services import limites_communales as lc
    with transaction() as cx:
        assert lc.recouvrements(cx) == []


def test_la_correction_ne_change_aucun_effectif_publie(carte):
    """La correction porte sur le dessin des limites, jamais sur les comptes.

    Chaque bâtiment porte un `commune_id` unique issu de l'attribution de la source : la somme des
    compteurs par commune doit égaler le nombre de bâtiments importés. C'est ce qui permet de dire
    que T51 ne modifie aucun chiffre publié.
    """
    from app.db import transaction
    from app.services import limites_communales as lc
    with transaction() as cx:
        somme = cx.execute(text("SELECT coalesce(sum(batiments), 0) FROM commune")).scalar_one()
        reels = cx.execute(text("SELECT count(*) FROM batiment")).scalar_one()
        assert somme == reels
        # Rejouer la correction sur des contours déjà disjoints ne doit rien faire.
        assert lc.contours_disjoints(cx) == []
        assert cx.execute(text("SELECT coalesce(sum(batiments), 0) FROM commune")).scalar_one() == somme


def test_un_batiment_ne_releve_que_d_une_commune(carte):
    """La question « dans quelle commune suis-je ? » doit avoir une seule réponse."""
    from app.db import transaction
    with transaction() as cx:
        en_double = cx.execute(text("""
            SELECT count(*) FROM (
              SELECT b.id FROM batiment b
              JOIN commune c ON ST_Intersects(c.contour, ST_Centroid(b.contour))
              GROUP BY b.id HAVING count(DISTINCT c.id) > 1) t
        """)).scalar_one()
        assert en_double == 0


def test_une_amputation_excessive_est_refusee_au_lieu_d_etre_appliquee(carte):
    """Un recouvrement massif est une erreur de limites, pas un défaut de tracé : il faut refuser.

    On fabrique le cas en faisant recouvrir à une commune tout le contour d'une autre. La
    correction doit s'arrêter avec une explication, au lieu d'amputer silencieusement l'une des
    deux de l'essentiel de son aire — ce qui ferait disparaître une commune du District sans que
    personne ne s'en aperçoive.
    """
    from app.db import transaction
    from app.services import limites_communales as lc
    with transaction() as cx:
        a, b = cx.execute(text("SELECT id FROM commune ORDER BY id LIMIT 2")).scalars().all()
        # b prend exactement le contour de a, très légèrement élargi : le recouvrement vaut alors
        # presque toute l'aire de chacune des deux, bien au-delà du seuil toléré.
        cx.execute(text("""
            UPDATE commune SET contour = ST_Multi(ST_Buffer(
                (SELECT ST_MakeValid(contour) FROM commune WHERE id = :a), 0.0005))
            WHERE id = :b
        """), {"a": a, "b": b})
        assert lc.recouvrements(cx), "le cas de départ doit bien présenter un recouvrement"

        with pytest.raises(ValueError, match="erreur de limites"):
            lc.contours_disjoints(cx)
