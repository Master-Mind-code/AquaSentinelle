"""Tableau de bord prévention (T30, N6) pour les services techniques des communes et la protection civile.

Il répond à deux questions, à deux moments :
- AVANT la saison des pluies (prévention) : quelles communes et quels carreaux de 100 m traiter en premier,
  combien d'habitants y vivent, pourquoi ils sont exposés, ce qui s'y est déjà produit ;
- dans les 48 HEURES (anticipation) : une forte pluie est-elle prévue sur des zones habitées exposées ?

Le classement est explicable : une note de priorité combine trois mesures publiées de la carte v0, et chaque ligne
donne ses trois composantes et le mécanisme dominant, pour qu'un rang puisse être discuté plutôt que subi.
Les chiffres restent provisoires tant que la carte n'est pas validée (T55).
"""
from __future__ import annotations

import csv
import io
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.services import historique
from app.services import zones_risque as zr
from app.services.zones_risque import _entete, type_risque
from app.settings import seuils_zone
from src.risk import niveau_pluie

REGION = "District d'Abidjan"
NB_CARREAUX = 15
STATUT_EXPORT = "provisoire : carte v0 non validée (T55)"


def statut_export(cx: Connection) -> str:
    """Mention portée par chaque ligne d'export.

    Tant que la validation n'a pas eu lieu, l'export dit que la carte n'est pas validée. Une fois
    qu'elle a eu lieu, il dit ce qu'elle a donné : laisser « non validée » serait devenu faux, et
    une mention fausse est pire qu'une mention absente. Les chiffres sont lus en base, jamais
    écrits en dur.
    """
    v = zr.validation(cx)
    if v is None:
        return STATUT_EXPORT
    inondation = v["par_aleas"].get("inondation")
    if not inondation:
        return STATUT_EXPORT
    return ("T55 faite : inondations non corroborées, rapport à l'attendu "
            f"{inondation['rapport_attendu']:.2f}".replace(".", ",") + " ; "
            f"détection {100 * inondation['detection']:.0f} %, manqué "
            f"{100 * inondation['non_detection']:.0f} % — classement non validé")

# Note de priorité des communes : trois mesures de la carte v0, pondérées. Aucun coefficient n'est appris ni ajusté
# sur un résultat ; ils sont posés ici et affichés sur la page, donc discutables en revue.
#   susceptibilité  part des bâtiments classés à risque dans la commune  — le terrain est-il défavorable ?
#   exposition      habitants en risque élevé ou très élevé             — combien de personnes cela concerne-t-il ?
#   antécédents     nombre de sites constatés de la carte v0           — cela s'y est-il déjà produit ?
# Chaque mesure est ramenée à 100 pour la commune la plus forte du périmètre : la note classe les communes ENTRE
# ELLES. Elle ne mesure pas un risque absolu, et deux imports différents ne se comparent pas.
PONDERATION = {"susceptibilite": 0.40, "exposition": 0.35, "antecedents": 0.25}

# Les sites constatés de la carte v0 sont des repères, pas un historique exhaustif des événements (limite relevée
# au contrôle de l'import T17) : 8 communes sur 13 n'en portent aucun. Un zéro ne veut donc pas dire
# « il ne s'est jamais rien produit », mais « personne n'est encore allé voir ». Compter ce zéro comme une bonne
# note ferait reculer au classement la commune la MOINS documentée, ce qui est l'inverse du but : la composante
# est alors déclarée NON RELEVÉE, et son coefficient est redistribué sur les mesures disponibles.
ANTECEDENTS_PARTIELS = ("les sites constatés de la carte v0 sont des repères, pas un historique exhaustif : "
                        "une commune sans site constaté n'a pas été relevée, et sa note est alors calculée sur "
                        "les deux autres mesures")


_cache: dict = {}


def _par_commune(cx: Connection) -> dict[str, dict]:
    """Habitants par niveau et par mécanisme (pente ou zone basse), cause la plus fréquente, en une lecture.
    Parcourt les 958 210 bâtiments (~1 s) : gardé en mémoire tant que la carte n'est pas réimportée."""
    cle = cx.execute(text("SELECT importe_le FROM couche_carte WHERE nom = 'batiments'")).scalar()
    if cle is not None and _cache.get("cle") == cle:
        return _cache["valeur"]
    rows = cx.execute(text("""
        SELECT commune_id,
               round(coalesce(sum(habitants) FILTER (WHERE niveau = 'tres_eleve'), 0)) AS habitants_tres_eleve,
               round(coalesce(sum(habitants) FILTER (WHERE niveau <> 'faible' AND cause LIKE 'pente%'), 0)) AS habitants_pente,
               round(coalesce(sum(habitants) FILTER (WHERE niveau <> 'faible' AND cause NOT LIKE 'pente%'), 0)) AS habitants_zone_basse,
               mode() WITHIN GROUP (ORDER BY cause) FILTER (WHERE niveau <> 'faible') AS cause_principale
        FROM batiment GROUP BY commune_id
    """))
    valeur = {r.commune_id: dict(r._mapping) for r in rows}
    _cache.update(cle=cle, valeur=valeur)
    return valeur


def _zone_alerte_par_commune(cx: Connection) -> dict[str, str]:
    """Zone d'alerte pluie de chaque commune.

    Depuis T58 (02/01/2027), chacune des 13 communes a SA zone de prévision : on prend donc la zone
    qui porte l'identifiant de la commune. Le plus-proche-voisin ne sert plus que de filet de
    sécurité si une zone venait à manquer. Sans cette préférence, Abobo restait rattachée à Anyama,
    a 10 km, parce que le centre géométrique de son contour tombe loin de ses quartiers bâtis.
    """
    rows = cx.execute(text("""
        SELECT c.id AS commune_id, z.id AS zone_id
        FROM commune c CROSS JOIN LATERAL (
          SELECT id FROM zone WHERE region = :r
          ORDER BY (id <> c.id), centre <-> ST_PointOnSurface(c.contour) LIMIT 1) z
    """), {"r": REGION})
    return {r.commune_id: r.zone_id for r in rows}


def communes_prioritaires(cx: Connection) -> list[dict]:
    rows = cx.execute(text("""
        SELECT c.id, c.nom, c.methode, c.batiments, c.batiments_risque, c.part_risque_pct, c.population, c.population_risque,
               (SELECT count(*) FROM site_constate s WHERE s.commune_id = c.id) AS sites_constates
        FROM commune c
    """)).all()
    detail = _par_commune(cx)
    sortie = []
    for r in rows:
        d = {**dict(r._mapping), **{k: v for k, v in detail.get(r.id, {}).items() if k != "commune_id"}}
        pente, basse = d.get("habitants_pente") or 0, d.get("habitants_zone_basse") or 0
        d["part_pente_pct"] = round(100 * pente / (pente + basse), 1) if pente + basse else None
        d["mecanisme"] = None if not pente + basse else "glissement" if pente > basse else "inondation"
        sortie.append(d)
    return _noter(sortie)


MESURES = {"susceptibilite": "part_risque_pct", "exposition": "population_risque",
           "antecedents": "sites_constates"}


def _noter(communes: list[dict]) -> list[dict]:
    """Note de priorité (PONDERATION), puis rang. Chaque composante est gardée à côté de la note : la page et
    l'export CSV en affichent le détail, pour qu'un rang soit justifiable ligne par ligne.

    Une composante NON RELEVÉE vaut None, pas 0 : son coefficient est redistribué sur les mesures disponibles,
    au prorata. Une commune où personne n'est encore allé voir n'est donc ni récompensée ni pénalisée par ce
    manque ; elle est simplement notée sur ce que l'on sait d'elle, et la page indique sur quoi.

    Une mesure absente partout ne départage personne, au lieu de départager au hasard.
    """
    maxima = {m: max((c.get(champ) or 0) for c in communes) if communes else 0 for m, champ in MESURES.items()}
    for c in communes:
        notes = {}
        for m, champ in MESURES.items():
            brut = c.get(champ) or 0
            # « antecedents » : un zéro signifie « non relevé » (voir ANTECEDENTS_PARTIELS), pas « aucun événement ».
            if maxima[m] == 0 or (m == "antecedents" and not brut):
                notes[m] = None
            else:
                notes[m] = round(100 * brut / maxima[m], 1)
        connues = {m: n for m, n in notes.items() if n is not None}
        total = sum(PONDERATION[m] for m in connues)
        c["notes"] = notes
        c["mesures_relevees"] = sorted(connues)
        # Coefficients redistribués au prorata des mesures disponibles : la note reste sur une échelle de 0 à 100.
        c["coefficients_retenus"] = {m: round(PONDERATION[m] / total, 3) for m in connues} if total else {}
        c["score_priorite"] = round(sum(PONDERATION[m] * n for m, n in connues.items()) / total, 1) if total else 0.0
        # Composante qui pèse le plus dans la note : c'est la raison à donner en premier sur la ligne.
        c["raison_principale"] = max(connues, key=lambda m: PONDERATION[m] * connues[m]) if connues else None
    communes.sort(key=lambda c: (-c["score_priorite"], -(c["population_risque"] or 0), c["nom"]))
    for rang, c in enumerate(communes, 1):
        c["rang"] = rang
    return communes


def carreaux_prioritaires(cx: Connection, commune_id: str | None = None, limite: int = NB_CARREAUX) -> list[dict]:
    """Carreaux de 100 m les plus peuplés en zone à risque, avec le quartier le plus proche pour s'y repérer."""
    rows = cx.execute(text("""
        WITH k AS (
          SELECT k.id, k.batiments, k.part_risque_pct, k.population, k.population_risque, k.cause,
                 ST_Centroid(k.contour) AS centre
          FROM carreau_risque k
          WHERE k.taille_m = 100 AND k.population_risque > 0
            AND (CAST(:c AS text) IS NULL OR EXISTS (
                 SELECT 1 FROM commune c WHERE c.id = :c AND ST_Contains(c.contour, ST_Centroid(k.contour))))
          ORDER BY k.population_risque DESC, k.part_risque_pct DESC, k.id LIMIT :n)
        SELECT k.id, k.batiments, k.part_risque_pct, k.population, k.population_risque, k.cause,
               round(ST_Y(k.centre)::numeric, 6) AS lat, round(ST_X(k.centre)::numeric, 6) AS lon,
               c.id AS commune_id, c.nom AS commune, q.nom AS quartier,
               round(ST_Distance(q.position::geography, k.centre::geography)) AS distance_quartier_m
        FROM k
        LEFT JOIN commune c ON ST_Contains(c.contour, k.centre)
        LEFT JOIN LATERAL (SELECT nom, position FROM quartier ORDER BY position <-> k.centre LIMIT 1) q ON true
        ORDER BY k.population_risque DESC, k.part_risque_pct DESC, k.id
    """), {"c": commune_id, "n": limite}).all()
    return [{"rang": i, **dict(r._mapping), "type_risque": type_risque(r.cause)} for i, r in enumerate(rows, 1)]


def anticipation(cx: Connection, communes: list[dict], aujourdhui: date | None = None) -> dict:
    """Pluie PRÉVUE aujourd'hui et demain sur chaque zone d'alerte du District, croisée avec les habitants exposés
    des communes rattachées. Mêmes seuils de prévision que le score d'alerte de l'application."""
    aujourdhui = aujourdhui or date.today()
    jours = [aujourdhui, aujourdhui + timedelta(1)]
    rattachement = _zone_alerte_par_commune(cx)
    par_id = {c["id"]: c for c in communes}
    zones = cx.execute(text("SELECT id, nom FROM zone WHERE region = :r ORDER BY nom"), {"r": REGION}).all()
    prev = {(r.zone_id, r.jour): float(r.pluie_mm) for r in cx.execute(text("""
        SELECT zone_id, jour, pluie_mm FROM mesure_pluie WHERE source = 'prevision_max' AND jour = ANY(:j)
    """), {"j": jours})}
    maj = cx.execute(text("SELECT max(recu_le) FROM mesure_pluie WHERE source = 'prevision_max' AND jour = ANY(:j)"),
                     {"j": jours}).scalar()
    sortie = []
    for z in zones:
        seuils = seuils_zone(z.id)["seuils_prevision_24h_mm"]
        coms = [par_id[c] for c, zid in rattachement.items() if zid == z.id and c in par_id]
        valeurs = [prev.get((z.id, j)) for j in jours]
        connues = [v for v in valeurs if v is not None]
        pic = max(connues) if connues else None
        sortie.append({
            "zone_id": z.id, "zone": z.nom, "seuils": seuils,
            "aujourdhui_mm": valeurs[0], "demain_mm": valeurs[1], "pic_mm": pic,
            "niveau": niveau_pluie(pic, seuils) if pic is not None else None,
            "communes": [c["nom"] for c in sorted(coms, key=lambda c: -c["population_risque"])],
            "population_risque": sum(c["population_risque"] for c in coms),
            "habitants_tres_eleve": sum(c.get("habitants_tres_eleve") or 0 for c in coms),
        })
    sortie.sort(key=lambda z: ({"rouge": 0, "orange": 1, "vert": 2}.get(z["niveau"], 3), -z["population_risque"]))
    concernes = [z for z in sortie if z["niveau"] in ("orange", "rouge")]
    return {"jours": [j.isoformat() for j in jours], "mise_a_jour": maj.isoformat() if maj else None,
            "zones": sortie, "zones_concernees": len(concernes),
            "population_concernee": sum(z["population_risque"] for z in concernes),
            "habitants_tres_eleve_concernes": sum(z["habitants_tres_eleve"] for z in concernes)}


def evenements_dates(cx: Connection, limite: int = 20) -> list[dict]:
    """Base d'evenements datee et geolocalisee (T13, M3).

    Deux regles de publication, appliquees ici et pas dans le gabarit, pour qu'elles tiennent
    aussi pour l'API et les exports :

    - un bilan humain non verifie n'est JAMAIS renvoye. La colonne existe en base, mais tant
      que la source n'a pas d'URL ni de date de consultation (T08), le chiffre ne sort pas.
      Le drapeau `bilan_a_verifier` dit qu'un bilan existe, sans le donner : c'est honnete
      dans les deux sens, on ne publie pas et on ne cache pas non plus qu'il y a eu des morts.
    - un evenement non localise (centroide du District) est renvoye avec `localise` a faux :
      il compte dans la chronologie, pas dans la validation spatiale de la carte."""
    rows = cx.execute(text("""
        SELECT e.ref, e.debut, e.fin, e.type, e.lieu, e.source, e.pluie_mm, e.localise,
               e.bilan_verifie, coalesce(c.nom, e.commune_libelle) AS commune,
               (e.morts > 0 OR e.blesses > 0) AS a_un_bilan,
               CASE WHEN e.bilan_verifie THEN e.morts END AS morts,
               CASE WHEN e.bilan_verifie THEN e.blesses END AS blesses
        FROM evenement e LEFT JOIN commune c ON c.id = e.commune_id
        ORDER BY e.debut DESC, e.ref LIMIT :n
    """), {"n": limite}).all()
    sortie = []
    for r in rows:
        d = dict(r._mapping)
        d["bilan_a_verifier"] = bool(d.pop("a_un_bilan")) and not d["bilan_verifie"]
        d["debut"] = d["debut"].isoformat()
        d["fin"] = d["fin"].isoformat() if d["fin"] else None
        sortie.append(d)
    return sortie


def evenements(cx: Connection) -> dict:
    sites = [dict(r._mapping) for r in cx.execute(text("""
        SELECT s.site, s.type, s.source, c.nom AS commune FROM site_constate s LEFT JOIN commune c ON c.id = s.commune_id
        ORDER BY c.nom, s.site
    """))]
    zones = {r.id: r.nom for r in cx.execute(text("SELECT id, nom FROM zone WHERE region = :r"), {"r": REGION})}
    dates = sorted(({"date": e["date"], "zone": zones[zid], "note": e["note"]}
                    for zid, h in historique.par_zone().items() if zid in zones for e in h["liste"]),
                   key=lambda e: e["date"], reverse=True)
    bases = evenements_dates(cx)
    return {"sites": sites, "dates": dates[:12], "bases": bases,
            "bases_localisees": sum(1 for e in bases if e["localise"]),
            "bases_a_verifier": sum(1 for e in bases if e["bilan_a_verifier"])}


def tableau_de_bord(cx: Connection, aujourdhui: date | None = None) -> dict:
    communes = communes_prioritaires(cx)
    synthese = {
        "communes": len(communes),
        "batiments": sum(c["batiments"] for c in communes),
        "batiments_risque": sum(c["batiments_risque"] for c in communes),
        "population": sum(c["population"] for c in communes),
        "population_risque": sum(c["population_risque"] for c in communes),
        "habitants_tres_eleve": sum(c.get("habitants_tres_eleve") or 0 for c in communes),
        "habitants_pente": sum(c.get("habitants_pente") or 0 for c in communes),
        "sites_constates": sum(c["sites_constates"] for c in communes),
    }
    p = synthese["population"]
    synthese["part_population_risque_pct"] = round(100 * synthese["population_risque"] / p, 1) if p else None
    return {**_entete(cx), "synthese": synthese, "anticipation": anticipation(cx, communes, aujourdhui),
            "ponderation": PONDERATION, "antecedents_partiels": ANTECEDENTS_PARTIELS,
            "communes": communes, "carreaux": carreaux_prioritaires(cx), "evenements": evenements(cx)}


# --- Exports CSV (séparateur « ; » et BOM UTF-8 : s'ouvrent directement dans Excel en français) ---------

def _cellule(v) -> str:
    """Virgule décimale pour Excel en français ; case vide pour une valeur absente."""
    if v is None:
        return ""
    if isinstance(v, (float, Decimal)):
        return f"{v:g}".replace(".", ",") if isinstance(v, float) else str(v).replace(".", ",")
    return str(v)


def _csv(colonnes: list[tuple[str, str]], lignes: list[dict], statut: str = STATUT_EXPORT) -> str:
    f = io.StringIO()
    f.write("﻿")
    w = csv.writer(f, delimiter=";", lineterminator="\r\n")
    w.writerow([titre for _, titre in colonnes] + ["statut"])
    for ligne in lignes:
        w.writerow([_cellule(ligne.get(c)) for c, _ in colonnes] + [statut])
    return f.getvalue()


def csv_communes(cx: Connection) -> str:
    lignes = communes_prioritaires(cx)
    for c in lignes:  # les composantes à plat : un tableur ne descend pas dans un objet imbriqué
        c.update({f"note_{m}": v for m, v in c["notes"].items()})
        c["notee_sur"] = ", ".join(c["mesures_relevees"]) or "aucune mesure"
    return _csv([("rang", "rang"), ("nom", "commune"), ("score_priorite", "note de priorité (0 à 100)"),
                 ("note_susceptibilite", "dont susceptibilité (coef. 0,40)"),
                 ("note_exposition", "dont exposition (coef. 0,35)"),
                 ("note_antecedents", "dont antécédents (coef. 0,25)"),
                 ("population_risque", "habitants en risque élevé ou très élevé"),
                 ("habitants_tres_eleve", "dont très élevé"), ("population", "habitants"),
                 ("part_risque_pct", "part des bâtiments à risque (%)"), ("mecanisme", "mécanisme dominant"),
                 ("part_pente_pct", "part des exposés sur une pente (%)"), ("cause_principale", "cause la plus fréquente"),
                 ("sites_constates", "sites constatés"), ("notee_sur", "note calculée sur")],
                lignes, statut_export(cx))


def csv_carreaux(cx: Connection, commune_id: str | None = None, limite: int = 100) -> str:
    return _csv([("rang", "rang"), ("commune", "commune"), ("quartier", "quartier le plus proche"),
                 ("population_risque", "habitants à risque"), ("population", "habitants"),
                 ("part_risque_pct", "part des bâtiments à risque (%)"), ("cause", "cause principale"),
                 ("type_risque", "mécanisme"), ("lat", "latitude"), ("lon", "longitude")],
                carreaux_prioritaires(cx, commune_id, limite))
