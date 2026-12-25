import logging
import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from servicio_youtube.config import Config
from servicio_youtube.cuota import MENSAJE_CUOTA, CuotaDiaria
from servicio_youtube.errores import Rechazo
from servicio_youtube.formatos import planificar
from servicio_youtube.procesos import TiempoAgotado
from servicio_youtube.youtube import ClienteYouTube

log = logging.getLogger("servicio_youtube")

ESTADOS = frozenset({"queued", "downloading", "processing", "done", "error"})
_ACTIVOS = frozenset({"queued", "downloading", "processing"})


@dataclass
class Trabajo:
    id: str
    url: str
    status: str
    progress: int
    error: str | None
    creado: float
    titulo: str | None = None
    alto: int | None = None
    fps: float | None = None
    ruta: Path | None = None
    borrar_en: float | None = None
    transiciones: list[str] = field(default_factory=list)

    def vista(self) -> dict[str, object]:
        if self.status not in ESTADOS:
            raise RuntimeError(f"estado desconocido: {self.status}")
        return {"status": self.status, "progress": self.progress, "error": self.error}


Seguir = Callable[[str], str]


class Tienda:
    def __init__(
        self,
        cfg: Config,
        cliente: ClienteYouTube,
        seguir: Seguir,
        cuota: CuotaDiaria | None = None,
    ) -> None:
        self.cfg = cfg
        self.cliente = cliente
        self.seguir = seguir
        self.cuota = cuota
        self._lock = threading.Lock()
        self._jobs: dict[str, Trabajo] = {}
        self._semaforo = threading.Semaphore(cfg.max_concurrent_jobs)

    def crear(self, url: str, ahora: float | None = None) -> Trabajo | None:
        momento = time.time() if ahora is None else ahora
        with self._lock:
            activos = sum(1 for job in self._jobs.values() if job.status in _ACTIVOS)
            if activos >= self.cfg.max_concurrent_jobs + self.cfg.max_queued_jobs:
                return None
            job = Trabajo(
                id=uuid.uuid4().hex,
                url=url,
                status="queued",
                progress=0,
                error=None,
                creado=momento,
                transiciones=["queued"],
            )
            self._jobs[job.id] = job
        hilo = threading.Thread(
            target=self._hilo, args=(job.id,), name=f"yt-{job.id[:8]}", daemon=True
        )
        hilo.start()
        return job

    def obtener(self, job_id: str) -> Trabajo | None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job is None:
                return None
            return _copia(job)

    def exigir_archivo(self, job_id: str) -> Path:
        with self._lock:
            job = self._jobs.get(job_id)
            if job is None or job.status != "done" or job.ruta is None or not job.ruta.is_file():
                raise KeyError(job_id)
            return job.ruta

    def marcar_servido(self, job_id: str, ahora: float | None = None) -> None:
        momento = time.time() if ahora is None else ahora
        with self._lock:
            job = self._jobs.get(job_id)
            if job is None or job.status != "done":
                return
            job.borrar_en = momento + self.cfg.serve_grace_seconds

    def barrer(self, ahora: float | None = None) -> None:
        momento = time.time() if ahora is None else ahora
        with self._lock:
            vencidos = [
                job.id
                for job in self._jobs.values()
                if _vence(job, momento, self.cfg.job_ttl_seconds)
            ]
            for job_id in vencidos:
                self._borrar_archivo(job_id)
                self._jobs.pop(job_id, None)

    def poner(self, job_id: str, **cambios: object) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job is None:
                return
            for clave, valor in cambios.items():
                setattr(job, clave, valor)
            if "status" in cambios and isinstance(cambios["status"], str):
                job.transiciones.append(cambios["status"])
                log.info("trabajo %s %s", job_id, cambios["status"])

    def _hilo(self, job_id: str) -> None:
        adquirido = self._semaforo.acquire(timeout=self.cfg.job_ttl_seconds)
        try:
            if not adquirido or self.obtener(job_id) is None:
                if adquirido:
                    self.poner(job_id, status="error", error="no hubo un hueco libre a tiempo")
                return
            self._procesar(job_id)
        finally:
            if adquirido:
                self._semaforo.release()

    def _procesar(self, job_id: str) -> None:
        job = self.obtener(job_id)
        if job is None:
            return
        destino = self.cfg.temp_dir / f"{job_id}.mp4"
        try:
            self.poner(job_id, status="downloading", progress=5)
            url = self.seguir(job.url)
            info = self.cliente.metadatos(url, self.cfg.ytdlp_timeout_seconds)
            plan = planificar(info, self.cfg)
            estimado = plan.tamano or 1
            if self.cuota is not None and not self.cuota.cabe(estimado):
                raise Rechazo("cuota", MENSAJE_CUOTA)

            def al_progreso(pct: float) -> None:
                progreso = 10 + int(max(0.0, min(100.0, pct)) * 0.8)
                self.poner(job_id, progress=progreso)

            self.cliente.descargar(
                url,
                destino,
                plan.formato_id,
                self.cfg.max_file_bytes,
                self.cfg.ytdlp_timeout_seconds,
                al_progreso,
            )
            self.poner(
                job_id,
                status="processing",
                progress=95,
                titulo=plan.titulo or None,
                alto=plan.alto,
                fps=plan.fps,
            )
            _verificar_mp4(destino, self.cfg.max_file_bytes)
            if self.cuota is not None:
                self.cuota.sumar(destino.stat().st_size)
            self.poner(job_id, status="done", progress=100, ruta=destino, error=None)
        except (Rechazo, TiempoAgotado) as exc:
            _intentar_borrar(destino)
            self.poner(job_id, status="error", error=str(exc))
        except Exception:
            log.exception("trabajo %s", job_id)
            _intentar_borrar(destino)
            self.poner(job_id, status="error", error="error interno")

    def _borrar_archivo(self, job_id: str) -> None:
        job = self._jobs.get(job_id)
        if job is not None and job.ruta is not None:
            _intentar_borrar(job.ruta)
        _intentar_borrar(self.cfg.temp_dir / f"{job_id}.mp4")


def _vence(job: Trabajo, ahora: float, ttl: float) -> bool:
    if job.borrar_en is not None and ahora >= job.borrar_en:
        return True
    return ahora - job.creado >= ttl


def _copia(job: Trabajo) -> Trabajo:
    return Trabajo(
        id=job.id,
        url=job.url,
        status=job.status,
        progress=job.progress,
        error=job.error,
        creado=job.creado,
        titulo=job.titulo,
        alto=job.alto,
        fps=job.fps,
        ruta=job.ruta,
        borrar_en=job.borrar_en,
        transiciones=list(job.transiciones),
    )


def _verificar_mp4(ruta: Path, max_bytes: int) -> None:
    if not ruta.is_file():
        raise Rechazo("ytdlp", "la descarga no dejó un archivo")
    tamano = ruta.stat().st_size
    if tamano <= 0 or tamano > max_bytes:
        _intentar_borrar(ruta)
        raise Rechazo("tamano", "el archivo supera el tamaño máximo")
    with ruta.open("rb") as archivo:
        cabecera = archivo.read(12)
    if len(cabecera) < 8 or cabecera[4:8] != b"ftyp":
        _intentar_borrar(ruta)
        raise Rechazo("formato", "el archivo descargado no es un MP4")


def _intentar_borrar(ruta: Path) -> None:
    try:
        ruta.unlink(missing_ok=True)
    except OSError:
        log.warning("no se pudo borrar %s", ruta.name)
