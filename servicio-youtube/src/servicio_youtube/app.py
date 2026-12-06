import json
import re
import secrets
import threading
import time
from collections.abc import Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict
from starlette.background import BackgroundTask

from servicio_youtube.config import Config, desde_entorno
from servicio_youtube.cuota import MENSAJE_CUOTA, CuotaDiaria
from servicio_youtube.errores import Rechazo
from servicio_youtube.trabajos import Tienda, Trabajo
from servicio_youtube.urls import id_de_video, pedir_http, preparar_url
from servicio_youtube.youtube import ClienteYouTube, YtDlp

_ID = re.compile(r"^[0-9a-f]{32}$")
_LOCALHOST = r"^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$"
MENSAJE_APAGADO = (
    "El servicio de YouTube está desactivado. Usa «Analizar video» con un archivo de tu equipo."
)
MENSAJE_PERDIDO = (
    "El trabajo ya no está: el servicio se reinició y no guarda la cola. Vuelve a enviar el enlace."
)
_ESTADO_LEGACY = {
    "queued": "en_cola",
    "downloading": "descargando",
    "processing": "procesando",
    "done": "listo",
    "error": "error",
}


class PedidoYouTube(BaseModel):
    model_config = ConfigDict(extra="ignore")
    url: str


class LimitePorIP:
    def __init__(self, maximo: int, ventana: float) -> None:
        self.maximo = maximo
        self.ventana = ventana
        self._golpes: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def permitir(self, ip: str, ahora: float) -> bool:
        with self._lock:
            recientes = [t for t in self._golpes.get(ip, []) if ahora - t < self.ventana]
            if len(recientes) >= self.maximo:
                self._golpes[ip] = recientes
                return False
            recientes.append(ahora)
            self._golpes[ip] = recientes
            return True


def crear_app(
    cfg: Config | None = None,
    cliente: ClienteYouTube | None = None,
    seguir: Callable[[str], str] | None = None,
) -> FastAPI:
    ajustes = cfg or desde_entorno()
    descargador = cliente or YtDlp()
    resolucion = seguir or _seguir_por_defecto(ajustes)
    cuota = CuotaDiaria(ajustes.daily_quota_bytes, ajustes.temp_dir / "cuota-diaria.json")
    tienda = Tienda(ajustes, descargador, resolucion, cuota)
    limite = LimitePorIP(ajustes.rate_limit_requests, ajustes.rate_limit_window_seconds)
    cabeceras = ["Content-Type"]
    if ajustes.api_token:
        cabeceras.extend(["Authorization", "X-Api-Token"])

    @asynccontextmanager
    async def vida(app: FastAPI):
        app.state.cfg.asegurar_temporal()
        parar = threading.Event()

        def ciclo() -> None:
            while not parar.wait(app.state.cfg.intervalo_barrido):
                app.state.tienda.barrer()

        hilo = threading.Thread(target=ciclo, name="barrido", daemon=True)
        hilo.start()
        try:
            yield
        finally:
            parar.set()

    app = FastAPI(
        title="servicio-youtube",
        version=ajustes.version,
        lifespan=vida,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(ajustes.cors_origins),
        allow_origin_regex=_LOCALHOST,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=cabeceras,
        expose_headers=["Accept-Ranges", "Content-Range", "Content-Length"],
        max_age=600,
    )
    app.state.cfg = ajustes
    app.state.tienda = tienda
    app.state.limite = limite

    @app.get("/api/health")
    def salud() -> dict[str, object]:
        return {"ok": True, "version": ajustes.version}

    @app.get("/api/estado")
    def estado_legacy() -> dict[str, object]:
        # Contrato viejo del front local: basta con ytdlp para habilitar el botón.
        return {"ok": True, "version": ajustes.version, "ytdlp": True, "servidor": True}

    @app.post("/api/youtube")
    def crear(pedido: PedidoYouTube, request: Request) -> JSONResponse:
        return _crear_trabajo(request, pedido.url)

    @app.get("/api/youtube")
    def crear_legacy(request: Request, url: str = "") -> JSONResponse:
        # El front anterior arrancaba la descarga con GET /api/youtube?url=
        respuesta = _crear_trabajo(request, url)
        if respuesta.status_code != 200:
            return respuesta
        datos = json.loads(bytes(respuesta.body))
        job = tienda.obtener(str(datos["job_id"]))
        if job is None:
            return _error(404, "el trabajo no existe")
        return JSONResponse(_vista_legacy(job))

    @app.get("/api/youtube/{job_id}")
    def consultar(job_id: str, request: Request) -> JSONResponse:
        fallo = _autorizar(request)
        if fallo is not None:
            return fallo
        if not _ID.fullmatch(job_id):
            return _error(404, MENSAJE_PERDIDO)
        job = tienda.obtener(job_id)
        if job is None:
            return _error(404, MENSAJE_PERDIDO)
        return JSONResponse(job.vista())

    @app.get("/api/trabajo")
    def consultar_legacy(request: Request, id: str = "") -> JSONResponse:
        fallo = _autorizar(request)
        if fallo is not None:
            return fallo
        if not _ID.fullmatch(id):
            return _error(404, MENSAJE_PERDIDO)
        job = tienda.obtener(id)
        if job is None:
            return _error(404, MENSAJE_PERDIDO)
        return JSONResponse(_vista_legacy(job))

    @app.get("/api/youtube/{job_id}/video", response_model=None)
    def video(job_id: str, request: Request) -> FileResponse | JSONResponse:
        fallo = _autorizar(request)
        if fallo is not None:
            return fallo
        if not _ID.fullmatch(job_id):
            return _error(404, "el video no está listo")
        try:
            ruta = tienda.exigir_archivo(job_id)
        except KeyError:
            return _error(404, "el video no está listo")
        rango = request.headers.get("range")

        def despues() -> None:
            if not rango:
                tienda.marcar_servido(job_id)

        return FileResponse(
            ruta,
            media_type="video/mp4",
            filename="video.mp4",
            background=BackgroundTask(despues),
        )

    def _autorizar(request: Request) -> JSONResponse | None:
        token = ajustes.api_token
        if not token:
            return None
        dado = _token_presentado(request)
        if len(dado) != len(token) or not secrets.compare_digest(dado, token):
            return _error(401, "falta el token o no coincide")
        return None

    def _crear_trabajo(request: Request, url: str) -> JSONResponse:
        if not ajustes.enabled:
            return _error(503, MENSAJE_APAGADO)
        if cuota.agotada():
            return _error(503, MENSAJE_CUOTA)
        fallo = _autorizar(request)
        if fallo is not None:
            return fallo
        ip = request.client.host if request.client else "desconocida"
        if not limite.permitir(ip, time.time()):
            respuesta = _error(429, "demasiadas peticiones desde esta dirección")
            respuesta.headers["Retry-After"] = str(ajustes.rate_limit_window_seconds)
            return respuesta
        try:
            id_de_video(url.strip())
        except Rechazo as exc:
            return _error(400, str(exc))
        job = tienda.crear(url.strip())
        if job is None:
            return _error(429, "hay demasiados trabajos en curso")
        return JSONResponse({"job_id": job.id})

    return app


def _seguir_por_defecto(cfg: Config) -> Callable[[str], str]:
    timeout = min(15.0, float(cfg.ytdlp_timeout_seconds))

    def pedir(url: str) -> tuple[int, str | None]:
        return pedir_http(url, timeout)

    def seguir(url: str) -> str:
        return preparar_url(url, pedir)

    return seguir


def _token_presentado(request: Request) -> str:
    directo = request.headers.get("x-api-token", "").strip()
    if directo:
        return directo
    autorizacion = request.headers.get("authorization", "").strip()
    prefijo = "bearer "
    if autorizacion.lower().startswith(prefijo):
        return autorizacion[len(prefijo) :].strip()
    return ""


def _vista_legacy(job: Trabajo) -> dict[str, object]:
    try:
        estado = _ESTADO_LEGACY[job.status]
    except KeyError as exc:
        raise RuntimeError(f"estado desconocido: {job.status}") from exc
    return {
        "id": job.id,
        "estado": estado,
        "progreso": job.progress,
        "error": job.error,
        "titulo": job.titulo,
        "alto": job.alto,
        "fps": job.fps,
        "video": f"/api/youtube/{job.id}/video",
    }


def _error(estado: int, mensaje: str) -> JSONResponse:
    return JSONResponse({"error": mensaje}, status_code=estado)


__all__ = ["MENSAJE_APAGADO", "MENSAJE_PERDIDO", "LimitePorIP", "crear_app"]
