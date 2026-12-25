import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit

from servicio_youtube import __version__
from servicio_youtube.errores import ErrorConfig

_ORIGEN_POR_DEFECTO = "https://mrturizo.github.io"
_TECHO_DURACION = 120
_TECHO_ALTURA = 720
_TECHO_BYTES = 200 * 1024 * 1024
_BYTES_POR_DEFECTO = 120 * 1024 * 1024
_CUOTA_DEFECTO = 160 * 1024 * 1024
_CUOTA_TECHO = 5 * 1024 * 1024 * 1024


def _texto(nombre: str) -> str:
    return os.environ.get(nombre, "").strip()


def _habilitado() -> bool:
    crudo = _texto("ENABLED") or "1"
    if crudo in ("1", "true", "yes", "on"):
        return True
    if crudo in ("0", "false", "no", "off"):
        return False
    raise ErrorConfig("ENABLED tiene que ser 0 o 1")


def _entero(nombre: str, defecto: int, minimo: int, maximo: int) -> int:
    crudo = _texto(nombre)
    if not crudo:
        return defecto
    try:
        valor = int(crudo)
    except ValueError as exc:
        raise ErrorConfig(f"{nombre} tiene que ser un entero") from exc
    if not minimo <= valor <= maximo:
        raise ErrorConfig(f"{nombre} tiene que estar entre {minimo} y {maximo}")
    return valor


def _origen(valor: str) -> str:
    partes = urlsplit(valor.strip())
    if (
        partes.scheme not in ("http", "https")
        or not partes.hostname
        or partes.username
        or partes.password
        or partes.query
        or partes.fragment
        or partes.path not in ("", "/")
    ):
        raise ErrorConfig(f"origen CORS inválido: {valor}")
    return f"{partes.scheme}://{partes.netloc}"


def origenes_cors(crudo: str) -> tuple[str, ...]:
    if not crudo.strip():
        return (_ORIGEN_POR_DEFECTO,)
    vistos: list[str] = []
    for trozo in crudo.split(","):
        if not trozo.strip():
            continue
        origen = _origen(trozo)
        if origen not in vistos:
            vistos.append(origen)
    if not vistos:
        raise ErrorConfig("CORS_ORIGINS no puede quedar vacío")
    return tuple(vistos)


@dataclass(frozen=True)
class Config:
    version: str = __version__
    host: str = "0.0.0.0"
    port: int = 7860
    temp_dir: Path = Path("/tmp")
    cors_origins: tuple[str, ...] = (_ORIGEN_POR_DEFECTO,)
    max_duration_seconds: int = _TECHO_DURACION
    max_height: int = _TECHO_ALTURA
    max_file_bytes: int = _BYTES_POR_DEFECTO
    max_concurrent_jobs: int = 1
    max_queued_jobs: int = 2
    job_ttl_seconds: int = 600
    serve_grace_seconds: int = 30
    ytdlp_timeout_seconds: int = 120
    rate_limit_requests: int = 6
    rate_limit_window_seconds: int = 60
    api_token: str = ""
    enabled: bool = True
    daily_quota_bytes: int = _CUOTA_DEFECTO
    intervalo_barrido: float = 15

    def __post_init__(self) -> None:
        if self.max_concurrent_jobs not in (1, 2):
            raise ErrorConfig("MAX_CONCURRENT_JOBS tiene que ser 1 o 2")
        if not 144 <= self.max_height <= _TECHO_ALTURA:
            raise ErrorConfig(f"MAX_HEIGHT tiene que estar entre 144 y {_TECHO_ALTURA}")
        if not 1 <= self.max_duration_seconds <= _TECHO_DURACION:
            raise ErrorConfig(f"MAX_DURATION_SECONDS tiene que estar entre 1 y {_TECHO_DURACION}")
        if not 1 <= self.max_file_bytes <= _TECHO_BYTES:
            raise ErrorConfig(f"MAX_FILE_BYTES tiene que estar entre 1 y {_TECHO_BYTES}")
        if not self.temp_dir.is_absolute():
            raise ErrorConfig("TEMP_DIR tiene que ser una ruta absoluta")
        if not self.cors_origins:
            raise ErrorConfig("CORS_ORIGINS no puede quedar vacío")
        if self.api_token and any(c in self.api_token for c in "\r\n"):
            raise ErrorConfig("API_TOKEN no puede tener saltos de línea")
        if not 0 <= self.daily_quota_bytes <= _CUOTA_TECHO:
            raise ErrorConfig(f"DAILY_QUOTA_BYTES tiene que estar entre 0 y {_CUOTA_TECHO}")

    def asegurar_temporal(self) -> None:
        self.temp_dir.mkdir(parents=True, exist_ok=True)
        sonda = self.temp_dir / f".sonda-{os.getpid()}"
        sonda.write_text("ok", encoding="ascii")
        sonda.unlink()


def desde_entorno() -> Config:
    host = _texto("HOST") or "0.0.0.0"
    if host != "0.0.0.0" and any(c.isspace() for c in host):
        raise ErrorConfig("HOST no es válido")
    temp = _texto("TEMP_DIR") or "/tmp"
    return Config(
        host=host,
        port=_entero("PORT", 7860, 1, 65535),
        temp_dir=Path(temp),
        cors_origins=origenes_cors(_texto("CORS_ORIGINS")),
        max_duration_seconds=_entero("MAX_DURATION_SECONDS", _TECHO_DURACION, 1, _TECHO_DURACION),
        max_height=_entero("MAX_HEIGHT", _TECHO_ALTURA, 144, _TECHO_ALTURA),
        max_file_bytes=_entero("MAX_FILE_BYTES", _BYTES_POR_DEFECTO, 1, _TECHO_BYTES),
        max_concurrent_jobs=_entero("MAX_CONCURRENT_JOBS", 1, 1, 2),
        max_queued_jobs=_entero("MAX_QUEUED_JOBS", 2, 0, 8),
        job_ttl_seconds=_entero("JOB_TTL_SECONDS", 600, 30, 3600),
        serve_grace_seconds=_entero("SERVE_GRACE_SECONDS", 30, 0, 300),
        ytdlp_timeout_seconds=_entero("YTDLP_TIMEOUT_SECONDS", 120, 5, 300),
        rate_limit_requests=_entero("RATE_LIMIT_REQUESTS", 6, 1, 60),
        rate_limit_window_seconds=_entero("RATE_LIMIT_WINDOW_SECONDS", 60, 1, 3600),
        api_token=_texto("API_TOKEN"),
        enabled=_habilitado(),
        daily_quota_bytes=_entero("DAILY_QUOTA_BYTES", _CUOTA_DEFECTO, 0, _CUOTA_TECHO),
    )
