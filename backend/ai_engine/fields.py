import base64
import hashlib
import logging
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.db import models

logger = logging.getLogger(__name__)

ENCRYPTION_PREFIX = "enc::"


def _build_fernet() -> Fernet:
    """
    Construct a Fernet cipher from settings.FIELD_ENCRYPTION_KEY.
    Accepts either a native 44-byte URL-safe base64 Fernet key or any arbitrary
    passphrase (deterministically SHA-256 derived into a 32-byte Fernet key).
    Falls back to settings.SECRET_KEY if FIELD_ENCRYPTION_KEY is not configured.
    """
    raw_key = getattr(settings, "FIELD_ENCRYPTION_KEY", "") or ""
    raw_key = raw_key.strip()
    if not raw_key:
        raw_key = settings.SECRET_KEY

    key_bytes = raw_key.encode("utf-8")
    try:
        return Fernet(key_bytes)
    except Exception:
        derived = base64.urlsafe_b64encode(hashlib.sha256(key_bytes).digest())
        return Fernet(derived)


def encrypt_value(value: Optional[str]) -> Optional[str]:
    if value is None or value == "":
        return value
    if isinstance(value, str) and value.startswith(ENCRYPTION_PREFIX):
        return value
    token = _build_fernet().encrypt(str(value).encode("utf-8")).decode("utf-8")
    return f"{ENCRYPTION_PREFIX}{token}"


def decrypt_value(value: Optional[str]) -> Optional[str]:
    if value is None or value == "":
        return value
    if not isinstance(value, str) or not value.startswith(ENCRYPTION_PREFIX):
        return value
    token = value[len(ENCRYPTION_PREFIX):].encode("utf-8")
    try:
        return _build_fernet().decrypt(token).decode("utf-8")
    except InvalidToken:
        logger.error("Failed to decrypt encrypted field value; verify FIELD_ENCRYPTION_KEY.")
        raise ValueError("Unable to decrypt stored API key with current FIELD_ENCRYPTION_KEY.")


def mask_api_key(plaintext: Optional[str]) -> str:
    """Return a non-sensitive masked display hint, e.g., AIzaSy...9xQp."""
    if not plaintext:
        return ""
    cleaned = plaintext.strip()
    if len(cleaned) <= 4:
        return f"...{cleaned}"
    if len(cleaned) <= 10:
        return f"...{cleaned[-4:]}"
    return f"{cleaned[:6]}...{cleaned[-4:]}"


class EncryptedCharField(models.TextField):
    """
    Django 6-compatible field-level Fernet (AES-128-CBC + HMAC-SHA256) encrypted text field.
    Stores ciphertext prefixed with 'enc::' in Postgres and decrypts transparently on read.
    """

    description = "Fernet-encrypted secret string"

    def get_prep_value(self, value):
        value = super().get_prep_value(value)
        if value is None or value == "":
            return value
        return encrypt_value(value)

    def from_db_value(self, value, expression, connection):
        if value is None or value == "":
            return value
        try:
            return decrypt_value(value)
        except ValueError:
            return ""

    def to_python(self, value):
        if value is None or value == "":
            return value
        if isinstance(value, str) and value.startswith(ENCRYPTION_PREFIX):
            try:
                return decrypt_value(value)
            except ValueError:
                return ""
        return str(value)
