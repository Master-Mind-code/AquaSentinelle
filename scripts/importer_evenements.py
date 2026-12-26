#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Importe la base d'événements de M3 (T13) dans la table `evenement`.

    python scripts/importer_evenements.py chemin/vers/events_floods_abidjan.xlsx [--remplacer]

Le fichier source reste le fichier de M3 : ce script ne le modifie pas, il traduit ses colonnes
vers le schéma du projet et pose les drapeaux de confiance que l'application utilise ensuite.

Deux drapeaux, et ce sont eux qui comptent :

- `localise` : faux quand la commune vaut « District ». La ligne porte alors un centroïde au
  milieu d'Abidjan, qui n'est pas le lieu de l'événement. Ces points ne peuvent pas servir à
  valider la carte et ne sont pas affichés sur elle.
- `bilan_verifie` : faux tant que la source n'a pas d'URL, de date de publication et de copie
  archivée (critère de T08). Les bilans humains non vérifiés sont chargés — on ne perd pas la
  donnée — mais l'application ne les affiche nulle part. Six lignes de la livraison initiale
  portent un bilan humain sans référence opposable : c'est exactement le risque R-A6.

Quand M3 aura complété les sources, il ajoutera les colonnes `source_url` et `source_consultee`
au fichier, et les bilans passeront vérifiés sans autre changement de code.
"""
from __future__ import annotations

import argparse
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

TYPES = {"inondation", "glissement", "mixte"}
# Les lignes dont la commune vaut une de ces valeurs ne désignent pas un lieu précis.
NON_LOCALISE = {"district", "plusieurs", "", "none"}


def sans_accent(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def cle_commune(libelle: str) -> str:
    """« Attecoube », « Attécoubé », « Port-Bouet » -> l'identifiant de la table commune."""
    return sans_accent(str(libelle)).strip().lower().replace(" ", "-").replace("_", "-")


def lire(chemin: Path) -> list[dict]:
    import openpyxl
    wb = openpyxl.load_workbook(chemin, data_only=True)
    if "events" not in wb.sheetnames:
        sys.exit(f"REFUS : pas de feuille « events » dans {chemin.name} "
                 f"(feuilles trouvées : {', '.join(wb.sheetnames)})")
    lignes = list(wb["events"].iter_rows(values_only=True))
    if not lignes:
        sys.exit("REFUS : feuille « events » vide")
    entetes = [str(c).strip() if c is not None else "" for c in lignes[0]]
    attendues = {"event_id", "date_start", "commune", "type", "lat", "lon", "source"}
    manquantes = attendues - set(entetes)
    if manquantes:
        sys.exit(f"REFUS : colonnes manquantes dans le fichier : {', '.join(sorted(manquantes))}")
    return [dict(zip(entetes, r)) for r in lignes[1:] if r[0] is not None]


def date(v):
    if v is None or v == "":
        return None
    if hasattr(v, "date"):
        return v.date()
    from datetime import date as d
    try:
        a, m, j = str(v)[:10].split("-")
        return d(int(a), int(m), int(j))
    except ValueError:
        sys.exit(f"REFUS : date illisible : {v!r} (format attendu AAAA-MM-JJ)")


def entier(v):
    return None if v in (None, "") else int(v)


def reel(v):
    return None if v in (None, "") else float(v)


def main() -> None:
    p = argparse.ArgumentParser(description="Importe la base d'événements de M3 (T13).")
    p.add_argument("fichier", help="events_floods_abidjan.xlsx")
    p.add_argument("--remplacer", action="store_true",
                   help="vide la table avant d'importer (sinon, les lignes existantes sont mises à jour)")
    a = p.parse_args()

    chemin = Path(a.fichier)
    if not chemin.is_file():
        sys.exit(f"REFUS : fichier introuvable : {chemin}")

    brutes = lire(chemin)
    print(f"Lecture de {chemin.name} : {len(brutes)} ligne(s)")

    from sqlalchemy import text
    from app.db import transaction

    with transaction() as cx:
        connues = {r[0] for r in cx.execute(text("SELECT id FROM commune"))}
        if not connues:
            sys.exit("REFUS : la table commune est vide. Importez d'abord la carte v0 "
                     "(scripts/importer_carte_v0.py), sinon aucun événement ne peut être rattaché.")

        prets, alertes = [], []
        for b in brutes:
            libelle = str(b["commune"]).strip()
            typ = str(b["type"]).strip().lower()
            if typ not in TYPES:
                sys.exit(f"REFUS : type inconnu « {b['type']} » pour {b['event_id']} "
                         f"(attendu : {', '.join(sorted(TYPES))})")

            localise = libelle.lower() not in NON_LOCALISE
            cid = cle_commune(libelle) if localise else None
            if cid and cid not in connues:
                alertes.append(f"  commune « {libelle} » ({b['event_id']}) absente de la carte : "
                               f"événement chargé sans rattachement")
                cid = None

            morts, blesses = entier(b.get("deaths")), entier(b.get("injured"))
            url = (b.get("source_url") or None)
            # Un bilan n'est vérifié que si la source est opposable : URL + date de consultation.
            verifie = bool(url and b.get("source_consulted"))
            if (morts or 0) > 0 and not verifie:
                alertes.append(f"  {b['event_id']} : bilan de {morts} mort(s) sans source "
                               f"opposable — chargé mais NON AFFICHÉ (R-A6)")

            prets.append({
                "ref": str(b["event_id"]).strip(), "debut": date(b["date_start"]),
                "fin": date(b.get("date_end")) or date(b["date_start"]),
                "cid": cid, "libelle": libelle, "lieu": (str(b.get("quartier")).strip() or None),
                "type": typ, "morts": morts, "blesses": blesses, "verifie": verifie,
                "pluie": reel(b.get("rain_mm")), "source": str(b["source"]).strip(),
                "url": url, "consultee": date(b.get("source_consulted")),
                "localise": localise, "lat": float(b["lat"]), "lon": float(b["lon"]),
            })

        refs = [x["ref"] for x in prets]
        if len(set(refs)) != len(refs):
            sys.exit("REFUS : des event_id sont en double dans le fichier")

        if a.remplacer:
            n = cx.execute(text("DELETE FROM evenement")).rowcount
            print(f"  table vidée ({n} ligne(s) retirée(s))")

        cx.execute(text("""
            INSERT INTO evenement (ref, debut, fin, commune_id, commune_libelle, lieu, type,
                                   morts, blesses, bilan_verifie, pluie_mm, source, source_url,
                                   source_consultee, localise, position)
            VALUES (:ref, :debut, :fin, :cid, :libelle, :lieu, :type, :morts, :blesses, :verifie,
                    :pluie, :source, :url, :consultee, :localise,
                    ST_SetSRID(ST_MakePoint(:lon, :lat), 4326))
            ON CONFLICT (ref) DO UPDATE SET
              debut = EXCLUDED.debut, fin = EXCLUDED.fin, commune_id = EXCLUDED.commune_id,
              commune_libelle = EXCLUDED.commune_libelle, lieu = EXCLUDED.lieu,
              type = EXCLUDED.type, morts = EXCLUDED.morts, blesses = EXCLUDED.blesses,
              bilan_verifie = EXCLUDED.bilan_verifie, pluie_mm = EXCLUDED.pluie_mm,
              source = EXCLUDED.source, source_url = EXCLUDED.source_url,
              source_consultee = EXCLUDED.source_consultee, localise = EXCLUDED.localise,
              position = EXCLUDED.position, importe_le = now()
        """), prets)

        total, loc, verif, pluie = cx.execute(text("""
            SELECT count(*), count(*) FILTER (WHERE localise),
                   count(*) FILTER (WHERE bilan_verifie), count(*) FILTER (WHERE pluie_mm IS NOT NULL)
            FROM evenement""")).one()
        par_commune = cx.execute(text("""
            SELECT coalesce(c.nom, e.commune_libelle || ' (non rattaché)') AS nom, count(*) AS n
            FROM evenement e LEFT JOIN commune c ON c.id = e.commune_id
            WHERE e.localise GROUP BY 1 ORDER BY 2 DESC, 1""")).all()

    if alertes:
        print("\nÀ corriger par M3 :")
        for m in dict.fromkeys(alertes):
            print(m)

    print(f"\nEn base : {total} événement(s)")
    print(f"  exploitables en spatial (localisés) : {loc}")
    print(f"  bilan humain vérifiable             : {verif}")
    print(f"  avec une pluie mesurée              : {pluie}")
    print("  par commune :")
    for r in par_commune:
        print(f"    {r.nom:<24} {r.n}")

    if verif < total:
        print(f"\n{total - verif} événement(s) sans source opposable : leurs bilans humains ne "
              f"sont affichés nulle part tant que T08 n'est pas faite.")


if __name__ == "__main__":
    main()
