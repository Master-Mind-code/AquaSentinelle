"""Zones à risque (T26, N4) : lectures de la carte de susceptibilité importée par scripts/importer_carte_v0.py.

Chaque réponse rappelle qu'une susceptibilité n'est pas une prévision et indique si la carte est validée
(elle ne l'est pas tant que la tâche T55 n'est pas faite). Lecture seule : rien n'est écrit ici.
"""
from __future__ import annotations

import json

from sqlalchemy import text
from sqlalchemy.engine import Connection

AVERTISSEMENT = ("Une susceptibilité n'est pas une prévision : la carte indique où le relief favorise une inondation "
                 "ou un glissement, pas quand il se produira.")
NON_VALIDE = "Chiffres provisoires : la carte v0 n'est pas encore validée sur les sites constatés (tâche T55)."

# Variante de référence du résultat de validation (T55) : positions distinctes plutôt que
# observations répétées, car le test binomial suppose des observations indépendantes ; part la plus
# élevée entre carreaux superposés, qui est le choix le plus favorable à la carte ; seuil 50, le
# seuil principal du protocole. Les autres variantes restent en base et donnent le même verdict.
VALIDATION_REFERENCE = {"base": "positions distinctes", "agregat": "max", "seuil": 50}
NIVEAUX = ("tres_eleve", "eleve", "faible")
LIBELLES = {"tres_eleve": "Très élevé", "eleve": "Élevé", "faible": "Faible"}

# Emprise du District d'Abidjan (avec une marge) : une position hors de ce cadre n'est pas couverte par la carte
EMPRISE = (-4.45, 5.12, -3.62, 5.70)
RAYON_BATIMENT_M = 30     # « ma maison » : bâtiment qui contient le point, sinon le plus proche à moins de 30 m
RAYON_QUARTIER_M = 400    # les quartiers sont des points (pas de limites) : on décrit leurs environs


def type_risque(cause: str) -> str | None:
    """Mécanisme principal : glissement sur les pentes, inondation dans les zones basses."""
    if not cause:
        return None
    return "glissement" if cause.startswith("pente") else "inondation"


def dans_emprise(lat: float, lon: float) -> bool:
    return EMPRISE[0] <= lon <= EMPRISE[2] and EMPRISE[1] <= lat <= EMPRISE[3]


def carte_chargee(cx: Connection) -> bool:
    return cx.execute(text("SELECT EXISTS (SELECT 1 FROM couche_carte WHERE nom = 'batiments')")).scalar_one()


def meta(cx: Connection) -> dict:
    couches = [dict(r._mapping) for r in cx.execute(text("""
        SELECT nom, version, sources, licence, date_donnees, valide, nb_objets, importe_le
        FROM couche_carte ORDER BY nom
    """))]
    for c in couches:
        c["importe_le"] = c["importe_le"].isoformat()
    valide = bool(couches) and all(c["valide"] for c in couches)
    return {"chargee": bool(couches), "valide": valide, "avertissement": AVERTISSEMENT,
            "statut": None if valide else NON_VALIDE, "couches": couches}


def validation(cx: Connection) -> dict | None:
    """Résultat de la validation T55, lu en base et jamais écrit en dur dans le code.

    Renvoie, pour chaque aléa, la détection **et** la non-détection : le protocole engage à les
    publier ensemble, dans toute restitution (EP-21). Annoncer un taux de détection sans la part
    d'aire classée à risque, ou sans ce que la carte manque, est la façon la plus courante de
    surestimer une carte de risque.

    Renvoie None tant que la validation n'a pas été exécutée : l'absence de résultat se dit, elle
    ne se remplace pas par un silence rassurant.
    """
    lignes = [dict(r._mapping) for r in cx.execute(text("""
        SELECT aleas, n, detectees, aire_a_risque, detection, non_detection, rapport_attendu,
               p_valeur, conclusion, protocole, calcule_le
        FROM validation_carte
        WHERE base = :base AND agregat = :agregat AND seuil = :seuil
        ORDER BY aleas
    """), VALIDATION_REFERENCE)]
    if not lignes:
        return None
    for l in lignes:
        l["calcule_le"] = l["calcule_le"].isoformat()
    par_aleas = {l.pop("aleas"): l for l in lignes}
    inondation = par_aleas.get("inondation") or {}
    return {"seuil": VALIDATION_REFERENCE["seuil"], "par_aleas": par_aleas,
            "conclusion_inondation": inondation.get("conclusion"),
            "corroboree": (inondation.get("rapport_attendu") or 0) >= 2}


def _entete(cx: Connection) -> dict:
    m = meta(cx)
    return {"valide": m["valide"], "avertissement": m["avertissement"], "statut": m["statut"],
            "validation": validation(cx)}


# --- Communes --------------------------------------------------------------------------------------

def communes(cx: Connection, geometrie: bool = False) -> dict:
    """Les 13 communes classées par population exposée (risque élevé ou très élevé), la plus exposée d'abord."""
    geo = ", ST_AsGeoJSON(contour, 5) AS contour" if geometrie else ""
    rows = cx.execute(text(f"""
        SELECT id, nom, methode, batiments, batiments_risque, batiments_tres_eleve, part_risque_pct,
               population, population_risque,
               round(100.0 * population_risque / nullif(population, 0), 1) AS part_population_risque_pct,
               (SELECT count(*) FROM site_constate s WHERE s.commune_id = c.id) AS sites_constates{geo}
        FROM commune c ORDER BY population_risque DESC, nom
    """)).all()
    liste = []
    for rang, r in enumerate(rows, 1):
        d = {"rang": rang, **dict(r._mapping)}
        if geometrie:
            d["contour"] = json.loads(d["contour"])
        liste.append(d)
    return {**_entete(cx), "communes": liste}


def commune(cx: Connection, commune_id: str) -> dict | None:
    c = cx.execute(text("""
        SELECT id, nom, methode, batiments, batiments_risque, batiments_tres_eleve, part_risque_pct,
               population, population_risque, ST_AsGeoJSON(contour, 5) AS contour
        FROM commune WHERE id = :c
    """), {"c": commune_id}).first()
    if c is None:
        return None
    causes = [dict(r._mapping) for r in cx.execute(text("""
        SELECT niveau, cause, count(*) AS batiments, round(coalesce(sum(habitants), 0)) AS habitants
        FROM batiment WHERE commune_id = :c AND niveau <> 'faible'
        GROUP BY niveau, cause ORDER BY habitants DESC
    """), {"c": commune_id})]
    for x in causes:
        x["type_risque"] = type_risque(x["cause"])
    d = dict(c._mapping)
    d["contour"] = json.loads(d["contour"])
    return {**_entete(cx), "commune": d, "causes": causes,
            "sites_constates": sites(cx, commune_id)["sites"],
            "carreaux_prioritaires": carreaux_prioritaires(cx, commune_id, 10)["carreaux"]}


# --- Carreaux de 100 m : les endroits où agir d'abord ------------------------------------------------

def carreaux_prioritaires(cx: Connection, commune_id: str | None = None, limite: int = 20) -> dict:
    """Carreaux de 100 m classés par habitants à risque. La commune est celle qui contient le centre du carreau."""
    rows = cx.execute(text("""
        SELECT k.id, k.batiments, k.part_risque_pct, k.population, k.population_risque, k.cause,
               ST_Y(ST_Centroid(k.contour)) AS lat, ST_X(ST_Centroid(k.contour)) AS lon, c.id AS commune_id, c.nom AS commune
        FROM carreau_risque k
        LEFT JOIN commune c ON ST_Contains(c.contour, ST_Centroid(k.contour))
        WHERE k.taille_m = 100 AND k.population_risque > 0 AND (CAST(:c AS text) IS NULL OR c.id = :c)
        ORDER BY k.population_risque DESC, k.part_risque_pct DESC, k.id LIMIT :n
    """), {"c": commune_id, "n": limite}).all()
    liste = []
    for rang, r in enumerate(rows, 1):
        d = {"rang": rang, **dict(r._mapping), "type_risque": type_risque(r.cause)}
        d["lat"], d["lon"] = round(d["lat"], 6), round(d["lon"], 6)
        liste.append(d)
    return {**_entete(cx), "carreaux": liste}


# --- Lecture par emprise de carte (affichage Leaflet, T28) ---------------------------------------------

MAX_CARREAUX = 6000
MAX_BATIMENTS = 5000
# Côté maximal de l'emprise demandée (degrés) : au-delà, la carte doit afficher une couche plus agrégée
COTE_MAX = {"carreaux": 0.25, "batiments": 0.04}


def lire_emprise(texte: str, couche: str) -> tuple[float, float, float, float]:
    """« ouest,sud,est,nord » -> tuple ; ValueError si mal formée, hors du District ou trop grande."""
    try:
        o, s, e, n = (float(v) for v in texte.split(","))
    except ValueError:
        raise ValueError("emprise attendue : ouest,sud,est,nord") from None
    if not (o < e and s < n):
        raise ValueError("emprise vide ou inversée")
    if e - o > COTE_MAX[couche] or n - s > COTE_MAX[couche]:
        raise ValueError(f"emprise trop grande pour la couche {couche} : zoomer davantage")
    if e < EMPRISE[0] or o > EMPRISE[2] or n < EMPRISE[1] or s > EMPRISE[3]:
        raise ValueError("emprise hors du District d'Abidjan")
    return o, s, e, n


def _collection(rows, maximum: int) -> dict:
    feats = []
    for r in rows:
        d = dict(r._mapping)
        geom = json.loads(d.pop("geometrie"))
        feats.append({"type": "Feature", "id": d["id"], "geometry": geom, "properties": d})
    return {"type": "FeatureCollection", "features": feats[:maximum], "tronque": len(feats) > maximum}


def carreaux_emprise(cx: Connection, emprise: tuple, taille: int = 100) -> dict:
    rows = cx.execute(text("""
        SELECT id, batiments, part_risque_pct, population, population_risque, cause, ST_AsGeoJSON(contour, 6) AS geometrie
        FROM carreau_risque
        WHERE taille_m = :t AND contour && ST_MakeEnvelope(:o, :s, :e, :n, 4326)
        ORDER BY id LIMIT :lim
    """), {"t": taille, "o": emprise[0], "s": emprise[1], "e": emprise[2], "n": emprise[3], "lim": MAX_CARREAUX + 1})
    return {**_entete(cx), **_collection(rows, MAX_CARREAUX)}


def batiments_emprise(cx: Connection, emprise: tuple) -> dict:
    """Contours des bâtiments et leur niveau ; la fiche détaillée se lit ensuite par /batiments/{id}."""
    rows = cx.execute(text("""
        SELECT id, niveau, ST_AsGeoJSON(contour, 6) AS geometrie
        FROM batiment WHERE contour && ST_MakeEnvelope(:o, :s, :e, :n, 4326)
        ORDER BY id LIMIT :lim
    """), {"o": emprise[0], "s": emprise[1], "e": emprise[2], "n": emprise[3], "lim": MAX_BATIMENTS + 1})
    return {**_entete(cx), **_collection(rows, MAX_BATIMENTS)}


# --- Sites constatés --------------------------------------------------------------------------------

def sites(cx: Connection, commune_id: str | None = None) -> dict:
    rows = cx.execute(text("""
        SELECT s.id, s.site, s.type, s.source, s.commune_id, ST_Y(s.position) AS lat, ST_X(s.position) AS lon
        FROM site_constate s WHERE CAST(:c AS text) IS NULL OR s.commune_id = :c ORDER BY s.commune_id, s.site
    """), {"c": commune_id})
    return {**_entete(cx), "sites": [dict(r._mapping) for r in rows]}


# --- Quartiers ---------------------------------------------------------------------------------------

def _environs(cx: Connection, lat: float, lon: float, rayon_m: int) -> dict:
    r = cx.execute(text("""
        WITH p AS (SELECT ST_SetSRID(ST_MakePoint(:lon, :lat), 4326) AS g)
        SELECT count(*) AS batiments,
               count(*) FILTER (WHERE niveau <> 'faible') AS batiments_risque,
               count(*) FILTER (WHERE niveau = 'tres_eleve') AS batiments_tres_eleve,
               round(coalesce(sum(habitants), 0)) AS habitants,
               round(coalesce(sum(habitants) FILTER (WHERE niveau <> 'faible'), 0)) AS habitants_risque,
               mode() WITHIN GROUP (ORDER BY cause) FILTER (WHERE niveau <> 'faible') AS cause_principale
        FROM batiment b, p
        WHERE ST_DWithin(b.contour, p.g, :deg) AND ST_DWithin(b.contour::geography, p.g::geography, :m)
    """), {"lat": lat, "lon": lon, "m": rayon_m, "deg": rayon_m / 100_000}).one()
    d = dict(r._mapping)
    d["part_risque_pct"] = round(100 * d["batiments_risque"] / d["batiments"], 1) if d["batiments"] else None
    d["type_risque"] = type_risque(d["cause_principale"] or "")
    d["rayon_m"] = rayon_m
    return d


def quartiers(cx: Connection, recherche: str = "", commune_id: str | None = None, limite: int = 20) -> dict:
    rows = cx.execute(text("""
        SELECT q.id, q.nom, q.type, q.commune_id, c.nom AS commune, ST_Y(q.position) AS lat, ST_X(q.position) AS lon
        FROM quartier q LEFT JOIN commune c ON c.id = q.commune_id
        WHERE (:r = '' OR lower(unaccent(q.nom)) LIKE '%' || lower(unaccent(:r)) || '%')
          AND (CAST(:c AS text) IS NULL OR q.commune_id = :c)
        ORDER BY q.rang NULLS LAST, q.nom LIMIT :n
    """), {"r": recherche.strip(), "c": commune_id, "n": limite})
    return {**_entete(cx), "quartiers": [dict(r._mapping) for r in rows]}


def quartier(cx: Connection, quartier_id: int) -> dict | None:
    q = cx.execute(text("""
        SELECT q.id, q.nom, q.type, q.commune_id, c.nom AS commune, ST_Y(q.position) AS lat, ST_X(q.position) AS lon
        FROM quartier q LEFT JOIN commune c ON c.id = q.commune_id WHERE q.id = :i
    """), {"i": quartier_id}).first()
    if q is None:
        return None
    d = dict(q._mapping)
    return {**_entete(cx), "quartier": d, "environs": _environs(cx, d["lat"], d["lon"], RAYON_QUARTIER_M),
            "note": f"Les quartiers n'ont pas de limites officielles : les chiffres portent sur les bâtiments situés "
                    f"à moins de {RAYON_QUARTIER_M} m du centre du quartier."}


# --- Bâtiment et position : « ma maison est-elle à risque ? » ----------------------------------------

def _nb(v: float) -> str:
    """5.5 -> « 5,5 » (virgule décimale, comme sur le reste du portail)."""
    return f"{v:g}".replace(".", ",")


def _raisons(b: dict) -> list[str]:
    """Faits mesurés qui expliquent le classement, avec les classes de la carte v0 (pentes 5 / 8 / 15°,
    hauteur au-dessus du cours d'eau 1 / 2 / 5 m)."""
    r = []
    if b["cause"]:
        r.append(f"Raison principale : {b['cause']}.")
    p = b["pente_deg"]
    if p is not None and p >= 5:
        # mêmes mots que les causes du géomaticien (« pente forte », « pente moyenne »)
        classe = "forte (15° ou plus)" if p >= 15 else "moyenne (8 à 15°)" if p >= 8 else "légère (5 à 8°)"
        r.append(f"Pente du terrain {classe} : {_nb(p)}°.")
    h = b["hauteur_cours_eau_m"]
    if h is not None and h <= 5:
        r.append(f"Seulement {_nb(h)} m au-dessus du cours d'eau le plus proche.")
    if b["zone_debordement"]:
        r.append("Situé dans une zone de débordement d'un cours d'eau.")
    if b["bassin_amont_km2"] is not None and b["bassin_amont_km2"] >= 1:
        r.append(f"L'eau de {_nb(b['bassin_amont_km2'])} km² en amont converge vers ce point.")
    if not r:
        r.append("Aucun facteur fort repéré par le relief.")
    return r


def _fiche(cx: Connection, b: dict) -> dict:
    b = dict(b)
    b["libelle_niveau"] = LIBELLES[b["niveau"]]
    b["type_risque"] = type_risque(b["cause"])
    b["raisons"] = _raisons(b)
    return b


_COLONNES_BAT = """b.id, b.commune_id, c.nom AS commune, b.niveau, b.cause, b.habitants, b.pente_deg, b.hauteur_cours_eau_m,
    b.bassin_amont_km2, b.hauteur_m, b.altitude_m, b.zone_debordement, b.construit_apres_2016,
    ST_Y(ST_Centroid(b.contour)) AS lat, ST_X(ST_Centroid(b.contour)) AS lon"""


def batiment(cx: Connection, batiment_id: int) -> dict | None:
    b = cx.execute(text(f"SELECT {_COLONNES_BAT} FROM batiment b JOIN commune c ON c.id = b.commune_id WHERE b.id = :i"),
                   {"i": batiment_id}).first()
    return None if b is None else {**_entete(cx), "batiment": _fiche(cx, b._mapping)}


def position(cx: Connection, lat: float, lon: float) -> dict:
    """Réponse à « ma maison est-elle dans une zone basse ou sur une pente ? » pour un point GPS."""
    p = {"lat": lat, "lon": lon}
    b = cx.execute(text(f"""
        WITH p AS (SELECT ST_SetSRID(ST_MakePoint(:lon, :lat), 4326) AS g)
        SELECT {_COLONNES_BAT}, round(ST_Distance(b.contour::geography, p.g::geography)::numeric, 1) AS distance_m
        FROM batiment b JOIN commune c ON c.id = b.commune_id, p
        WHERE ST_DWithin(b.contour, p.g, :deg) AND ST_DWithin(b.contour::geography, p.g::geography, :m)
        ORDER BY b.contour <-> p.g LIMIT 1
    """), {**p, "m": RAYON_BATIMENT_M, "deg": RAYON_BATIMENT_M / 100_000}).first()
    com = cx.execute(text("""
        SELECT id, nom FROM commune WHERE ST_Contains(contour, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326))
    """), p).first()
    deb = cx.execute(text("""
        SELECT max(niveau) FROM zone_debordement WHERE ST_Contains(contour, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326))
    """), p).scalar_one()
    site = cx.execute(text("""
        WITH p AS (SELECT ST_SetSRID(ST_MakePoint(:lon, :lat), 4326) AS g)
        SELECT s.site, s.type, s.source, round(ST_Distance(s.position::geography, p.g::geography)) AS distance_m
        FROM site_constate s, p ORDER BY s.position <-> p.g LIMIT 1
    """), p).first()
    return {
        **_entete(cx), "position": p,
        "commune": dict(com._mapping) if com else None,
        "batiment": _fiche(cx, b._mapping) if b else None,
        "zone_debordement": {2: "moins de 1 m au-dessus du cours d'eau", 1: "de 1 à 2 m au-dessus du cours d'eau"}.get(deb),
        "environs": _environs(cx, lat, lon, 200),
        "site_constate_le_plus_proche": dict(site._mapping) if site else None,
    }
