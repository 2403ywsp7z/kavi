from __future__ import annotations

import logging
import re
from typing import Iterable


class SecretRedactingFilter(logging.Filter):
    """Mask known secrets and bearer/apikey tokens before log emission."""

    _TOKEN_PATTERN = re.compile(
        r"(Bearer\s+[A-Za-z0-9\-_\.]+|apikey\s*[:=]\s*[A-Za-z0-9\-_\.]+|eyJ[A-Za-z0-9\-_\.]+)",
        re.IGNORECASE,
    )

    def __init__(self, secrets: Iterable[str] | None = None) -> None:
        super().__init__()
        self._secrets = [s for s in (secrets or []) if s]

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        for secret in self._secrets:
            if secret in msg:
                msg = msg.replace(secret, "[REDACTED]")
        msg = self._TOKEN_PATTERN.sub("[REDACTED_TOKEN]", msg)
        record.msg = msg
        record.args = ()
        return True


def configure_logging(level: str = "INFO", secrets: Iterable[str] | None = None) -> logging.Logger:
    """Configure structured backend logging with secret redaction."""
    resolved_level = getattr(logging, level.upper(), logging.INFO)
    root_logger = logging.getLogger()
    root_logger.setLevel(resolved_level)

    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S%z",
    )
    redactor = SecretRedactingFilter(secrets=secrets)

    if not root_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(formatter)
        handler.addFilter(redactor)
        root_logger.addHandler(handler)
    else:
        for handler in root_logger.handlers:
            handler.setFormatter(formatter)
            handler.addFilter(redactor)

    return logging.getLogger("kavi.backend")
