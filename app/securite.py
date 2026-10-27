"""Chiffrement des contacts, empreintes, mots de passe.

- Contacts (numéros, identifiants Telegram) : chiffrés (Fernet, AES-128 + HMAC), jamais en clair en base.
- Empreinte : HMAC-SHA256 du contact normalisé, pour retrouver un abonné sans déchiffrer.
- Mots de passe : scrypt salé.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import logging
import os
import re
import secrets

from cryptography.fernet import Fernet

from app.settings import reglages


def _fernet() -> Fernet:
    cle = hashlib.sha256(("fernet:" + reglages().secret_key).encode()).digest()
    return Fernet(base64.urlsafe_b64encode(cle))


def normaliser_contact(contact: str, telephone: bool = True) -> str:
    """Numéros : chiffres seulement, préfixe 225 ajouté aux numéros ivoiriens à 10 chiffres.

    telephone=False pour un identifiant Telegram : il ne doit surtout pas recevoir de préfixe.
    """
    c = contact.strip()
    if telephone and c.lstrip("+").replace(" ", "").replace("-", "").isdigit():
        c = "".join(ch for ch in c if ch.isdigit())
        if len(c) == 10:
            c = "225" + c
        return "+" + c
    return c


def chiffrer(contact: str, telephone: bool = True) -> bytes:
    return _fernet().encrypt(normaliser_contact(contact, telephone).encode())


def dechiffrer(donnee: bytes) -> str:
    return _fernet().decrypt(bytes(donnee)).decode()


def empreinte(contact: str, telephone: bool = True) -> str:
    cle = hashlib.sha256(("hmac:" + reglages().secret_key).encode()).digest()
    return hmac.new(cle, normaliser_contact(contact, telephone).encode(), hashlib.sha256).hexdigest()


def hacher_mot_de_passe(mdp: str) -> str:
    sel = secrets.token_bytes(16)
    h = hashlib.scrypt(mdp.encode(), salt=sel, n=2**14, r=8, p=1)
    return f"scrypt${sel.hex()}${h.hex()}"


def verifier_mot_de_passe(mdp: str, stocke: str) -> bool:
    try:
        _, sel, h = stocke.split("$")
    except ValueError:
        return False
    calc = hashlib.scrypt(mdp.encode(), salt=bytes.fromhex(sel), n=2**14, r=8, p=1)
    return hmac.compare_digest(calc.hex(), h)


# --- Hachage factice (M2) ------------------------------------------------------------------------

_HACHAGE_FACTICE: str | None = None


def verifier_ou_simuler(mdp: str, stocke: str | None) -> bool:
    """Vérifie le mot de passe ; si le compte n'existe pas (stocke None), calcule quand même un scrypt sur un
    hachage factice : le temps de réponse ne révèle pas si l'identifiant existe."""
    global _HACHAGE_FACTICE
    if stocke is None:
        if _HACHAGE_FACTICE is None:
            _HACHAGE_FACTICE = hacher_mot_de_passe(secrets.token_urlsafe(16))
        verifier_mot_de_passe(mdp, _HACHAGE_FACTICE)
        return False
    return verifier_mot_de_passe(mdp, stocke)


# --- Masquage des secrets dans les messages d'erreur (I4) ----------------------------------------

# Variables d'environnement dont la valeur ne doit jamais apparaître dans un journal ou en base
VARIABLES_SECRETES = ("TELEGRAM_TOKEN", "AT_API_KEY", "SMS_PASSERELLE_MOT_DE_PASSE", "SMS_PASSERELLE_IDENTIFIANT",
                      "EARTHDATA_TOKEN", "APP_SECRET_KEY", "OLLAMA_API_KEY")
_MOTIFS = (
    (re.compile(r"bot\d+:[A-Za-z0-9_-]+"), "bot***"),                 # jeton Telegram dans une URL d'API
    (re.compile(r"(?<=://)[^/\s:@]+:[^/\s@]+@"), "***:***@"),        # identifiants dans une URL (passerelle SMS)
    (re.compile(r"(?i)(apikey|api_key|authorization|password|mot_de_passe|token)(['\"]?\s*[:=]\s*['\"]?)"
                r"[^\s'\",}&]+"), r"\1\2***"),
)


def masquer_secrets(texte: str) -> str:
    """Retire d'un message (exception d'un fournisseur, URL…) le jeton Telegram, les clés et identifiants des
    passerelles SMS et tout secret configuré, avant stockage (journal, envoi.detail) ou journalisation."""
    if not texte:
        return texte
    for variable in VARIABLES_SECRETES:
        valeur = os.environ.get(variable, "")
        if len(valeur) >= 6:
            texte = texte.replace(valeur, "***")
    for motif, remplacement in _MOTIFS:
        texte = motif.sub(remplacement, texte)
    return texte


def resume_erreur(e: BaseException, longueur: int = 300) -> str:
    """Type d'exception + message nettoyé (pour envoi.detail et le journal)."""
    return masquer_secrets(f"{type(e).__name__}: {e}")[:longueur]


class FiltreSecrets(logging.Filter):
    """Filtre de journalisation Python : masque les secrets dans le message ET la trace d'exception."""

    def filter(self, record: logging.LogRecord) -> bool:
        # On masque le gabarit et chaque argument séparément sans aplatir le message : certains formateurs
        # (journal d'accès d'uvicorn) relisent record.args comme un tuple et plantent s'il vaut None.
        if isinstance(record.msg, str):
            record.msg = masquer_secrets(record.msg)
        def nettoyer(a):
            # Une exception passée en argument (log.error("échec %s", e)) porte souvent l'URL complète.
            return masquer_secrets(str(a)) if isinstance(a, (str, BaseException)) else a

        if isinstance(record.args, tuple):
            record.args = tuple(nettoyer(a) for a in record.args)
        elif isinstance(record.args, dict):
            record.args = {k: nettoyer(v) for k, v in record.args.items()}
        if record.exc_info and not record.exc_text:
            record.exc_text = logging.Formatter().formatException(record.exc_info)
        if record.exc_text:
            record.exc_text = masquer_secrets(record.exc_text)
        return True


def installer_filtre_secrets() -> None:
    """Pose FiltreSecrets sur les gestionnaires du journal racine et d'uvicorn (idempotent)."""
    for nom in ("", "uvicorn", "uvicorn.error", "uvicorn.access"):
        for h in logging.getLogger(nom).handlers:
            if not any(isinstance(f, FiltreSecrets) for f in h.filters):
                h.addFilter(FiltreSecrets())
