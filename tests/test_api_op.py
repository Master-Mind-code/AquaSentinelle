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
def observations_api_propres():
    """Les observations « bouché » laissées par ces tests ne doivent pas recouper celles des tests suivants."""
    from app.db import transaction

    def nettoyer():
        with transaction() as cx:
            cx.execute(text("""
                UPDATE observation SET statut = 'rejete' WHERE point_id = 'ATT-002' AND statut <> 'rejete'
                  AND relais_id IN (SELECT id FROM relais WHERE pseudo LIKE 'api-annul-%' OR pseudo = 'api-verif')
            """))
    nettoyer()
    yield
    nettoyer()


def _relais(cx, rid):
    """Compteurs du relais (la fiabilité en est recalculée)."""
    return tuple(cx.execute(text("SELECT nb_confirmees, nb_rejetees FROM relais WHERE id = :i"), {"i": rid}).one())


def test_annulation_observation(connecte, observations_api_propres):
    from app.db import transaction
    from app.services import points
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-annul-obs")
        avant = _relais(cx, r.id)
        obs = points.enregistrer_observation(cx, "ATT-002", r, None, True, True, "bouche")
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


def test_annulation_observation_validee_deja_prise_en_compte(connecte, observations_api_propres):
    from app.db import transaction
    from app.services import points, score
    with transaction() as cx:
        r = _relais_peu_fiable(cx, "api-annul-obs2")
        obs = points.enregistrer_observation(cx, "ATT-002", r, None, True, True, "bouche")
    connecte.post(f"{API}/observations/{obs['id']}/decision", json={"decision": "valide"})
    with transaction() as cx:
        zone = cx.execute(text("SELECT zone_id FROM point_controle WHERE id = 'ATT-002'")).scalar_one()
        score.calculer(cx, zone)                                       # le score a vu le point « bouché »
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
