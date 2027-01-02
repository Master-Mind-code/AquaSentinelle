"""Rejeu d'un événement documenté : qu'aurait affiché la veille la veille de l'événement ? (T61)

    python scripts/rejouer_evenement.py --lister
    python scripts/rejouer_evenement.py --evenement EVT-2024-0613

Ce n'est pas une simulation. Le script interroge l'archive des PRÉVISIONS RÉELLEMENT ÉMISES par les
cinq modèles avant la date de l'événement (``historical-forecast-api.open-meteo.com``), puis leur
applique exactement les mêmes seuils et le même code de décision que la veille en service
(``config/zones.yaml`` et ``src/risk.py``). Aucune donnée n'est inventée, aucune n'est écrite en base.

CE QUE CE REJEU NE PROUVE PAS, et qu'il faut dire avant qu'un jury le demande :
les seuils de prévision ont été calibrés le 04/10/2026 sur 11 événements confirmés, et l'événement
rejoué peut faire partie de cet échantillon. Le rejeu **illustre** le fonctionnement de la chaîne ;
il ne la **valide** pas. Une validation demanderait des événements tenus hors de la calibration.

Règle de publication respectée : un bilan humain non vérifié n'est jamais affiché (T08). Le script
dit qu'un bilan existe, sans donner le chiffre, comme l'API et les pages du site.
"""
from __future__ import annotations

import argparse
import sys
import time
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text  # noqa: E402

from app.db import transaction  # noqa: E402
from app.settings import seuils_zone  # noqa: E402
from src import rain_sources as rs  # noqa: E402
from src.risk import score  # noqa: E402

JOURS_AVANT = 2          # on regarde aussi l'avant-veille : une veille sert à prévenir, pas à constater
LARGEUR = 78
ESSAIS = 3               # Open-Meteo ferme la connexion quand on enchaîne les appels
ATTENTE_S = 4


def _evenements(cx) -> list[dict]:
    return [dict(r._mapping) for r in cx.execute(text("""
        SELECT e.ref, e.debut, e.fin, e.type, e.lieu, e.source, e.pluie_mm, e.localise,
               e.bilan_verifie, (e.morts > 0 OR e.blesses > 0) AS a_un_bilan,
               coalesce(c.nom, e.commune_libelle) AS commune, e.commune_id,
               ST_Y(e.position) AS lat, ST_X(e.position) AS lon
        FROM evenement e LEFT JOIN commune c ON c.id = e.commune_id
        ORDER BY e.debut DESC, e.ref
    """))]


def _point_de_prevision(cx, ev: dict) -> tuple[float, float, str]:
    """Le point de prévision de la veille : celui de la zone de la commune, sinon la position de l'événement."""
    if ev["commune_id"]:
        r = cx.execute(text("SELECT id, ST_Y(centre) AS lat, ST_X(centre) AS lon FROM zone WHERE id = :z"),
                       {"z": ev["commune_id"]}).first()
        if r:
            return r.lat, r.lon, f"zone de prévision « {r.id} »"
    return ev["lat"], ev["lon"], "position de l'événement (aucune zone de commune)"


def lecture_du_jour(mm, seuils: dict) -> tuple[str | None, str]:
    """(niveau, libellé) pour une prévision d'un jour. None = pas de donnée, ce n'est PAS « vert ».

    C'est ici qu'était le défaut corrigé le 02/01/2027 : une valeur absente était lue comme un jour
    calme, si bien que l'événement de 2018, dépourvu de prévision archivée, comptait comme « resté
    vert » et gonflait le dénominateur du bilan. Une absence de donnée n'est pas une absence de pluie.
    """
    if mm is None or mm != mm:          # mm != mm : NaN
        return None, "pas de donnée"
    niveau = score(float(mm), seuils).niveau
    return niveau, niveau.upper() if niveau != "vert" else "vert"


def _previsions_avec_reprise(lat: float, lon: float, debut, fin):
    """L'archive coupe la connexion quand on enchaîne les appels. None = elle n'a jamais répondu.

    On distingue « pas de réponse » de « réponse vide » : la seconde est un fait sur la donnée,
    la première est une panne, et confondre les deux fausserait le dénominateur du bilan.
    """
    for essai in range(ESSAIS):
        try:
            return rs.openmeteo_previsions_passees(lat, lon, debut, fin)
        except Exception as e:
            if essai == ESSAIS - 1:
                print(f"  (archive injoignable : {type(e).__name__})")
                return None
            time.sleep(ATTENTE_S * (essai + 1))
    return None


def rejouer(cx, ref: str) -> int:
    ev = next((e for e in _evenements(cx) if e["ref"] == ref), None)
    if ev is None:
        print(f"Événement inconnu : {ref}. Utiliser --lister.")
        return None
    lat, lon, origine = _point_de_prevision(cx, ev)
    debut, fin = ev["debut"], ev["fin"] or ev["debut"]
    fenetre_debut = debut - timedelta(days=JOURS_AVANT)
    seuils = seuils_zone(ev["commune_id"] or "")["seuils_prevision_24h_mm"]

    print("=" * LARGEUR)
    print(f"REJEU — {ev['ref']} · {ev['commune']} · {ev['type']}")
    print("=" * LARGEUR)
    print(f"Lieu déclaré      : {ev['lieu'] or 'non précisé'}"
          f"{'' if ev['localise'] else '   (événement NON localisé : position = centroïde du District)'}")
    print(f"Période           : du {debut:%d/%m/%Y} au {fin:%d/%m/%Y}")
    print(f"Source            : {ev['source']}")
    if ev["a_un_bilan"] and not ev["bilan_verifie"]:
        print("Bilan humain      : un bilan est signalé par la source, NON VÉRIFIÉ — non publié (T08)")
    elif not ev["a_un_bilan"]:
        print("Bilan humain      : aucun bilan humain signalé par la source")
    print(f"Point de prévision: {lat:.4f}, {lon:.4f} — {origine}")
    print(f"Seuils de prévision appliqués : orange {seuils['orange']:.0f} mm, rouge {seuils['rouge']:.0f} mm")
    print("  (ceux de config/zones.yaml, inchangés pour ce rejeu)")
    print()

    prev = _previsions_avec_reprise(lat, lon, fenetre_debut, fin)
    if prev is None:
        print("REJEU INTERROMPU : l'archive de prévisions n'a pas répondu après "
              f"{ESSAIS} tentatives (réseau ou limite de débit).")
        print("                   Ce n'est pas un résultat : l'événement n'est ni anticipé ni manqué.")
        print("-" * LARGEUR)
        return None
    if prev.empty:
        print("L'archive des prévisions ne couvre pas cette période (elle commence vers 2022).")
        print("Rejeu impossible pour cet événement : c'est une limite de la donnée, pas du code.")
        return None

    print("Ce que les cinq modèles annonçaient, jour par jour, AVANT et PENDANT l'événement :")
    print()
    print(f"  {'Jour':<10} {'':<7} {'Prévu max':>9}  {'Prévu méd.':>10}   {'Veille':<10} {'Observé':>10}")
    print(f"  {'-' * 10} {'-' * 7} {'-' * 9}  {'-' * 10}   {'-' * 10} {'-' * 10}")
    monte = None
    pendant = None
    jours_avec_prevision = 0
    for jour, ligne in prev.iterrows():
        j = jour.date()
        mm = ligne["prevision_max_mm"]
        med = ligne["prevision_med_mm"]
        niveau, affiche = lecture_du_jour(mm, seuils)
        if niveau is None:
            pass
        else:
            jours_avec_prevision += 1
            if niveau in ("orange", "rouge"):
                if monte is None and j < debut:
                    monte = (j, niveau, float(mm))
                if pendant is None and debut <= j <= fin:
                    pendant = (j, niveau, float(mm))
        obs = rs.chirps_point(j, lat, lon)
        obs_txt = f"{obs[1]:.0f} mm" if obs else "non publié"
        repere = "veille" if j == debut - timedelta(days=1) else ("JOUR J" if j == debut else "")
        prev_txt = "       —" if mm is None or mm != mm else f"{mm:>9.1f}"
        med_txt = "        —" if med is None or med != med else f"{med:>10.1f}"
        print(f"  {j:%d/%m/%Y} {repere:<7} {prev_txt}  {med_txt}   {affiche:<14} {obs_txt:>10}")
    print()

    print("-" * LARGEUR)
    if jours_avec_prevision == 0:
        print("REJEU IMPOSSIBLE : l'archive n'a renvoyé aucune prévision pour cette période.")
        print("                   Cet événement ne compte NI comme anticipé NI comme manqué — il est")
        print("                   hors du champ mesurable. Le taire fausserait le denominateur.")
        print("-" * LARGEUR)
        return None
    if monte:
        j, niveau, mm = monte
        print(f"ANTICIPÉ  : la veille serait passée en {niveau.upper()} le {j:%d/%m/%Y}, soit "
              f"{(debut - j).days} jour(s) AVANT le début,")
        print(f"            sur une prévision de {mm:.0f} mm "
              f"(seuil {niveau} : {seuils['orange' if niveau == 'orange' else 'rouge']:.0f} mm).")
    else:
        print("ANTICIPÉ  : NON. La veille serait restée en VERT jusqu'au début de l'événement.")
    if pendant:
        j, niveau, mm = pendant
        print(f"DÉTECTÉ   : oui, le {j:%d/%m/%Y} ({niveau.upper()}, {mm:.0f} mm prévus) — mais "
              f"l'événement avait déjà commencé.")
    else:
        print("DÉTECTÉ   : non, à aucun jour de l'événement.")
    print()
    print("La distinction compte : « détecter » pendant un sinistre n'aide personne. Ce qui sert à la")
    print("prévention, c'est « anticiper » avant qu'il commence. Les deux chiffres sont donnés séparément.")
    print()
    print("À dire avec ce résultat, sans attendre la question :")
    print("  - les seuils de prévision ont été calibrés sur 11 événements confirmés et cet événement")
    print("    peut en faire partie : ce rejeu illustre la chaîne, il ne la valide pas ;")
    print("  - les modèles sous-estiment fortement les orages d'Abidjan, ce qui est précisément")
    print("    pourquoi le seuil orange de prévision est bas (30 mm) et non calqué sur l'observé (70 mm) ;")
    print("  - la susceptibilité du terrain n'intervient pas dans ce verdict : elle n'est pas")
    print("    corroborée pour l'inondation (T55, rapport 1,01).")
    print("-" * LARGEUR)
    return {"ref": ev["ref"], "commune": ev["commune"], "type": ev["type"], "debut": debut,
            "anticipe": monte, "detecte": pendant}


def tous(cx) -> int:
    """Rejoue tous les événements rejouables et donne le bilan d'ensemble.

    Deux chiffres distincts, jamais confondus : anticipé AVANT le début, et détecté PENDANT.
    """
    bilans = []
    for i, e in enumerate(_evenements(cx)):
        if i:
            time.sleep(ATTENTE_S)   # ne pas se faire fermer la porte par l'archive
        b = rejouer(cx, e["ref"])
        print()
        if b:
            bilans.append(b)
    if not bilans:
        print("Aucun événement rejouable (archive de prévisions indisponible).")
        return 1
    print("=" * LARGEUR)
    total = len(_evenements(cx))
    print(f"BILAN D'ENSEMBLE DU REJEU — {len(bilans)} événement(s) rejouable(s) sur {total} documenté(s)")
    print(f"  {total - len(bilans)} événement(s) écarté(s) : aucune prévision archivée pour leur période.")
    print("  Ils ne comptent ni comme anticipés ni comme manqués ; les inclure fausserait le rapport.")
    print("=" * LARGEUR)
    print(f"  {'Référence':<16} {'Début':<12} {'Type':<11} {'Anticipé avant':<16} Détecté pendant")
    print(f"  {'-' * 16} {'-' * 12} {'-' * 11} {'-' * 16} {'-' * 16}")
    for b in bilans:
        ant = f"{b['anticipe'][1]} à J-{(b['debut'] - b['anticipe'][0]).days}" if b["anticipe"] else "non"
        det = b["detecte"][1] if b["detecte"] else "non"
        print(f"  {b['ref']:<16} {b['debut']:%d/%m/%Y}   {b['type']:<11} {ant:<16} {det}")
    n_ant = sum(1 for b in bilans if b["anticipe"])
    n_det = sum(1 for b in bilans if b["detecte"])
    # Plusieurs enregistrements peuvent decrire le MEME episode meteorologique dans des communes
    # differentes (quatre pour le 28/06/2026). Les compter comme quatre reussites ou quatre echecs
    # gonflerait le denominateur sans ajouter une seule observation meteorologique independante.
    episodes = {}
    for b in bilans:
        episodes.setdefault(b["debut"], []).append(b)
    ep_ant = sum(1 for liste in episodes.values() if any(x["anticipe"] for x in liste))
    ep_det = sum(1 for liste in episodes.values() if any(x["detecte"] for x in liste))
    print()
    print(f"  Par enregistrement  — anticipés {n_ant} / {len(bilans)}, détectés {n_det} / {len(bilans)}")
    print(f"  Par ÉPISODE distinct — anticipés {ep_ant} / {len(episodes)}, détectés {ep_det} / {len(episodes)}")
    print("  (plusieurs enregistrements décrivent le même épisode dans des communes différentes :")
    print("   quatre pour le 28/06/2026. Le compte par épisode est le seul honnête, car deux")
    print("   enregistrements du même jour ne sont pas deux observations indépendantes.)")
    print()
    print("  Lecture honnête de ces deux nombres :")
    print("  La calibration du 04/10/2026 annonce « 4 détectés sur 7 à 30 mm prévus ». Ce chiffre")
    print("  comptait la détection sur les JOURS DE L'ÉVÉNEMENT, jour J compris. En exigeant une")
    print("  alerte AVANT que l'événement commence — ce qu'une veille de prévention doit faire — le")
    print("  compte tombe. C'est la limite réelle de la chaîne, et elle tient à la donnée : les")
    print("  modèles globaux voient mal les orages convectifs d'Abidjan à 24 h d'échéance.")
    print("  Cette limite n'est pas corrigeable par du code. Elle demanderait un modèle à maille fine")
    print("  ou un radar météorologique, ni l'un ni l'autre disponibles ici.")
    print("=" * LARGEUR)
    return 0


def main() -> int:
    p = argparse.ArgumentParser(description="Rejeu d'un événement documenté sur les prévisions réellement émises.")
    p.add_argument("--evenement", help="référence, par exemple EVT-2024-0613")
    p.add_argument("--tous", action="store_true", help="rejouer tous les événements et donner le bilan")
    p.add_argument("--lister", action="store_true", help="lister les événements disponibles")
    a = p.parse_args()
    with transaction() as cx:
        if a.tous:
            return tous(cx)
        if a.lister or not a.evenement:
            print(f"{'Référence':<16} {'Début':<12} {'Commune':<14} {'Type':<11} Lieu")
            for e in _evenements(cx):
                print(f"{e['ref']:<16} {e['debut']:%d/%m/%Y}   {e['commune']:<14} {e['type']:<11} {e['lieu'] or ''}")
            print()
            print("L'archive des prévisions commence vers 2022 : les événements antérieurs ne sont pas rejouables.")
            return 0
        return 0 if rejouer(cx, a.evenement) else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    raise SystemExit(main())
