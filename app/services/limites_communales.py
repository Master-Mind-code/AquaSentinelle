"""T51 — rendre les 13 contours communaux disjoints.

Les limites livrées avec la carte v0 proviennent d'OpenStreetMap et **se recouvrent** : au relevé
du 26/12/2026, 36,1 km² entre Abobo et Anyama, 3,0 km² entre Bingerville et Cocody et un éclat de
0,06 km² entre Bingerville et Koumassi. Tant que ces recouvrements existent, une recherche par
point (« dans quelle commune suis-je ? ») peut renvoyer deux communes, et 59 468 bâtiments tombent
dans le contour dessiné d'une commune qui n'est pas la leur.

**Ce que ce module ne change pas.** Les effectifs publiés par commune ne sont pas touchés : dans le
modèle métier, chaque bâtiment porte un `commune_id` unique, qui vient de l'attribution faite à la
source et non d'un calcul géométrique. La somme des compteurs par commune égale exactement le
nombre de bâtiments importés. Le défaut est donc dans **le dessin des limites**, pas dans les
comptes — c'est une correction de géométrie, pas de chiffres.

**La règle de correction, et pourquoi elle n'est pas arbitraire.** Dans chaque zone de recouvrement,
l'attribution des bâtiments est massivement d'un seul côté : 54 182 contre 177 pour Anyama,
4 219 contre 43 pour Bingerville. La zone revient donc à la commune à laquelle ses bâtiments sont
attribués, et elle est retranchée de l'autre. L'attribution de la source fait autorité ; le polygone
est le défaut. Quand aucun bâtiment ne départage (cas de l'éclat), la zone revient à la commune dont
le centre est le plus proche du centre de la zone — règle géométrique, déterministe, sans préférence.

Chaque correction est enregistrée et renvoyée à l'appelant : une correction silencieuse serait pire
que le défaut qu'elle corrige.

À corriger en amont par M2 dans `couches/communes.geojson` : ce module répare à l'import, il ne
dispense pas de réparer la source.
"""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.engine import Connection

# Sous ce seuil, un recouvrement relève de l'imprécision de tracé et non d'un désaccord de limite.
# Il est quand même corrigé — un éclat de 100 m² suffit à faire répondre deux communes à un point.
SEUIL_M2 = 100.0

# Garde-fou : une correction ne doit jamais amputer une commune de plus de cette part de son aire.
# Au-delà, ce n'est plus un recouvrement de tracé mais une erreur de données à instruire à la main.
PART_MAXIMALE_RETRANCHEE = 0.35

_PAIRES = text("""
    SELECT a.id AS ida, a.nom AS noma, b.id AS idb, b.nom AS nomb,
           ST_Area(ST_Intersection(a.contour, b.contour)::geography) AS aire_m2
    FROM commune a JOIN commune b ON a.id < b.id
    WHERE ST_Intersects(a.contour, b.contour)
      AND ST_Area(ST_Intersection(a.contour, b.contour)::geography) > :seuil
    ORDER BY aire_m2 DESC
""")

_ATTRIBUTION = text("""
    SELECT count(*) FILTER (WHERE bt.commune_id = :ida) AS pour_a,
           count(*) FILTER (WHERE bt.commune_id = :idb) AS pour_b
    FROM commune a JOIN commune b ON b.id = :idb
    LEFT JOIN batiment bt ON ST_Intersects(ST_Intersection(a.contour, b.contour), bt.contour)
    WHERE a.id = :ida
""")

_PLUS_PROCHE = text("""
    SELECT ST_Distance(ST_Centroid(a.contour)::geography, ST_Centroid(i.g)::geography)
         < ST_Distance(ST_Centroid(b.contour)::geography, ST_Centroid(i.g)::geography) AS a_plus_proche
    FROM commune a, commune b, LATERAL (SELECT ST_Intersection(a.contour, b.contour) AS g) i
    WHERE a.id = :ida AND b.id = :idb
""")

# ST_Difference peut rendre une collection (polygones + éclats linéaires) : on ne garde que les
# polygones (ST_CollectionExtract ... 3) avant de reformer un MultiPolygon, type attendu par la
# colonne. Sans cela, l'écriture échoue sur les limites qui ne se touchent que par un segment.
_RETRANCHER = text("""
    UPDATE commune AS perdant
       SET contour = ST_Multi(ST_CollectionExtract(
             ST_Difference(ST_MakeValid(perdant.contour), ST_MakeValid(gagnant.contour)), 3))
      FROM commune AS gagnant
     WHERE perdant.id = :perdant AND gagnant.id = :gagnant
    RETURNING ST_Area(perdant.contour::geography) AS aire_apres
""")


def contours_disjoints(cx: Connection, *, journal: list[str] | None = None) -> list[dict]:
    """Retranche chaque recouvrement de la commune à laquelle ses bâtiments ne sont pas attribués.

    Procède par passes : retrancher une zone peut en révéler une autre, et une seule passe
    laisserait des recouvrements en place. S'arrête quand il n'en reste plus, et lève une erreur
    plutôt que de boucler si la situation ne converge pas.
    """
    corrections: list[dict] = []
    # Une seule paire par passe, la plus étendue d'abord, puis tout est recalculé : retrancher une
    # zone modifie les contours, donc les aires des autres paires mesurées avant sont périmées.
    for passe in range(1, 31):
        p = cx.execute(_PAIRES, {"seuil": SEUIL_M2}).first()
        if p is None:
            break
        att = cx.execute(_ATTRIBUTION, {"ida": p.ida, "idb": p.idb}).one()
        if att.pour_a != att.pour_b:
            a_garde = att.pour_a > att.pour_b
            motif = (f"{max(att.pour_a, att.pour_b)} bâtiments attribués "
                     f"contre {min(att.pour_a, att.pour_b)}")
        else:
            a_garde = cx.execute(_PLUS_PROCHE, {"ida": p.ida, "idb": p.idb}).scalar()
            motif = "aucun bâtiment ne départage ; centre le plus proche"
        gagnant, perdant = (p.ida, p.idb) if a_garde else (p.idb, p.ida)
        nom_g, nom_p = (p.noma, p.nomb) if a_garde else (p.nomb, p.noma)

        avant = cx.execute(text("SELECT ST_Area(contour::geography) FROM commune WHERE id = :i"),
                           {"i": perdant}).scalar()
        if p.aire_m2 > PART_MAXIMALE_RETRANCHEE * avant:
            raise ValueError(
                f"T51 : retrancher {p.aire_m2 / 1e6:.1f} km² à {nom_p} lui ôterait "
                f"{100 * p.aire_m2 / avant:.0f} % de son aire — ce n'est pas un recouvrement de "
                f"tracé mais une erreur de limites, à instruire à la main et non à corriger ici."
            )

        apres = cx.execute(_RETRANCHER, {"perdant": perdant, "gagnant": gagnant}).scalar()
        correction = {
            "passe": passe,
            "retranche_a": nom_p,
            "attribue_a": nom_g,
            "aire_km2": round(p.aire_m2 / 1e6, 3),
            "motif": motif,
            "aire_avant_km2": round(avant / 1e6, 1),
            "aire_apres_km2": round((apres or 0) / 1e6, 1),
        }
        corrections.append(correction)
        if journal is not None:
            journal.append(
                f"T51 : {correction['aire_km2']} km² retranchés à {nom_p} et attribués à "
                f"{nom_g} ({motif}) ; {nom_p} passe de {correction['aire_avant_km2']} à "
                f"{correction['aire_apres_km2']} km²"
            )
    else:
        raise ValueError("T51 : les contours communaux ne deviennent pas disjoints en 30 passes ; "
                         "les limites sont à reprendre à la source.")

    restants = cx.execute(_PAIRES, {"seuil": SEUIL_M2}).all()
    if restants:
        raise ValueError(f"T51 : {len(restants)} recouvrements subsistent après correction.")
    return corrections


def recouvrements(cx: Connection, seuil_m2: float = SEUIL_M2) -> list[dict]:
    """Recouvrements subsistant entre contours communaux. Doit renvoyer une liste vide (EP-18)."""
    return [{"a": r.noma, "b": r.nomb, "aire_km2": round(r.aire_m2 / 1e6, 3)}
            for r in cx.execute(_PAIRES, {"seuil": seuil_m2})]
