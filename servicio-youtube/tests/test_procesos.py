import os
import sys
import time

import pytest

from servicio_youtube.procesos import TiempoAgotado, ejecutar


def _vive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


def test_el_timeout_mata_el_proceso() -> None:
    with pytest.raises(TiempoAgotado) as agotado:
        ejecutar([sys.executable, "-c", "import time; time.sleep(30)"], timeout=0.4)
    pid = agotado.value.pid
    limite = time.time() + 2
    while time.time() < limite and _vive(pid):
        time.sleep(0.05)
    assert not _vive(pid)
