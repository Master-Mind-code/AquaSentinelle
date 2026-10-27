"""Filtre de journalisation : masque les secrets sans casser les formateurs qui relisent record.args."""
import io
import logging

from uvicorn.logging import AccessFormatter

from app.securite import FiltreSecrets


def _journal(nom: str, formateur: logging.Formatter) -> tuple[logging.Logger, io.StringIO]:
    tampon = io.StringIO()
    gestionnaire = logging.StreamHandler(tampon)
    gestionnaire.addFilter(FiltreSecrets())
    gestionnaire.setFormatter(formateur)
    journal = logging.getLogger(nom)
    journal.handlers = [gestionnaire]
    journal.setLevel(logging.INFO)
    journal.propagate = False
    return journal, tampon


def test_journal_d_acces_uvicorn_reste_lisible():
    journal, tampon = _journal("test-acces", AccessFormatter('%(client_addr)s - "%(request_line)s" %(status_code)s',
                                                             use_colors=False))
    journal.info('%s - "%s %s HTTP/%s" %d', "127.0.0.1:1", "GET", "/x?token=abc", "1.1", 200)
    assert tampon.getvalue() == '127.0.0.1:1 - "GET /x?token=*** HTTP/1.1" 200 OK\n'


def test_jeton_telegram_masque_dans_une_exception_en_argument():
    journal, tampon = _journal("test-erreur", logging.Formatter("%(message)s"))
    journal.error("échec %s", ConnectionError("Max retries with url: /bot123456:ABCdefSECRET/sendMessage"))
    assert "ABCdefSECRET" not in tampon.getvalue()
    assert "/bot***/sendMessage" in tampon.getvalue()
