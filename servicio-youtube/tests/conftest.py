import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from servicio_youtube.app import crear_app
from servicio_youtube.config import Config
from servicio_youtube.urls import canonica, id_de_video

MP4 = b"\x00\x00\x00\x18ftypisom\x00\x00\x00\x00isomiso2mp41"
URL = "https://www.youtube.com/watch?v=abcdefghijk"


def info_ok(**cambios: object) -> dict:
    datos: dict = {
        "duration": 30,
        "title": "ensayo",
        "is_live": False,
        "live_status": "not_live",
        "formats": [
            {
                "format_id": "136",
                "ext": "mp4",
                "vcodec": "avc1.4d401f",
                "acodec": "none",
                "height": 720,
                "protocol": "https",
                "filesize": len(MP4),
                "fps": 30,
                "tbr": 1000,
            }
        ],
    }
    datos.update(cambios)
    return datos


class ClienteFalso:
    def __init__(self, info: dict | None = None) -> None:
        self.info = info_ok() if info is None else info
        self.descargas = 0
        self.formatos: list[str] = []
        self.al_descargar = None

    def metadatos(self, url: str, timeout: float) -> dict:
        return self.info

    def descargar(self, url, destino: Path, formato_id, max_bytes, timeout, al_progreso) -> None:
        self.descargas += 1
        self.formatos.append(formato_id)
        if self.al_descargar is not None:
            self.al_descargar(destino, al_progreso, formato_id)
            return
        al_progreso(100)
        destino.write_bytes(MP4)


def seguir_sin_red(url: str) -> str:
    return canonica(id_de_video(url))


def config_prueba(tmp_path: Path, **cambios: object) -> Config:
    datos: dict = {
        "temp_dir": tmp_path,
        "intervalo_barrido": 3600,
        "max_concurrent_jobs": 1,
        "max_queued_jobs": 2,
        "daily_quota_bytes": 50 * 1024 * 1024,
        "rate_limit_requests": 30,
        "serve_grace_seconds": 0,
        "job_ttl_seconds": 600,
        "enabled": True,
    }
    datos.update(cambios)
    return Config(**datos)


def esperar(condicion, segundos: float = 3) -> None:
    limite = time.time() + segundos
    while time.time() < limite:
        if condicion():
            return
        time.sleep(0.02)
    raise AssertionError("tiempo de espera agotado")


@pytest.fixture
def cliente() -> ClienteFalso:
    return ClienteFalso()


@pytest.fixture
def app_y_cliente(tmp_path: Path, cliente: ClienteFalso):
    aplicacion = crear_app(config_prueba(tmp_path), cliente, seguir_sin_red)
    return aplicacion, cliente


@pytest.fixture
def client(app_y_cliente):
    aplicacion, _ = app_y_cliente
    with TestClient(aplicacion) as cliente_http:
        yield cliente_http
