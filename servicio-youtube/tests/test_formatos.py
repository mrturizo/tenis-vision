from pathlib import Path

import pytest

from conftest import info_ok
from servicio_youtube.config import Config
from servicio_youtube.errores import Rechazo
from servicio_youtube.formatos import planificar
from servicio_youtube.youtube import comando_descarga, comando_info

URL = "https://www.youtube.com/watch?v=abcdefghijk"


def _cfg(**cambios: object) -> Config:
    datos: dict = {"temp_dir": Path("/tmp")}
    datos.update(cambios)
    return Config(**datos)


def test_elige_mp4_de_solo_video_hasta_720_sin_audio() -> None:
    info = info_ok()
    info["formats"] = [
        {
            "format_id": "137",
            "ext": "mp4",
            "vcodec": "avc1",
            "acodec": "none",
            "height": 1080,
            "protocol": "https",
            "tbr": 3000,
        },
        {
            "format_id": "22",
            "ext": "mp4",
            "vcodec": "avc1",
            "acodec": "mp4a",
            "height": 720,
            "protocol": "https",
            "tbr": 1500,
        },
        {
            "format_id": "248",
            "ext": "webm",
            "vcodec": "vp9",
            "acodec": "none",
            "height": 720,
            "protocol": "https",
            "tbr": 2000,
        },
        {
            "format_id": "96",
            "ext": "mp4",
            "vcodec": "avc1",
            "acodec": "none",
            "height": 720,
            "protocol": "m3u8_native",
            "tbr": 1800,
        },
        {
            "format_id": "135",
            "ext": "mp4",
            "vcodec": "avc1",
            "acodec": "none",
            "height": 480,
            "protocol": "https",
            "tbr": 800,
        },
        {
            "format_id": "136",
            "ext": "mp4",
            "vcodec": "avc1",
            "acodec": "none",
            "height": 720,
            "protocol": "https",
            "tbr": 1200,
            "filesize": 1000,
        },
    ]
    plan = planificar(info, _cfg())
    assert plan.formato_id == "136"
    assert "+" not in plan.formato_id
    assert plan.alto == 720


def test_rechaza_en_vivo_y_duracion_antes_de_elegir_formato() -> None:
    with pytest.raises(Rechazo) as vivo:
        planificar(info_ok(is_live=True, live_status="is_live"), _cfg())
    assert vivo.value.codigo == "vivo"
    with pytest.raises(Rechazo) as estreno:
        planificar(info_ok(is_live=False, live_status="is_upcoming"), _cfg())
    assert estreno.value.codigo == "vivo"
    with pytest.raises(Rechazo) as largo:
        planificar(info_ok(duration=121), _cfg())
    assert largo.value.codigo == "duracion"
    with pytest.raises(Rechazo) as sin_duracion:
        planificar(info_ok(duration=None), _cfg())
    assert sin_duracion.value.codigo == "duracion"
    planificar(
        info_ok(duration=120, live_status="was_live", is_live=False), _cfg(max_duration_seconds=120)
    )


def test_rechaza_tamano_anunciado_en_los_metadatos() -> None:
    info = info_ok()
    info["formats"][0]["filesize"] = 9_000_000
    with pytest.raises(Rechazo) as grande:
        planificar(info, _cfg(max_file_bytes=1000))
    assert grande.value.codigo == "tamano"


def test_comando_de_yt_dlp_no_pide_audio_ni_mezcla() -> None:
    cmd = comando_descarga("yt-dlp", URL, Path("/tmp/a.mp4"), "136", 1000)
    assert cmd[cmd.index("-f") + 1] == "136"
    assert "bestaudio" not in cmd
    assert "--extract-audio" not in cmd
    assert "--merge-output-format" not in cmd
    assert "--max-filesize" in cmd
    assert "--js-runtimes" in cmd
    assert "deno" in cmd
    info = comando_info("yt-dlp", URL)
    assert "--skip-download" in info
    assert "-J" in info
