"""T67 / DEC-36 : les données personnelles arrivées au terme de leur conservation disparaissent.

Avant le 02/01/2027, rien n'était jamais supprimé : le contact chiffré d'une personne désabonnée
restait en base indéfiniment. Ces tests verifient que la purge agit RÉELLEMENT, et qu'elle
n'emporte pas ce qui est encore dans sa durée.
"""
from datetime import date, timedelta

import pytest
from sqlalchemy import text

from tests.conftest import base_injoignable

pytestmark = pytest.mark.skipif(base_injoignable() is not None, reason="base PostGIS injoignable")

AUJOURDHUI = date(2027, 1, 2)


def _duree(cle: str) -> int:
    from app.services.retention import config
    return int(config()[cle])


def _zone_quelconque(cx) -> str:
    return cx.execute(text("SELECT id FROM zone ORDER BY id LIMIT 1")).scalar_one()


def test_un_abonne_desabonne_depuis_trop_longtemps_est_supprime():
    from app.db import transaction
    from app.securite import chiffrer, empreinte
    from app.services.retention import purger
    jours = _duree("abonnes_desabonnes_jours")
    with transaction() as cx:
        z = _zone_quelconque(cx)
        ids = {}
        for nom, anciennete in (("vieux", jours + 1), ("recent", jours - 1)):
            contact = f"+2250100000{anciennete:03d}"
            ids[nom] = cx.execute(text("""
                INSERT INTO abonne (zone_id, contact_chiffre, contact_empreinte, canal, consentement_le,
                                    actif, desabonne_le)
                VALUES (:z, :c, :e, 'sms', :d, false, :d) RETURNING id
            """), {"z": z, "c": chiffrer(contact), "e": empreinte(contact),
                   "d": AUJOURDHUI - timedelta(days=anciennete)}).scalar_one()
        bilan = purger(cx, AUJOURDHUI)
        assert bilan["abonnes_supprimes"] >= 1
        restants = {r[0] for r in cx.execute(text("SELECT id FROM abonne WHERE id = ANY(:i)"),
                                            {"i": list(ids.values())})}
        assert ids["vieux"] not in restants, "le contact d'une personne désabonnée doit disparaître"
        assert ids["recent"] in restants, "la purge ne doit pas emporter ce qui est encore dans sa durée"
        cx.rollback()


def test_un_abonne_encore_actif_n_est_jamais_supprime():
    """Le cas qui ferait le plus de dégâts : purger quelqu'un qui attend des alertes."""
    from app.db import transaction
    from app.securite import chiffrer, empreinte
    from app.services.retention import purger
    with transaction() as cx:
        z = _zone_quelconque(cx)
        contact = "+2250199999999"
        aid = cx.execute(text("""
            INSERT INTO abonne (zone_id, contact_chiffre, contact_empreinte, canal, consentement_le, actif)
            VALUES (:z, :c, :e, 'sms', :d, true) RETURNING id
        """), {"z": z, "c": chiffrer(contact), "e": empreinte(contact),
               "d": AUJOURDHUI - timedelta(days=3650)}).scalar_one()
        purger(cx, AUJOURDHUI)
        assert cx.execute(text("SELECT 1 FROM abonne WHERE id = :i"), {"i": aid}).first() is not None
        cx.rollback()


def test_une_demande_close_perd_son_contact_mais_reste_comptee():
    """Le numéro disparaît, la demande reste : l'existence d'une demande est une information de service."""
    from app.db import transaction
    from app.securite import chiffrer
    from app.services.retention import purger
    jours = _duree("demandes_aide_closes_jours")
    with transaction() as cx:
        z = _zone_quelconque(cx)
        did = cx.execute(text("""
            INSERT INTO demande_aide (jeton, situation, contact_chiffre, zone_id, statut, recu_le, maj_le)
            VALUES (:j, 'bloque', :c, :z, 'close', :d, :d) RETURNING id
        """), {"j": "jeton-de-test-retention", "c": chiffrer("+2250102030405"), "z": z,
               "d": AUJOURDHUI - timedelta(days=jours + 1)}).scalar_one()
        bilan = purger(cx, AUJOURDHUI)
        assert bilan["demandes_anonymisees"] >= 1
        ligne = cx.execute(text("SELECT contact_chiffre, situation FROM demande_aide WHERE id = :i"),
                           {"i": did}).one()
        assert ligne.contact_chiffre is None, "le contact doit être effacé"
        assert ligne.situation == "bloque", "la demande elle-meme doit rester"
        cx.rollback()


def test_aucune_duree_nest_ecrite_dans_le_code():
    """Règle non négociable du dépôt : les durées viennent de config/retention.yaml."""
    import io
    import tokenize
    from pathlib import Path
    source = Path("app/services/retention.py").read_text(encoding="utf-8")
    nombres = {t.string for t in tokenize.generate_tokens(io.StringIO(source).readline)
               if t.type == tokenize.NUMBER}
    autorises = {"0", "1"}   # r[0] : index de colonne ; efface += 1 : compteur. Aucune durée.
    assert nombres <= autorises, f"durées écrites en dur : {sorted(nombres - autorises)}"
    assert "retention.yaml" in source


def test_effacer_fichiers_refuse_de_sortir_du_dossier_des_photos():
    """Un chemin venu de la base ne doit jamais faire effacer un fichier ailleurs sur le disque."""
    from pathlib import Path
    from app.services.retention import effacer_fichiers
    from app.settings import reglages
    dossier = Path(reglages().dossier_photos)
    dossier.mkdir(parents=True, exist_ok=True)
    temoin = dossier.parent / "temoin-ne-doit-pas-etre-efface.txt"
    temoin.write_text("temoin", encoding="utf-8")
    try:
        effacer_fichiers(["../" + temoin.name, str(temoin), "/etc/passwd"])
        assert temoin.exists(), "la purge a effacé un fichier hors du dossier des photos"
    finally:
        temoin.unlink(missing_ok=True)
