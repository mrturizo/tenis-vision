import json
import threading
import time

import pytest
from fastapi.testclient import TestClient

from conftest import MP4, URL, ClienteFalso, config_prueba, esperar, seguir_sin_red
from servicio_youtube.app import MENSAJE_APAGADO, MENSAJE_PERDIDO, LimitePorIP, crear_app
from servicio_youtube.cuota import MENSAJE_CUOTA
from servicio_youtube.errores import Rechazo


def test_salud_y_ciclo_del_trabajo(client: TestClient, app_y_cliente) -> None:
    salud = client.get("/api/health")
    assert salud.status_code == 200
    assert salud.json() == {"ok": True, "version": "1.0.0"}
    creado = client.post("/api/youtube", json={"url": URL})
    assert creado.status_code == 200
    assert set(creado.json()) == {"job_id"}
    job_id = creado.json()["job_id"]
    visto: set[str] = set()

    def listo() -> bool:
        cuerpo = client.get(f"/api/youtube/{job_id}").json()
        visto.add(cuerpo["status"])
        assert set(cuerpo) == {"status", "progress", "error"}
        assert 0 <= cuerpo["progress"] <= 100
        return cuerpo["status"] == "done"

    esperar(listo)
    assert {"queued", "downloading", "processing", "done"} <= visto or "done" in visto
    video = client.get(f"/api/youtube/{job_id}/video")
    assert video.status_code == 200
    assert video.content == MP4
    assert video.headers["content-type"].startswith("video/mp4")
    parcial = client.get(f"/api/youtube/{job_id}/video", headers={"Range": "bytes=0-3"})
    assert parcial.status_code == 206
    assert parcial.content == MP4[:4]
    assert parcial.headers["accept-ranges"] == "bytes"


def test_un_404_significa_que_el_trabajo_se_perdio(client: TestClient) -> None:
    perdido = client.get("/api/youtube/no-existe")
    assert perdido.status_code == 404
    assert perdido.json()["error"] == MENSAJE_PERDIDO
    assert client.get("/api/youtube/../etc/passwd").status_code == 404


def test_cors_solo_github_pages_y_localhost(client: TestClient, tmp_path) -> None:
    def origen(url: str, metodo: str = "GET", cabecera: str = "content-type") -> object:
        return client.options(
            "/api/youtube",
            headers={
                "Origin": url,
                "Access-Control-Request-Method": metodo,
                "Access-Control-Request-Headers": cabecera,
            },
        )

    permitido = origen("https://mrturizo.github.io", "POST")
    assert permitido.headers["access-control-allow-origin"] == "https://mrturizo.github.io"
    assert "POST" in permitido.headers["access-control-allow-methods"]
    assert "content-type" in permitido.headers["access-control-allow-headers"].lower()
    local = client.get("/api/health", headers={"Origin": "http://127.0.0.1:8765"})
    assert local.headers["access-control-allow-origin"] == "http://127.0.0.1:8765"
    localhost = client.get("/api/health", headers={"Origin": "http://localhost:7860"})
    assert localhost.headers["access-control-allow-origin"] == "http://localhost:7860"
    assert (
        "access-control-allow-origin"
        not in client.get("/api/health", headers={"Origin": "https://evil.example"}).headers
    )
    put = origen("https://mrturizo.github.io", "PUT")
    assert put.status_code == 400
    assert "PUT" not in put.headers.get("access-control-allow-methods", "")
    assert (
        "authorization"
        not in origen("https://mrturizo.github.io", "POST", "authorization")
        .headers.get("access-control-allow-headers", "")
        .lower()
    )

    con_token = crear_app(
        config_prueba(tmp_path, api_token="secreto"), ClienteFalso(), seguir_sin_red
    )
    with TestClient(con_token) as cliente:
        pre = cliente.options(
            "/api/youtube",
            headers={
                "Origin": "https://mrturizo.github.io",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,x-api-token",
            },
        )
        permitidas = pre.headers["access-control-allow-headers"].lower()
        assert "authorization" in permitidas
        assert "x-api-token" in permitidas


def test_limite_por_ip_y_concurrencia(tmp_path) -> None:
    cliente = ClienteFalso()
    freno = threading.Event()
    cliente.al_descargar = lambda destino, progreso, _formato: (
        freno.wait(2),
        progreso(100),
        destino.write_bytes(MP4),
    )
    aplicacion = crear_app(
        config_prueba(tmp_path, max_concurrent_jobs=1, rate_limit_requests=2),
        cliente,
        seguir_sin_red,
    )
    with TestClient(aplicacion) as http:
        primero = http.post("/api/youtube", json={"url": URL})
        segundo = http.post("/api/youtube", json={"url": URL})
        tercero = http.post("/api/youtube", json={"url": URL})
        assert primero.status_code == 200
        assert segundo.status_code == 200
        assert tercero.status_code == 429
        esperar(
            lambda: (
                http.get(f"/api/youtube/{primero.json()['job_id']}").json()["status"]
                == "downloading"
            )
        )
        assert http.get(f"/api/youtube/{segundo.json()['job_id']}").json()["status"] == "queued"
        assert cliente.descargas == 1
        freno.set()
        esperar(
            lambda: http.get(f"/api/youtube/{primero.json()['job_id']}").json()["status"] == "done"
        )

    limite = LimitePorIP(1, 10)
    assert limite.permitir("10.0.0.8", 100)
    assert not limite.permitir("10.0.0.8", 105)
    assert limite.permitir("10.0.0.8", 111)


def test_duracion_en_vivo_y_tamano_no_descargan(tmp_path) -> None:
    cliente = ClienteFalso(
        info={
            "duration": 121,
            "title": "largo",
            "is_live": False,
            "live_status": "not_live",
            "formats": [],
        }
    )
    aplicacion = crear_app(config_prueba(tmp_path), cliente, seguir_sin_red)
    with TestClient(aplicacion) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "error")
        assert "120" in http.get(f"/api/youtube/{job_id}").json()["error"]
        assert cliente.descargas == 0

    vivo = ClienteFalso()
    vivo.info = {**vivo.info, "is_live": True, "live_status": "is_live"}
    with TestClient(crear_app(config_prueba(tmp_path), vivo, seguir_sin_red)) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "error")
        assert vivo.descargas == 0

    grande = ClienteFalso()
    grande.info = json.loads(json.dumps(grande.info))
    grande.info["formats"][0]["filesize"] = 50_000_000
    with TestClient(
        crear_app(config_prueba(tmp_path, max_file_bytes=1000), grande, seguir_sin_red)
    ) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "error")
        assert grande.descargas == 0


def test_un_archivo_mas_grande_que_el_limite_se_borra(tmp_path) -> None:
    cliente = ClienteFalso()

    def escribir_de_mas(destino, progreso, _formato) -> None:
        progreso(100)
        destino.write_bytes(b"\x00" * 80 + MP4)

    cliente.al_descargar = escribir_de_mas
    with TestClient(
        crear_app(config_prueba(tmp_path, max_file_bytes=40), cliente, seguir_sin_red)
    ) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "error")
        assert list(tmp_path.glob("*.mp4")) == []


def test_redireccion_fuera_de_youtube_no_descarga(tmp_path) -> None:
    cliente = ClienteFalso()

    def seguir(_url: str) -> str:
        raise Rechazo("redireccion", "la redirección sale de YouTube")

    with TestClient(crear_app(config_prueba(tmp_path), cliente, seguir)) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "error")
        assert cliente.descargas == 0


def test_token_cuota_y_apagado(tmp_path) -> None:
    cliente = ClienteFalso()
    with TestClient(
        crear_app(config_prueba(tmp_path / "token", api_token="secreto"), cliente, seguir_sin_red)
    ) as http:
        assert http.get("/api/health").status_code == 200
        assert http.post("/api/youtube", json={"url": URL}).status_code == 401
        assert (
            http.post("/api/youtube", json={"url": URL}, headers={"X-Api-Token": "no"}).status_code
            == 401
        )
        bueno = http.post("/api/youtube", json={"url": URL}, headers={"X-Api-Token": "secreto"})
        assert bueno.status_code == 200
        bearer = http.post(
            "/api/youtube", json={"url": URL}, headers={"Authorization": "Bearer secreto"}
        )
        assert bearer.status_code == 200

    apagado = ClienteFalso()
    with TestClient(
        crear_app(
            config_prueba(tmp_path / "off", enabled=False, api_token="secreto"),
            apagado,
            seguir_sin_red,
        )
    ) as http:
        assert http.get("/api/health").json()["ok"] is True
        respuesta = http.post("/api/youtube", json={"url": URL})
        assert respuesta.status_code == 503
        assert respuesta.json()["error"] == MENSAJE_APAGADO

    corto = ClienteFalso()
    with TestClient(
        crear_app(
            config_prueba(tmp_path / "cuota", daily_quota_bytes=len(MP4)), corto, seguir_sin_red
        )
    ) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "done")
        agotada = http.post("/api/youtube", json={"url": URL})
        assert agotada.status_code == 503
        assert agotada.json()["error"] == MENSAJE_CUOTA

    justo = ClienteFalso()
    justo.info = json.loads(json.dumps(justo.info))
    justo.info["formats"][0]["filesize"] = 5000
    with TestClient(
        crear_app(config_prueba(tmp_path, daily_quota_bytes=100), justo, seguir_sin_red)
    ) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "error")
        assert justo.descargas == 0
        assert "cuota" in http.get(f"/api/youtube/{job_id}").json()["error"]


def test_el_servidor_local_viejo_sigue_funcionando(client: TestClient) -> None:
    estado = client.get("/api/estado")
    assert estado.status_code == 200
    assert estado.json()["ytdlp"] is True
    creado = client.get("/api/youtube", params={"url": URL})
    assert creado.status_code == 200
    cuerpo = creado.json()
    assert cuerpo["estado"] in {"en_cola", "descargando", "procesando", "listo"}
    esperar(
        lambda: client.get("/api/trabajo", params={"id": cuerpo["id"]}).json()["estado"] == "listo"
    )
    listo = client.get("/api/trabajo", params={"id": cuerpo["id"]}).json()
    assert listo["titulo"] == "ensayo"
    assert listo["video"].endswith("/video")
    assert client.get(listo["video"]).content == MP4


def test_servir_el_video_completo_programa_su_borrado(tmp_path) -> None:
    cliente = ClienteFalso()
    aplicacion = crear_app(
        config_prueba(tmp_path, serve_grace_seconds=0, job_ttl_seconds=3600),
        cliente,
        seguir_sin_red,
    )
    with TestClient(aplicacion) as http:
        job_id = http.post("/api/youtube", json={"url": URL}).json()["job_id"]
        esperar(lambda: http.get(f"/api/youtube/{job_id}").json()["status"] == "done")
        assert (
            http.get(f"/api/youtube/{job_id}/video", headers={"Range": "bytes=0-3"}).status_code
            == 206
        )
        aplicacion.state.tienda.barrer(time.time() + 1)
        assert (tmp_path / f"{job_id}.mp4").is_file()
        assert http.get(f"/api/youtube/{job_id}/video").status_code == 200
        aplicacion.state.tienda.barrer(time.time() + 5)
        assert not (tmp_path / f"{job_id}.mp4").exists()


@pytest.mark.parametrize("url", ["https://evil.example/watch?v=abcdefghijk", "not a url", ""])
def test_url_invalida(client: TestClient, url: str) -> None:
    respuesta = client.post("/api/youtube", json={"url": url})
    assert respuesta.status_code == 400
    assert respuesta.json()["error"]
