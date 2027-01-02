"""API publique « zones à risque » (T26, N4), en lecture seule, montée sous /api/risque.

Toutes les réponses portent « valide » (false tant que la carte n'est pas validée, T55), « avertissement »
(une susceptibilité n'est pas une prévision) et « statut ». Les sources et licences sont dans /api/risque/meta.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from app.db import transaction
from app.services import tableau_prevention
from app.services import anticipation as ant
from app.services import zones_risque as zr

router = APIRouter(prefix="/api/risque", tags=["zones à risque"])


def _carte(cx) -> None:
    if not zr.carte_chargee(cx):
        raise HTTPException(503, "Carte des zones à risque non chargée : lancer scripts/importer_carte_v0.py.")


@router.get("/meta")
def meta():
    """Sources, licences, dates des couches et statut de validation."""
    with transaction() as cx:
        return zr.meta(cx)


@router.get("/veille")
def veille():
    """Veille à 72 h : les 13 communes classées selon la regle déclarée en configuration.

    Trois composantes séparées, jamais fondues dans un score : quand (prévision), où (terrain),
    pourquoi (évacuation des eaux). Chacune porte son état de preuve.
    """
    with transaction() as cx:
        _carte(cx)
        return ant.veille(cx)


@router.get("/veille/{commune_id}")
def veille_commune(commune_id: str):
    """Une commune de la veille, avec les carreaux de 100 m à regarder d'abord."""
    with transaction() as cx:
        _carte(cx)
        r = ant.commune(cx, commune_id)
    if r is None:
        raise HTTPException(404, "Commune inconnue")
    return r


@router.get("/communes")
def communes(geometrie: bool = False):
    """Les 13 communes du District, classées par population exposée."""
    with transaction() as cx:
        _carte(cx)
        return zr.communes(cx, geometrie)


@router.get("/communes/{commune_id}")
def commune(commune_id: str):
    """Une commune : chiffres, causes du risque, sites constatés et 10 carreaux prioritaires."""
    with transaction() as cx:
        _carte(cx)
        r = zr.commune(cx, commune_id)
    if r is None:
        raise HTTPException(404, "Commune inconnue")
    return r


@router.get("/carreaux/prioritaires")
def carreaux_prioritaires(commune: str | None = None, limite: int = Query(20, ge=1, le=200)):
    """Carreaux de 100 m où vivent le plus d'habitants à risque : les endroits où agir d'abord."""
    with transaction() as cx:
        _carte(cx)
        return zr.carreaux_prioritaires(cx, commune, limite)


def _emprise(texte: str, couche: str) -> tuple:
    try:
        return zr.lire_emprise(texte, couche)
    except ValueError as e:
        raise HTTPException(400, str(e)) from None


@router.get("/carreaux")
def carreaux(emprise: str = Query(..., description="ouest,sud,est,nord"), taille: int = Query(100)):
    """Carreaux de 100 m (ou 250 m) d'une emprise de carte, en GeoJSON."""
    if taille not in (100, 250):
        raise HTTPException(422, "taille : 100 ou 250")
    e = _emprise(emprise, "carreaux")
    with transaction() as cx:
        _carte(cx)
        return zr.carreaux_emprise(cx, e, taille)


@router.get("/batiments")
def batiments(emprise: str = Query(..., description="ouest,sud,est,nord")):
    """Contours des bâtiments d'une emprise de carte et leur niveau de risque, en GeoJSON."""
    e = _emprise(emprise, "batiments")
    with transaction() as cx:
        _carte(cx)
        return zr.batiments_emprise(cx, e)


@router.get("/evenements")
def evenements(limite: int = Query(50, ge=1, le=500)):
    """Inondations et glissements datés et géolocalisés (base de l'équipe, T13).

    Les bilans humains non vérifiés ne sont pas renvoyés : `bilan_a_verifier` signale
    qu'un bilan existe sans le publier, tant que sa source n'est pas opposable (T08)."""
    from app.services.tableau_prevention import evenements_dates
    with transaction() as cx:
        return {**zr.meta(cx), "evenements": evenements_dates(cx, limite)}


@router.get("/sites")
def sites(commune: str | None = None):
    """Sites où une inondation ou un glissement a été constaté (ONPC, État, District, presse)."""
    with transaction() as cx:
        _carte(cx)
        return zr.sites(cx, commune)


@router.get("/quartiers")
def quartiers(q: str = Query("", max_length=60), commune: str | None = None, limite: int = Query(20, ge=1, le=100)):
    """Recherche de quartiers par nom (sans tenir compte des accents)."""
    with transaction() as cx:
        _carte(cx)
        return zr.quartiers(cx, q, commune, limite)


@router.get("/quartiers/{quartier_id}")
def quartier(quartier_id: int):
    """Un quartier et le risque dans ses environs."""
    with transaction() as cx:
        _carte(cx)
        r = zr.quartier(cx, quartier_id)
    if r is None:
        raise HTTPException(404, "Quartier inconnu")
    return r


@router.get("/batiments/{batiment_id}")
def batiment(batiment_id: int):
    """Fiche « pourquoi ici » d'un bâtiment."""
    with transaction() as cx:
        _carte(cx)
        r = zr.batiment(cx, batiment_id)
    if r is None:
        raise HTTPException(404, "Bâtiment inconnu")
    return r


@router.get("/tableau-de-bord")
def tableau_de_bord():
    """Tableau de bord prévention : chiffres clés, pluie prévue sur 48 h et habitants exposés concernés,
    communes et carreaux prioritaires, événements passés."""
    with transaction() as cx:
        _carte(cx)
        return tableau_prevention.tableau_de_bord(cx)


def _fichier_csv(contenu: str, nom: str) -> Response:
    return Response(contenu, media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{nom}"'})


@router.get("/export/communes.csv")
def export_communes():
    """Classement des 13 communes, pour un tableur."""
    with transaction() as cx:
        _carte(cx)
        return _fichier_csv(tableau_prevention.csv_communes(cx), "aquasentinelle_communes_prioritaires.csv")


@router.get("/export/carreaux.csv")
def export_carreaux(commune: str | None = Query(None, pattern=r"^[a-z-]{2,40}$"), limite: int = Query(100, ge=1, le=1000)):
    """Carreaux de 100 m prioritaires (d'une commune ou du District), pour préparer les actions de terrain."""
    with transaction() as cx:
        _carte(cx)
        return _fichier_csv(tableau_prevention.csv_carreaux(cx, commune, limite),
                            f"aquasentinelle_carreaux_prioritaires_{commune or 'district'}.csv")


@router.get("/position")
def position(lat: float = Query(..., ge=-90, le=90), lon: float = Query(..., ge=-180, le=180)):
    """« Ma maison est-elle dans une zone basse ou sur une pente ? » : risque au point donné."""
    if not zr.dans_emprise(lat, lon):
        raise HTTPException(404, "Position hors du District d'Abidjan : la carte ne couvre que ses 13 communes.")
    with transaction() as cx:
        _carte(cx)
        return zr.position(cx, lat, lon)
