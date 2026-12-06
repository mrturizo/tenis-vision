import socket

import pytest

from servicio_youtube.errores import Rechazo
from servicio_youtube.urls import (
    HOSTS_YOUTUBE,
    canonica,
    id_de_video,
    ip_interna,
    preparar_url,
    vigilar_dns,
)

URL = "https://www.youtube.com/watch?v=abcdefghijk"


def test_solo_acepta_un_video_de_youtube() -> None:
    assert id_de_video(URL) == "abcdefghijk"
    assert id_de_video("https://youtu.be/abcdefghijk") == "abcdefghijk"
    assert id_de_video("https://www.youtube.com/shorts/abcdefghijk") == "abcdefghijk"
    assert id_de_video("https://m.youtube.com/watch?v=abcdefghijk&t=12") == "abcdefghijk"
    assert canonica("abcdefghijk") == URL
    with pytest.raises(Rechazo) as malo:
        id_de_video("https://evil.example/watch?v=abcdefghijk")
    assert malo.value.codigo == "url"
    with pytest.raises(Rechazo):
        id_de_video("https://www.youtube.com/redirect?q=http://169.254.169.254/")
    with pytest.raises(Rechazo):
        id_de_video("https://user:secreto@www.youtube.com/watch?v=abcdefghijk")
    with pytest.raises(Rechazo):
        id_de_video("http://127.0.0.1/watch?v=abcdefghijk")
    with pytest.raises(Rechazo):
        id_de_video("file:///etc/passwd")
    with pytest.raises(Rechazo):
        id_de_video("https://www.youtube.com.evil.com/watch?v=abcdefghijk")


def test_no_sigue_redirecciones_fuera_de_youtube() -> None:
    def pedir(url: str) -> tuple[int, str | None]:
        if "youtu.be" in url:
            return 302, "http://169.254.169.254/latest/meta-data"
        return 200, None

    with pytest.raises(Rechazo) as salto:
        preparar_url("https://youtu.be/abcdefghijk", pedir)
    assert salto.value.codigo == "redireccion"


def test_una_redireccion_dentro_de_youtube_acaba_en_la_url_canonica() -> None:
    def pedir(url: str) -> tuple[int, str | None]:
        if "youtu.be" in url:
            return 302, "https://consent.youtube.com/m?continue=1"
        assert "consent.youtube.com" in url
        return 200, None

    assert "consent.youtube.com" in HOSTS_YOUTUBE
    assert preparar_url("https://youtu.be/abcdefghijk", pedir) == URL


def test_ip_interna_y_dns_rebinding() -> None:
    assert ip_interna("127.0.0.1")
    assert ip_interna("10.1.2.3")
    assert ip_interna("169.254.169.254")
    assert ip_interna("::1")
    assert not ip_interna("142.250.0.1")

    def resolver(*_args: object) -> list:
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("169.254.169.254", 443))]

    with pytest.raises(Rechazo) as rebote:
        vigilar_dns("www.youtube.com", resolver)
    assert rebote.value.codigo == "red"
