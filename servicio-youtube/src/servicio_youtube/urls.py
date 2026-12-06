import ipaddress
import re
import socket
from collections.abc import Callable
from http.client import HTTPSConnection
from urllib.parse import parse_qs, urljoin, urlsplit

from servicio_youtube.errores import Rechazo

# Hosts a los que puede apuntar la URL del usuario y cada salto HTTP.
# googlevideo.com no entra: el medio lo pide yt-dlp, no este seguidor.
HOSTS_YOUTUBE = frozenset(
    {
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "music.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
        "youtu.be",
        "consent.youtube.com",
    }
)

_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
_SALTOS = frozenset({301, 302, 303, 307, 308})
Pedir = Callable[[str], tuple[int, str | None]]
ResolverDNS = Callable[..., list]


def ip_interna(valor: str) -> bool:
    try:
        direccion = ipaddress.ip_address(valor)
    except ValueError:
        return False
    return bool(
        direccion.is_private
        or direccion.is_loopback
        or direccion.is_link_local
        or direccion.is_reserved
        or direccion.is_multicast
        or direccion.is_unspecified
    )


def _host(url: str) -> str:
    partes = urlsplit(url)
    if partes.scheme != "https" or not partes.hostname or partes.username or partes.password:
        raise Rechazo("url", "la URL tiene que ser https y sin usuario ni contraseña")
    if partes.port not in (None, 443):
        raise Rechazo("url", "la URL de YouTube no puede llevar otro puerto")
    try:
        host = partes.hostname.encode("idna").decode("ascii").rstrip(".").lower()
    except UnicodeError as exc:
        raise Rechazo("url", "el host no es válido") from exc
    if ip_interna(host) or _parece_ip(host):
        raise Rechazo("url", "no se aceptan direcciones IP")
    if host not in HOSTS_YOUTUBE:
        raise Rechazo("url", "solo se aceptan enlaces de YouTube")
    return host


def _parece_ip(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return False
    return True


def id_de_video(url: str) -> str:
    """Exige un video concreto. No acepta canales, listas ni /redirect."""
    _host(url)
    partes = urlsplit(url)
    host = (
        partes.hostname.encode("idna").decode("ascii").rstrip(".").lower()
        if partes.hostname
        else ""
    )
    ruta = [t for t in partes.path.split("/") if t]
    candidato = ""
    if host == "youtu.be" and ruta:
        candidato = ruta[0]
    elif ruta[:1] == ["watch"]:
        valores = parse_qs(partes.query, keep_blank_values=False).get("v", [])
        candidato = valores[0] if valores else ""
    elif len(ruta) >= 2 and ruta[0] in ("shorts", "embed", "live", "v"):
        candidato = ruta[1]
    if not _ID.fullmatch(candidato):
        raise Rechazo("url", "el enlace no es un video de YouTube")
    return candidato


def canonica(video_id: str) -> str:
    if not _ID.fullmatch(video_id):
        raise Rechazo("url", "el identificador del video no es válido")
    return f"https://www.youtube.com/watch?v={video_id}"


def vigilar_dns(host: str, resolver: ResolverDNS) -> None:
    if host not in HOSTS_YOUTUBE:
        raise Rechazo("url", "solo se aceptan enlaces de YouTube")
    try:
        resultados = resolver(host, 443, socket.AF_UNSPEC, socket.SOCK_STREAM)
    except OSError as exc:
        raise Rechazo("red", "no se pudo resolver el host de YouTube") from exc
    if not resultados:
        raise Rechazo("red", "no se pudo resolver el host de YouTube")
    for info in resultados:
        ip = info[4][0]
        if ip_interna(ip):
            raise Rechazo("red", "el host de YouTube resolvió a una red interna")


def preparar_url(url: str, pedir: Pedir, max_saltos: int = 4) -> str:
    """Sigue redirecciones solo entre hosts de YouTube y devuelve la URL canónica.

    yt-dlp recibe esa URL canónica, nunca el texto original ni un host distinto.
    """
    if len(url) > 300:
        raise Rechazo("url", "la URL es demasiado larga")
    video_id = id_de_video(url.strip())
    actual = url.strip()
    for _ in range(max_saltos + 1):
        estado, destino = pedir(actual)
        if estado in _SALTOS and destino:
            siguiente = urljoin(actual, destino)
            try:
                _host(siguiente)
            except Rechazo as exc:
                raise Rechazo("redireccion", "la redirección sale de YouTube") from exc
            actual = siguiente
            continue
        if estado >= 400:
            raise Rechazo("red", "YouTube no aceptó el enlace")
        return canonica(video_id)
    raise Rechazo("redireccion", "demasiados redireccionamientos")


def pedir_http(
    url: str, timeout: float, resolver: ResolverDNS | None = None
) -> tuple[int, str | None]:
    """Una petición sin seguir redirecciones. El llamador decide cada salto."""
    host = _host(url)
    vigilar_dns(host, resolver or socket.getaddrinfo)
    partes = urlsplit(url)
    ruta = partes.path or "/"
    if partes.query:
        ruta = f"{ruta}?{partes.query}"
    conn = HTTPSConnection(host, timeout=timeout)
    try:
        conn.request(
            "GET",
            ruta,
            headers={
                "User-Agent": "servicio-youtube/1.0",
                "Accept": "text/html",
                "Range": "bytes=0-0",
            },
        )
        resp = conn.getresponse()
        lugar = resp.getheader("Location")
        resp.close()
        return resp.status, lugar
    finally:
        conn.close()
