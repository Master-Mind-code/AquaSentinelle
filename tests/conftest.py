"""Les tests utilisent une base SÉPARÉE (aquasentinelle_test) et un dossier de photos temporaire :
ils ne touchent jamais à la base de démonstration ni aux photos de l'application.

Attention : app.settings fige ses réglages à l'import. Rien de app/ ne doit être importé avant
d'avoir modifié l'environnement ci-dessous.
"""
import os
import tempfile
from pathlib import Path

_env = Path(__file__).resolve().parent.parent / ".env"
if _env.exists():
    for ligne in _env.read_text(encoding="utf-8-sig").splitlines():
        if "=" in ligne and not ligne.lstrip().startswith("#"):
            cle, val = ligne.split("=", 1)
            os.environ.setdefault(cle.strip(), val.strip())

_url = os.environ.get("DATABASE_URL", "postgresql+psycopg://aqua:aqua@localhost:5434/aquasentinelle")
_base = _url.rpartition("/")[0]
os.environ["DATABASE_URL"] = f"{_base}/aquasentinelle_test"
os.environ["DOSSIER_PHOTOS"] = tempfile.mkdtemp(prefix="aqua_photos_test_")
os.environ["PLANIFICATEUR_ACTIF"] = "false"
# Sans .env (poste neuf, CI), app.settings refuserait de démarrer et TOUS les tests à base seraient sautés comme
# si la base était injoignable : valeurs de test par défaut (la base de test est séparée et remise à zéro).
os.environ.setdefault("APP_SECRET_KEY", "cle-de-test-uniquement-" + "0123456789" * 4)
os.environ.setdefault("ADMIN_MOT_DE_PASSE", "admin-de-test-42")


def _creer_base_de_test() -> None:
    try:
        import psycopg
        conninfo = _base.replace("postgresql+psycopg://", "postgresql://") + "/postgres"
        with psycopg.connect(conninfo, autocommit=True, connect_timeout=5) as c:
            if not c.execute("SELECT 1 FROM pg_database WHERE datname = 'aquasentinelle_test'").fetchone():
                c.execute("CREATE DATABASE aquasentinelle_test")
    except Exception:
        pass  # base injoignable : les tests d'intégration seront ignorés


_creer_base_de_test()


def base_injoignable() -> str | None:
    """None si la base de test répond ; sinon la raison (affichée dans le motif de « skip »)."""
    try:
        from sqlalchemy import text
        from app.db import transaction
        with transaction() as cx:
            cx.execute(text("SELECT 1"))
        return None
    except Exception as e:  # noqa: BLE001 - toute erreur de connexion ou de configuration
        return f"{type(e).__name__}: {e}"[:300]


import pytest  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def base_de_test_remise_a_zero():
    """Une base de test vierge à chaque lancement : les tests ne dépendent ni des lancements précédents
    ni de données ajoutées à la main (opérateur « qa », alertes, observations d'un audit…)."""
    if base_injoignable():
        yield
        return
    from sqlalchemy import text
    from app.db import transaction
    from app.initialisation import initialiser
    with transaction() as cx:
        nom = cx.execute(text("SELECT current_database()")).scalar_one()
        assert nom == "aquasentinelle_test", f"remise à zéro refusée hors de la base de test ({nom})"
        tables = cx.execute(text("SELECT tablename FROM pg_tables WHERE schemaname = 'public' "
                                 "AND tablename <> 'spatial_ref_sys'")).scalars().all()
        if tables:
            cx.execute(text("TRUNCATE " + ", ".join(f'"{t}"' for t in tables) + " RESTART IDENTITY CASCADE"))
    initialiser(demo=True)
    yield
