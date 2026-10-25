"""API JSON de la console opérateur (/api/v1/op). Base PostGIS requise : ignorés si elle est injoignable.

Compte de test « api-test » créé dans la base de test ; les pages Jinja opérateur sont aussi vérifiées
(la démonstration ne doit jamais casser).
"""
import pytest
from sqlalchemy import text

from tests.test_integration import _base_disponible

pytestmark = pytest.mark.skipif(not _base_disponible(), reason="base PostGIS injoignable")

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


def test_verification_photos_et_ia(connecte):
    from app.db import transaction
    from app.services import points
    with transaction() as cx:
        r = points.trouver_ou_creer_relais(cx, "api-verif", telegram_id="api-verif-test")
        cx.execute(text("UPDATE relais SET fiabilite = 0.1 WHERE id = :i"), {"i": r.id})
        r = points.trouver_ou_creer_relais(cx, "api-verif", telegram_id="api-verif-test")
        obs = points.enregistrer_observation(cx, "ATT-002", r, None, True, True, "bouche")
    assert obs["statut"] == "a_valider"
    d = connecte.get(f"{API}/verifications").json()
    o = next(o for o in d["observations"] if o["id"] == obs["id"])
    assert o["point_id"] == "ATT-002" and o["avis_relais"] == "bouche" and "classe" in o["ia"]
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
