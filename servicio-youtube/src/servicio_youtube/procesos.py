import os
import signal
import subprocess
import threading
import time
from collections.abc import Callable

from servicio_youtube.errores import Rechazo


class TiempoAgotado(Rechazo):
    def __init__(self, pid: int) -> None:
        self.pid = pid
        super().__init__("timeout", "se agotó el tiempo de la descarga")


def ejecutar(
    argv: list[str],
    timeout: float,
    al_linea: Callable[[str], None] | None = None,
) -> tuple[int, str]:
    """Ejecuta un proceso en su propia sesión y lo mata si pasa el tiempo."""
    proc = subprocess.Popen(
        argv,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        start_new_session=True,
    )
    lineas: list[str] = []

    def leer() -> None:
        assert proc.stdout is not None
        for linea in proc.stdout:
            lineas.append(linea)
            if len(lineas) > 40:
                del lineas[:-40]
            if al_linea is not None:
                al_linea(linea)

    lector = threading.Thread(target=leer, name="salida-proceso", daemon=True)
    lector.start()
    limite = time.monotonic() + timeout
    while lector.is_alive():
        lector.join(0.05)
        if time.monotonic() >= limite:
            _matar(proc)
            lector.join(2)
            raise TiempoAgotado(proc.pid)
    codigo = proc.wait(timeout=5)
    return codigo, "".join(lineas)


def _matar(proc: subprocess.Popen[str]) -> None:
    if proc.poll() is not None:
        return
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        return
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait(timeout=5)
