"""Annulation d'une décision de vérification (DEC-26) : remettre une observation, un signalement ou un relevé
« à vérifier » juste après une décision prise par erreur.

Règles (voir docs/06-CONCEPTION/API_CONSOLE.md) :
- seul l'opérateur qui a décidé peut annuler, et seulement pendant ANNULATION_SECONDES ;
- une décision automatique (recoupement, relais fiable, IA) ne s'annule pas ici ;
- refus si la décision a déjà eu une conséquence irréversible : une observation ou un relevé VALIDÉ
  dont la zone a été recalculée depuis (le score, donc peut-être une alerte, en a tenu compte) ;
- les compteurs de fiabilité du relais sont remis comme avant la décision.

Moment de la décision : observation.valide_le ; signalement et relevé n'ont pas de colonne d'horodatage de
décision, on lit la ligne de journal écrite par la décision (« signalement 12 : valide par … »,
« relevé 7 : valide par … »). Sans cette ligne, la décision n'est pas annulable.
"""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import journaliser
from src.recoupement import fiabilite

ANNULATION_SECONDES = 120  # délai pendant lequel une décision de vérification peut être annulée (DEC-26)

# type -> (type de journal, préfixe du message de décision)
JOURNAL_DECISION = {
    "observation": ("observation", "observation {id} : "),
    "signalement": ("signalement", "signalement {id} : "),
    "releve": ("pluviometre", "relevé {id} : "),
}


class AnnulationRefusee(Exception):
    """code HTTP 403 (autre opérateur) ou 409 (rien à annuler, délai dépassé, conséquence déjà produite)."""

    def __init__(self, message: str, code: int = 409):
        super().__init__(message)
        self.code = code


def moment_journal(cx: Connection, type_: str, id_: int) -> datetime | None:
    jtype, prefixe = JOURNAL_DECISION[type_]
    return cx.execute(text("SELECT max(le) FROM journal WHERE type = :t AND message LIKE :m"),
                      {"t": jtype, "m": prefixe.format(id=id_) + "%"}).scalar()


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


def _defaire_fiabilite(cx: Connection, relais_id: int | None, decision: str) -> None:
    if relais_id is None or decision not in ("valide", "rejete"):
        return
    col = "nb_confirmees" if decision == "valide" else "nb_rejetees"
    c = cx.execute(text(f"UPDATE relais SET {col} = greatest({col} - 1, 0) WHERE id = :r "
                        "RETURNING nb_confirmees, nb_rejetees"), {"r": relais_id}).one()
    cx.execute(text("UPDATE relais SET fiabilite = :f WHERE id = :r"),
               {"f": fiabilite(c.nb_confirmees, c.nb_rejetees), "r": relais_id})


def annuler_observation(cx: Connection, obs_id: int, operateur: str) -> str:
    o = cx.execute(text("""
        SELECT o.id, o.relais_id, o.statut, o.valide_par, o.valide_le, p.zone_id
        FROM observation o JOIN point_controle p ON p.id = o.point_id WHERE o.id = :i FOR UPDATE OF o
    """), {"i": obs_id}).first()
    if o is None:
        raise LookupError("Observation inconnue.")
    _controles(cx, o.statut, o.valide_par, o.valide_le, operateur)
    if o.statut == "valide":  # une photo validée entre dans le statut du point, donc dans le score de la zone
        _score_depuis(cx, o.zone_id, o.valide_le)
    # la classe éventuellement requalifiée par l'opérateur est conservée : la classe antérieure n'est pas stockée
    cx.execute(text("""
        UPDATE observation SET statut = 'a_valider', valide_par = NULL, valide_le = NULL, motif = :m WHERE id = :i
    """), {"m": f"décision « {o.statut} » de {operateur} annulée", "i": obs_id})
    _defaire_fiabilite(cx, o.relais_id, o.statut)
    journaliser(cx, "observation", f"annulation : observation {obs_id} (décision « {o.statut} ») par {operateur}")
    return o.statut


def annuler_signalement(cx: Connection, sid: int, operateur: str) -> str:
    s = cx.execute(text("SELECT id, relais_id, statut, valide_par FROM signalement WHERE id = :i FOR UPDATE"),
                   {"i": sid}).first()
    if s is None:
        raise LookupError("Signalement inconnu.")
    _controles(cx, s.statut, s.valide_par, moment_journal(cx, "signalement", sid), operateur)
    # un signalement ne nourrit ni score ni alerte : seul son affichage sur la carte publique change
    cx.execute(text("UPDATE signalement SET statut = 'a_valider', valide_par = NULL, motif = :m WHERE id = :i"),
               {"m": f"décision « {s.statut} » de {operateur} annulée", "i": sid})
    _defaire_fiabilite(cx, s.relais_id, s.statut)
    journaliser(cx, "signalement", f"annulation : signalement {sid} (décision « {s.statut} ») par {operateur}")
    return s.statut


def annuler_releve(cx: Connection, releve_id: int, operateur: str) -> str:
    from app.services.pluviometre import _consolider
    r = cx.execute(text("SELECT id, zone_id, jour, relais_id, statut, valide_par FROM releve_pluviometre "
                        "WHERE id = :i FOR UPDATE"), {"i": releve_id}).first()
    if r is None:
        raise LookupError("Relevé inconnu.")
    decide_le = moment_journal(cx, "releve", releve_id)
    _controles(cx, r.statut, r.valide_par, decide_le, operateur)
    if r.statut == "valide":  # un relevé validé alimente mesure_pluie (« pluviometre »), donc le score
        _score_depuis(cx, r.zone_id, decide_le)
    cx.execute(text("UPDATE releve_pluviometre SET statut = 'a_valider', valide_par = NULL, motif = :m WHERE id = :i"),
               {"m": f"décision « {r.statut} » de {operateur} annulée", "i": releve_id})
    _defaire_fiabilite(cx, r.relais_id, r.statut)
    _consolider(cx, r.zone_id, r.jour)
    journaliser(cx, "pluviometre", f"annulation : relevé {releve_id} (décision « {r.statut} ») par {operateur}")
    return r.statut
