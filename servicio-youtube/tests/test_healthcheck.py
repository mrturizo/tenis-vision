import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

from servicio_youtube import healthcheck


def _servir(cuerpo: bytes, codigo: int = 200) -> tuple[ThreadingHTTPServer, int]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            self.send_response(codigo)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(cuerpo)

        def log_message(self, *_args: object) -> None:
            return

    servidor = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    return servidor, servidor.server_address[1]


def test_healthcheck_contra_api_health(monkeypatch: pytest.MonkeyPatch) -> None:
    servidor, puerto = _servir(json.dumps({"ok": True, "version": "1.0.0"}).encode())
    monkeypatch.setenv("PORT", str(puerto))
    try:
        healthcheck.main()
    finally:
        servidor.shutdown()


def test_healthcheck_falla_si_no_esta_ok(monkeypatch: pytest.MonkeyPatch) -> None:
    servidor, puerto = _servir(b'{"ok": false}', 503)
    monkeypatch.setenv("PORT", str(puerto))
    try:
        with pytest.raises(SystemExit):
            healthcheck.main()
    finally:
        servidor.shutdown()
