"""API publique « zones à risque » (T26, N4), en lecture seule, montée sous /api/risque.

Toutes les réponses portent « valide » (false tant que la carte n'est pas validée, T55), « avertissement »
(une susceptibilité n'est pas une prévision) et « statut ». Les sources et licences sont dans /api/risque/meta.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from app.db import transaction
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


@router.get("/position")
def position(lat: float = Query(..., ge=-90, le=90), lon: float = Query(..., ge=-180, le=180)):
    """« Ma maison est-elle dans une zone basse ou sur une pente ? » : risque au point donné."""
    if not zr.dans_emprise(lat, lon):
        raise HTTPException(404, "Position hors du District d'Abidjan : la carte ne couvre que ses 13 communes.")
    with transaction() as cx:
        _carte(cx)
        return zr.position(cx, lat, lon)
