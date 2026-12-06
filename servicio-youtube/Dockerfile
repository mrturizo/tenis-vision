# Imagen para correr sola. No incluye ffmpeg: Tenis Visión no usa el audio
# (la cámara pide audio:false, el video va en mute y el impacto sale de la pose).
# El MP4 es una sola pista de video, así que yt-dlp no tiene que unir nada.
# Deno sí hace falta: yt-dlp 2026 resuelve el reto de YouTube con yt-dlp-ejs.
FROM --platform=linux/amd64 python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /build
COPY pyproject.toml requirements.txt ./
COPY src ./src
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir --no-deps .

ARG DENO_VERSION=2.9.8
ARG DENO_SHA256=e890975bc2549807bbcc0b584ffafda72cc7c93349dd99c80483dd784f6c4609
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl unzip \
    && curl -fsSL -o /tmp/deno.zip "https://github.com/denoland/deno/releases/download/v${DENO_VERSION}/deno-x86_64-unknown-linux-gnu.zip" \
    && echo "${DENO_SHA256}  /tmp/deno.zip" | sha256sum -c - \
    && unzip -d /opt/deno /tmp/deno.zip \
    && chmod 755 /opt/deno/deno \
    && rm -rf /var/lib/apt/lists/* /tmp/deno.zip

FROM --platform=linux/amd64 python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:/opt/deno:$PATH" \
    HOME=/tmp \
    XDG_CACHE_HOME=/tmp \
    TMPDIR=/tmp \
    DENO_DIR=/tmp/deno \
    PORT=7860 \
    TEMP_DIR=/tmp

RUN groupadd --gid 10001 youtube \
    && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin youtube \
    && apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /opt/venv /opt/venv
COPY --from=builder /opt/deno/deno /usr/local/bin/deno

USER 10001:10001
EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
    CMD ["/opt/venv/bin/python", "-m", "servicio_youtube.healthcheck"]

CMD ["/opt/venv/bin/python", "-m", "servicio_youtube"]
