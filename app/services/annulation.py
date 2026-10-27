"""Annulation d'une décision de vérification (DEC-26) : revenir sur une décision prise par erreur
sur une observation, un signalement ou un relevé.

Règles (voir docs/06-CONCEPTION/API_CONSOLE.md) :
- seul l'opérateur qui a décidé peut annuler, et seulement pendant ANNULATION_SECONDES ;
- une décision automatique (recoupement, relais fiable, IA) ne s'annule pas ici ;
- refus si la décision a déjà eu une conséquence irréversible : une observation ou un relevé VALIDÉ
  dont la zone a été recalculée depuis (le score, donc peut-être une alerte, en a tenu compte) ;
- l'état d'avant la décision est restauré EXACTEMENT : statut, classe (requalification annulée), motif d'origine,
  et pour un signalement « résolu » après « validé », la validation antérieure (auteur, motif, moment) ;
- les compteurs de fiabilité du relais sont remis comme avant la décision (seule une décision prise sur un
  élément « à vérifier » les avait modifiés).

Moment de la décision : observation.valide_le, signalement.decide_le, releve_pluviometre.decide_le (colonnes
renseignées par la décision ; une décision antérieure à leur création n'est pas annulable).

Concurrence : la ligne est verrouillée (FOR UPDATE) ; pour une observation ou un relevé, le verrou de zone
(decision.verrouiller_zone) est pris AVANT, comme le fait le calcul de score (cycle.traiter_zone) : aucun score
ne peut être calculé entre le contrôle « aucun score depuis la décision » et la remise à l'état antérieur.
"""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import journaliser
from app.services.decision import compter_pour_fiabilite, verrouiller_zone

ANNULATION_SECONDES = 120  # délai pendant lequel une décision de vérification peut être annulée (DEC-26)


class AnnulationRefusee(Exception):
    """code HTTP 403 (autre opérateur) ou 409 (rien à annuler, délai dépassé, conséquence déjà produite)."""

    def __init__(self, message: str, code: int = 409):
        super().__init__(message)
        self.code = code


def _controles(cx: Connection, statut: str, valide_par: str | None, decide_le: datetime | None,
               operateur: str) -> None:
    if statut == "a_valider":
        raise AnnulationRefusee("aucune décision à annuler : l'élément est déjà à vérifier")
    if not valide_par or valide_par == "automatique":
        raise AnnulationRefusee("décision automatique (recoupement ou relais fiable) : non annulable")
    if valide_par != operateur:
        raise AnnulationRefusee(f"décision prise par {valide_par} : seul cet opérateur peut l'annuler", 403)
    if decide_le is None:
        raise AnnulationRefusee("moment de la décision inconnu : non annulable")
    age = cx.execute(text("SELECT extract(epoch FROM now() - CAST(:t AS timestamptz))"), {"t": decide_le}).scalar()
    if age > ANNULATION_SECONDES:
        raise AnnulationRefusee(f"délai d'annulation dépassé ({ANNULATION_SECONDES} s après la décision)")


def _score_depuis(cx: Connection, zone_id: str, depuis: datetime) -> None:
    s = cx.execute(text("""
        SELECT calcule_le FROM score_risque WHERE zone_id = :z AND calcule_le > :t ORDER BY calcule_le LIMIT 1
    """), {"z": zone_id, "t": depuis}).first()
    if s:
        raise AnnulationRefusee(f"la validation a déjà été prise en compte par le score de la zone {zone_id} "
                                f"(calculé le {s.calcule_le:%d/%m %H:%M:%S})")


def _zone(cx: Connection, sql: str, id_: int, inconnu: str) -> str:
    z = cx.execute(text(sql), {"i": id_}).first()
    if z is None:
        raise LookupError(inconnu)
    return z[0]


def annuler_observation(cx: Connection, obs_id: int, operateur: str) -> str:
    zone_id = _zone(cx, "SELECT p.zone_id FROM observation o JOIN point_controle p ON p.id = o.point_id "
                        "WHERE o.id = :i", obs_id, "Observation inconnue.")
    verrouiller_zone(cx, zone_id)
    o = cx.execute(text("""
        SELECT id, relais_id, statut, valide_par, valide_le FROM observation WHERE id = :i FOR UPDATE
    """), {"i": obs_id}).one()
    _controles(cx, o.statut, o.valide_par, o.valide_le, operateur)
    if o.statut == "valide":  # une photo validée entre dans le statut du point, donc dans le score de la zone
        _score_depuis(cx, zone_id, o.valide_le)
    # une décision d'opérateur ne part que d'une observation « à vérifier » : on y revient, avec la classe
    # (requalification éventuelle annulée) et le motif d'origine (pourquoi elle avait été mise en vérification)
    cx.execute(text("""
        UPDATE observation SET statut = 'a_valider', valide_par = NULL, valide_le = NULL,
               -- motif_avant_decision NULL : décision antérieure à ces colonnes, la classe n'est pas connue
               classe = CASE WHEN motif_avant_decision IS NULL THEN classe ELSE classe_avant_decision END,
               motif = COALESCE(motif_avant_decision, :m),
               classe_avant_decision = NULL, motif_avant_decision = NULL
        WHERE id = :i
    """), {"i": obs_id, "m": f"décision « {o.statut} » de {operateur} annulée"})
    compter_pour_fiabilite(cx, o.relais_id, o.statut, sens=-1)
    journaliser(cx, "observation", f"annulation : observation {obs_id} (décision « {o.statut} ») par {operateur}")
    return o.statut


def annuler_signalement(cx: Connection, sid: int, operateur: str) -> tuple[str, str]:
    """Renvoie (décision annulée, statut restauré). « résolu » décidé sur un signalement « validé » revient à
    « validé » (la validation antérieure et son +1 de fiabilité restent) ; sinon retour à « à vérifier »."""
    s = cx.execute(text("""
        SELECT id, relais_id, statut, valide_par, decide_le, statut_avant_decision
        FROM signalement WHERE id = :i FOR UPDATE
    """), {"i": sid}).first()
    if s is None:
        raise LookupError("Signalement inconnu.")
    _controles(cx, s.statut, s.valide_par, s.decide_le, operateur)
    if s.statut_avant_decision is None:
        raise AnnulationRefusee("état d'avant la décision inconnu : non annulable")
    # un signalement ne nourrit ni score ni alerte : seul son affichage sur la carte publique change
    cx.execute(text("""
        UPDATE signalement SET statut = statut_avant_decision, valide_par = valide_par_avant_decision,
               motif = motif_avant_decision, decide_le = decide_le_avant_decision,
               statut_avant_decision = NULL, valide_par_avant_decision = NULL, motif_avant_decision = NULL,
               decide_le_avant_decision = NULL
        WHERE id = :i
    """), {"i": sid})
    if s.statut_avant_decision == "a_valider":  # seule une décision sur un élément à vérifier a compté
        compter_pour_fiabilite(cx, s.relais_id, s.statut, sens=-1)
    journaliser(cx, "signalement", f"annulation : signalement {sid} (décision « {s.statut} ») par {operateur}")
    return s.statut, s.statut_avant_decision


def annuler_releve(cx: Connection, releve_id: int, operateur: str) -> str:
    from app.services.pluviometre import _consolider
    zone_id = _zone(cx, "SELECT zone_id FROM releve_pluviometre WHERE id = :i", releve_id, "Relevé inconnu.")
    verrouiller_zone(cx, zone_id)
    r = cx.execute(text("SELECT id, zone_id, jour, relais_id, statut, valide_par, decide_le FROM releve_pluviometre "
                        "WHERE id = :i FOR UPDATE"), {"i": releve_id}).one()
    _controles(cx, r.statut, r.valide_par, r.decide_le, operateur)
    if r.statut == "valide":  # un relevé validé alimente mesure_pluie (« pluviometre »), donc le score
        _score_depuis(cx, r.zone_id, r.decide_le)
    cx.execute(text("""
        UPDATE releve_pluviometre SET statut = 'a_valider', valide_par = NULL, decide_le = NULL,
               motif = COALESCE(motif_avant_decision, :m), motif_avant_decision = NULL
        WHERE id = :i
    """), {"i": releve_id, "m": f"décision « {r.statut} » de {operateur} annulée"})
    compter_pour_fiabilite(cx, r.relais_id, r.statut, sens=-1)
    _consolider(cx, r.zone_id, r.jour)
    journaliser(cx, "pluviometre", f"annulation : relevé {releve_id} (décision « {r.statut} ») par {operateur}")
    return r.statut
