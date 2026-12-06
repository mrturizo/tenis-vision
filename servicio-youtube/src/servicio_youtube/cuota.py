import json
import threading
import time
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

MENSAJE_CUOTA = (
    "Se agotó la cuota diaria de descargas (el plan gratis tiene poco tráfico de salida). "
    "Usa «Analizar video» con un archivo de tu equipo."
)


class CuotaDiaria:
    """Bytes del día UTC. El archivo vive en el temporal y se pierde si el disco se va."""

    def __init__(self, maximo: int, ruta: Path, ahora: Callable[[], float] | None = None) -> None:
        self.maximo = maximo
        self.ruta = ruta
        self._ahora = ahora or time.time
        self._lock = threading.Lock()
        self.fecha = ""
        self.bytes = 0
        self._cargar()

    def agotada(self) -> bool:
        with self._lock:
            self._rotar()
            return self.bytes >= self.maximo

    def cabe(self, estimado: int) -> bool:
        with self._lock:
            self._rotar()
            return self.bytes + max(estimado, 1) <= self.maximo

    def sumar(self, cantidad: int) -> None:
        if cantidad <= 0:
            return
        with self._lock:
            self._rotar()
            self.bytes += cantidad
            self._guardar()

    def _hoy(self) -> str:
        return datetime.fromtimestamp(self._ahora(), UTC).date().isoformat()

    def _rotar(self) -> None:
        hoy = self._hoy()
        if self.fecha == hoy:
            return
        self.fecha = hoy
        self.bytes = 0
        self._guardar()

    def _cargar(self) -> None:
        try:
            datos = json.loads(self.ruta.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError, TypeError, ValueError):
            self.fecha = self._hoy()
            self.bytes = 0
            return
        if not isinstance(datos, dict):
            self.fecha = self._hoy()
            self.bytes = 0
            return
        self.fecha = str(datos.get("fecha") or "")
        try:
            self.bytes = int(datos.get("bytes") or 0)
        except (TypeError, ValueError):
            self.bytes = 0
        self._rotar()

    def _guardar(self) -> None:
        self.ruta.parent.mkdir(parents=True, exist_ok=True)
        temporal = self.ruta.with_suffix(".tmp")
        temporal.write_text(
            json.dumps({"fecha": self.fecha, "bytes": self.bytes}),
            encoding="utf-8",
        )
        temporal.replace(self.ruta)
