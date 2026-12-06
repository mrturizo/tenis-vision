# servicio-youtube

Servicio pequeño para bajar **un** video corto de YouTube y entregárselo a [Tenis Visión](https://mrturizo.github.io/tenis-vision/) o a biomecanica-3d. El análisis sigue en el navegador. Esta carpeta se despliega sola: no depende del resto del repositorio.

**No está desplegado.** La plataforma candidata es Render Free y todavía no está aprobada. No hay que crear cuentas ni pagos desde este cambio.

Render Free se duerme. Al despertar **se pierden los trabajos que solo estaban en memoria** y también el archivo de la cuota diaria, porque vive en `/tmp`. Un `GET /api/youtube/{job_id}` que responde **404** significa eso: el trabajo ya no está y hay que **volver a enviar el enlace**. El front de Tenis Visión lo reintenta como máximo 2 veces.

## Contrato

| Método | Ruta | Respuesta |
| --- | --- | --- |
| `GET` | `/api/health` | `{"ok": true, "version": "1.0.0"}` |
| `POST` | `/api/youtube` con `{"url": "https://…"}` | `{"job_id": "…"}` |
| `GET` | `/api/youtube/{job_id}` | `{"status": "queued"\|"downloading"\|"processing"\|"done"\|"error", "progress": 0-100, "error": null\|"..."}` |
| `GET` | `/api/youtube/{job_id}/video` | MP4. Acepta `Range` |

Un 404 en `/api/youtube/{job_id}` (o en el `/api/trabajo` de compatibilidad) trae este mensaje: el servicio se reinició y no guarda la cola.

`ENABLED=0` no apaga `/api/health` (sigue en 200 para la sonda y para que el front encuentre el servicio). El `POST` y el inicio por el contrato viejo responden **503** con un texto que pide usar «Analizar video».

Si la cuota del día ya está llena, el inicio también responde **503**.

El token, si `API_TOKEN` está definido, se exige en las descargas. Vale `X-Api-Token: <token>` o `Authorization: Bearer <token>`. `/api/health` y `/api/estado` quedan abiertos.

### Compatibilidad con el servidor local de Tenis Visión

La app de escritorio llama a `GET /api/estado`, `GET /api/youtube?url=` y `GET /api/trabajo?id=`. Esas rutas siguen aquí, con `estado` en `en_cola`, `descargando`, `procesando`, `listo` o `error`. El contrato nuevo usa los nombres en inglés de la tabla de arriba.

## Límites

Todo sale de variables de entorno. Si el valor está vacío, se usa el de la tabla. Los techos no se pueden subir por entorno: 2 minutos, 720p, 200 MiB por archivo, 2 trabajos a la vez y 5 GiB de cuota diaria.

| Variable | Vacío significa | Techo |
| --- | --- | --- |
| `PORT` | `7860` | 1–65535 |
| `HOST` | `0.0.0.0` | |
| `TEMP_DIR` | `/tmp` | ruta absoluta |
| `CORS_ORIGINS` | `https://mrturizo.github.io` | lista separada por comas |
| `MAX_DURATION_SECONDS` | `120` | 1–120. Se mira en los metadatos, antes de bajar |
| `MAX_HEIGHT` | `720` | 144–720 |
| `MAX_FILE_BYTES` | 120 MiB | 1–200 MiB |
| `MAX_CONCURRENT_JOBS` | `1` | 1 o 2. Lo que sobre espera en cola |
| `MAX_QUEUED_JOBS` | `2` | 0–8 |
| `JOB_TTL_SECONDS` | `600` | 30–3600. Borra el video y el trabajo |
| `SERVE_GRACE_SECONDS` | `30` | 0–300. Tras un `GET` completo del MP4 |
| `YTDLP_TIMEOUT_SECONDS` | `120` | 5–300. Mata el proceso de yt-dlp |
| `RATE_LIMIT_REQUESTS` | `6` | por IP y ventana, solo al crear un trabajo |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | |
| `API_TOKEN` | vacío = sin token | |
| `ENABLED` | `1` | `0` responde 503 en las descargas |
| `DAILY_QUOTA_BYTES` | 160 MiB | 0–5 GiB. `0` no deja bajar nada |

La cuota de 160 MiB es un tope diario pensado para el egreso gratis de Render (unos 5 GB al mes). Es un límite de este proceso, no la cuenta del proveedor: al dormirse la instancia, `/tmp` desaparece y el contador vuelve a cero. Aun así conviene dejarlo bajo.

CORS permite `GET`, `POST` y `OPTIONS`, y solo la cabecera `Content-Type`. Si hay token, también `Authorization` y `X-Api-Token`. El origen por defecto es `https://mrturizo.github.io`. `localhost`, `127.0.0.1` y `[::1]`, en cualquier puerto, se aceptan siempre para probar en local. Otro origen hay que ponerlo en `CORS_ORIGINS` (sustituye la lista, no se suma).

Solo se aceptan enlaces `https` de YouTube. No se siguen redirecciones hacia otro host ni hacia una IP interna. Se rechazan directos, videos de más de 2 minutos y formatos que no sean un MP4 de solo video (sin audio, sin unir pistas, como máximo 720p).

## Correrlo en local

Desde esta carpeta, con Docker:

```bash
docker build --platform linux/amd64 -t servicio-youtube .
docker run --rm --read-only --tmpfs /tmp -p 7860:7860 servicio-youtube
```

La raíz del contenedor es de solo lectura. Lo único escribible es `/tmp` (videos, cuota y caché de Deno). El proceso corre con el usuario `10001`. La sonda de Docker es Python contra `/api/health`; la imagen no trae curl.

Sin Docker, con Python 3.12:

```bash
python -m venv .venv
.venv/bin/pip install -e ".[dev]"
TEMP_DIR=/tmp .venv/bin/python -m servicio_youtube
```

Pruebas (yt-dlp va simulado, sin red):

```bash
.venv/bin/ruff check .
.venv/bin/pytest
```

## Por qué no hay ffmpeg, y por qué sí hay Deno

Tenis Visión no usa el audio: la cámara pide `audio: false`, el video va en mute y el golpe sale de la pose y de la pelota. El servicio pide un solo MP4 de video, así que yt-dlp no tiene que mezclar pistas y **no hace falta ffmpeg**.

Deno sí hace falta. yt-dlp 2026 (fijado en `2026.12.6`, con `yt-dlp-ejs`) resuelve el reto de YouTube con un runtime de JavaScript. La imagen lleva Deno `2.9.8`.

## Aviso legal

Los términos de YouTube no permiten la descarga automática, salvo donde YouTube lo autorice. yt-dlp esquiva medidas técnicas de la plataforma. Un servicio abierto, sin token, se convierte en un descargador público: eso es un riesgo de derechos de autor y de esos términos, y no es solo de tenis (cualquier video corto que pase los límites se bajaría).

Recomendación: uso personal, `API_TOKEN` obligatorio antes de exponerlo, no redistribuir los archivos, TTL corto y borrado al servirlos. El token no puede esconderse dentro del JavaScript de GitHub Pages: quien mire el código lo ve. Antes de un despliegue público conviene una revisión legal. Este repositorio no despliega nada.

## Pasos de despliegue, sin ejecutar

1. Quien elija el host (candidato: Render Free) construye esta carpeta y la corre con raíz de solo lectura y `/tmp` escribible. El tmpfs tiene que caber `MAX_FILE_BYTES`.
2. Definir `API_TOKEN`, un `DAILY_QUOTA_BYTES` bajo y, si hace falta apagarlo, `ENABLED=0`. No commitear secretos.
3. Poner HTTPS delante. CORS ya cubre `https://mrturizo.github.io` y localhost.
4. Cuando exista la URL, escribir la misma base (sin barra final) en `src/youtube_config.js` de este repo y en el de biomecanica-3d, y regenerar `tenis.bundle.js`.
5. Aceptar que, al dormirse, los trabajos en curso desaparecen (404) y la cuota del día se reinicia.
