"""API JSON de la console opérateur React (DEC-18), montée sous /api/v1/op.

Mêmes règles que les pages Jinja : session signée (cookie « aqua_session », httpOnly), jeton CSRF de session,
limitation des connexions, journal. Seule la forme change : JSON en entrée et en sortie, codes HTTP explicites
(401 sans session, 403 sans jeton CSRF valide, 404, 409 si l'objet a déjà été traité, 429).

CSRF : jeton « synchronisé » gardé dans la session côté serveur (le même que celui des formulaires Jinja),
remis à la SPA par GET /session et renvoyé dans l'en-tête X-CSRF-Token sur toute requête qui modifie l'état.
Voir docs/06-CONCEPTION/API_CONSOLE.md.
"""
from __future__ import annotations

import secrets
from datetime import date, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import NoResultFound

from app.db import journaliser, transaction
from app.securite import verifier_ou_simuler
from app.services import (aide, alertes, annulation, console, historique, ia, ia_vision, pluviometre, points,
                          signalements)
from app.services.decision import DecisionDejaPrise
from app.settings import reglages
from app.web import compte_en_session, compteurs_navigation, jeton_csrf, noter_echec, noter_reussite, trop_d_echecs, unite

router = APIRouter(prefix="/api/v1/op", tags=["console opérateur"])

Niveau = Literal["vert", "orange", "rouge"]
Classe = Literal["propre", "partiel", "bouche"]
NiveauRiviere = Literal["vert", "orange", "rouge", "inconnu"]
TypeVerification = Literal["observation", "signalement", "releve"]


# --- Session et CSRF -----------------------------------------------------------------------------

def operateur_api(request: Request) -> dict:
    """Comme web.operateur (compte relu en base : désactivé -> 401 immédiat), mais 401 en JSON au lieu d'une
    redirection vers /connexion."""
    op = compte_en_session(request)
    if not op:
        raise HTTPException(401, "Session opérateur requise.")
    return op


def verifier_csrf_api(request: Request, x_csrf_token: str = Header("", alias="X-CSRF-Token")) -> None:
    attendu = request.session.get("csrf", "")
    if not x_csrf_token or not attendu or not secrets.compare_digest(x_csrf_token, attendu):
        raise HTTPException(403, "Jeton CSRF absent ou invalide (en-tête X-CSRF-Token).")


def operateur_ecriture(op: dict = Depends(operateur_api), _: None = Depends(verifier_csrf_api)) -> dict:
    """Action qui modifie l'état : session opérateur ET jeton CSRF (vérifiés dans cet ordre)."""
    return op


def _ip(request: Request) -> str:
    return request.client.host if request.client else "?"


# --- Modèles de réponse --------------------------------------------------------------------------

class Operateur(BaseModel):
    identifiant: str
    nom: str
    role: Literal["admin", "operateur"]


class EtatSession(BaseModel):
    connecte: bool
    operateur: Operateur | None = None
    csrf: str = Field(description="À renvoyer dans l'en-tête X-CSRF-Token des requêtes POST/PUT/DELETE.")


class Connexion(BaseModel):
    identifiant: str = Field(min_length=1, max_length=80)
    mot_de_passe: str = Field(min_length=1, max_length=200)


class Compteurs(BaseModel):
    """Ce qui attend une décision humaine (pastilles de la navigation)."""
    alertes: int
    signalements: int
    aide: int


class Zone(BaseModel):
    id: str
    nom: str
    region: str | None
    type: str | None
    lat: float
    lon: float
    niveau: Niveau | None = Field(description="Niveau annoncé, à défaut le dernier niveau calculé.")
    niveau_annonce: Niveau | None
    niveau_calcule: Niveau | None
    pluie_24h_mm: float | None = Field(description="Valeur retenue par le score (pluie, débit ou hauteur, voir unite).")
    source: str | None
    unite: str
    calcule_le: datetime | None


class Repartition(BaseModel):
    rouge: int
    orange: int
    vert: int


class ZoneACurer(BaseModel):
    zone_id: str
    nom: str
    prevu_mm: float
    points: list[str]
    depuis: datetime | None


class PointsSuivis(BaseModel):
    a_jour: int
    total: int


class Riviere(BaseModel):
    zone_id: str
    nom: str
    ville: str
    lat: float
    lon: float
    seuil_orange: float | None
    seuil_rouge: float | None
    pic_prevu: float | None = Field(description="Débit maximal prévu sur 7 jours (m³/s).")
    jour_pic: date | None = Field(description="Jour du débit maximal prévu (le plus proche en cas d'égalité).")
    en_crue: bool
    niveau: NiveauRiviere = Field(description="Pic prévu comparé aux seuils ; « inconnu » sans prévision ou sans "
                                              "seuil orange calibré.")


class Capteur(BaseModel):
    id: str
    nom: str
    zone_id: str
    zone: str
    lat: float
    lon: float
    seuil_orange_cm: float
    seuil_rouge_cm: float
    simule: bool
    actif: bool
    muet: bool = Field(description="Aucun signal depuis plus d'une heure.")
    dernier_signal: datetime | None
    niveau_cm: float | None
    mesure_le: datetime | None
    batterie_v: float | None
    niveau: Niveau | None = Field(description="Dernière mesure comparée aux seuils du capteur.")


class ResumeCapteurs(BaseModel):
    total: int
    actifs: int
    muets: int
    en_alerte: int


class SeuilsNiveau(BaseModel):
    orange: float | None = None
    rouge: float | None = None


class EntreeCrue(BaseModel):
    riviere: str | None = None
    debit_max_m3s: float | None = None
    jour_pic: date | None = None
    seuil_orange: float | None = None
    seuil_rouge: float | None = None


class EntreeCapteur(BaseModel):
    """Capteur dont la mesure a été retenue (score_risque.source = identifiant du capteur)."""
    id: str
    nom: str | None = Field(None, description="None si le capteur a été supprimé depuis.")
    niveau_cm: float | None = Field(description="Hauteur d'eau retenue par le score (score_risque.pluie_24h_mm).")
    seuil_orange_cm: float | None = Field(description="Seuils ACTUELS du capteur : ceux du moment du calcul ne sont "
                                                      "stockés que dans le texte de « facteurs ».")
    seuil_rouge_cm: float | None


class EntreePrevision(BaseModel):
    """Lecture « prévision » : ce que le score stocke. Le modèle météo qui a donné le maximum et le jour prévu
    (aujourd'hui ou demain) ne sont PAS stockés."""
    pluie_prevue_mm: float
    source: Literal["prevision_max"] = Field("prevision_max", description="Maximum des modèles de prévision.")
    seuils: SeuilsNiveau | None


class Entrees(BaseModel):
    """Explicabilité d'un score (colonne score_risque.entrees), typée. Mêmes clés que le JSON stocké, plus
    source/valeur_retenue/unite (colonnes du score) et les détails capteur/prevision. Tout est optionnel :
    les scores anciens n'ont pas toutes les clés."""
    lecture_retenue: str | None = Field(None, description="observee | prevision | debit | capteur")
    source: str | None = Field(None, description="Source retenue : chirps_max, pluviometre, simulation, "
                                                 "prevision_max, glofas ou identifiant de capteur.")
    valeur_retenue: float | None = Field(None, description="Valeur comparée aux seuils (score_risque.pluie_24h_mm).")
    unite: str | None = None
    pluie_observee_mm: float | None = None
    source_observee: str | None = None
    pluie_prevue_mm: float | None = None
    part_caniveaux_bouches: float | None = None
    points_a_statut_frais: int | None = None
    seuils_observes: SeuilsNiveau | None = None
    seuils_prevision: SeuilsNiveau | None = None
    seuils_transposes: bool | None = None
    facteurs: list[str] = []
    crue: EntreeCrue | None = None
    capteur: EntreeCapteur | None = Field(None, description="Seulement si lecture_retenue = capteur.")
    prevision: EntreePrevision | None = Field(None, description="Dès qu'une pluie prévue est connue.")


class AlerteEnAttente(BaseModel):
    id: int
    zone_id: str
    zone: str
    niveau: Niveau
    statut: Literal["en_attente", "escaladee"]
    texte: str
    cree_le: datetime
    escaladee_le: datetime | None
    escalade_prevue_le: datetime | None = Field(description="cree_le + escalade_minutes tant que l'alerte est "
                                                            "« en_attente » ; None une fois escaladée.")
    pluie_24h_mm: float | None
    entrees: Entrees | None = Field(description="Explicabilité du score (seuils, lectures, facteurs).")


class Alerte(BaseModel):
    id: int
    zone_id: str
    zone: str
    niveau: Niveau
    statut: Literal["en_attente", "escaladee", "envoyee", "rejetee", "annulee"]
    texte: str
    cree_le: datetime
    validee_par: str | None
    validee_le: datetime | None
    escaladee_le: datetime | None
    envoyee_le: datetime | None
    nb_destinataires: int | None
    latence_ms: int | None
    echecs: int
    bloques: int


class Latence(BaseModel):
    moyenne_ms: float | None
    max_ms: int | None
    n: int


class TableauDeBord(BaseModel):
    zones: list[Zone]
    repartition: Repartition
    compteurs: Compteurs
    alertes_en_attente: list[AlerteEnAttente]
    a_curer: list[ZoneACurer]
    derniere_collecte: datetime | None
    crues_prevues: int
    points_suivis: PointsSuivis
    capteurs: ResumeCapteurs
    rivieres: list[Riviere]
    planificateur_minutes: int = Field(description="Période du cycle collecte -> score -> alertes (minutes).")
    planificateur_actif: bool


class CentreAlertes(BaseModel):
    en_attente: list[AlerteEnAttente]
    historique: list[Alerte]
    latence: Latence
    escalade_minutes: int = Field(description="Délai après lequel une rouge non validée est escaladée aux "
                                              "administrateurs.")


class Envoi(BaseModel):
    id: int
    abonne_id: int | None
    canal: str
    statut: Literal["ok", "echec", "bloque_doublon", "bloque_plafond"]
    detail: str | None
    le: datetime = Field(description="Heure d'enregistrement : début de la transaction de diffusion, identique "
                                     "pour tous les envois d'une même alerte (pas de durée par envoi).")


class DetailAlerte(BaseModel):
    alerte: Alerte
    envois: list[Envoi]
    entrees: Entrees | None = Field(description="Explication du score à l'origine de l'alerte (aussi après "
                                                "traitement) ; None si l'alerte n'a pas de score.")


class DecisionAlerte(BaseModel):
    decision: Literal["valider", "rejeter"]


class Diffusion(BaseModel):
    ok: int
    echec: int
    bloque_doublon: int
    bloque_plafond: int


class ResultatAlerte(BaseModel):
    alerte: Alerte
    diffusion: Diffusion | None = Field(description="Bilan des envois (seulement après une validation).")


class PointControle(BaseModel):
    point_id: str
    zone_id: str
    lat: float
    lon: float
    description: str | None
    classe: Classe | None
    recu_le: datetime | None
    perime: bool
    demo: bool
    photo: str | None = Field(description="URL de la dernière photo validée (session opérateur requise).")


class LieuSur(BaseModel):
    id: int
    nom: str
    type: str
    zone_id: str | None
    zone: str | None
    lat: float
    lon: float
    capacite: int | None
    description: str | None
    actif: bool
    demo: bool


class SignalementCarte(BaseModel):
    id: int
    type: str
    libelle: str
    description: str | None
    lat: float
    lon: float
    statut: Literal["a_valider", "valide"]
    zone: str | None
    recu_le: datetime
    expire_le: datetime
    photo: str | None


class DemandeAide(BaseModel):
    id: int
    situation: str
    libelle: str
    statut: Literal["recue", "transmise", "traitee", "close"]
    nb_personnes: int | None
    description: str | None
    lieu_texte: str | None
    lat: float | None
    lon: float | None
    precision_m: float | None
    zone: str | None
    recu_le: datetime
    maj_le: datetime
    traite_par: str | None
    note: str | None


class EvenementInondation(BaseModel):
    date: str
    note: str


class HistoriqueInondations(BaseModel):
    nombre: int
    derniere: str
    liste: list[EvenementInondation] = Field(description="5 dernières inondations documentées.")


class ContourZone(BaseModel):
    zone_id: str
    geojson: dict


class Carte(BaseModel):
    zones: list[Zone]
    contours: list[ContourZone]
    points: list[PointControle]
    capteurs: list[Capteur]
    rivieres: list[Riviere]
    lieux: list[LieuSur]
    signalements: list[SignalementCarte]
    demandes_aide: list[DemandeAide] = Field(description="Demandes ouvertes (reçues ou transmises) géolocalisées.")
    historique: dict[str, HistoriqueInondations] = Field(
        description="Inondations documentées par identifiant de zone (même source que /api/carte public).")


class AvisIA(BaseModel):
    classe: Classe | None = Field(description="Classe proposée (MobileNet en priorité, sinon modèle de vision).")
    confiance: float | None
    modele: str | None
    obstruction_pct: int | None
    justification: str | None
    est_caniveau: bool | None
    personne_visible: bool | None
    analyse_le: datetime | None


class ObservationAVerifier(BaseModel):
    id: int
    point_id: str
    zone_id: str
    lat: float = Field(description="Position du point de contrôle.")
    lon: float
    description: str | None = Field(description="Description du point de contrôle.")
    demo: bool
    recu_le: datetime
    photo: str | None
    avis_relais: Classe | None
    eau_stagnante: bool | None
    dechets_visibles: bool | None
    classe: Classe | None = Field(description="Classe retenue à ce stade.")
    motif: str | None
    pseudo: str | None
    fiabilite: float | None
    ia: AvisIA


class SignalementAVerifier(BaseModel):
    id: int
    type: str
    libelle: str
    description: str | None
    lat: float
    lon: float
    precision_m: float | None
    zone: str | None
    recu_le: datetime
    expire_le: datetime
    photo: str | None
    motif: str | None
    pseudo: str | None
    fiabilite: float | None


class ReleveAVerifier(BaseModel):
    id: int
    zone_id: str
    zone: str
    jour: date
    pluie_mm: float
    recu_le: datetime
    motif: str | None
    pseudo: str | None
    fiabilite: float | None


class DecisionRecente(BaseModel):
    type: TypeVerification
    id: int
    point_id: str | None = Field(description="Observations seulement.")
    zone_id: str | None
    libelle: str = Field(description="Ce qui a été décidé, en clair (point, type de signalement ou relevé).")
    classe: Classe | None = Field(description="Observations seulement.")
    statut: str
    motif: str | None
    valide_par: str | None = Field(description="Identifiant de l'opérateur, ou « automatique ».")
    recu_le: datetime
    decide_le: datetime | None = Field(description="Moment de la décision (None : automatique ou inconnu).")
    annulable_jusqu_au: datetime | None = Field(
        description="decide_le + 120 s pour une décision de l'opérateur connecté, sinon None. Indicatif : "
                    "POST …/annulation tranche (conséquences déjà produites -> 409).")
    pseudo: str | None


class Relais(BaseModel):
    pseudo: str
    fiabilite: float
    nb_observations: int
    nb_confirmees: int
    nb_rejetees: int


class FileVerification(BaseModel):
    observations: list[ObservationAVerifier]
    signalements: list[SignalementAVerifier]
    releves: list[ReleveAVerifier]
    decisions_recentes: list[DecisionRecente]
    relais: list[Relais]


class EtatIA(BaseModel):
    mobilenet: bool = Field(description="Modèle embarqué (models/caniveaux.onnx) chargé.")
    vision: bool = Field(description="Modèle de vision Ollama joignable.")
    modele_vision: str


class DecisionObservation(BaseModel):
    decision: Literal["valide", "rejete"]
    classe: Classe | None = Field(None, description="Requalification de la classe par l'opérateur.")


class DecisionSignalement(BaseModel):
    decision: Literal["valide", "rejete", "resolu"]


class DecisionReleve(BaseModel):
    decision: Literal["valide", "rejete"]


class Resultat(BaseModel):
    id: int
    statut: str


class Score(BaseModel):
    id: int
    niveau: Niveau
    pluie_24h_mm: float
    source: str
    unite: str
    calcule_le: datetime
    version_regles: str
    entrees: dict


class PluieJour(BaseModel):
    jour: date
    mm: float


class DebitJour(BaseModel):
    jour: date
    debit_m3s: float


class SeuilsRiviere(BaseModel):
    nom: str
    seuil_orange: float | None
    seuil_rouge: float | None


class ScoresZone(BaseModel):
    zone_id: str
    historique: list[Score]
    pluie: dict[str, list[PluieJour]] = Field(description="Pluie par source sur 45 jours.")
    riviere: SeuilsRiviere | None
    debits: list[DebitJour]


class LigneJournal(BaseModel):
    id: int
    le: datetime
    type: str
    message: str


class Journal(BaseModel):
    types: list[str]
    lignes: list[LigneJournal]


class StatAbonnes(BaseModel):
    zone_id: str
    zone: str
    canal: str
    actifs: int
    desabonnes: int
    canal_telegram_zone: bool = Field(description="Un canal Telegram public est configuré pour la zone "
                                                  "(zone.telegram_chat) : chaque alerte y est aussi publiée.")


class ResultatAnnulation(BaseModel):
    type: TypeVerification
    id: int
    statut: Literal["a_valider", "valide"] = Field(
        description="Statut restauré : « a_valider », ou « valide » pour un signalement « résolu » après validation.")
    decision_annulee: str


class ChangementAide(BaseModel):
    statut: Literal["recue", "transmise", "traitee", "close"]
    note: str = Field("", max_length=500)


# --- Conversions ---------------------------------------------------------------------------------

def _photo_point(chemin: str | None) -> str | None:
    return f"/operateur/photos/{chemin}" if chemin else None


def _photo_signalement(chemin: str | None) -> str | None:
    return f"/operateur/photos-signalements/{chemin}" if chemin else None


def _zones(cx) -> list[Zone]:
    return [Zone(**z, unite=unite(z["source"])) for z in console.etat_carte(cx)["zones"]]


def niveau_riviere(pic: float | None, orange: float | None, rouge: float | None) -> str:
    if pic is None or orange is None:
        return "inconnu"
    if rouge is not None and pic >= rouge:
        return "rouge"
    return "orange" if pic >= orange else "vert"


def _riviere(r) -> Riviere:
    d = dict(r._mapping)
    return Riviere(**d, en_crue=bool(d["seuil_orange"] and d["pic_prevu"] and d["pic_prevu"] >= d["seuil_orange"]),
                   niveau=niveau_riviere(d["pic_prevu"], d["seuil_orange"], d["seuil_rouge"]))


def entrees(brut: dict | None, source: str | None, valeur: float | None, caps: dict) -> Entrees | None:
    """JSON score_risque.entrees -> modèle typé, complété par les colonnes du score et le capteur retenu."""
    if brut is None:
        return None
    e = Entrees(**{k: v for k, v in brut.items() if k in Entrees.model_fields and k not in ("capteur", "prevision")},
                source=source, valeur_retenue=valeur, unite=unite(source) if source else None)
    if e.lecture_retenue == "capteur" and source:
        c = caps.get(source)
        e.capteur = EntreeCapteur(id=source, nom=c.nom if c else None, niveau_cm=valeur,
                                  seuil_orange_cm=c.seuil_orange_cm if c else None,
                                  seuil_rouge_cm=c.seuil_rouge_cm if c else None)
    if e.pluie_prevue_mm is not None:
        e.prevision = EntreePrevision(pluie_prevue_mm=e.pluie_prevue_mm, seuils=e.seuils_prevision)
    return e


def _niveau_capteur(c) -> str | None:
    if c.niveau_cm is None:
        return None
    return "rouge" if c.niveau_cm >= c.seuil_rouge_cm else "orange" if c.niveau_cm >= c.seuil_orange_cm else "vert"


def _capteur(c) -> Capteur:
    # pas de c.* : la ligne contient l'empreinte de la clé d'API, qui ne doit jamais sortir
    return Capteur(id=c.id, nom=c.nom, zone_id=c.zone_id, zone=c.zone, lat=c.lat, lon=c.lon,
                   seuil_orange_cm=c.seuil_orange_cm, seuil_rouge_cm=c.seuil_rouge_cm, simule=c.simule, actif=c.actif,
                   muet=bool(c.muet), dernier_signal=c.dernier_signal, niveau_cm=c.niveau_cm, mesure_le=c.le,
                   batterie_v=c.batterie_v, niveau=_niveau_capteur(c))


def _alerte_en_attente(a, caps: dict) -> AlerteEnAttente:
    prevue = a.cree_le + timedelta(minutes=reglages().escalade_minutes) if a.statut == "en_attente" else None
    return AlerteEnAttente(id=a.id, zone_id=a.zone_id, zone=a.nom, niveau=a.niveau, statut=a.statut, texte=a.texte,
                           cree_le=a.cree_le, escaladee_le=a.escaladee_le, escalade_prevue_le=prevue,
                           pluie_24h_mm=a.pluie_24h_mm,
                           entrees=entrees(a.entrees, a.score_source, a.pluie_24h_mm, caps))


def _alerte(a) -> Alerte:
    d = dict(a._mapping)
    return Alerte(**{k: v for k, v in d.items() if k in Alerte.model_fields}, zone=d["nom"])


def _lignes(rows, modele):
    """Ligne SQL -> modèle, en ne gardant que les champs déclarés."""
    return [modele(**{k: v for k, v in r._mapping.items() if k in modele.model_fields}) for r in rows]


def _demande(d) -> DemandeAide:
    m = dict(d._mapping)
    m.pop("contact_chiffre", None)
    return DemandeAide(**{k: v for k, v in m.items() if k in DemandeAide.model_fields},
                       libelle=aide.SITUATIONS.get(m["situation"], m["situation"]))


# --- Session -------------------------------------------------------------------------------------

@router.get("/session", response_model=EtatSession)
def moi(request: Request):
    """État de la session et jeton CSRF. À appeler au chargement de la SPA (même sans être connecté)."""
    op = compte_en_session(request)
    return EtatSession(connecte=bool(op), operateur=op, csrf=jeton_csrf(request))


@router.post("/session", response_model=EtatSession, dependencies=[Depends(verifier_csrf_api)],
             responses={401: {"description": "Identifiants incorrects"}, 429: {"description": "Trop de tentatives"}})
def connexion(request: Request, corps: Connexion):
    """Connexion : même vérification, même limitation (5 échecs / 10 min / IP) et même journal que /connexion."""
    ip = _ip(request)
    if trop_d_echecs(ip):
        raise HTTPException(429, "Trop de tentatives. Réessayez dans 10 minutes.")
    with transaction() as cx:
        o = cx.execute(text("SELECT * FROM operateur WHERE identifiant = :i AND actif"),
                       {"i": corps.identifiant}).first()
        # hachage factice si l'identifiant n'existe pas : même temps de réponse (pas d'énumération)
        if not verifier_ou_simuler(corps.mot_de_passe, o.mot_de_passe_hash if o else None):
            noter_echec(ip)
            journaliser(cx, "connexion", f"échec pour « {corps.identifiant[:40]} » depuis {ip} (console)")
            ok = False
        else:
            journaliser(cx, "connexion", f"{o.identifiant} connecté depuis {ip} (console)")
            ok = True
    if not ok:  # hors de la transaction : l'échec est journalisé
        raise HTTPException(401, "Identifiant ou mot de passe incorrect.")
    noter_reussite(ip)
    request.session.clear()  # nouvelle session, nouveau jeton CSRF (pas de fixation de session)
    request.session["op"] = {"identifiant": o.identifiant, "nom": o.nom, "role": o.role}
    return EtatSession(connecte=True, operateur=request.session["op"], csrf=jeton_csrf(request))


@router.delete("/session", status_code=204, dependencies=[Depends(verifier_csrf_api)])
def deconnexion(request: Request):
    request.session.clear()
    return Response(status_code=204)


# --- Centre de commandement ----------------------------------------------------------------------

@router.get("/tableau-de-bord", response_model=TableauDeBord)
def tableau_de_bord(op=Depends(operateur_api)):
    """Niveaux par zone, alertes en attente, curage, crues, capteurs, rivières, compteurs."""
    with transaction() as cx:
        etat = console.etat_carte(cx)
        attente = console.alertes(cx)["attente"]
        caps = [_capteur(c) for c in console.capteurs(cx)]
        rivs = [_riviere(r) for r in console.rivieres(cx)]
        par_id = console.capteurs_par_id(cx)
    a_jour, total = etat["points_suivis"]
    actifs = [c for c in caps if c.actif]
    return TableauDeBord(
        zones=[Zone(**z, unite=unite(z["source"])) for z in etat["zones"]],
        repartition=etat["repartition"], compteurs=compteurs_navigation(),
        alertes_en_attente=[_alerte_en_attente(a, par_id) for a in attente], a_curer=etat["a_curer"],
        derniere_collecte=etat["derniere_collecte"], crues_prevues=etat["crues"],
        points_suivis=PointsSuivis(a_jour=a_jour, total=total),
        capteurs=ResumeCapteurs(total=len(caps), actifs=len(actifs), muets=sum(c.muet for c in actifs),
                                en_alerte=sum(c.niveau in ("orange", "rouge") for c in actifs)),
        rivieres=rivs, planificateur_minutes=reglages().planificateur_minutes,
        planificateur_actif=reglages().planificateur_actif)


@router.get("/compteurs", response_model=Compteurs)
def compteurs(op=Depends(operateur_api)):
    """Pastilles de navigation, à rafraîchir souvent (requête légère)."""
    return compteurs_navigation()


@router.get("/zones", response_model=list[Zone])
def zones(op=Depends(operateur_api)):
    with transaction() as cx:
        return _zones(cx)


@router.get("/zones/{zone_id}/scores", response_model=ScoresZone)
def scores_zone(zone_id: str, op=Depends(operateur_api)):
    """Historique des 60 derniers scores, pluie par source et débits prévus (45 jours)."""
    with transaction() as cx:
        if not cx.execute(text("SELECT 1 FROM zone WHERE id = :z"), {"z": zone_id}).first():
            raise HTTPException(404, "Zone inconnue.")
        d = console.scores_zone(cx, zone_id)
    serie: dict[str, list[PluieJour]] = {}
    for m in d["mesures"]:
        serie.setdefault(m.source, []).append(PluieJour(jour=m.jour, mm=m.pluie_mm))
    return ScoresZone(
        zone_id=zone_id, pluie=serie, debits=_lignes(d["debits"], DebitJour),
        historique=[Score(**{k: v for k, v in s._mapping.items() if k in Score.model_fields}, unite=unite(s.source))
                    for s in d["historique"]],
        riviere=SeuilsRiviere(**d["riviere"]._mapping) if d["riviere"] else None)


@router.get("/rivieres", response_model=list[Riviere])
def rivieres(op=Depends(operateur_api)):
    with transaction() as cx:
        return [_riviere(r) for r in console.rivieres(cx)]


@router.get("/capteurs", response_model=list[Capteur])
def liste_capteurs(op=Depends(operateur_api)):
    with transaction() as cx:
        return [_capteur(c) for c in console.capteurs(cx)]


# --- Centre d'alertes ----------------------------------------------------------------------------

@router.get("/alertes", response_model=CentreAlertes)
def centre_alertes(op=Depends(operateur_api)):
    """Rouges en attente de validation humaine (DEC-10), historique des 100 dernières, latence."""
    with transaction() as cx:
        a = console.alertes(cx)
        caps = console.capteurs_par_id(cx)
    lat = a["latence"]
    return CentreAlertes(en_attente=[_alerte_en_attente(x, caps) for x in a["attente"]],
                         historique=[_alerte(x) for x in a["historique"]],
                         latence=Latence(moyenne_ms=float(lat.moy) if lat.moy is not None else None,
                                         max_ms=lat.maxi, n=lat.n),
                         escalade_minutes=reglages().escalade_minutes)


@router.get("/alertes/{alerte_id}", response_model=DetailAlerte)
def detail_alerte(alerte_id: int, op=Depends(operateur_api)):
    """Une alerte, le journal de ses envois (un par abonné et par canal) et l'explication de son score."""
    with transaction() as cx:
        a = console.alerte(cx, alerte_id)
        if a is None:
            raise HTTPException(404, "Alerte inconnue.")
        return DetailAlerte(alerte=_alerte(a), envois=_lignes(console.envois(cx, alerte_id), Envoi),
                            entrees=entrees(a.entrees, a.score_source, a.pluie_24h_mm, console.capteurs_par_id(cx)))


@router.post("/alertes/{alerte_id}/decision", response_model=ResultatAlerte,
             responses={404: {"description": "Alerte inconnue"}, 409: {"description": "Alerte déjà traitée"}})
def decider_alerte(alerte_id: int, corps: DecisionAlerte, op=Depends(operateur_ecriture)):
    """Valider (diffusion immédiate) ou rejeter une alerte rouge en attente. Seul un humain le peut (DEC-10)."""
    diffusion = None
    try:
        if corps.decision == "valider":
            # statut « envoyee » validé AVANT la diffusion (M4) : un échec après envoi ne permet pas un renvoi
            diffusion = alertes.valider_et_diffuser(alerte_id, op["identifiant"])
        else:
            with transaction() as cx:
                alertes.rejeter(cx, alerte_id, op["identifiant"])
    except NoResultFound:
        raise HTTPException(404, "Alerte inconnue.")
    except ValueError as e:
        with transaction() as cx:
            if console.alerte(cx, alerte_id) is None:
                raise HTTPException(404, "Alerte inconnue.")
        raise HTTPException(409, str(e))
    with transaction() as cx:
        return ResultatAlerte(alerte=_alerte(console.alerte(cx, alerte_id)), diffusion=diffusion)


# --- Cartographie du risque ----------------------------------------------------------------------

@router.get("/carte", response_model=Carte)
def carte(op=Depends(operateur_api)):
    """Toutes les couches géographiques de la console en un appel (WGS 84, lat/lon en degrés)."""
    with transaction() as cx:
        contours = [ContourZone(zone_id=r.id, geojson=r.geojson) for r in cx.execute(text(
            "SELECT id, ST_AsGeoJSON(contour)::json AS geojson FROM zone WHERE contour IS NOT NULL ORDER BY id"))]
        pts = [PointControle(**{k: v for k, v in r._mapping.items() if k in PointControle.model_fields},
                             photo=_photo_point(r.photo_chemin))
               for r in cx.execute(text("SELECT * FROM statut_point ORDER BY point_id"))]
        sigs = [SignalementCarte(id=s.id, type=s.type, libelle=signalements.TYPES.get(s.type, s.type),
                                 description=s.description, lat=s.lat, lon=s.lon, statut=s.statut, zone=s.zone,
                                 recu_le=s.recu_le, expire_le=s.expire_le, photo=_photo_signalement(s.photo_chemin))
                for s in cx.execute(text("""
                    SELECT s.*, ST_Y(s.position) AS lat, ST_X(s.position) AS lon, z.nom AS zone
                    FROM signalement s LEFT JOIN zone z ON z.id = s.zone_id
                    WHERE s.statut IN ('a_valider','valide') AND s.expire_le > now() ORDER BY s.recu_le DESC
                """))]
        return Carte(zones=_zones(cx), contours=contours, points=pts,
                     capteurs=[_capteur(c) for c in console.capteurs(cx) if c.actif],
                     rivieres=[_riviere(r) for r in console.rivieres(cx)],
                     lieux=_lignes([l for l in console.lieux(cx) if l.actif], LieuSur), signalements=sigs,
                     demandes_aide=[_demande(d) for d in console.demandes_aide(cx)
                                    if d.statut in ("recue", "transmise") and d.lat is not None],
                     historique=historique.par_zone())


@router.get("/points", response_model=list[PointControle])
def liste_points(op=Depends(operateur_api)):
    with transaction() as cx:
        return [PointControle(**{k: v for k, v in r._mapping.items() if k in PointControle.model_fields},
                              photo=_photo_point(r.photo_chemin))
                for r in cx.execute(text("SELECT * FROM statut_point ORDER BY point_id"))]


@router.get("/lieux", response_model=list[LieuSur])
def liste_lieux(op=Depends(operateur_api)):
    with transaction() as cx:
        return _lignes(console.lieux(cx), LieuSur)


# --- Vérification photos & IA --------------------------------------------------------------------

@router.get("/verifications", response_model=FileVerification)
def verifications(op=Depends(operateur_api)):
    """File de vérification humaine : photos des points (avec l'avis de l'IA), signalements libres, relevés."""
    with transaction() as cx:
        f = console.file_verification(cx)
        recents = console.decisions_recentes(cx)
    obs = [ObservationAVerifier(
        id=o.id, point_id=o.point_id, zone_id=o.zone_id, lat=o.lat, lon=o.lon, description=o.point_description,
        demo=o.demo, recu_le=o.recu_le, photo=_photo_point(o.photo_chemin),
        avis_relais=o.avis_relais, eau_stagnante=o.eau_stagnante, dechets_visibles=o.dechets_visibles, classe=o.classe,
        motif=o.motif, pseudo=o.pseudo, fiabilite=o.fiabilite,
        ia=AvisIA(classe=o.classe_ia, confiance=o.confiance_ia, modele=o.modele_ia, obstruction_pct=o.obstruction_pct_ia,
                  justification=o.justification_ia, est_caniveau=o.est_caniveau_ia,
                  personne_visible=o.personne_visible_ia, analyse_le=o.ia_analyse_le))
        for o in f["obs"]]
    libres = [SignalementAVerifier(
        id=s.id, type=s.type, libelle=signalements.TYPES.get(s.type, s.type), description=s.description, lat=s.lat,
        lon=s.lon, precision_m=s.precision_m, zone=s.zone, recu_le=s.recu_le, expire_le=s.expire_le,
        photo=_photo_signalement(s.photo_chemin), motif=s.motif, pseudo=s.pseudo, fiabilite=s.fiabilite)
        for s in f["libres"]]
    releves = [ReleveAVerifier(id=v.id, zone_id=v.zone_id, zone=v.nom, jour=v.jour, pluie_mm=v.pluie_mm,
                               recu_le=v.recu_le, motif=v.motif, pseudo=v.pseudo, fiabilite=v.fiabilite)
               for v in f["releves"]]
    return FileVerification(observations=obs, signalements=libres, releves=releves,
                            decisions_recentes=[_decision_recente(d, op["identifiant"]) for d in recents],
                            relais=_lignes(f["relais"], Relais))


def _decision_recente(d: dict, operateur: str) -> DecisionRecente:
    if d["type"] == "observation":
        libelle = f"Point {d['point_id']}"
    elif d["type"] == "signalement":
        libelle = signalements.TYPES.get(d["sous_type"], d["sous_type"])
    else:
        libelle = f"Relevé {d['pluie_mm']:.0f} mm du {d['jour']:%d/%m/%Y}"
    jusqu = (d["decide_le"] + timedelta(seconds=annulation.ANNULATION_SECONDES)
             if d["decide_le"] and d["valide_par"] == operateur else None)
    return DecisionRecente(**{k: v for k, v in d.items() if k in DecisionRecente.model_fields}, libelle=libelle,
                           annulable_jusqu_au=jusqu)


@router.get("/ia/etat", response_model=EtatIA)
def etat_ia(op=Depends(operateur_api)):
    """Disponibilité des deux modèles. Peut prendre jusqu'à 2 s si Ollama ne répond pas : appel séparé."""
    return EtatIA(mobilenet=ia.disponible(), vision=ia_vision.disponible(timeout=2), modele_vision=ia_vision.MODELE)


@router.post("/observations/{obs_id}/decision", response_model=Resultat)
def decider_observation(obs_id: int, corps: DecisionObservation, op=Depends(operateur_ecriture)):
    """Valider ou rejeter la photo d'un point (avec requalification éventuelle). Met à jour la fiabilité du relais."""
    with transaction() as cx:
        if not cx.execute(text("SELECT 1 FROM observation WHERE id = :i"), {"i": obs_id}).first():
            raise HTTPException(404, "Observation inconnue.")
        try:
            points.decider_observation(cx, obs_id, corps.decision, op["identifiant"], corps.classe)
        except DecisionDejaPrise as e:
            raise HTTPException(409, str(e))
    return Resultat(id=obs_id, statut=corps.decision)


@router.post("/signalements/{sid}/decision", response_model=Resultat)
def decider_signalement(sid: int, corps: DecisionSignalement, op=Depends(operateur_ecriture)):
    with transaction() as cx:
        if not cx.execute(text("SELECT 1 FROM signalement WHERE id = :i"), {"i": sid}).first():
            raise HTTPException(404, "Signalement inconnu.")
        try:
            signalements.decider(cx, sid, corps.decision, op["identifiant"])
        except DecisionDejaPrise as e:
            raise HTTPException(409, str(e))
        journaliser(cx, "signalement", f"signalement {sid} : {corps.decision} par {op['identifiant']}")
    return Resultat(id=sid, statut=corps.decision)


@router.post("/releves/{releve_id}/decision", response_model=Resultat)
def decider_releve(releve_id: int, corps: DecisionReleve, op=Depends(operateur_ecriture)):
    with transaction() as cx:
        if not cx.execute(text("SELECT 1 FROM releve_pluviometre WHERE id = :i"), {"i": releve_id}).first():
            raise HTTPException(404, "Relevé inconnu.")
        try:
            pluviometre.decider_releve_operateur(cx, releve_id, corps.decision, op["identifiant"])
        except DecisionDejaPrise as e:
            raise HTTPException(409, str(e))
    return Resultat(id=releve_id, statut=corps.decision)


_ANNULATION_REPONSES = {403: {"description": "Décision prise par un autre opérateur"},
                        404: {"description": "Élément inconnu"},
                        409: {"description": "Rien à annuler, décision automatique, délai dépassé ou "
                                             "décision déjà prise en compte par un score"}}


def _annuler(type_: str, id_: int, op: dict) -> ResultatAnnulation:
    fonction = {"observation": annulation.annuler_observation, "signalement": annulation.annuler_signalement,
                "releve": annulation.annuler_releve}[type_]
    with transaction() as cx:
        try:
            avant = fonction(cx, id_, op["identifiant"])
        except LookupError as e:
            raise HTTPException(404, str(e))
        except annulation.AnnulationRefusee as e:
            raise HTTPException(e.code, str(e))
    avant, restaure = avant if isinstance(avant, tuple) else (avant, "a_valider")
    return ResultatAnnulation(type=type_, id=id_, statut=restaure, decision_annulee=avant)


@router.post("/observations/{obs_id}/annulation", response_model=ResultatAnnulation, responses=_ANNULATION_REPONSES)
def annuler_observation(obs_id: int, op=Depends(operateur_ecriture)):
    """Remet une observation « à vérifier » (DEC-26) : même opérateur, 120 s au plus après sa décision,
    refusé (409) si une validation a déjà été prise en compte par un score de la zone."""
    return _annuler("observation", obs_id, op)


@router.post("/signalements/{sid}/annulation", response_model=ResultatAnnulation, responses=_ANNULATION_REPONSES)
def annuler_signalement(sid: int, op=Depends(operateur_ecriture)):
    """Remet un signalement « à vérifier » (DEC-26). Un signalement ne nourrit ni score ni alerte."""
    return _annuler("signalement", sid, op)


@router.post("/releves/{releve_id}/annulation", response_model=ResultatAnnulation, responses=_ANNULATION_REPONSES)
def annuler_releve(releve_id: int, op=Depends(operateur_ecriture)):
    """Remet un relevé « à vérifier » (DEC-26) et recalcule la pluie « pluviometre » du jour ; refusé (409) si
    une validation a déjà été prise en compte par un score de la zone."""
    return _annuler("releve", releve_id, op)


# --- Terrain, journal, abonnés -------------------------------------------------------------------

@router.get("/aide", response_model=list[DemandeAide])
def demandes_aide(op=Depends(operateur_api)):
    with transaction() as cx:
        return [_demande(d) for d in console.demandes_aide(cx)]


@router.post("/aide/{did}/statut", response_model=Resultat)
def statut_aide(did: int, corps: ChangementAide, op=Depends(operateur_ecriture)):
    with transaction() as cx:
        try:
            aide.changer_statut(cx, did, corps.statut, op["identifiant"], corps.note)
        except ValueError as e:
            raise HTTPException(404, str(e))
    return Resultat(id=did, statut=corps.statut)


@router.get("/journal", response_model=Journal)
def journal(type: str = "", op=Depends(operateur_api)):
    """300 dernières lignes du journal, filtrables par type (collecte, alerte, connexion…)."""
    with transaction() as cx:
        return Journal(types=console.types_journal(cx), lignes=_lignes(console.journal(cx, type), LigneJournal))


@router.get("/abonnes", response_model=list[StatAbonnes])
def abonnes(op=Depends(operateur_api)):
    """Abonnés par zone et par canal (aucun contact : ils sont chiffrés et ne sortent jamais)."""
    with transaction() as cx:
        return [StatAbonnes(zone_id=s.zone_id, zone=s.nom, canal=s.canal, actifs=s.actifs, desabonnes=s.desabonnes,
                            canal_telegram_zone=s.canal_telegram_zone)
                for s in console.stats_abonnes(cx)]

