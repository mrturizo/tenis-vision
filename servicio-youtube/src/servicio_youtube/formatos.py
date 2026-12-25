from dataclasses import dataclass
from typing import Any

from servicio_youtube.config import Config
from servicio_youtube.errores import Rechazo

_EN_VIVO = frozenset({"is_live", "is_upcoming", "post_live"})
_PROTOCOLOS_ARCHIVO = frozenset({"https", "http"})


@dataclass(frozen=True)
class Plan:
    formato_id: str
    titulo: str
    alto: int
    fps: float | None
    tamano: int | None


def planificar(info: dict[str, Any], cfg: Config) -> Plan:
    """Elige un MP4 de solo video. No descarga: el llamador lo hace después."""
    if info.get("is_live") is True or info.get("live_status") in _EN_VIVO:
        raise Rechazo("vivo", "no se descargan transmisiones en vivo ni estrenos")
    duracion = _numero(info.get("duration"))
    if duracion is None or duracion <= 0:
        raise Rechazo("duracion", "el video no tiene una duración finita")
    if duracion > cfg.max_duration_seconds:
        raise Rechazo("duracion", f"el video dura más de {cfg.max_duration_seconds} s")
    elegido = _elegir(info.get("formats") or [], cfg)
    tamano = _entero(elegido.get("filesize")) or _entero(elegido.get("filesize_approx"))
    if tamano is not None and tamano > cfg.max_file_bytes:
        raise Rechazo("tamano", "el video supera el tamaño máximo")
    titulo = str(info.get("title") or "").replace("\n", " ").strip()[:180]
    fps = _numero(elegido.get("fps"))
    return Plan(
        formato_id=str(elegido["format_id"]),
        titulo=titulo,
        alto=int(elegido["height"]),
        fps=fps,
        tamano=tamano,
    )


def _elegir(formatos: list[dict[str, Any]], cfg: Config) -> dict[str, Any]:
    candidatos: list[dict[str, Any]] = []
    for formato in formatos:
        if not _es_mp4_solo_video(formato, cfg.max_height):
            continue
        candidatos.append(formato)
    if not candidatos:
        raise Rechazo(
            "formato", "no hay un MP4 de solo video de hasta 720p que no necesite unir pistas"
        )
    candidatos.sort(key=lambda f: (int(f["height"]), _numero(f.get("tbr")) or 0), reverse=True)
    ganador = candidatos[0]
    identificador = str(ganador.get("format_id") or "")
    if not identificador or "+" in identificador:
        raise Rechazo("formato", "el formato elegido no es un archivo único")
    return ganador


def _es_mp4_solo_video(formato: dict[str, Any], altura_max: int) -> bool:
    if formato.get("vcodec") in (None, "none"):
        return False
    if formato.get("acodec") != "none":
        return False
    if formato.get("ext") != "mp4":
        return False
    if formato.get("protocol") not in _PROTOCOLOS_ARCHIVO:
        return False
    altura = _entero(formato.get("height"))
    if altura is None or altura <= 0 or altura > altura_max:
        return False
    identificador = str(formato.get("format_id") or "")
    return bool(identificador) and "+" not in identificador


def _numero(valor: object) -> float | None:
    if isinstance(valor, bool) or valor is None:
        return None
    if isinstance(valor, (int, float)):
        return float(valor)
    if isinstance(valor, str):
        try:
            return float(valor)
        except ValueError:
            return None
    return None


def _entero(valor: object) -> int | None:
    numero = _numero(valor)
    if numero is None or numero <= 0:
        return None
    return int(numero)
