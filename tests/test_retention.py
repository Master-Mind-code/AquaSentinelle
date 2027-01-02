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


def test_un_abonne_ayant_recu_un_message_est_quand_meme_purge():
    """Le piège qui aurait tout bloqué : envoi.abonne_id référence abonne sans ON DELETE.

    Un seul abonné ayant reçu un message faisait échouer le DELETE, donc la transaction, donc la
    purge de TOUT LE MONDE. Relevé par une revue de sécurité le 02/01/2027.
    """
    from app.db import transaction
    from app.securite import chiffrer, empreinte
    from app.services.retention import purger
    jours = _duree("abonnes_desabonnes_jours")
    with transaction() as cx:
        z = _zone_quelconque(cx)
        contact = "+2250177777777"
        vieux = AUJOURDHUI - timedelta(days=jours + 1)
        aid = cx.execute(text("""
            INSERT INTO abonne (zone_id, contact_chiffre, contact_empreinte, canal, consentement_le,
                                actif, desabonne_le)
            VALUES (:z, :c, :e, 'sms', :d, false, :d) RETURNING id
        """), {"z": z, "c": chiffrer(contact), "e": empreinte(contact), "d": vieux}).scalar_one()
        alerte_id = cx.execute(text("""
            INSERT INTO alerte (zone_id, niveau, texte, statut) VALUES (:z, 'orange', 'test', 'envoyee')
            RETURNING id
        """), {"z": z}).scalar_one()
        envoi_id = cx.execute(text("""
            INSERT INTO envoi (alerte_id, abonne_id, canal, statut) VALUES (:a, :ab, 'sms', 'ok')
            RETURNING id
        """), {"a": alerte_id, "ab": aid}).scalar_one()
        bilan = purger(cx, AUJOURDHUI)
        assert bilan["abonnes_supprimes"] == 1, f"la purge a échoué : {bilan['abonnes_supprimes']}"
        assert cx.execute(text("SELECT 1 FROM abonne WHERE id = :i"), {"i": aid}).first() is None
        reste = cx.execute(text("SELECT abonne_id FROM envoi WHERE id = :i"), {"i": envoi_id}).scalar_one()
        assert reste is None, "l'envoi doit rester, détaché de l'abonné"
        cx.rollback()


def test_une_demande_close_perd_aussi_sa_description_et_sa_position():
    """Effacer le numéro ne suffit pas : une description libre identifie aussi une personne."""
    from app.db import transaction
    from app.securite import chiffrer
    from app.services.retention import purger
    jours = _duree("demandes_aide_closes_jours")
    with transaction() as cx:
        z = _zone_quelconque(cx)
        did = cx.execute(text("""
            INSERT INTO demande_aide (jeton, situation, contact_chiffre, description, lieu_texte,
                                      position, precision_m, zone_id, statut, recu_le, maj_le)
            VALUES (:j, 'bloque', :c, 'Je suis au premier étage avec mes trois enfants',
                    'derrière la pharmacie', ST_SetSRID(ST_MakePoint(-4.01, 5.33), 4326), 12.0,
                    :z, 'close', :d, :d) RETURNING id
        """), {"j": "jeton-retention-description", "c": chiffrer("+2250102030406"), "z": z,
               "d": AUJOURDHUI - timedelta(days=jours + 1)}).scalar_one()
        purger(cx, AUJOURDHUI)
        r = cx.execute(text("""
            SELECT contact_chiffre, description, lieu_texte, position, precision_m, situation, zone_id
            FROM demande_aide WHERE id = :i
        """), {"i": did}).one()
        assert r.contact_chiffre is None and r.description is None and r.lieu_texte is None
        assert r.position is None and r.precision_m is None
        assert r.situation == "bloque" and r.zone_id == z, "la demande elle-meme doit rester comptée"
        cx.rollback()


def test_un_signalement_ancien_est_delie_de_son_auteur_mais_reste_sur_la_carte():
    """signalement.relais_id relie le signalement à une personne identifiée : il doit partir.
    Le type, la position et la date restent — c'est ce qui fait l'utilité de la carte publique."""
    from app.db import transaction
    from app.services.retention import purger
    jours = _duree("signalements_jours")
    with transaction() as cx:
        z = _zone_quelconque(cx)
        rid = cx.execute(text("""
            INSERT INTO relais (zone_id, pseudo, consentement) VALUES (:z, 'relais-test-retention', true)
            RETURNING id
        """), {"z": z}).scalar_one()
        vieux = AUJOURDHUI - timedelta(days=jours + 1)
        sid = cx.execute(text("""
            INSERT INTO signalement (type, description, position, zone_id, relais_id, recu_le, expire_le)
            VALUES ('route_inondee', 'devant chez moi, maison bleue',
                    ST_SetSRID(ST_MakePoint(-4.01, 5.33), 4326), :z, :r, :d, :d) RETURNING id
        """), {"z": z, "r": rid, "d": vieux}).scalar_one()
        bilan = purger(cx, AUJOURDHUI)
        assert bilan["signalements_delies"] >= 1
        r = cx.execute(text("SELECT relais_id, description, type, position IS NOT NULL AS a_position "
                            "FROM signalement WHERE id = :i"), {"i": sid}).one()
        assert r.relais_id is None and r.description is None
        assert r.type == "route_inondee" and r.a_position, "la carte publique doit garder le lieu"
        cx.rollback()


def test_le_chemin_des_photos_est_celui_du_disque_pas_un_nom_de_fichier():
    """Le défaut le plus grave de la première version : elle n'aurait effacé AUCUN fichier.

    observation.photo_chemin vaut « <point_id>/<uuid>.jpg » et une photo de signalement est rangée
    sous « signalements/ ». En reduisant le chemin à son nom, l'effacement ne trouvait rien et le
    FileNotFoundError était avalé : la base declarait la photo détachée, le fichier restait.
    Un contrôle qui passe au vert sans rien faire est un défaut bloquant (DEC-33).
    """
    from pathlib import Path
    from app.db import transaction
    from app.services.retention import effacer_fichiers, purger
    from app.settings import reglages
    jours = _duree("photos_jours")
    dossier = Path(reglages().dossier_photos)
    with transaction() as cx:
        z = _zone_quelconque(cx)
        point_id = "PT-RETENTION-TEST"
        cx.execute(text("""
            INSERT INTO point_controle (id, zone_id, position, description)
            VALUES (:i, :z, ST_SetSRID(ST_MakePoint(-4.01, 5.33), 4326), 'point de test retention')
            ON CONFLICT (id) DO NOTHING
        """), {"i": point_id, "z": z})
        vieux = AUJOURDHUI - timedelta(days=jours + 1)
        # mêmes formes de chemin que app/services/points.py et app/services/signalements.py
        (dossier / point_id).mkdir(parents=True, exist_ok=True)
        (dossier / "signalements").mkdir(parents=True, exist_ok=True)
        photo_obs = dossier / point_id / "obs-retention.jpg"
        photo_sig = dossier / "signalements" / "sig-retention.jpg"
        photo_obs.write_bytes(b"jpeg-de-test")
        photo_sig.write_bytes(b"jpeg-de-test")
        cx.execute(text("""
            INSERT INTO observation (point_id, source, photo_chemin, recu_le)
            VALUES (:p, 'demo', :c, :d)
        """), {"p": point_id, "c": f"{point_id}/obs-retention.jpg", "d": vieux})
        cx.execute(text("""
            INSERT INTO signalement (type, position, zone_id, photo_chemin, recu_le, expire_le)
            VALUES ('caniveau', ST_SetSRID(ST_MakePoint(-4.01, 5.33), 4326), :z, :c, :d, :d)
        """), {"z": z, "c": "sig-retention.jpg", "d": vieux})
        purge = purger(cx, AUJOURDHUI)
        fichiers = purge["fichiers_a_effacer"]
        cx.rollback()
    assert f"{point_id}/obs-retention.jpg" in fichiers
    assert "signalements/sig-retention.jpg" in fichiers
    bilan = effacer_fichiers(fichiers)
    assert not photo_obs.exists(), "la photo d'observation doit être réellement effacée du disque"
    assert not photo_sig.exists(), "la photo de signalement doit être réellement effacée du disque"
    assert bilan["effaces"] >= 2 and bilan["echecs"] == 0
    assert f"{point_id}/obs-retention.jpg" in bilan["partis"]


def test_effacer_fichiers_signale_ses_echecs_au_lieu_de_les_taire():
    """Une photo qu'on n'a pas su effacer reste sur le disque alors que la base ne la connaît plus."""
    from app.services.retention import effacer_fichiers
    bilan = effacer_fichiers(["../hors-du-dossier.jpg", "fichier-qui-nexiste-pas.jpg"])
    assert bilan["echecs"] == 1, "le chemin sortant du dossier doit être compté comme un échec"
    assert bilan["deja_absents"] == 1
    assert bilan["effaces"] == 0


def test_une_photo_non_effacable_garde_sa_reference_en_base():
    """Le piège « fail-open » : détacher une photo avant de l'avoir effacée la rend ORPHELINE.

    Le fichier reste sur le disque et plus rien en base ne permet de le retrouver pour réessayer.
    La purge ne détache donc plus rien par elle-même : detacher_photos() ne met à nul que les
    références des fichiers réellement partis. Relevé par une revue de sécurité le 02/01/2027.
    """
    from app.db import transaction
    from app.services.retention import detacher_photos, photos_a_effacer, purger
    with transaction() as cx:
        z = _zone_quelconque(cx)
        vieux = AUJOURDHUI - timedelta(days=_duree("photos_jours") + 1)
        sid = cx.execute(text("""
            INSERT INTO signalement (type, position, zone_id, photo_chemin, recu_le, expire_le)
            VALUES ('caniveau', ST_SetSRID(ST_MakePoint(-4.01, 5.33), 4326), :z, 'orpheline.jpg', :d, :d)
            RETURNING id
        """), {"z": z, "d": vieux}).scalar_one()
        purger(cx, AUJOURDHUI)
        reste = cx.execute(text("SELECT photo_chemin FROM signalement WHERE id = :i"), {"i": sid}).scalar_one()
        assert reste == "orpheline.jpg", "purger() ne doit PAS détacher la photo avant son effacement"
        assert "signalements/orpheline.jpg" in photos_a_effacer(cx, AUJOURDHUI)
        # effacement réussi : la référence part alors, et seulement alors
        detacher_photos(cx, ["signalements/orpheline.jpg"])
        apres = cx.execute(text("SELECT photo_chemin FROM signalement WHERE id = :i"), {"i": sid}).scalar_one()
        assert apres is None
        cx.rollback()


def test_un_relais_anonymise_perd_aussi_son_pseudo():
    """Le pseudo est le nom d'utilisateur Telegram (bot/telegram_bot.py) : un identifiant direct.
    La première version le conservait en affirmant qu'il « ne désigne personne ». C'était faux."""
    from app.db import transaction
    from app.securite import chiffrer
    from app.services.retention import purger
    with transaction() as cx:
        z = _zone_quelconque(cx)
        vieux = AUJOURDHUI - timedelta(days=_duree("relais_inactifs_jours") + 1)
        rid = cx.execute(text("""
            INSERT INTO relais (zone_id, pseudo, contact_chiffre, telegram_id, consentement, cree_le)
            VALUES (:z, 'kouassi_jean', :c, '123456789', true, :d) RETURNING id
        """), {"z": z, "c": chiffrer("+2250155555555"), "d": vieux}).scalar_one()
        bilan = purger(cx, AUJOURDHUI)
        assert bilan["relais_anonymises"] >= 1
        r = cx.execute(text("SELECT pseudo, contact_chiffre, telegram_id, fiabilite FROM relais WHERE id = :i"),
                       {"i": rid}).one()
        assert r.pseudo == f"relais-{rid}", "le pseudo Telegram doit disparaître"
        assert r.contact_chiffre is None and r.telegram_id is None
        assert r.fiabilite is not None, "les compteurs de fiabilité restent : ils ne désignent personne"
        cx.rollback()


def test_le_journal_ne_porte_jamais_la_position_d_une_demande_d_aide():
    """La demande est anonymisée à 90 jours, le journal conservé un an : une position GPS écrite
    dans le journal y survivrait 275 jours. Relevé par une revue de sécurité le 02/01/2027."""
    from app.db import transaction
    from app.services import aide
    with transaction() as cx:
        d = aide.creer(cx, situation="bloque", nb_personnes=3, description="premier étage",
                       lat=5.33333, lon=-4.01234, precision_m=8.0,
                       lieu_texte="derrière la pharmacie", contact="+2250166666666")
        lignes = [r[0] for r in cx.execute(text(
            "SELECT message FROM journal WHERE type = 'aide' AND message LIKE :m"),
            {"m": f"demande {d['id']} %"})]
        assert lignes, "la creation doit bien être journalisée"
        for message in lignes:
            assert "5.33" not in message and "4.01" not in message, f"position dans le journal : {message}"
            assert "premier étage" not in message and "pharmacie" not in message
        cx.rollback()


def test_les_lignes_de_journal_deja_ecrites_sont_caviardees():
    """Corriger aide.creer() ne protège que l'avenir : les lignes déjà écrites portent la position.

    Une correction qui ne traite pas l'existant n'est qu'une moitié de correction. Le caviardage est
    idempotent : il tourne à chaque cycle sans effet une fois fait, plutôt que de dépendre d'une
    migration qu'on oublierait de lancer sur une base déjà déployée.
    """
    from app.db import transaction
    from app.services.retention import purger
    with transaction() as cx:
        cx.execute(text("""
            INSERT INTO journal (type, message) VALUES
              ('aide', 'demande 4242 : bloque (5.33333, -4.01234)'),
              ('aide', 'demande 4243 : blesse (derrière la pharmacie du Plateau)'),
              ('aide', 'demande 4244 : bloque, zone cocody')
        """))
        bilan = purger(cx, AUJOURDHUI)
        assert bilan["journal_aide_caviarde"] >= 2
        messages = [r[0] for r in cx.execute(text(
            "SELECT message FROM journal WHERE type = 'aide' AND message LIKE 'demande 424%'"))]
        for m in messages:
            assert "5.33" not in m and "pharmacie" not in m, f"lieu encore présent : {m}"
        assert "demande 4242 : bloque" in messages
        assert "demande 4244 : bloque, zone cocody" in messages, "une ligne déjà propre ne doit pas être touchée"
        # idempotence : un second passage ne trouve plus rien à caviarder
        assert purger(cx, AUJOURDHUI)["journal_aide_caviarde"] == 0
        cx.rollback()
