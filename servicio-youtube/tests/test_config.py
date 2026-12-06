import pytest

from servicio_youtube.config import desde_entorno
from servicio_youtube.errores import ErrorConfig

_CLAVES = (
    "PORT",
    "HOST",
    "TEMP_DIR",
    "CORS_ORIGINS",
    "MAX_DURATION_SECONDS",
    "MAX_HEIGHT",
    "MAX_FILE_BYTES",
    "MAX_CONCURRENT_JOBS",
    "MAX_QUEUED_JOBS",
    "JOB_TTL_SECONDS",
    "SERVE_GRACE_SECONDS",
    "YTDLP_TIMEOUT_SECONDS",
    "RATE_LIMIT_REQUESTS",
    "RATE_LIMIT_WINDOW_SECONDS",
    "API_TOKEN",
    "ENABLED",
    "DAILY_QUOTA_BYTES",
)


def _limpiar(monkeypatch: pytest.MonkeyPatch) -> None:
    for clave in _CLAVES:
        monkeypatch.delenv(clave, raising=False)


def test_predeterminados(monkeypatch: pytest.MonkeyPatch) -> None:
    _limpiar(monkeypatch)
    cfg = desde_entorno()
    assert cfg.enabled is True
    assert cfg.port == 7860
    assert cfg.cors_origins == ("https://mrturizo.github.io",)
    assert "localhost" not in cfg.cors_origins[0]
    assert cfg.max_concurrent_jobs == 1
    assert cfg.max_duration_seconds == 120
    assert cfg.max_height == 720
    assert cfg.daily_quota_bytes == 160 * 1024 * 1024
    assert cfg.api_token == ""


def test_concurrencia_duracion_y_apagado(monkeypatch: pytest.MonkeyPatch) -> None:
    _limpiar(monkeypatch)
    monkeypatch.setenv("MAX_CONCURRENT_JOBS", "3")
    with pytest.raises(ErrorConfig, match="MAX_CONCURRENT_JOBS"):
        desde_entorno()
    monkeypatch.setenv("MAX_CONCURRENT_JOBS", "2")
    monkeypatch.setenv("MAX_DURATION_SECONDS", "121")
    with pytest.raises(ErrorConfig, match="MAX_DURATION_SECONDS"):
        desde_entorno()
    monkeypatch.setenv("MAX_DURATION_SECONDS", "60")
    monkeypatch.setenv("MAX_HEIGHT", "1080")
    with pytest.raises(ErrorConfig, match="MAX_HEIGHT"):
        desde_entorno()
    monkeypatch.setenv("MAX_HEIGHT", "720")
    monkeypatch.setenv("ENABLED", "0")
    assert desde_entorno().enabled is False
    monkeypatch.setenv("DAILY_QUOTA_BYTES", str(5 * 1024 * 1024 * 1024 + 1))
    with pytest.raises(ErrorConfig, match="DAILY_QUOTA_BYTES"):
        desde_entorno()
