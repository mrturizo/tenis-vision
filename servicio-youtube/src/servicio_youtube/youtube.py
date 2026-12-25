import json
import re
from collections.abc import Callable
from pathlib import Path
from typing import Any, Protocol

from servicio_youtube.errores import Rechazo
from servicio_youtube.procesos import ejecutar

_PORCENTAJE = re.compile(r"(\d+(?:\.\d+)?)%")


class ClienteYouTube(Protocol):
    def metadatos(self, url: str, timeout: float) -> dict[str, Any]: ...

    def descargar(
        self,
        url: str,
        destino: Path,
        formato_id: str,
        max_bytes: int,
        timeout: float,
        al_progreso: Callable[[float], None],
    ) -> None: ...


def comando_info(binario: str, url: str) -> list[str]:
    return [
        binario,
        "--ignore-config",
        "--no-cache-dir",
        "--no-playlist",
        "--no-warnings",
        "--js-runtimes",
        "deno",
        "--skip-download",
        "-J",
        url,
    ]


def comando_descarga(
    binario: str, url: str, destino: Path, formato_id: str, max_bytes: int
) -> list[str]:
    return [
        binario,
        "--ignore-config",
        "--no-cache-dir",
        "--no-playlist",
        "--no-warnings",
        "--no-mtime",
        "--newline",
        "--no-part",
        "--retries",
        "1",
        "--fragment-retries",
        "1",
        "--js-runtimes",
        "deno",
        "--max-filesize",
        str(max_bytes),
        "-f",
        formato_id,
        "-o",
        str(destino),
        url,
    ]


def porcentaje_de(linea: str) -> float | None:
    if "[download]" not in linea and not linea.startswith("download:"):
        return None
    hallado = _PORCENTAJE.search(linea)
    if hallado is None:
        return None
    return max(0.0, min(100.0, float(hallado.group(1))))


class YtDlp:
    def __init__(self, binario: str = "yt-dlp") -> None:
        self.binario = binario

    def metadatos(self, url: str, timeout: float) -> dict[str, Any]:
        codigo, salida = ejecutar(comando_info(self.binario, url), timeout)
        if codigo != 0:
            raise Rechazo("ytdlp", _resumen(salida))
        try:
            datos = json.loads(salida)
        except json.JSONDecodeError as exc:
            raise Rechazo("ytdlp", "la ficha del video no se pudo leer") from exc
        if not isinstance(datos, dict):
            raise Rechazo("ytdlp", "la ficha del video no se pudo leer")
        return datos

    def descargar(
        self,
        url: str,
        destino: Path,
        formato_id: str,
        max_bytes: int,
        timeout: float,
        al_progreso: Callable[[float], None],
    ) -> None:
        def al_linea(linea: str) -> None:
            pct = porcentaje_de(linea)
            if pct is not None:
                al_progreso(pct)

        codigo, salida = ejecutar(
            comando_descarga(self.binario, url, destino, formato_id, max_bytes),
            timeout,
            al_linea,
        )
        if codigo != 0 or not destino.is_file():
            raise Rechazo("ytdlp", _resumen(salida))


def _resumen(salida: str) -> str:
    for linea in reversed(salida.splitlines()):
        limpia = linea.strip()
        if limpia and not limpia.startswith("["):
            return limpia[:240]
    return "yt-dlp no pudo completar la operación"
