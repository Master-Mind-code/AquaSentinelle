"""Outils communs aux décisions de vérification (observations, signalements, relevés) et à leur annulation.

- DecisionDejaPrise : l'élément n'est plus dans un état qui accepte cette décision (409). Les décisions
  passent par un UPDATE conditionnel (« WHERE statut = 'a_valider' ») : deux opérateurs qui décident en même
  temps ne peuvent pas tous deux réussir, et les compteurs de fiabilité ne sont incrémentés qu'une fois.
- verrouiller_zone : verrou transactionnel PostgreSQL par zone, pris par le calcul de score (cycle.traiter_zone)
  et par l'annulation d'une observation ou d'un relevé, pour que l'une ne passe pas « entre » l'autre.
"""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.engine import Connection

from src.recoupement import fiabilite


class DecisionDejaPrise(ValueError):
    """L'élément a déjà été traité (par un autre opérateur, par le recoupement automatique ou par l'IA)."""


def verrouiller_zone(cx: Connection, zone_id: str) -> None:
    """Verrou exclusif sur la zone jusqu'à la fin de la transaction (pg_advisory_xact_lock)."""
    cx.execute(text("SELECT pg_advisory_xact_lock(hashtext('zone:' || :z))"), {"z": zone_id})


def compter_pour_fiabilite(cx: Connection, relais_id: int | None, decision: str, sens: int = 1) -> None:
    """+1 (sens=1) ou -1 (sens=-1) sur nb_confirmees / nb_rejetees du relais, puis recalcul de la fiabilité."""
    if relais_id is None or decision not in ("valide", "rejete"):
        return
    col = "nb_confirmees" if decision == "valide" else "nb_rejetees"
    expr = f"{col} + 1" if sens > 0 else f"greatest({col} - 1, 0)"
    c = cx.execute(text(f"UPDATE relais SET {col} = {expr} WHERE id = :r RETURNING nb_confirmees, nb_rejetees"),
                   {"r": relais_id}).one()
    cx.execute(text("UPDATE relais SET fiabilite = :f WHERE id = :r"),
               {"f": fiabilite(c.nb_confirmees, c.nb_rejetees), "r": relais_id})
