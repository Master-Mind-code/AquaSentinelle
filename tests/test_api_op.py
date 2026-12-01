"""API JSON de la console opérateur (/api/v1/op). Base PostGIS requise : ignorés si elle est injoignable.

Compte de test « api-test » créé dans la base de test ; les pages Jinja opérateur sont aussi vérifiées
(la démonstration ne doit jamais casser).
"""
import pytest
from sqlalchemy import text

from tests.conftest import base_injoignable

RAISON = base_injoignable()
pytestmark = pytest.mark.skipif(RAISON is not None, reason=f"base PostGIS injoignable : {RAISON}")

IDENTIFIANT, MOT_DE_PASSE = "api-test", "mot-de-passe-de-test-42"
API = "/api/v1/op"


@pytest.fixture(scope="module", autouse=True)
def base():
    from app.db import transaction
    from app.initialisation import initialiser
    from app.securite import hacher_mot_de_passe
    initialiser(demo=True)
    with transaction() as cx:
        cx.execute(text("""
            INSERT INTO operateur (identifiant, nom, mot_de_passe_hash, role) VALUES (:i, 'Opérateur de test', :h, 'operateur')
            ON CONFLICT (identifiant) DO UPDATE SET mot_de_passe_hash = EXCLUDED.mot_de_passe_hash, actif = true
        """), {"i": IDENTIFIANT, "h": hacher_mot_de_passe(MOT_DE_PASSE)})


@pytest.fixture(autouse=True)
def compteurs_d_echecs_vides():
    from app import web
    web._echecs.clear()
    yield
    web._echecs.clear()


@pytest.fixture
def client():
    from fastapi.testclient import TestClient
    from app.main import app
    # sans « with » : pas de planificateur ni d'analyse IA en arrière-plan ; en https car le cookie est
    # marqué « Secure » dès que BASE_URL commence par https
    return TestClient(app, base_url="https://testserver")


def _csrf(client) -> str:
    return client.get(f"{API}/session").json()["csrf"]


@pytest.fixture
def connecte(client):
    r = client.post(f"{API}/session", json={"identifiant": IDENTIFIANT, "mot_de_passe": MOT_DE_PASSE},
                    headers={"X-CSRF-Token": _csrf(client)})
    assert r.status_code == 200, r.text
    client.headers["X-CSRF-Token"] = r.json()["csrf"]
    return client


# --- Session, CSRF, accès ------------------------------------------------------------------------

def test_connexion_ok_puis_deconnexion(client):
    etat = client.get(f"{API}/session").json()
    assert etat["connecte"] is False and etat["csrf"]
    r = client.post(f"{API}/session", json={"identifiant": IDENTIFIANT, "mot_de_passe": MOT_DE_PASSE},
                    headers={"X-CSRF-Token": etat["csrf"]})
    assert r.status_code == 200
    moi = r.json()
    assert moi["connecte"] and moi["operateur"] == {"identifiant": IDENTIFIANT, "nom": "Opérateur de test",
                                                     "role": "operateur"}
    assert moi["csrf"] != etat["csrf"]                       # nouvelle session : nouveau jeton
    cookie = r.headers["set-cookie"].lower()
    assert "aqua_session=" in cookie and "httponly" in cookie and "samesite=lax" in cookie
    assert client.get(f"{API}/session").json()["operateur"]["identifiant"] == IDENTIFIANT
    assert client.delete(f"{API}/session", headers={"X-CSRF-Token": moi["csrf"]}).status_code == 204
    assert client.get(f"{API}/session").json()["connecte"] is False
    assert client.get(f"{API}/tableau-de-bord").status_code == 401


def test_connexion_ko_puis_limitation(client):
    csrf = _csrf(client)
    for _ in range(5):
        r = client.post(f"{API}/session", json={"identifiant": IDENTIFIANT, "mot_de_passe": "faux"},
                        headers={"X-CSRF-Token": csrf})
        assert r.status_code == 401 and "incorrect" in r.json()["detail"]
    r = client.post(f"{API}/session", json={"identifiant": IDENTIFIANT, "mot_de_passe": MOT_DE_PASSE},
                    headers={"X-CSRF-Token": csrf})
    assert r.status_code == 429                              # même limitation que /connexion
    from app.db import transaction
    with transaction() as cx:
        assert cx.execute(text("SELECT count(*) FROM journal WHERE type = 'connexion' AND message LIKE :m "
                               "AND le > now() - interval '1 minute'"),
                          {"m": f"échec pour « {IDENTIFIANT} »%"}).scalar_one() >= 5


@pytest.mark.parametrize("chemin", ["/tableau-de-bord", "/alertes", "/carte", "/verifications", "/capteurs",
                                    "/journal", "/abonnes", "/aide", "/compteurs"])
def test_acces_refuse_sans_session(client, chemin):
    r = client.get(API + chemin)
    assert r.status_code == 401 and r.headers["content-type"].startswith("application/json")


def test_csrf_refuse(client, connecte):
    sans = {k: v for k, v in connecte.headers.items() if k.lower() != "x-csrf-token"}
    connecte.headers.clear()
    connecte.headers.update(sans)
    corps = {"decision": "rejeter"}
    assert connecte.post(f"{API}/alertes/1/decision", json=corps).status_code == 403
    assert connecte.post(f"{API}/alertes/1/decision", json=corps, headers={"X-CSRF-Token": "faux"}).status_code == 403
    assert connecte.delete(f"{API}/session").status_code == 403
    # connexion sans jeton : refusée aussi (CSRF de connexion)
    from fastapi.testclient import TestClient
    from app.main import app
    neuf = TestClient(app, base_url="https://testserver")
    assert neuf.post(f"{API}/session", json={"identifiant": IDENTIFIANT, "mot_de_passe": MOT_DE_PASSE}).status_code == 403


def test_action_sans_session_est_401_avant_le_csrf(client):
    assert client.post(f"{API}/alertes/1/decision", json={"decision": "valider"}).status_code == 401


# --- Lecture : un appel par écran ----------------------------------------------------------------

def test_centre_de_commandement(connecte):
    r = connecte.get(f"{API}/tableau-de-bord")
    assert r.status_code == 200, r.text
    d = r.json()
    assert {"zones", "repartition", "compteurs", "alertes_en_attente", "a_curer", "capteurs", "rivieres"} <= d.keys()
    assert any(z["id"] == "abobo" for z in d["zones"])
    assert all(z["niveau"] in ("vert", "orange", "rouge", None) and z["unite"] for z in d["zones"])
    assert d["points_suivis"]["total"] >= 7


def test_cartographie(connecte):
    d = connecte.get(f"{API}/carte").json()
    assert {p["point_id"] for p in d["points"]} >= {"ATT-001", "ABO-001"}
    assert all(-9 < z["lon"] < -2 and 4 < z["lat"] < 11 for z in d["zones"])
    assert d["lieux"] and all("cle_hash" not in c for c in d["capteurs"])


def test_capteurs_sans_secret(connecte):
    for c in connecte.get(f"{API}/capteurs").json():
        assert "cle_hash" not in c and c["niveau"] in ("vert", "orange", "rouge", None)


def test_verification_photos_et_ia(connecte, point_dedie):
    from app.db import transaction
    from app.services import points
    with transaction() as cx:
        r = points.trouver_ou_creer_relais(cx, "api-verif", telegram_id="api-verif-test")
        cx.execute(text("UPDATE relais SET fiabilite = 0.1 WHERE id = :i"), {"i": r.id})
        r = points.trouver_ou_creer_relais(cx, "api-verif", telegram_id="api-verif-test")
        obs = points.enregistrer_observation(cx, point_dedie, r, None, True, True, "bouche")
    assert obs["statut"] == "a_valider"
    d = connecte.get(f"{API}/verifications").json()
    o = next(o for o in d["observations"] if o["id"] == obs["id"])
    assert o["point_id"] == point_dedie and o["avis_relais"] == "bouche" and "classe" in o["ia"]
    r = connecte.post(f"{API}/observations/{obs['id']}/decision", json={"decision": "rejete"})
    assert r.status_code == 200 and r.json() == {"id": obs["id"], "statut": "rejete"}
    assert all(o["id"] != obs["id"] for o in connecte.get(f"{API}/verifications").json()["observations"])
    assert connecte.post(f"{API}/observations/999999999/decision", json={"decision": "valide"}).status_code == 404
    assert connecte.post(f"{API}/observations/{obs['id']}/decision", json={"decision": "peut-etre"}).status_code == 422


def test_scores_journal_abonnes(connecte):
    assert connecte.get(f"{API}/zones/abobo/scores").status_code == 200
    assert connecte.get(f"{API}/zones/inconnue/scores").status_code == 404
    j = connecte.get(f"{API}/journal", params={"type": "connexion"}).json()
    assert all(l["type"] == "connexion" for l in j["lignes"])
    assert isinstance(connecte.get(f"{API}/abonnes").json(), list)


# --- Centre d'alertes : validation humaine d'une rouge (DEC-10) ---------------------------------

def _rouge_en_attente(zone: str) -> int:
    from datetime import date
    from app.db import transaction
    from app.services import alertes, pluie, score
    with transaction() as cx:
        cx.execute(text("UPDATE alerte SET statut = 'annulee' WHERE zone_id = :z AND statut IN ('en_attente','escaladee')"),
                   {"z": zone})
        cx.execute(text("INSERT INTO etat_zone (zone_id, niveau) VALUES (:z, 'vert') "
                        "ON CONFLICT (zone_id) DO UPDATE SET niveau = 'vert'"), {"z": zone})
        pluie.enregistrer(cx, zone, "simulation", date.today(), 150)
        r = alertes.traiter_score(cx, score.calculer(cx, zone))
        cx.execute(text("DELETE FROM mesure_pluie WHERE zone_id = :z AND source = 'simulation'"), {"z": zone})
    assert r["action"] == "en_attente"
    return r["alerte_id"]


def test_validation_alerte_rouge(connecte):
    aid = _rouge_en_attente("abobo")
    d = connecte.get(f"{API}/alertes").json()
    attente = next(a for a in d["en_attente"] if a["id"] == aid)
    assert attente["niveau"] == "rouge" and attente["statut"] == "en_attente" and attente["entrees"]

    r = connecte.post(f"{API}/alertes/{aid}/decision", json={"decision": "valider"})
    assert r.status_code == 200, r.text
    res = r.json()
    assert res["alerte"]["statut"] == "envoyee" and res["alerte"]["validee_par"] == IDENTIFIANT
    assert set(res["diffusion"]) == {"ok", "echec", "bloque_doublon", "bloque_plafond"}
    # déjà traitée : 409, et l'alerte n'est pas renvoyée
    assert connecte.post(f"{API}/alertes/{aid}/decision", json={"decision": "valider"}).status_code == 409
    assert connecte.get(f"{API}/alertes/{aid}").json()["alerte"]["statut"] == "envoyee"
    assert connecte.post(f"{API}/alertes/999999999/decision", json={"decision": "valider"}).status_code == 404


def test_rejet_alerte_rouge(connecte):
    aid = _rouge_en_attente("abobo")
    r = connecte.post(f"{API}/alertes/{aid}/decision", json={"decision": "rejeter"})
    assert r.status_code == 200 and r.json()["alerte"]["statut"] == "rejetee" and r.json()["diffusion"] is None


# --- Les pages Jinja restent intactes ------------------------------------------------------------

@pytest.mark.parametrize("page", ["/operateur", "/operateur/alertes", "/operateur/signalements", "/operateur/scores",
                                  "/operateur/capteurs", "/operateur/lieux", "/operateur/aide", "/operateur/journal",
                                  "/operateur/abonnes"])
def test_pages_jinja_operateur(connecte, page):
    """La session ouverte par l'API vaut aussi pour les pages Jinja (même cookie)."""
    r = connecte.get(page, headers={"accept": "text/html"})
    assert r.status_code == 200 and "<html" in r.text.lower()


def test_console_react_absente(client, monkeypatch, tmp_path):
    """Sans build, /console répond 404 et le reste de l'application fonctionne."""
    import app.main
    monkeypatch.setattr(app.main, "CONSOLE", tmp_path / "dist")
    assert client.get("/console/alertes").status_code == 404
    assert client.get("/sante").status_code == 200


def test_console_react_servie_avec_repli_spa(client, monkeypatch, tmp_path):
    import app.main
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><div id=root></div>", encoding="utf-8")
    (dist / "assets" / "index-abc123.js").write_text("console.log(1)", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("APP_SECRET_KEY=x", encoding="utf-8")
    monkeypatch.setattr(app.main, "CONSOLE", dist.resolve())
    for chemin in ("/console", "/console/", "/console/alertes/12", "/console/carte?zone=abobo"):
        r = client.get(chemin)
        assert r.status_code == 200 and "id=root" in r.text and r.headers["cache-control"] == "no-cache", chemin
    r = client.get("/console/assets/index-abc123.js")
    assert r.status_code == 200 and "immutable" in r.headers["cache-control"]
    assert client.get("/console/assets/manquant.js").status_code == 404   # pas de HTML à la place d'un script
    # remontée de dossier : jamais un fichier hors du build
    assert "APP_SECRET_KEY" not in client.get("/console/%2E%2E/secret.txt").text


# --- Compléments demandés par les écrans (phase 2) -----------------------------------------------

def test_parametres_de_fraicheur_et_d_escalade(connecte):
    t = connecte.get(f"{API}/tableau-de-bord").json()
    assert isinstance(t["planificateur_minutes"], int) and t["planificateur_minutes"] > 0
    assert t["planificateur_actif"] is False                      # PLANIFICATEUR_ACTIF=false dans les tests
    assert isinstance(connecte.get(f"{API}/alertes").json()["escalade_minutes"], int)


def test_explication_typee_aussi_apres_traitement(connecte):
    aid = _rouge_en_attente("abobo")
    d = connecte.get(f"{API}/alertes").json()
    attente = next(a for a in d["en_attente"] if a["id"] == aid)
    assert attente["escalade_prevue_le"] and attente["entrees"]["lecture_retenue"] == "observee"
    assert attente["entrees"]["source"] == "simulation" and attente["entrees"]["unite"] == "mm"
    assert attente["entrees"]["seuils_observes"]["rouge"] > 0 and attente["entrees"]["facteurs"]
    connecte.post(f"{API}/alertes/{aid}/decision", json={"decision": "rejeter"})
    detail = connecte.get(f"{API}/alertes/{aid}").json()
    assert detail["alerte"]["statut"] == "rejetee"
    e = detail["entrees"]
    assert e["lecture_retenue"] == "observee" and e["valeur_retenue"] == 150 and e["capteur"] is None


def test_explication_capteur_et_prevision():
    from app.routes_api_op import entrees

    class C:
        nom, seuil_orange_cm, seuil_rouge_cm = "Pont test", 40.0, 80.0
    brut = {"lecture_retenue": "capteur", "pluie_prevue_mm": 12.0, "seuils_prevision": {"orange": 30, "rouge": 80},
            "facteurs": ["capteur CAP-X : 90 cm (orange 40, rouge 80)"], "crue": None, "cle_inconnue": 1}
    e = entrees(brut, "CAP-X", 90.0, {"CAP-X": C})
    assert e.unite == "cm" and e.capteur.id == "CAP-X" and e.capteur.seuil_rouge_cm == 80 and e.capteur.niveau_cm == 90
    assert e.prevision.pluie_prevue_mm == 12 and e.prevision.seuils.orange == 30
    assert entrees(brut, "CAP-SUPPRIME", 90.0, {}).capteur.nom is None
    assert entrees(None, None, None, {}) is None


def test_rivieres_niveau_serveur(connecte):
    from app.routes_api_op import niveau_riviere
    assert niveau_riviere(None, 100, 200) == "inconnu" and niveau_riviere(150, None, None) == "inconnu"
    assert [niveau_riviere(v, 100, 200) for v in (50, 100, 250)] == ["vert", "orange", "rouge"]
    for r in connecte.get(f"{API}/rivieres").json():
        assert r["niveau"] in ("vert", "orange", "rouge", "inconnu") and "jour_pic" in r
        assert (r["jour_pic"] is None) == (r["pic_prevu"] is None)


def test_carte_historique_des_inondations(connecte):
    from app.services import historique
    h = connecte.get(f"{API}/carte").json()["historique"]
    assert set(h) == set(historique.par_zone())
    for z in h.values():
        assert z["nombre"] >= len(z["liste"]) and z["derniere"]


def test_abonnes_zone_et_canal_telegram(connecte):
    from app.db import transaction
    from app.securite import chiffrer, empreinte
    with transaction() as cx:
        cx.execute(text("""
            INSERT INTO abonne (zone_id, contact_chiffre, contact_empreinte, canal, consentement_le)
            VALUES ('abobo', :c, :e, 'console', now()) ON CONFLICT DO NOTHING
        """), {"c": chiffrer("abonne-api-test"), "e": empreinte("abonne-api-test")})
        canal = cx.execute(text("SELECT coalesce(telegram_chat, '') <> '' FROM zone WHERE id = 'abobo'")).scalar_one()
    s = next(s for s in connecte.get(f"{API}/abonnes").json() if s["zone_id"] == "abobo" and s["canal"] == "console")
    assert s["zone"] and s["actifs"] >= 1 and s["canal_telegram_zone"] is canal


# --- Annulation d'une décision de vérification (DEC-26) -----------------------------------------

def _relais_peu_fiable(cx, nom: str):
    from app.services import points
    r = points.trouver_ou_creer_relais(cx, nom, telegram_id=nom)
    cx.execute(text("UPDATE relais SET fiabilite = 0.1, nb_confirmees = 0, nb_rejetees = 0 WHERE id = :i"),
               {"i": r.id})
    return points.trouver_ou_creer_relais(cx, nom, telegram_id=nom)


@pytest.fixture
def point_dedie():
    """Un point de contrôle neuf par test : aucune observation d'un autre test (ou d'un audit) ne peut le
    « recouper ». Désactivé ensuite : il sort de statut_point, donc des scores des tests suivants."""
    import uuid
    from app.db import transaction
    from app.services import points
    pid = f"TST-{uuid.uuid4().hex[:8]}"
    with transaction() as cx:
        points.creer_point(cx, "attecoube", 5.3302, -4.0301, "point de test", point_id=pid)
    yield pid
    with transaction() as cx:
        cx.execute(text("UPDATE point_controle SET actif = false WHERE id = :p"), {"p": pid})


def _relais(cx, rid):
    """Compteurs du relais (la fiabilité en est recalculée)."""
    return tuple(cx.execute(text("SELECT nb_confirmees, nb_rejetees FROM relais WHERE id = :i"), {"i": rid}).one())


def test_annulation_observation(connecte, point_dedie):
    from app.db import transaction
    from app.services import points
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-annul-obs")
        avant = _relais(cx, r.id)
        obs = points.enregistrer_observation(cx, point_dedie, r, None, True, True, "bouche")
    assert obs["statut"] == "a_valider"
    url = f"{API}/observations/{obs['id']}/annulation"
    assert connecte.post(url).status_code == 409                       # rien à annuler
    assert connecte.post(f"{API}/observations/{obs['id']}/decision", json={"decision": "rejete"}).status_code == 200

    v = connecte.get(f"{API}/verifications").json()
    d = next(d for d in v["decisions_recentes"] if d["type"] == "observation" and d["id"] == obs["id"])
    assert d["valide_par"] == IDENTIFIANT and d["decide_le"] and d["annulable_jusqu_au"] and d["libelle"]
    assert {x["type"] for x in v["decisions_recentes"]} <= {"observation", "signalement", "releve"}

    assert connecte.post(url, headers={"X-CSRF-Token": "faux"}).status_code == 403   # CSRF exigé
    r2 = connecte.post(url)
    assert r2.status_code == 200, r2.text
    assert r2.json() == {"type": "observation", "id": obs["id"], "statut": "a_valider", "decision_annulee": "rejete"}
    o = next(o for o in connecte.get(f"{API}/verifications").json()["observations"] if o["id"] == obs["id"])
    assert o["lat"] and o["lon"] and "description" in o
    with transaction() as cx:
        assert _relais(cx, r.id) == avant                               # fiabilité remise comme avant
        assert cx.execute(text("SELECT count(*) FROM journal WHERE message = :m"),
                          {"m": f"annulation : observation {obs['id']} (décision « rejete ») par {IDENTIFIANT}"}
                          ).scalar_one() == 1
    assert connecte.post(url).status_code == 409                       # déjà annulée

    # délai dépassé
    connecte.post(f"{API}/observations/{obs['id']}/decision", json={"decision": "rejete"})
    with transaction() as cx:
        cx.execute(text("UPDATE observation SET valide_le = now() - interval '3 minutes' WHERE id = :i"),
                   {"i": obs["id"]})
    r3 = connecte.post(url)
    assert r3.status_code == 409 and "délai" in r3.json()["detail"]
    # décision d'un autre opérateur : 403 ; inconnue : 404
    with transaction() as cx:
        cx.execute(text("UPDATE observation SET valide_le = now(), valide_par = 'autre-op' WHERE id = :i"),
                   {"i": obs["id"]})
    assert connecte.post(url).status_code == 403
    assert connecte.post(f"{API}/observations/999999999/annulation").status_code == 404


def test_annulation_observation_validee_deja_prise_en_compte(connecte, point_dedie):
    from datetime import date
    from app.db import transaction
    from app.services import pluie, points, score
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-annul-obs2")
        obs = points.enregistrer_observation(cx, point_dedie, r, None, True, True, "bouche")
    assert connecte.post(f"{API}/observations/{obs['id']}/decision", json={"decision": "valide"}).status_code == 200
    with transaction() as cx:
        pluie.enregistrer(cx, "attecoube", "simulation", date.today(), 5)   # garantit un score calculé
        assert score.calculer(cx, "attecoube").get("id")               # le score a vu le point « bouché »
        cx.execute(text("DELETE FROM mesure_pluie WHERE zone_id = 'attecoube' AND source = 'simulation'"))
    r2 = connecte.post(f"{API}/observations/{obs['id']}/annulation")
    assert r2.status_code == 409 and "score" in r2.json()["detail"]


def test_annulation_signalement(connecte):
    from app.db import transaction
    from app.services import signalements
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-annul-sig")
        avant = _relais(cx, r.id)
        s = signalements.creer(cx, "autre", 5.41, -4.02, 10, "test annulation", None, r)
    assert s["statut"] == "a_valider"
    assert connecte.post(f"{API}/signalements/{s['id']}/decision", json={"decision": "valide"}).status_code == 200
    v = connecte.get(f"{API}/verifications").json()["decisions_recentes"]
    d = next(d for d in v if d["type"] == "signalement" and d["id"] == s["id"])
    assert d["decide_le"] and d["annulable_jusqu_au"] and d["libelle"] == "Autre"
    r2 = connecte.post(f"{API}/signalements/{s['id']}/annulation")
    assert r2.status_code == 200 and r2.json()["decision_annulee"] == "valide"
    with transaction() as cx:
        assert cx.execute(text("SELECT statut FROM signalement WHERE id = :i"), {"i": s["id"]}).scalar_one() == "a_valider"
        assert _relais(cx, r.id) == avant
    assert any(x["id"] == s["id"] for x in connecte.get(f"{API}/verifications").json()["signalements"])


def test_annulation_releve(connecte):
    from datetime import date
    from app.db import transaction
    from app.services import pluie, pluviometre, score
    jour = date(2001, 1, 1)
    with transaction() as cx:
        cx.execute(text("DELETE FROM releve_pluviometre WHERE zone_id = 'abobo' AND jour = :j"), {"j": jour})
        r = _relais_peu_fiable(cx, "api-annul-rel")
        rel = pluviometre.enregistrer_releve(cx, "abobo", r, 90, jour)
    assert rel["statut"] == "a_valider"
    url = f"{API}/releves/{rel['id']}/annulation"
    connecte.post(f"{API}/releves/{rel['id']}/decision", json={"decision": "valide"})
    mesure = "SELECT pluie_mm FROM mesure_pluie WHERE zone_id = 'abobo' AND jour = :j AND source = 'pluviometre'"
    with transaction() as cx:
        assert cx.execute(text(mesure), {"j": jour}).scalar() == 90
    assert connecte.post(url).status_code == 200
    with transaction() as cx:
        assert cx.execute(text(mesure), {"j": jour}).scalar() is None   # pluie « pluviometre » retirée
    # validé puis pris en compte par un score : refus
    connecte.post(f"{API}/releves/{rel['id']}/decision", json={"decision": "valide"})
    with transaction() as cx:
        pluie.enregistrer(cx, "abobo", "simulation", date.today(), 5)   # garantit un score calculé
        assert score.calculer(cx, "abobo").get("id")
        cx.execute(text("DELETE FROM mesure_pluie WHERE zone_id = 'abobo' AND source = 'simulation'"))
    r2 = connecte.post(url)
    assert r2.status_code == 409 and "score" in r2.json()["detail"]


# --- Revue : décisions déjà prises, concurrence, annulation exacte, secrets, comptes ------------

import random  # noqa: E402
import threading  # noqa: E402
from datetime import date as _date  # noqa: E402


def _signalement_a_verifier(cx, relais):
    """Signalement « à vérifier » placé au hasard : aucun voisin ne peut le recouper automatiquement."""
    from app.services import signalements
    lat, lon = 5.25 + random.random() * 0.2, -4.15 + random.random() * 0.2
    s = signalements.creer(cx, "autre", lat, lon, 10, "test revue", None, relais)
    assert s["statut"] == "a_valider"
    return s["id"]


def _releve_a_verifier(cx, relais, jour):
    from app.services import pluviometre
    cx.execute(text("DELETE FROM releve_pluviometre WHERE zone_id = 'abobo' AND jour = :j"), {"j": jour})
    r = pluviometre.enregistrer_releve(cx, "abobo", relais, 90, jour)
    assert r["statut"] == "a_valider"
    return r["id"]


def test_redecision_d_un_element_traite_409(connecte, point_dedie):
    """I1 : une décision déjà prise n'est pas réécrite (API -> 409, pages Jinja -> 409, jamais 500)."""
    from app.db import transaction
    from app.services import points
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-redecision")
        obs = points.enregistrer_observation(cx, point_dedie, r, None, True, True, "bouche")["id"]
        sid = _signalement_a_verifier(cx, r)
        rel = _releve_a_verifier(cx, r, _date(2001, 2, 1))
        avant = _relais(cx, r.id)
    for url, premiere, seconde in ((f"/observations/{obs}", "valide", "rejete"),
                                   (f"/signalements/{sid}", "rejete", "valide"),
                                   (f"/releves/{rel}", "valide", "rejete")):
        assert connecte.post(f"{API}{url}/decision", json={"decision": premiere}).status_code == 200
        r2 = connecte.post(f"{API}{url}/decision", json={"decision": seconde})
        assert r2.status_code == 409 and "déjà traité" in r2.json()["detail"], url
    with transaction() as cx:
        assert tuple(cx.execute(text("SELECT statut, valide_par FROM observation WHERE id = :i"), {"i": obs}).one()) \
            == ("valide", IDENTIFIANT)
        assert cx.execute(text("SELECT statut FROM signalement WHERE id = :i"), {"i": sid}).scalar_one() == "rejete"
        assert cx.execute(text("SELECT statut FROM releve_pluviometre WHERE id = :i"), {"i": rel}).scalar_one() == "valide"
        c, rj = _relais(cx, r.id)
    assert (c, rj) == (avant[0] + 2, avant[1] + 1)            # chaque décision comptée une seule fois
    # pages Jinja (mêmes services) : 409 explicite, pas de 500
    csrf = connecte.headers["X-CSRF-Token"]
    for url in (f"/operateur/signalements/{obs}", f"/operateur/releves/{rel}", f"/operateur/signalements-libres/{sid}"):
        r3 = connecte.post(url, data={"csrf": csrf, "decision": "rejete"}, follow_redirects=False)
        assert r3.status_code == 409, (url, r3.status_code)


def _deux_decisions_concurrentes(decider_a, decider_b):
    """A décide et garde sa transaction ouverte ; B tente une décision pendant ce temps (il attend le verrou
    de ligne), puis A valide. Renvoie l'exception de B (None si B a réussi)."""
    from app.db import moteur
    decide, fin_b, erreur_b = threading.Event(), threading.Event(), []

    def a():
        with moteur().begin() as cx:
            decider_a(cx)
            decide.set()
            fin_b.wait(0.5)                       # B est bloqué sur la ligne pendant ce temps

    def b():
        decide.wait(5)
        try:
            with moteur().begin() as cx:
                decider_b(cx)
        except Exception as e:  # noqa: BLE001
            erreur_b.append(e)
        fin_b.set()

    ta, tb = threading.Thread(target=a), threading.Thread(target=b)
    ta.start()
    tb.start()
    ta.join(10)
    tb.join(10)
    return erreur_b[0] if erreur_b else None


def test_decisions_concurrentes_comptent_une_seule_fois(point_dedie):
    """I2 : deux opérateurs décident en même temps -> un seul réussit, compteurs de fiabilité +1 une fois."""
    from app.db import transaction
    from app.services import pluviometre, points, signalements
    from app.services.decision import DecisionDejaPrise
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-concurrence")
        obs = points.enregistrer_observation(cx, point_dedie, r, None, True, True, "bouche")["id"]
        sid = _signalement_a_verifier(cx, r)
        rel = _releve_a_verifier(cx, r, _date(2001, 2, 2))
    cas = [
        (lambda cx: points.decider_observation(cx, obs, "valide", "op-a"),
         lambda cx: points.decider_observation(cx, obs, "valide", "op-b")),
        (lambda cx: signalements.decider(cx, sid, "valide", "op-a"),
         lambda cx: signalements.decider(cx, sid, "rejete", "op-b")),
        (lambda cx: pluviometre.decider_releve_operateur(cx, rel, "rejete", "op-a"),
         lambda cx: pluviometre.decider_releve_operateur(cx, rel, "rejete", "op-b")),
    ]
    for a, b in cas:
        assert isinstance(_deux_decisions_concurrentes(a, b), DecisionDejaPrise)
    with transaction() as cx:
        assert _relais(cx, r.id) == (2, 1)       # obs + signalement validés, relevé rejeté : une fois chacun
        for table, i in (("observation", obs), ("signalement", sid), ("releve_pluviometre", rel)):
            assert cx.execute(text(f"SELECT valide_par FROM {table} WHERE id = :i"), {"i": i}).scalar_one() == "op-a"


def test_annulation_restaure_classe_motif_et_compteurs(connecte, point_dedie):
    """QA : annuler une décision avec requalification rend la classe déclarée et le motif d'origine ;
    compteurs de fiabilité identiques à avant la décision (validation puis rejet, chacun annulé)."""
    from app.db import transaction
    from app.services import points
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-annul-exacte")
        obs = points.enregistrer_observation(cx, point_dedie, r, None, True, True, "bouche")
        avant = _relais(cx, r.id)
        origine = cx.execute(text("SELECT classe, motif FROM observation WHERE id = :i"), {"i": obs["id"]}).one()
    assert origine.classe == "bouche" and origine.motif
    base = f"{API}/observations/{obs['id']}"
    for decision, classe in (("valide", "propre"), ("rejete", None)):
        assert connecte.post(f"{base}/decision", json={"decision": decision, "classe": classe}).status_code == 200
        with transaction() as cx:
            assert _relais(cx, r.id) != avant
        assert connecte.post(f"{base}/annulation").status_code == 200
        with transaction() as cx:
            o = cx.execute(text("SELECT statut, classe, motif, valide_par, valide_le, classe_avant_decision "
                                "FROM observation WHERE id = :i"), {"i": obs["id"]}).one()
            assert (o.statut, o.classe, o.motif) == ("a_valider", origine.classe, origine.motif)
            assert o.valide_par is None and o.valide_le is None and o.classe_avant_decision is None
            assert _relais(cx, r.id) == avant


def test_annulation_signalement_resolu_restaure_la_validation(connecte):
    """M5 : « résolu » après « validé » -> l'annulation rend « validé » (auteur, motif, moment) ; le +1 de la
    validation reste, compté une seule fois. L'état d'avant la validation n'étant plus conservé : 409 ensuite."""
    from app.db import transaction
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-annul-resolu")
        sid = _signalement_a_verifier(cx, r)
        avant = _relais(cx, r.id)
    url = f"{API}/signalements/{sid}"
    assert connecte.post(f"{url}/decision", json={"decision": "valide"}).status_code == 200
    with transaction() as cx:
        validation = tuple(cx.execute(text("SELECT valide_par, motif, decide_le FROM signalement WHERE id = :i"),
                                      {"i": sid}).one())
    assert connecte.post(f"{url}/decision", json={"decision": "resolu"}).status_code == 200
    with transaction() as cx:
        assert _relais(cx, r.id) == (avant[0] + 1, avant[1])      # « résolu » ne recompte pas
    r2 = connecte.post(f"{url}/annulation")
    assert r2.status_code == 200, r2.text
    assert r2.json() == {"type": "signalement", "id": sid, "statut": "valide", "decision_annulee": "resolu"}
    with transaction() as cx:
        s = cx.execute(text("SELECT statut, valide_par, motif, decide_le FROM signalement WHERE id = :i"),
                       {"i": sid}).one()
        assert s.statut == "valide" and tuple(s)[1:] == validation
        assert _relais(cx, r.id) == (avant[0] + 1, avant[1])
    assert connecte.post(f"{url}/annulation").status_code == 409
    # « résolu » directement depuis « à vérifier » : retour à « à vérifier », compteurs inchangés
    with transaction() as cx:
        sid2 = _signalement_a_verifier(cx, r)
        avant2 = _relais(cx, r.id)
    assert connecte.post(f"{API}/signalements/{sid2}/decision", json={"decision": "resolu"}).status_code == 200
    assert connecte.post(f"{API}/signalements/{sid2}/annulation").json()["statut"] == "a_valider"
    with transaction() as cx:
        assert _relais(cx, r.id) == avant2


@pytest.mark.parametrize("genre", ["signalement", "releve"])
def test_annulation_autre_operateur_403_et_delai_409(connecte, genre):
    from app.db import transaction
    with transaction() as cx:
        r = _relais_peu_fiable(cx, f"api-annul-droits-{genre}")
        if genre == "signalement":
            i, table, chemin = _signalement_a_verifier(cx, r), "signalement", "signalements"
        else:
            i, table, chemin = _releve_a_verifier(cx, r, _date(2001, 2, 3)), "releve_pluviometre", "releves"
    assert connecte.post(f"{API}/{chemin}/{i}/decision", json={"decision": "rejete"}).status_code == 200
    with transaction() as cx:
        cx.execute(text(f"UPDATE {table} SET decide_le = now() - interval '3 minutes' WHERE id = :i"), {"i": i})
    r1 = connecte.post(f"{API}/{chemin}/{i}/annulation")
    assert r1.status_code == 409 and "délai" in r1.json()["detail"]
    with transaction() as cx:
        cx.execute(text(f"UPDATE {table} SET decide_le = now(), valide_par = 'autre-op' WHERE id = :i"), {"i": i})
    assert connecte.post(f"{API}/{chemin}/{i}/annulation").status_code == 403
    with transaction() as cx:
        assert cx.execute(text(f"SELECT statut FROM {table} WHERE id = :i"), {"i": i}).scalar_one() == "rejete"


def test_verrou_de_zone_serialise_score_et_annulation():
    """I3 : tant qu'une transaction tient le verrou de la zone, ni le calcul de score (traiter_zone) ni
    l'annulation d'un relevé de cette zone ne passent ; ils reprennent dès sa libération."""
    from app.cycle import traiter_zone
    from app.db import moteur, transaction
    from app.services import annulation, pluviometre
    from app.services.decision import verrouiller_zone
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-verrou")
        rel = _releve_a_verifier(cx, r, _date(2001, 2, 4))
        pluviometre.decider_releve_operateur(cx, rel, "rejete", "op-verrou")
    finis = []

    def annuler():
        with transaction() as cx:
            finis.append(annulation.annuler_releve(cx, rel, "op-verrou"))

    def calculer():
        finis.append(traiter_zone("abobo"))

    with moteur().begin() as cx:
        verrouiller_zone(cx, "abobo")
        fils = [threading.Thread(target=annuler), threading.Thread(target=calculer)]
        for f in fils:
            f.start()
        for f in fils:
            f.join(0.7)
        assert finis == [] and all(f.is_alive() for f in fils)    # bloqués par le verrou de zone
    for f in fils:
        f.join(10)
    assert len(finis) == 2 and "rejete" in finis


def test_double_validation_concurrente_d_une_rouge_une_seule_diffusion(monkeypatch):
    """DEC-10 / M4 : deux opérateurs valident la même rouge au même instant -> une seule diffusion."""
    from app.services import alertes
    aid = _rouge_en_attente("abobo")
    appels, depart, erreurs = [], threading.Barrier(2), []
    vrai = alertes.diffuser
    monkeypatch.setattr(alertes, "diffuser", lambda cx, i: appels.append(i) or vrai(cx, i))

    def valider(op):
        depart.wait(5)
        try:
            alertes.valider_et_diffuser(aid, op)
        except ValueError as e:
            erreurs.append(e)

    fils = [threading.Thread(target=valider, args=(op,)) for op in ("op-1", "op-2")]
    for f in fils:
        f.start()
    for f in fils:
        f.join(15)
    assert appels == [aid] and len(erreurs) == 1 and "déjà traitée" in str(erreurs[0])


def test_echec_apres_validation_ne_permet_pas_de_renvoi(monkeypatch):
    """M4 : le statut « envoyee » est durable AVANT la diffusion ; si elle échoue, pas de renvoi possible
    et l'incident est journalisé sans secret."""
    from app.db import transaction
    from app.services import alertes
    monkeypatch.setenv("TELEGRAM_TOKEN", "987654321:AAH-jeton-tres-secret_42")
    aid = _rouge_en_attente("abobo")

    def panne(cx, i):
        raise RuntimeError("coupure après envoi : https://api.telegram.org/bot987654321:AAH-jeton-tres-secret_42/x")
    monkeypatch.setattr(alertes, "diffuser", panne)
    with pytest.raises(RuntimeError):
        alertes.valider_et_diffuser(aid, "op-m4")
    with transaction() as cx:
        assert cx.execute(text("SELECT statut FROM alerte WHERE id = :i"), {"i": aid}).scalar_one() == "envoyee"
        ligne = cx.execute(text("SELECT message FROM journal WHERE type = 'erreur' AND message LIKE :m "
                                "ORDER BY id DESC LIMIT 1"), {"m": f"alerte {aid} validée%"}).scalar_one()
    assert "diffusion interrompue" in ligne and "jeton-tres-secret" not in ligne and "bot***" in ligne
    with pytest.raises(ValueError):
        alertes.valider_et_diffuser(aid, "op-m4")          # aucun renvoi


def test_aucun_secret_dans_envoi_detail_ni_journal(monkeypatch):
    """I4 : l'exception d'un canal (URL avec bot<jeton>, identifiants de passerelle) est nettoyée."""
    import logging
    import sys
    from app.db import transaction
    from app.securite import FiltreSecrets
    from app.services import alertes
    jeton = "123456789:AAFsecretTelegramTokenValue-xyz"
    monkeypatch.setenv("TELEGRAM_TOKEN", jeton)
    monkeypatch.setenv("SMS_PASSERELLE_MOT_DE_PASSE", "mdp-passerelle-secret")

    class CanalEnPanne:
        def envoyer(self, dest, texte):
            raise ConnectionError(f"HTTPSConnectionPool(host='api.telegram.org', port=443): Max retries exceeded "
                                  f"with url: /bot{jeton}/sendMessage ; http://sms:mdp-passerelle-secret@10.0.0.2/m")

    class Console:
        def envoyer(self, dest, texte):
            return True

    class Reglages:
        telegram_token = jeton
    monkeypatch.setattr(alertes, "canal", lambda nom: Console() if nom == "console" else CanalEnPanne())
    with transaction() as cx:
        ancien = cx.execute(text("SELECT telegram_chat FROM zone WHERE id = 'anyama'")).scalar()
        cx.execute(text("UPDATE zone SET telegram_chat = '@canal_test' WHERE id = 'anyama'"))
        cx.execute(text("INSERT INTO operateur (identifiant, nom, mot_de_passe_hash, telegram_chat) "
                        "VALUES ('op-notif', 'Notif', 'x', '42') ON CONFLICT (identifiant) DO NOTHING"))
        try:
            aid = alertes._creer(cx, "anyama", None, "orange", "envoyee")
            assert alertes.diffuser(cx, aid)["echec"] >= 1
            monkeypatch.setattr(alertes, "reglages", lambda: Reglages)
            alertes.notifier_operateurs(cx, "test")
            details = cx.execute(text("SELECT detail FROM envoi WHERE alerte_id = :a AND statut = 'echec'"),
                                 {"a": aid}).scalars().all()
            journal = cx.execute(text("SELECT message FROM journal WHERE le > now() - interval '1 minute'")
                                 ).scalars().all()
        finally:
            cx.execute(text("UPDATE zone SET telegram_chat = :t WHERE id = 'anyama'"), {"t": ancien})
            cx.execute(text("DELETE FROM operateur WHERE identifiant = 'op-notif'"))
    assert details and all(d.startswith("ConnectionError") and "bot***" in d for d in details)
    assert any("notification op-notif" in j for j in journal)
    for texte in details + journal:
        assert "secretTelegramTokenValue" not in texte and "mdp-passerelle-secret" not in texte
    # journalisation Python : message et trace d'exception masqués
    try:
        raise ConnectionError(f"/bot{jeton}/sendMessage")
    except ConnectionError:
        rec = logging.LogRecord("t", logging.ERROR, __file__, 1, "échec %s", (f"bot{jeton}",), sys.exc_info())
    FiltreSecrets().filter(rec)
    assert "secretTelegramTokenValue" not in rec.getMessage() + rec.exc_text


def test_compte_desactive_perd_l_acces_immediatement(client):
    """M1 : la session ne suffit pas, le compte est relu (actif, rôle) à chaque requête (API et Jinja)."""
    from app.db import transaction
    from app.securite import hacher_mot_de_passe
    with transaction() as cx:
        cx.execute(text("""
            INSERT INTO operateur (identifiant, nom, mot_de_passe_hash, role) VALUES ('api-m1', 'M1', :h, 'operateur')
            ON CONFLICT (identifiant) DO UPDATE SET actif = true, role = 'operateur', mot_de_passe_hash = :h
        """), {"h": hacher_mot_de_passe("mot-de-passe-m1-42")})
    r = client.post(f"{API}/session", json={"identifiant": "api-m1", "mot_de_passe": "mot-de-passe-m1-42"},
                    headers={"X-CSRF-Token": _csrf(client)})
    assert r.status_code == 200
    assert client.get(f"{API}/tableau-de-bord").status_code == 200
    with transaction() as cx:
        cx.execute(text("UPDATE operateur SET role = 'admin' WHERE identifiant = 'api-m1'"))
    assert client.get(f"{API}/session").json()["operateur"]["role"] == "admin"    # rôle relu
    with transaction() as cx:
        cx.execute(text("UPDATE operateur SET actif = false WHERE identifiant = 'api-m1'"))
    assert client.get(f"{API}/tableau-de-bord").status_code == 401
    assert client.get(f"{API}/session").json()["connecte"] is False
    r = client.get("/operateur", headers={"accept": "text/html"}, follow_redirects=False)
    assert r.status_code == 303 and r.headers["location"].startswith("/connexion")


def test_connexion_identifiant_inconnu_calcule_un_hachage(client, monkeypatch):
    """M2 : identifiant inconnu -> un scrypt est quand même calculé (pas d'énumération par le temps)."""
    from app import securite
    securite.verifier_ou_simuler("x", None)                 # hachage factice déjà prêt
    appels = []
    vrai = securite.hashlib.scrypt
    monkeypatch.setattr(securite.hashlib, "scrypt", lambda *a, **k: appels.append(1) or vrai(*a, **k))
    r = client.post(f"{API}/session", json={"identifiant": "personne-de-ce-nom", "mot_de_passe": "x"},
                    headers={"X-CSRF-Token": _csrf(client)})
    assert r.status_code == 401 and len(appels) == 1
