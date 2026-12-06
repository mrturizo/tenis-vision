import logging

import uvicorn

from servicio_youtube.config import desde_entorno


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
    cfg = desde_entorno()
    cfg.asegurar_temporal()
    uvicorn.run(
        "servicio_youtube.app:crear_app",
        factory=True,
        host=cfg.host,
        port=cfg.port,
        log_level="info",
        proxy_headers=False,
        server_header=False,
    )


if __name__ == "__main__":
    main()
