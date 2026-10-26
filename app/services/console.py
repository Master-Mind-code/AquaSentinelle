"""Requêtes de lecture de l'espace opérateur, partagées par les pages Jinja et l'API JSON de la console React.

Chaque fonction renvoie les lignes SQLAlchemy telles quelles (les gabarits y accèdent par attribut) ;
l'API les convertit en modèles Pydantic.
"""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.services import curage

RANG_NIVEAU = {"rouge": 0, "orange": 1, "vert": 2, None: 3}


def etat_zones(cx: Connection) -> list[dict]:
    """Zones avec le dernier niveau annoncé (etat_zone) et le dernier score calculé."""
    return [dict(r._mapping) for r in cx.execute(text("""
        SELECT z.id, z.nom, z.region, z.type, ST_Y(z.centre) AS lat, ST_X(z.centre) AS lon,
               e.niveau AS niveau_annonce, s.niveau AS niveau_calcule, s.pluie_24h_mm, s.source, s.calcule_le
        FROM zone z
        LEFT JOIN etat_zone e ON e.zone_id = z.id
        LEFT JOIN LATERAL (SELECT niveau, pluie_24h_mm, source, calcule_le FROM score_risque
                           WHERE zone_id = z.id ORDER BY calcule_le DESC LIMIT 1) s ON true
        ORDER BY (z.region = 'District d''Abidjan') DESC, z.region, z.nom
    """))]


def etat_carte(cx: Connection) -> dict:
    """Données du tableau de bord opérateur (page /operateur)."""
    zones = etat_zones(cx)
    for z in zones:
        z["niveau"] = z["niveau_annonce"] or z["niveau_calcule"]
    zones.sort(key=lambda z: (RANG_NIVEAU.get(z["niveau"], 3), z["nom"]))
    return {
        "zones": zones,
        "repartition": {n: sum(1 for z in zones if z["niveau"] == n) for n in ("rouge", "orange", "vert")},
        "a_curer": curage.points_a_curer(cx),
        "derniere_collecte": cx.execute(text("SELECT max(le) FROM journal WHERE type = 'collecte'")).scalar(),
        "crues": cx.execute(text("""
            SELECT count(*) FROM riviere r WHERE r.seuil_orange IS NOT NULL AND
              (SELECT max(debit_m3s) FROM mesure_debit m WHERE m.zone_id = r.zone_id AND m.prevision
                 AND m.jour BETWEEN current_date AND current_date + 7) >= r.seuil_orange
        """)).scalar_one(),
        "points_suivis": cx.execute(text("SELECT count(*) FILTER (WHERE NOT perime), count(*) FROM statut_point")).one(),
    }


def rivieres(cx: Connection):
    """Stations de rivière (cellules GloFAS), seuils de crue, pic de débit prévu sur 7 jours et son jour."""
    return cx.execute(text("""
        SELECT r.zone_id, r.nom, z.nom AS ville, ST_Y(r.position) AS lat, ST_X(r.position) AS lon,
               r.seuil_orange, r.seuil_rouge, p.debit_m3s AS pic_prevu, p.jour AS jour_pic
        FROM riviere r JOIN zone z ON z.id = r.zone_id
        LEFT JOIN LATERAL (SELECT jour, debit_m3s FROM mesure_debit m WHERE m.zone_id = r.zone_id AND m.prevision
                             AND m.jour BETWEEN current_date AND current_date + 7
                           ORDER BY debit_m3s DESC, jour LIMIT 1) p ON true
        ORDER BY r.nom
    """)).all()


def capteurs(cx: Connection):
    """Capteurs avec leur dernière mesure ; « muet » = aucun signal depuis plus d'une heure."""
    return cx.execute(text("""
        SELECT c.*, ST_Y(c.position) AS lat, ST_X(c.position) AS lon, z.nom AS zone, m.niveau_cm, m.le, m.batterie_v,
               (c.dernier_signal IS NOT NULL AND c.dernier_signal < now() - make_interval(mins => 60)) AS muet
        FROM capteur c JOIN zone z ON z.id = c.zone_id
        LEFT JOIN LATERAL (SELECT niveau_cm, le, batterie_v FROM mesure_niveau WHERE capteur_id = c.id
                           ORDER BY le DESC, id DESC LIMIT 1) m ON true
        ORDER BY c.actif DESC, c.id
    """)).all()


def alertes(cx: Connection) -> dict:
    """Rouges en attente de validation humaine, historique des 100 dernières, latence des envois automatiques."""
    return {
        "attente": cx.execute(text("""
            SELECT a.*, z.nom, s.pluie_24h_mm, s.entrees, s.source AS score_source FROM alerte a JOIN zone z ON z.id = a.zone_id
            LEFT JOIN score_risque s ON s.id = a.score_id
            WHERE a.statut IN ('en_attente','escaladee') ORDER BY a.cree_le
        """)).all(),
        "historique": cx.execute(text("""
            SELECT a.*, z.nom,
              (SELECT count(*) FROM envoi e WHERE e.alerte_id = a.id AND e.statut = 'echec') AS echecs,
              (SELECT count(*) FROM envoi e WHERE e.alerte_id = a.id AND e.statut LIKE 'bloque%') AS bloques
            FROM alerte a JOIN zone z ON z.id = a.zone_id
            WHERE a.statut NOT IN ('en_attente','escaladee') ORDER BY a.cree_le DESC LIMIT 100
        """)).all(),
        "latence": cx.execute(text("""
            SELECT round(avg(latence_ms)) AS moy, max(latence_ms) AS maxi, count(*) AS n FROM alerte
            WHERE latence_ms IS NOT NULL AND validee_par IS NULL
        """)).one(),
    }


def alerte(cx: Connection, alerte_id: int):
    return cx.execute(text("""
        SELECT a.*, z.nom, s.pluie_24h_mm, s.entrees, s.source AS score_source,
          (SELECT count(*) FROM envoi e WHERE e.alerte_id = a.id AND e.statut = 'echec') AS echecs,
          (SELECT count(*) FROM envoi e WHERE e.alerte_id = a.id AND e.statut LIKE 'bloque%') AS bloques
        FROM alerte a JOIN zone z ON z.id = a.zone_id LEFT JOIN score_risque s ON s.id = a.score_id WHERE a.id = :i
    """), {"i": alerte_id}).first()


def envois(cx: Connection, alerte_id: int):
    return cx.execute(text("SELECT * FROM envoi WHERE alerte_id = :i ORDER BY le"), {"i": alerte_id}).all()


def file_verification(cx: Connection) -> dict:
    """Ce qui attend un regard humain : photos des points, signalements libres, relevés de pluviomètre."""
    return {
        "obs": cx.execute(text("""
            SELECT o.*, r.pseudo, r.fiabilite, p.zone_id, p.demo, ST_Y(p.position) AS lat, ST_X(p.position) AS lon,
                   p.description AS point_description FROM observation o
            JOIN point_controle p ON p.id = o.point_id LEFT JOIN relais r ON r.id = o.relais_id
            WHERE o.statut = 'a_valider' ORDER BY o.recu_le
        """)).all(),
        "recents": cx.execute(text("""
            SELECT o.id, o.point_id, o.classe, o.statut, o.motif, o.valide_par, o.recu_le, r.pseudo
            FROM observation o LEFT JOIN relais r ON r.id = o.relais_id
            WHERE o.statut <> 'a_valider' ORDER BY o.recu_le DESC LIMIT 30
        """)).all(),
        "libres": cx.execute(text("""
            SELECT s.*, ST_Y(s.position) AS lat, ST_X(s.position) AS lon, r.pseudo, r.fiabilite, z.nom AS zone
            FROM signalement s LEFT JOIN relais r ON r.id = s.relais_id LEFT JOIN zone z ON z.id = s.zone_id
            WHERE s.statut = 'a_valider' ORDER BY s.recu_le
        """)).all(),
        "releves": cx.execute(text("""
            SELECT v.*, z.nom, r.pseudo, r.fiabilite FROM releve_pluviometre v JOIN zone z ON z.id = v.zone_id
            LEFT JOIN relais r ON r.id = v.relais_id WHERE v.statut = 'a_valider' ORDER BY v.recu_le
        """)).all(),
        "relais": cx.execute(text("""
            SELECT pseudo, fiabilite, nb_observations, nb_confirmees, nb_rejetees FROM relais
            ORDER BY nb_observations DESC LIMIT 30
        """)).all(),
    }


def decisions_recentes(cx: Connection, n: int = 30) -> list[dict]:
    """Dernières décisions (humaines ou automatiques) sur les observations, signalements et relevés, mêlées.

    decide_le : observation.valide_le ; pour un signalement ou un relevé, heure de la ligne de journal écrite
    par la décision d'un opérateur (pas de colonne dédiée) : None pour une décision automatique.
    """
    lignes = [dict(r._mapping) for r in cx.execute(text("""
        SELECT 'observation' AS type, o.id, o.point_id, p.zone_id, NULL AS sous_type, o.classe, NULL::real AS pluie_mm,
               NULL::date AS jour, o.statut, o.motif, o.valide_par, o.recu_le, o.valide_le AS decide_le, r.pseudo
        FROM observation o JOIN point_controle p ON p.id = o.point_id LEFT JOIN relais r ON r.id = o.relais_id
        WHERE o.statut <> 'a_valider' ORDER BY o.recu_le DESC LIMIT :n
    """), {"n": n})]
    lignes += [dict(r._mapping) for r in cx.execute(text("""
        SELECT 'signalement' AS type, s.id, NULL AS point_id, s.zone_id, s.type AS sous_type, NULL AS classe,
               NULL::real AS pluie_mm, NULL::date AS jour, s.statut, s.motif, s.valide_par, s.recu_le,
               (SELECT max(j.le) FROM journal j WHERE j.type = 'signalement'
                  AND j.message LIKE 'signalement ' || s.id || ' : %') AS decide_le, r.pseudo
        FROM signalement s LEFT JOIN relais r ON r.id = s.relais_id
        WHERE s.statut <> 'a_valider' ORDER BY s.recu_le DESC LIMIT :n
    """), {"n": n})]
    lignes += [dict(r._mapping) for r in cx.execute(text("""
        SELECT 'releve' AS type, v.id, NULL AS point_id, v.zone_id, NULL AS sous_type, NULL AS classe, v.pluie_mm,
               v.jour, v.statut, v.motif, v.valide_par, v.recu_le,
               (SELECT max(j.le) FROM journal j WHERE j.type = 'pluviometre'
                  AND j.message LIKE 'relevé ' || v.id || ' : %') AS decide_le, r.pseudo
        FROM releve_pluviometre v LEFT JOIN relais r ON r.id = v.relais_id
        WHERE v.statut <> 'a_valider' ORDER BY v.recu_le DESC LIMIT :n
    """), {"n": n})]
    lignes.sort(key=lambda d: d["decide_le"] or d["recu_le"], reverse=True)
    return lignes[:n]


def capteurs_par_id(cx: Connection) -> dict:
    """Nom et seuils actuels de chaque capteur (explication d'un score retenu sur une lecture de capteur)."""
    return {r.id: r for r in cx.execute(text("SELECT id, nom, seuil_orange_cm, seuil_rouge_cm FROM capteur"))}


def scores_zone(cx: Connection, zone: str) -> dict:
    """Historique des scores d'une zone, pluie par source sur 45 jours, rivière et débits prévus."""
    return {
        "historique": cx.execute(text("""
            SELECT * FROM score_risque WHERE zone_id = :z ORDER BY calcule_le DESC LIMIT 60
        """), {"z": zone}).all(),
        "mesures": cx.execute(text("""
            SELECT jour, source, pluie_mm FROM mesure_pluie WHERE zone_id = :z AND jour > current_date - 45
            ORDER BY jour
        """), {"z": zone}).all(),
        "riviere": cx.execute(text("SELECT nom, seuil_orange, seuil_rouge FROM riviere WHERE zone_id = :z"),
                              {"z": zone}).first(),
        "debits": cx.execute(text("""
            SELECT jour, debit_m3s FROM mesure_debit WHERE zone_id = :z AND prevision AND jour > current_date - 45
            ORDER BY jour
        """), {"z": zone}).all(),
    }


def lieux(cx: Connection):
    return cx.execute(text("""
        SELECT l.*, ST_Y(l.position) AS lat, ST_X(l.position) AS lon, z.nom AS zone
        FROM lieu_sur l LEFT JOIN zone z ON z.id = l.zone_id ORDER BY l.actif DESC, z.nom, l.nom
    """)).all()


def demandes_aide(cx: Connection):
    """Les demandes ouvertes d'abord, puis les plus récentes (100 au plus)."""
    return cx.execute(text("""
        SELECT d.*, ST_Y(d.position) AS lat, ST_X(d.position) AS lon, z.nom AS zone
        FROM demande_aide d LEFT JOIN zone z ON z.id = d.zone_id
        ORDER BY (d.statut IN ('recue','transmise')) DESC, d.recu_le DESC LIMIT 100
    """)).all()


def journal(cx: Connection, type_: str = ""):
    return cx.execute(text("SELECT * FROM journal WHERE (:t = '' OR type = :t) ORDER BY le DESC LIMIT 300"),
                      {"t": type_}).all()


def types_journal(cx: Connection) -> list[str]:
    return [r[0] for r in cx.execute(text("SELECT DISTINCT type FROM journal ORDER BY 1"))]


def stats_abonnes(cx: Connection):
    return cx.execute(text("""
        SELECT z.id AS zone_id, z.nom, a.canal, count(*) FILTER (WHERE a.actif) AS actifs,
               count(*) FILTER (WHERE NOT a.actif) AS desabonnes,
               coalesce(z.telegram_chat, '') <> '' AS canal_telegram_zone
        FROM abonne a JOIN zone z ON z.id = a.zone_id
        GROUP BY z.id, z.nom, z.telegram_chat, a.canal ORDER BY z.nom, a.canal
    """)).all()
