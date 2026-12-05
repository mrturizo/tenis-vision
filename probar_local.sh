#!/usr/bin/env bash
# Sirve la app en http://127.0.0.1:8765/ sin publicarla en Pages.
cd "$(dirname "$0")"
echo "Abre http://127.0.0.1:8765/  (Ctrl+C para parar). Elige el golpe y pulsa Demo o Analizar video."
exec python3 -m http.server 8765 --bind 127.0.0.1
