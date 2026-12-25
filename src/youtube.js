import { youtubeConfig } from "./youtube_config.js";

// Dos modos de YouTube conviven en este módulo.
// 1) Cliente del servicio (servicio-youtube/ y servidor local): ?api=, youtube_config.js o /api/health.
// 2) Pestaña compartida en GitHub Pages: abrir el enlace y capturar esa pestaña, sin descargar.
// El panel web no pasa por el cliente; el cliente no monta el panel.

// Cliente del servicio de YouTube (carpeta servicio-youtube/ de este repo).
// Orden, el mismo que biomecanica-3d: ?api= y ?token=, /api/health del mismo
// origen, la URL de youtube_config.js y al final el servidor local de siempre.
// En GitHub Pages el formulario solo se ofrece si hay una URL remota (?api= o config).

export const TEXTO_DESPERTAR = "Despertando el servicio…";
const HOSTS_LOCALES = new Set(["localhost", "127.0.0.1", "[::1]"]);
const ACTIVOS = new Set(["queued", "downloading", "processing"]);

export function normalizarBase(valor) {
  return String(valor ?? "").trim().replace(/\/+$/, "");
}

export function baseHttpValida(base) {
  if (!base) return false;
  try {
    const u = new URL(base);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function configEfectiva({ search = "", archivo = youtubeConfig, ventana = {} } = {}) {
  const q = new URLSearchParams(String(search).replace(/^\?/, ""));
  const apiQuery = q.get("api");
  const tokenQuery = q.get("token");
  const forzado = apiQuery != null && apiQuery.trim() !== "";
  const api = forzado ? normalizarBase(apiQuery) : (normalizarBase(ventana.api) || normalizarBase(archivo.api));
  const token = tokenQuery != null && tokenQuery !== ""
    ? tokenQuery
    : (ventana.token || archivo.token || "");
  const tokenHeader = ventana.tokenHeader || archivo.tokenHeader || "Authorization";
  return { api, token, tokenHeader, forzado };
}

export function encabezados(config) {
  if (!config?.token) return {};
  const nombre = config.tokenHeader || "Authorization";
  const valor = nombre.toLowerCase() === "authorization" && !/^bearer\s+/i.test(config.token)
    ? `Bearer ${config.token}`
    : config.token;
  return { [nombre]: valor };
}

export function unir(base, ruta) {
  const limpia = String(ruta).replace(/^\/+/, "");
  const b = normalizarBase(base);
  return b ? `${b}/${limpia}` : `/${limpia}`;
}

function paginaDe(pageUrl) {
  const u = new URL(pageUrl);
  const local = HOSTS_LOCALES.has(u.hostname);
  const http = u.protocol === "http:" || u.protocol === "https:";
  return { local, http, protocol: u.protocol };
}

async function leerJson(res) {
  const texto = typeof res.text === "function" ? await res.text() : "";
  if (!texto) return {};
  try {
    const datos = JSON.parse(texto);
    return datos && typeof datos === "object" ? datos : {};
  } catch {
    return { error: String(texto).slice(0, 240) };
  }
}

function mensajeHttp(estado, datos) {
  const texto = typeof datos?.error === "string" ? datos.error : (typeof datos?.detail === "string" ? datos.detail : "");
  if (estado === 503) {
    return texto || "El servicio de YouTube no está disponible. Usa «Analizar video» con un archivo de tu equipo.";
  }
  return texto || `El servicio respondió ${estado}`;
}

export function textoAmable(msg = "") {
  if (/sign in|not a bot|confirm/i.test(msg)) {
    return "YouTube bloqueó la descarga desde el servidor. Baja el video en tu equipo y ábrelo con «Analizar video».";
  }
  return msg || "Falló la descarga.";
}

export function textoProgreso(status, progress) {
  const n = Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : 0;
  switch (status) {
    case "queued":
      return `YouTube: en cola… ${n} %`;
    case "downloading":
      return `Descargando de YouTube… ${n} %`;
    case "processing":
      return `Preparando el video… ${n} %`;
    case "done":
      return "Video listo. Analizando…";
    case "error":
      return "YouTube: error";
    default: {
      const otro = status;
      return `YouTube: ${otro}… ${n} %`;
    }
  }
}

function exigirEstado(status) {
  switch (status) {
    case "queued":
    case "downloading":
    case "processing":
    case "done":
    case "error":
      return status;
    default: {
      const otro = status;
      throw new Error(`Estado desconocido: ${otro}`);
    }
  }
}

export async function comprobarSalud(base, { fetch: fetchFn, timeoutMs = 2500, onEspera, headers = {} } = {}) {
  if (timeoutMs >= 60000) onEspera?.(TEXTO_DESPERTAR);
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(unir(base, "api/health"), { headers, cache: "no-store", signal: ctrl.signal });
    if (!res.ok) return null;
    const datos = await leerJson(res);
    if (datos.ok !== true) return null;
    return { ok: true, version: datos.version ?? null };
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

async function comprobarLegacy(base, { fetch: fetchFn, timeoutMs = 2500 } = {}) {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(unir(base, "api/estado"), { cache: "no-store", signal: ctrl.signal });
    if (!res.ok) return null;
    const datos = await leerJson(res);
    if (!datos || (datos.ytdlp == null && !datos.servidor)) return null;
    if (!datos.ytdlp) return { tipo: "legacy-sin", salud: datos };
    return { tipo: "legacy", salud: datos };
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

function resultado(parcial) {
  return {
    tipo: "ninguno",
    base: "",
    origen: null,
    version: null,
    mensaje: "",
    mostrar: false,
    puede: false,
    salud: null,
    ...parcial,
  };
}

function mezclaInsegura(protocol, base) {
  if (protocol !== "https:" || !base) return false;
  try {
    const u = new URL(base);
    return u.protocol === "http:" && !HOSTS_LOCALES.has(u.hostname);
  } catch {
    return true;
  }
}

export async function elegirBackend({
  fetch: fetchFn,
  pageUrl,
  search = "",
  archivo = youtubeConfig,
  ventana = {},
  web = false,
  onEspera,
  timeoutLocalMs = 2500,
  timeoutFrioMs = 70000,
} = {}) {
  const cfg = configEfectiva({ search, archivo, ventana });
  const headers = encabezados(cfg);
  const pagina = paginaDe(pageUrl);
  const publica = web && !pagina.local;
  const hayRemota = Boolean(cfg.forzado || cfg.api);
  const depsLocal = { fetch: fetchFn, timeoutMs: timeoutLocalMs, headers };
  const depsFrio = { fetch: fetchFn, timeoutMs: timeoutFrioMs, onEspera, headers };

  const cerrar = (parcial) => resultado({
    mostrar: pagina.local || hayRemota || parcial.tipo === "nuevo" || parcial.tipo === "legacy",
    puede: parcial.tipo === "nuevo" || parcial.tipo === "legacy" || (publica && hayRemota && parcial.tipo !== "legacy-sin"),
    ...parcial,
  });

  if (cfg.forzado) {
    if (!baseHttpValida(cfg.api)) {
      return cerrar({ mensaje: "La URL de ?api= tiene que empezar por http:// o https://." });
    }
    if (mezclaInsegura(pagina.protocol, cfg.api)) {
      return cerrar({ mensaje: "En esta página https la URL de ?api= también tiene que ser https. Usa «Analizar video» con un archivo." });
    }
    const salud = await comprobarSalud(cfg.api, depsFrio);
    if (!salud) {
      return cerrar({
        base: cfg.api,
        origen: "override",
        mensaje: `No responde el servicio de YouTube en ${cfg.api}. Puede estar dormido. Prueba otra vez o usa «Analizar video» con un archivo.`,
      });
    }
    return cerrar({
      tipo: "nuevo",
      base: cfg.api,
      origen: "override",
      version: salud.version,
      mensaje: `Servicio de YouTube en ${cfg.api}${salud.version ? ` · ${salud.version}` : ""}.`,
    });
  }

  if (pagina.http) {
    const mismo = await comprobarSalud("", depsLocal);
    if (mismo) {
      return cerrar({
        tipo: "nuevo",
        base: "",
        origen: "local",
        version: mismo.version,
        mensaje: "Servicio de YouTube de esta página. Hasta 2 min, 720p, sin audio; el archivo se borra al poco tiempo.",
      });
    }
  }

  if (cfg.api) {
    if (!baseHttpValida(cfg.api)) {
      return cerrar({ mensaje: "La URL remota del servicio de YouTube tiene que empezar por http:// o https://." });
    }
    if (mezclaInsegura(pagina.protocol, cfg.api)) {
      return cerrar({ mensaje: "La página es https y la URL del servicio es http. En src/youtube_config.js tiene que ser https. Mientras tanto usa «Analizar video»." });
    }
    const remoto = await comprobarSalud(cfg.api, depsFrio);
    if (remoto) {
      return cerrar({
        tipo: "nuevo",
        base: cfg.api,
        origen: "remoto",
        version: remoto.version,
        mensaje: "El enlace se baja en el servicio configurado (hasta 2 min, 720p, sin audio) y el análisis sigue en este navegador. Si falla, usa «Analizar video» con un archivo.",
      });
    }
  }

  if (pagina.http && !publica) {
    const legado = await comprobarLegacy("", { fetch: fetchFn, timeoutMs: timeoutLocalMs });
    if (legado?.tipo === "legacy") {
      const version = typeof legado.salud.ytdlp === "string" ? ` ${legado.salud.ytdlp}` : "";
      return cerrar({
        tipo: "legacy",
        base: "",
        origen: "legacy",
        version: legado.salud.ytdlp,
        salud: legado.salud,
        mensaje: version
          ? `Servidor local listo · yt-dlp${version}.`
          : "Se descarga a una carpeta temporal de tu computador (≤720p, sin audio), se analiza y se borra al cerrar la app. Uso personal: respeta los términos de YouTube y los derechos del autor; no publiques el video ni el análisis sin permiso.",
      });
    }
    if (legado?.tipo === "legacy-sin") {
      return cerrar({
        tipo: "legacy-sin",
        origen: "legacy",
        salud: legado.salud,
        mostrar: true,
        puede: false,
        mensaje: "Falta yt-dlp. Cierra la ventana negra y abre de nuevo iniciar_windows.bat: te ofrece instalarlo. O ejecuta py -m pip install --user yt-dlp.",
      });
    }
  }

  if (publica && !hayRemota) {
    return cerrar({
      mostrar: false,
      puede: false,
      mensaje: "Los enlaces de YouTube solo funcionan en la versión de computador (iniciar_windows.bat) o cuando hay un servicio configurado en src/youtube_config.js. Aquí usa la cámara o «Analizar video» con un archivo.",
    });
  }
  if (hayRemota) {
    return cerrar({
      mensaje: `No hay servicio para bajar el enlace: no responde /api/health en esta página ni en ${cfg.api}. Puede estar dormido. Usa «Analizar video» con un archivo.`,
    });
  }
  return cerrar({
    mensaje: "Para pegar enlaces de YouTube abre la app con iniciar_windows.bat o levanta servicio-youtube (Docker, puerto 7860). También puedes usar «Analizar video» con un archivo.",
  });
}

function relojPorDefecto() {
  return {
    now: () => Date.now(),
    sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
  };
}

function relojDe(now, sleep) {
  const base = relojPorDefecto();
  return {
    now: typeof now === "function" ? now : base.now,
    sleep: typeof sleep === "function" ? sleep : base.sleep,
  };
}

async function pedir(url, opts, { fetch: fetchFn, ahora, inicio, timeoutMs }) {
  const restante = timeoutMs - (ahora() - inicio);
  if (restante <= 0) throw new Error("Tardó demasiado. Prueba un video más corto o usa «Analizar video» con un archivo.");
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), restante);
  try {
    return await fetchFn(url, { ...opts, signal: ctrl.signal });
  } catch (e) {
    if (e instanceof Error && /Tardó demasiado/.test(e.message)) throw e;
    if (ctrl.signal.aborted) throw new Error("El servicio no responde. Puede estar despertando: prueba otra vez o usa «Analizar video» con un archivo.");
    throw new Error("No se pudo contactar el servicio de YouTube. Usa «Analizar video» con un archivo.");
  } finally {
    clearTimeout(reloj);
  }
}

export async function bajarYouTube({
  fetch: fetchFn,
  backend,
  url,
  headers = {},
  onProgreso = () => {},
  timeoutMs = 4 * 60 * 1000,
  intervaloMs = 800,
  maxReenvios = 2,
  now,
  sleep,
} = {}) {
  if (!backend || backend.tipo === "ninguno" || backend.tipo === "legacy-sin") {
    throw new Error(backend?.mensaje || "No hay servicio de YouTube. Usa «Analizar video» con un archivo.");
  }
  if (backend.tipo === "legacy") return bajarLegacy({ fetch: fetchFn, backend, url, onProgreso, timeoutMs, intervaloMs, now, sleep });
  if (backend.tipo !== "nuevo") throw new Error(`Modo de backend desconocido: ${backend.tipo}`);
  const { now: ahora, sleep: dormir } = relojDe(now, sleep);
  const inicio = ahora();
  const ctx = { fetch: fetchFn, ahora, inicio, timeoutMs };
  let reenvios = 0;
  while (reenvios <= maxReenvios) {
    if (backend.origen === "remoto" || backend.origen === "override") {
      onProgreso({ status: "queued", progress: 0, texto: TEXTO_DESPERTAR });
    }
    const creadoRes = await pedir(unir(backend.base, "api/youtube"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
      body: JSON.stringify({ url }),
      cache: "no-store",
    }, ctx);
    const creado = await leerJson(creadoRes);
    if (creadoRes.status === 503 || !creadoRes.ok) throw new Error(textoAmable(mensajeHttp(creadoRes.status, creado)));
    const jobId = creado.job_id;
    if (!jobId || typeof jobId !== "string") throw new Error("El servicio no devolvió job_id.");
    let perdido = false;
    while (!perdido) {
      await dormir(intervaloMs);
      const est = await pedir(unir(backend.base, `api/youtube/${encodeURIComponent(jobId)}`), {
        headers: { Accept: "application/json", ...headers },
        cache: "no-store",
      }, ctx);
      const job = await leerJson(est);
      if (est.status === 404) {
        reenvios += 1;
        perdido = true;
        if (reenvios > maxReenvios) {
          throw new Error("El servicio se reinició y perdió la descarga. Intenta de nuevo o usa «Analizar video» con un archivo.");
        }
        onProgreso({ status: "queued", progress: 0, texto: "El servicio se reinició y perdió la descarga. Reenviando…" });
        break;
      }
      if (!est.ok) throw new Error(textoAmable(mensajeHttp(est.status, job)));
      const status = exigirEstado(job.status);
      const progress = Number.isFinite(job.progress) ? job.progress : 0;
      onProgreso({ status, progress, texto: status === "error" ? textoAmable(job.error || "") : textoProgreso(status, progress) });
      if (status === "error") throw new Error(textoAmable(job.error || "El servicio no pudo bajar el video."));
      if (status === "done") {
        const video = await pedir(unir(backend.base, `api/youtube/${encodeURIComponent(jobId)}/video`), {
          headers: { ...headers },
          cache: "no-store",
        }, ctx);
        if (!video.ok) {
          const datos = await leerJson(video);
          throw new Error(mensajeHttp(video.status, datos));
        }
        const blob = await video.blob();
        return { blob, titulo: "", fps: null, alto: null, jobId };
      }
      if (!ACTIVOS.has(status)) throw new Error(`Estado desconocido: ${status}`);
    }
  }
  throw new Error("El servicio se reinició y perdió la descarga. Intenta de nuevo o usa «Analizar video» con un archivo.");
}

async function bajarLegacy({ fetch: fetchFn, backend, url, onProgreso, timeoutMs, intervaloMs, now, sleep }) {
  const { now: ahora, sleep: dormir } = relojDe(now, sleep);
  const inicio = ahora();
  const ctx = { fetch: fetchFn, ahora, inicio, timeoutMs };
  let r = await pedir(unir(backend.base, "api/youtube?url=" + encodeURIComponent(url)), { cache: "no-store" }, ctx);
  let t = await leerJson(r);
  if (!r.ok || t.error) throw new Error(t.error || "no se pudo iniciar la descarga");
  while (t.estado !== "listo") {
    if (t.estado === "error") throw new Error(t.error || "error");
    onProgreso({
      status: "downloading",
      progress: t.progreso ?? 0,
      texto: `Descargando de YouTube… ${t.progreso != null ? t.progreso + " %" : ""}`,
    });
    await dormir(intervaloMs);
    r = await pedir(unir(backend.base, "api/trabajo?id=" + encodeURIComponent(t.id)), { cache: "no-store" }, ctx);
    t = await leerJson(r);
  }
  const videoUrl = typeof t.video === "string" && /^https?:\/\//.test(t.video) ? t.video : unir(backend.base, t.video || "");
  const video = await pedir(videoUrl, { cache: "no-store" }, ctx);
  if (!video.ok) throw new Error("no se pudo leer el video");
  const blob = await video.blob();
  return { blob, titulo: t.titulo || "", fps: t.fps ?? null, alto: t.alto ?? null, jobId: t.id };
}

// YouTube en la versión web (GitHub Pages), sin servidor y sin descargar el video.
// El enlace solo se normaliza y se abre en otra pestaña. El análisis usa la pestaña
// que la persona comparte con getDisplayMedia (la API de «compartir pantalla» del navegador).
// El modo local con yt-dlp (servidor.py, sin data-web="1") no pasa por aquí.

export const AVISO_MOVIL_CORTO =
  "En el celular no se comparte una pestaña de YouTube. Graba la pantalla con la grabadora del sistema (iPhone: Centro de control. Android: ajustes rápidos) y ábrela con Video. O usa yt-dlp en un computador. Toca para cerrar.";

export const AVISO_USO =
  "Solo para análisis personal. Respeta los términos de YouTube y los derechos del contenido. Esta página no descarga el video ni usa un proxy: tú lo reproduces en YouTube y compartes esa pestaña. No publiques el video ni el análisis sin permiso.";

export const DURACION_MAX_DEFECTO = 120;
export const DURACION_MIN = 5;
export const DURACION_MAX_TOPE = 600;
export const UMBRAL_ANCHO = 960;
export const UMBRAL_ALTO = 540;

/** Solo estos dos. vp9 primero; vp8 si el navegador no anuncia vp9. */
export const MIME_CANDIDATOS = ["video/webm;codecs=vp9", "video/webm;codecs=vp8"];

const ID_VIDEO = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"]);

export function parsearTiempoYouTube(valor) {
  if (valor == null) return null;
  const s = String(valor).trim().toLowerCase().replace(/s$/, "");
  if (!s) return null;
  if (/^\d+$/.test(s)) return +s;
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+))?$/.exec(s);
  if (!m || m[0] !== s || (!m[1] && !m[2] && !m[3])) return null;
  return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
}

function hostYouTube(hostname) {
  const host = String(hostname || "").replace(/^www\./, "").toLowerCase();
  return HOSTS.has(host) || host.endsWith(".youtube.com");
}

/**
 * Acepta watch, youtu.be, shorts (y embed/live, que son el mismo video) y el parámetro t=
 * (también start= y el #t= viejo). Devuelve la URL canónica de watch, o { ok:false, error }.
 */
export function normalizarEnlaceYouTube(entrada) {
  const bruto = String(entrada ?? "").trim();
  if (!bruto) return { ok: false, error: "Pega un enlace de YouTube." };
  let texto = bruto;
  if (texto.startsWith("//")) texto = "https:" + texto;
  else if (!/^[a-z][a-z0-9+.-]*:/i.test(texto)) texto = "https://" + texto;
  let url;
  try { url = new URL(texto); }
  catch { return { ok: false, error: "Ese texto no es un enlace." }; }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return { ok: false, error: "El enlace tiene que empezar por https." };
  if (!hostYouTube(url.hostname))
    return { ok: false, error: "Solo se aceptan enlaces de YouTube (youtube.com/watch, youtu.be o shorts)." };

  const partes = url.pathname.split("/").filter(Boolean);
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  let id = null;
  if (host === "youtu.be") id = partes[0] || null;
  else if (partes[0] === "shorts" || partes[0] === "embed" || partes[0] === "live" || partes[0] === "v") id = partes[1] || null;
  else id = url.searchParams.get("v");
  if (!id || !ID_VIDEO.test(id))
    return { ok: false, error: "No encontré el video en ese enlace. Usa uno de watch, youtu.be o shorts." };

  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const tRaw = [url.searchParams.get("t"), url.searchParams.get("start"), hash.get("t")].find((v) => v != null && String(v).trim() !== "") ?? null;
  const leido = tRaw == null ? null : parsearTiempoYouTube(tRaw);
  if (tRaw != null && leido == null)
    return { ok: false, error: "No entendí el tiempo (t=). Usa segundos (90) o un valor como 1m30s." };
  const segundos = leido > 0 ? leido : null;
  const canon = segundos
    ? `https://www.youtube.com/watch?v=${id}&t=${segundos}s`
    : `https://www.youtube.com/watch?v=${id}`;
  return { ok: true, id, segundos, url: canon };
}

export function esMovil({ userAgent = "", maxTouchPoints = 0 } = {}) {
  const ua = String(userAgent || "");
  if (/Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(ua)) return true;
  // iPadOS se anuncia como Macintosh; un Mac de escritorio no tiene varios puntos táctiles.
  if (/Macintosh/i.test(ua) && maxTouchPoints > 1) return true;
  return false;
}

/** motivo: "movil" | "sin-api" | "inseguro" | null. En el celular se oculta aunque exista la API. */
export function soporteCompartirPestaña({ getDisplayMedia, userAgent = "", maxTouchPoints = 0, seguro = true } = {}) {
  if (esMovil({ userAgent, maxTouchPoints })) return { soportado: false, motivo: "movil" };
  if (seguro === false) return { soportado: false, motivo: "inseguro" };
  if (typeof getDisplayMedia !== "function") return { soportado: false, motivo: "sin-api" };
  return { soportado: true, motivo: null };
}

export function textoSinSoporte(motivo) {
  if (motivo === "movil")
    return "En el celular no se puede compartir una pestaña del navegador, así que ese botón no está.\n\n" +
      "1. Graba la pantalla con la grabadora del sistema mientras ves el video. En iPhone o iPad: Centro de control → Grabación de pantalla. En Android: ajustes rápidos → Grabar pantalla. Después súbelo con «Analizar video».\n" +
      "2. Si el clip es tuyo o ya lo tienes descargado, ábrelo desde la galería con «Analizar video».\n" +
      "3. En un computador, la versión local con yt-dlp (iniciar_windows.bat) analiza el enlace sin este paso.";
  if (motivo === "inseguro")
    return "Compartir la pestaña solo funciona por https, o en localhost. Ábrela desde GitHub Pages o con el servidor local.\n\n" +
      "Si no puedes: graba la pantalla con la grabadora del sistema (iPhone o Android), sube ese archivo desde la galería con «Analizar video», o usa en un computador la versión local con yt-dlp.";
  return "Este navegador no puede compartir una pestaña (no tiene getDisplayMedia). Ábrelo en Chrome o Edge de escritorio, actualizados.\n\n" +
    "Si no puedes: graba la pantalla con la grabadora del sistema (iPhone o Android), sube ese archivo desde la galería con «Analizar video», o usa en un computador la versión local con yt-dlp.";
}

export function elegirMimeGrabacion(isTypeSupported) {
  const admite = typeof isTypeSupported === "function" ? isTypeSupported : () => false;
  for (const tipo of MIME_CANDIDATOS) if (admite(tipo)) return tipo;
  return "";
}

/** Si hay audio y el navegador admite opus junto al codec de video, se incluye. Si no, el clip queda sin audio. */
export function planGrabacion(hayAudio, isTypeSupported) {
  const video = elegirMimeGrabacion(isTypeSupported);
  if (!video) return { ok: false, mime: "", sinAudio: true, error: "Este navegador no graba webm con vp9 ni con vp8." };
  if (!hayAudio) return { ok: true, mime: video, sinAudio: false, error: "" };
  const admite = typeof isTypeSupported === "function" ? isTypeSupported : () => false;
  const conAudio = video.includes("vp9") ? "video/webm;codecs=vp9,opus" : "video/webm;codecs=vp8,opus";
  if (admite(conAudio)) return { ok: true, mime: conAudio, sinAudio: false, error: "" };
  return { ok: true, mime: video, sinAudio: true, error: "" };
}

export function opcionesDisplayMedia({ audio = false } = {}) {
  return {
    video: { displaySurface: "browser" },
    audio: !!audio,
    preferCurrentTab: false,
    selfBrowserSurface: "exclude",
  };
}

export function explicarErrorCompartir(e) {
  const n = e?.name || "";
  if (n === "NotAllowedError" || n === "PermissionDeniedError" || n === "SecurityError")
    return "Permiso denegado. El navegador no dejó compartir la pantalla, o cancelaste el aviso. Pulsa «Compartir pestaña» y elige la pestaña de YouTube.";
  if (n === "OverconstrainedError" || n === "NotFoundError")
    return "No quedó seleccionada una pestaña. En el aviso del navegador elige la pestaña de YouTube, no una ventana ni toda la pantalla.";
  if (n === "AbortError")
    return "Se canceló el compartir. Pulsa «Compartir pestaña» otra vez y elige la pestaña de YouTube.";
  if (n === "NotSupportedError" || n === "TypeError")
    return "Este navegador no puede compartir una pestaña. Usa Chrome o Edge de escritorio, actualizados.";
  if (n === "NotReadableError" || n === "InvalidStateError")
    return "No se pudo leer la pestaña. Cierra otras grabaciones de pantalla e inténtalo de nuevo.";
  return "No se pudo compartir la pestaña" + (n ? " (" + n + ")" : "") + ".";
}

export function mensajeSuperficie(superficie) {
  if (superficie === "monitor")
    return "Estás compartiendo toda la pantalla, no la pestaña de YouTube. Detén el compartir y elige la pestaña del video.";
  if (superficie === "window")
    return "Estás compartiendo una ventana, no una pestaña. Detén el compartir y elige la pestaña de YouTube.";
  return "La superficie compartida no es una pestaña del navegador. Elige la pestaña de YouTube.";
}

export function mensajeResolucion(ancho, alto) {
  return `La captura es de ${ancho}×${alto}. Conviene al menos ${UMBRAL_ANCHO}×${UMBRAL_ALTO} para ver la pelota y la raqueta: pon el video en pantalla completa o en modo cine y agranda la ventana.`;
}

export function problemasDeCaptura({ displaySurface = "", width = 0, height = 0 } = {}) {
  const lista = [];
  if (displaySurface && displaySurface !== "browser") lista.push(mensajeSuperficie(displaySurface));
  if (width > 0 && height > 0 && (width < UMBRAL_ANCHO || height < UMBRAL_ALTO)) lista.push(mensajeResolucion(width, height));
  return lista;
}

export function limiteDuracion(valor, defecto = DURACION_MAX_DEFECTO) {
  if (valor === "" || valor == null) return defecto;
  const n = Number(valor);
  if (!Number.isFinite(n)) return defecto;
  return Math.min(DURACION_MAX_TOPE, Math.max(DURACION_MIN, Math.round(n)));
}

export function formatearTiempo(segundos) {
  const s = Math.max(0, Math.floor(Number(segundos) || 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function rangoRecorte(duracion, desde, hasta) {
  const d = Number(duracion);
  if (!Number.isFinite(d) || d <= 0) return { ok: false, error: "Todavía no se puede leer la duración del clip. Puedes descargar el clip completo." };
  const a = Math.max(0, Number(desde) || 0);
  const vacio = hasta === "" || hasta == null || (typeof hasta === "number" && Number.isNaN(hasta));
  const b = vacio ? d : Number(hasta);
  if (!Number.isFinite(b)) return { ok: false, error: "El final del recorte no es un número." };
  if (a >= d) return { ok: false, error: "El inicio queda fuera del clip." };
  if (b <= a) return { ok: false, error: "El final tiene que ser posterior al inicio." };
  return { ok: true, desde: +a.toFixed(3), hasta: +Math.min(b, d).toFixed(3) };
}

export function nombreClip(fecha = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return `tenis_youtube_${fecha.getFullYear()}-${z(fecha.getMonth() + 1)}-${z(fecha.getDate())}_${z(fecha.getHours())}-${z(fecha.getMinutes())}-${z(fecha.getSeconds())}.webm`;
}

function esperarEvento(objetivo, nombre) {
  return new Promise((res, rej) => {
    const ok = () => { objetivo.removeEventListener("error", mal); res(); };
    const mal = () => rej(new Error("formato de video no soportado"));
    objetivo.addEventListener(nombre, ok, { once: true });
    objetivo.addEventListener("error", mal, { once: true });
  });
}

/** Duración de un webm de MediaRecorder, que a veces llega como Infinity hasta hacer un seek al final. */
export function medirDuracion(blob, doc = document) {
  const url = URL.createObjectURL(blob);
  const v = doc.createElement("video");
  v.preload = "metadata";
  v.muted = true;
  const limpiar = () => { v.removeAttribute("src"); v.load?.(); URL.revokeObjectURL(url); };
  return new Promise((resolve, reject) => {
    const fin = (d) => { clearTimeout(timer); limpiar(); resolve(d); };
    const timer = setTimeout(() => fin(NaN), 8000);
    v.onerror = () => { clearTimeout(timer); limpiar(); reject(new Error("formato de video no soportado")); };
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration) && v.duration > 0) { fin(v.duration); return; }
      v.onseeked = () => fin(Number.isFinite(v.duration) ? v.duration : NaN);
      try { v.currentTime = 1e101; }
      catch (e) { clearTimeout(timer); limpiar(); reject(e); }
    };
    v.src = url;
  });
}

/**
 * Vuelve a grabar [desde, hasta] a tiempo real con MediaRecorder.
 * No recorta el contenedor en el sitio: un tramo de 30 s tarda unos 30 s.
 */
export async function recortarVideo(blob, desde, hasta, { mime, onProgreso, doc = document, Recorder = globalThis.MediaRecorder } = {}) {
  const tipo = mime || elegirMimeGrabacion(Recorder?.isTypeSupported?.bind(Recorder));
  if (!tipo || !Recorder) throw new Error("Este navegador no puede recortar a webm (vp9 ni vp8). Descarga el clip completo.");
  const url = URL.createObjectURL(blob);
  const v = doc.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.src = url;
  try {
    await esperarEvento(v, "loadedmetadata");
    let duracion = v.duration;
    if (!Number.isFinite(duracion)) {
      v.currentTime = 1e101;
      await esperarEvento(v, "seeked");
      duracion = v.duration;
    }
    const rango = rangoRecorte(duracion, desde, hasta);
    if (!rango.ok) throw new Error(rango.error);
    if (typeof v.captureStream !== "function") throw new Error("Este navegador no puede recortar el clip aquí. Descarga el clip completo.");
    v.currentTime = rango.desde;
    await esperarEvento(v, "seeked");
    const stream = v.captureStream();
    const trozos = [];
    const rec = new Recorder(stream, { mimeType: tipo, videoBitsPerSecond: 5e6 });
    rec.ondataavailable = (e) => { if (e.data?.size) trozos.push(e.data); };
    const cerrado = new Promise((res, rej) => {
      rec.onstop = res;
      rec.onerror = () => rej(new Error("Falló el recorte del clip."));
    });
    rec.start(200);
    try { await v.play(); }
    catch (e) {
      if (rec.state !== "inactive") rec.stop();
      throw e;
    }
    await new Promise((res) => {
      const tick = () => {
        onProgreso?.(v.currentTime, rango.hasta);
        if (v.ended || v.currentTime >= rango.hasta - 0.04) { v.pause(); res(); return; }
        requestAnimationFrame(tick);
      };
      tick();
    });
    if (rec.state !== "inactive") rec.stop();
    await cerrado;
    return new Blob(trozos, { type: rec.mimeType || tipo });
  } finally {
    v.pause();
    v.removeAttribute("src");
    v.load?.();
    URL.revokeObjectURL(url);
  }
}

function descargarBlob(blob, nombre, doc) {
  const url = URL.createObjectURL(blob);
  const a = doc.createElement("a");
  a.href = url;
  a.download = nombre;
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function leerLimiteGuardado() {
  try {
    const raw = localStorage.getItem("tenisVision.ytLimite");
    if (raw == null || raw === "") return DURACION_MAX_DEFECTO;
    const n = Number(raw);
    return Number.isFinite(n) ? n : DURACION_MAX_DEFECTO;
  } catch { return DURACION_MAX_DEFECTO; }
}

function guardarLimite(n) {
  try { localStorage.setItem("tenisVision.ytLimite", String(n)); } catch { /* modo privado */ }
}

/**
 * Engancha el panel #panelYouTube. No toca el camino de yt-dlp.
 * deps.alIniciarStream(stream) conecta el mismo bucle que la cámara y devuelve { width, height, displaySurface }.
 * deps.alTerminarGrabacion(blob, nombre) carga el clip como un video de la galería.
 */
export function montarYouTubeWeb(deps, doc = document) {
  const panel = doc.querySelector("#panelYouTube");
  if (!panel || panel.dataset.listo === "1") return null;
  panel.dataset.listo = "1";
  const $ = (s) => panel.querySelector(s) || doc.querySelector(s);
  const entrada = $("#ytWebEnlace");
  const abrir = $("#ytWebAbrir");
  const estadoEnlace = $("#ytWebEstadoEnlace");
  const pasos = $("#ytWebPasos");
  const filaCompartir = $("#ytWebFilaCompartir");
  const btnCompartir = $("#ytWebCompartir");
  const audio = $("#ytWebAudio");
  const sinSoporte = $("#ytWebSinSoporte");
  const filaGrabar = $("#ytWebFilaGrabar");
  const btnIniciar = $("#ytWebIniciar");
  const btnDetener = $("#ytWebDetener");
  const limiteInput = $("#ytWebLimite");
  const tiempo = $("#ytWebTiempo");
  const problema = $("#ytWebProblema");
  const filaRecorte = $("#ytWebFilaRecorte");
  const desde = $("#ytWebDesde");
  const hasta = $("#ytWebHasta");
  const btnDescargar = $("#ytWebDescargar");
  const btnRecortar = $("#ytWebRecortar");
  const uso = $("#ytWebUso");
  if (uso) uso.textContent = AVISO_USO;

  const nav = deps.navigator || globalThis.navigator;
  const soporte = soporteCompartirPestaña({
    getDisplayMedia: nav?.mediaDevices?.getDisplayMedia,
    userAgent: nav?.userAgent || "",
    maxTouchPoints: nav?.maxTouchPoints || 0,
    seguro: deps.seguro ?? globalThis.isSecureContext !== false,
  });
  panel.hidden = false;
  const Recorder = deps.MediaRecorder || globalThis.MediaRecorder;
  const mimeBase = elegirMimeGrabacion(Recorder?.isTypeSupported?.bind(Recorder));

  let streamActivo = null;
  let grabador = null;
  let trozos = [];
  let grabando = false;
  let cerrando = false;
  let parando = false;
  let temporizador = 0;
  let ultimoBlob = null;
  let ultimoNombre = "";
  let ultimoDuracion = NaN;
  let mimeUsado = "";

  const pintarTiempo = (texto, activo) => {
    if (!tiempo) return;
    tiempo.textContent = texto;
    tiempo.classList.toggle("grabando", !!activo);
  };
  const mostrarProblema = (texto) => {
    if (!problema) return;
    problema.textContent = texto || "";
    problema.hidden = !texto;
  };
  const decir = (texto) => { deps.estado?.(texto); mostrarProblema(""); };

  if (limiteInput) limiteInput.value = String(limiteDuracion(leerLimiteGuardado()));
  const refrescarTope = () => {
    const n = limiteDuracion(limiteInput.value);
    if (!grabando) pintarTiempo(`0:00 / ${formatearTiempo(n)}`, false);
  };
  refrescarTope();
  limiteInput.addEventListener("change", () => {
    const n = limiteDuracion(limiteInput.value);
    limiteInput.value = String(n);
    guardarLimite(n);
    refrescarTope();
  });

  function aplicarSoporte() {
    const ok = soporte.soportado;
    if (btnCompartir) btnCompartir.hidden = !ok;
    if (filaCompartir) filaCompartir.hidden = !ok;
    if (filaGrabar) filaGrabar.hidden = !ok;
    if (pasos) pasos.hidden = !ok;
    if (sinSoporte) {
      sinSoporte.hidden = ok;
      if (!ok) sinSoporte.textContent = textoSinSoporte(soporte.motivo);
    }
    if (ok && !mimeBase) mostrarProblema("Este navegador no graba webm con vp9 ni con vp8. Podrás ver el análisis en vivo, pero no quedará un clip.");
  }
  aplicarSoporte();

  function pintarEnlace(texto) {
    const r = normalizarEnlaceYouTube(texto);
    if (!estadoEnlace) return r;
    if (!String(texto || "").trim()) { estadoEnlace.textContent = ""; return r; }
    estadoEnlace.textContent = r.ok
      ? (r.segundos ? `Listo: se abre en ${formatearTiempo(r.segundos)} (${r.url}).` : `Listo: ${r.url}`)
      : r.error;
    return r;
  }
  entrada?.addEventListener("input", () => pintarEnlace(entrada.value));
  entrada?.addEventListener("blur", () => {
    const r = pintarEnlace(entrada.value);
    if (r.ok) entrada.value = r.url;
  });
  entrada?.addEventListener("keydown", (e) => { if (e.key === "Enter") abrirVideo(); });

  function abrirVideo() {
    const r = pintarEnlace(entrada?.value);
    if (!r.ok) { mostrarProblema(r.error); deps.estado?.("⚠ " + r.error); return; }
    if (entrada) entrada.value = r.url;
    const abrirVentana = deps.abrirVentana || ((url) => globalThis.open(url, "_blank", "noopener,noreferrer"));
    const ventana = abrirVentana(r.url);
    if (!ventana) {
      const msg = "El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes, o copia el enlace ya normalizado y ábrelo tú.";
      mostrarProblema(msg); deps.estado?.("⚠ " + msg); return;
    }
    decir(soporte.soportado
      ? "Video abierto en otra pestaña. Ponlo en pantalla completa o en modo cine, dale a reproducir y vuelve para pulsar «Compartir pestaña»."
      : "Video abierto en otra pestaña. En este equipo no se puede compartir la pestaña: usa una de las alternativas de abajo.");
  }
  abrir?.addEventListener("click", abrirVideo);

  function actualizarBotones() {
    const vivo = !!(streamActivo && streamActivo.getVideoTracks().some((t) => t.readyState === "live"));
    if (btnIniciar) btnIniciar.disabled = !vivo || grabando || !mimeBase;
    if (btnDetener) btnDetener.disabled = !grabando;
    if (limiteInput) limiteInput.disabled = grabando;
    if (btnCompartir) {
      btnCompartir.disabled = grabando;
      btnCompartir.textContent = vivo && !grabando ? "Dejar de compartir" : "⧉ Compartir pestaña";
    }
  }

  async function obtenerStream(conAudio) {
    const gdm = deps.getDisplayMedia || nav.mediaDevices.getDisplayMedia.bind(nav.mediaDevices);
    const intentos = [
      opcionesDisplayMedia({ audio: conAudio }),
      { video: { displaySurface: "browser" }, audio: !!conAudio, preferCurrentTab: false },
      { video: true, audio: !!conAudio, preferCurrentTab: false },
    ];
    let ultimo;
    for (let i = 0; i < intentos.length; i++) {
      try { return await gdm(intentos[i]); }
      catch (e) {
        ultimo = e;
        const n = e?.name || "";
        if (n === "NotAllowedError" || n === "AbortError" || n === "PermissionDeniedError" || n === "SecurityError") throw e;
        const reintenta = n === "OverconstrainedError" || n === "NotSupportedError" || n === "TypeError" || n === "NotFoundError";
        if (!reintenta || i === intentos.length - 1) throw e;
      }
    }
    throw ultimo;
  }

  function soltarStream() {
    clearInterval(temporizador);
    if (streamActivo) streamActivo.getTracks().forEach((t) => t.stop());
    streamActivo = null;
    grabando = false;
    actualizarBotones();
  }

  function alCortarPista() {
    if (cerrando) return;
    if (grabador && grabador.state === "recording") {
      deps.estado?.("Dejaste de compartir la pestaña. Guardé lo grabado hasta aquí y lo cargo para analizarlo.");
      mostrarProblema("Dejaste de compartir la pestaña (se cortó la captura). El clip grabado hasta ese momento se carga abajo.");
      detenerGrabacion();
      return;
    }
    cerrando = true;
    soltarStream();
    deps.alCortarSinClip?.();
  }

  async function compartir() {
    if (streamActivo && streamActivo.getVideoTracks().some((t) => t.readyState === "live") && !grabando) {
      cerrando = true;
      soltarStream();
      deps.alCortarSinClip?.();
      return;
    }
    mostrarProblema("");
    deps.estado?.("Elige la pestaña de YouTube en el aviso del navegador (no esta). Luego pon el video en pantalla completa o en modo cine.");
    let stream;
    try { stream = await obtenerStream(!!audio?.checked); }
    catch (e) {
      const msg = explicarErrorCompartir(e);
      mostrarProblema(msg); deps.estado?.("⚠ " + msg);
      api.ultimoError = e?.name || "error";
      return;
    }
    if (!stream.getVideoTracks().length) {
      stream.getTracks().forEach((t) => t.stop());
      const msg = "La captura no trajo video. Vuelve a pulsar «Compartir pestaña» y elige la pestaña de YouTube.";
      mostrarProblema(msg); deps.estado?.("⚠ " + msg);
      return;
    }
    cerrando = false;
    parando = false;
    stream.getVideoTracks()[0].addEventListener("ended", alCortarPista);
    streamActivo = stream;
    let info = { width: 0, height: 0, displaySurface: stream.getVideoTracks()[0].getSettings?.().displaySurface || "" };
    try { info = { ...info, ...(await deps.alIniciarStream(stream)) }; }
    catch (e) {
      cerrando = true;
      soltarStream();
      const msg = e?.message || "No se pudo empezar el análisis de la pestaña.";
      mostrarProblema(msg); deps.estado?.("⚠ " + msg);
      deps.soltar?.();
      return;
    }
    if (cerrando) return;
    const avisos = problemasDeCaptura(info);
    actualizarBotones();
    const resumen = `Pestaña compartida (${info.width || "?"}×${info.height || "?"}). Pulsa «Iniciar» para grabar y «Detener» para analizar el clip cuadro a cuadro.`;
    deps.estado?.(avisos.length ? resumen + " " + avisos[0] : resumen);
    mostrarProblema(avisos.join(" "));
    api.ultimaCaptura = info;
  }
  btnCompartir?.addEventListener("click", () => { compartir(); });

  function detenerGrabacion() {
    if (parando) return;
    parando = true;
    clearInterval(temporizador);
    if (grabador && grabador.state !== "inactive") {
      try { grabador.stop(); return; } catch { /* ya estaba cerrado */ }
    }
    parando = false;
  }

  function iniciarGrabacion() {
    if (!streamActivo || grabando || !Recorder || !mimeBase) return;
    const hayAudio = streamActivo.getAudioTracks().some((t) => t.readyState === "live");
    const plan = planGrabacion(hayAudio, Recorder.isTypeSupported?.bind(Recorder));
    if (!plan.ok) { mostrarProblema(plan.error); return; }
    trozos = [];
    mimeUsado = plan.mime;
    ultimoNombre = nombreClip();
    const fuente = plan.sinAudio ? new MediaStream(streamActivo.getVideoTracks()) : streamActivo;
    try { grabador = new Recorder(fuente, { mimeType: plan.mime, videoBitsPerSecond: 5e6 }); }
    catch (e) {
      mostrarProblema("No pude empezar a grabar (" + (e?.name || "error") + "). " + plan.error);
      return;
    }
    grabador.ondataavailable = (e) => { if (e.data?.size) trozos.push(e.data); };
    grabador.onstop = async () => {
      parando = true;
      cerrando = true;
      clearInterval(temporizador);
      grabando = false;
      const blob = new Blob(trozos, { type: grabador.mimeType || plan.mime });
      ultimoBlob = blob;
      api.blob = blob;
      api.mime = grabador.mimeType || plan.mime;
      soltarStream();
      if (blob.size < 64) {
        mostrarProblema("La grabación salió vacía. Comparte la pestaña con el video en reproducción y pulsa «Iniciar» otra vez.");
        deps.estado?.("⚠ La grabación salió vacía.");
        return;
      }
      try {
        await deps.alTerminarGrabacion(blob, ultimoNombre);
        let duracion = NaN;
        try { duracion = await medirDuracion(blob, doc); } catch { duracion = NaN; }
        ultimoDuracion = duracion;
        if (filaRecorte) filaRecorte.hidden = false;
        if (desde) desde.value = "0";
        if (hasta && Number.isFinite(duracion)) hasta.value = duracion.toFixed(1);
        pintarTiempo(`clip ${Number.isFinite(duracion) ? formatearTiempo(duracion) : "?"}`, false);
        if (plan.sinAudio && hayAudio) mostrarProblema("El clip se guardó sin audio: este navegador no junta vp9/vp8 con opus.");
      } catch (e) {
        mostrarProblema("No pude cargar el clip grabado: " + (e?.message || e));
        deps.estado?.("⚠ No pude cargar el clip grabado.");
      }
    };
    grabador.start(250);
    grabando = true;
    parando = false;
    const limite = limiteDuracion(limiteInput.value);
    const t0 = performance.now();
    pintarTiempo(`0:00 / ${formatearTiempo(limite)}`, true);
    temporizador = setInterval(() => {
      const seg = (performance.now() - t0) / 1000;
      pintarTiempo(`${formatearTiempo(seg)} / ${formatearTiempo(limite)}`, true);
      if (seg >= limite) {
        deps.estado?.(`Llegué al límite de ${formatearTiempo(limite)}. Detengo y cargo el clip.`);
        detenerGrabacion();
      }
    }, 250);
    actualizarBotones();
    deps.estado?.(`Grabando la pestaña (máximo ${formatearTiempo(limite)}). «Detener» carga el clip para analizarlo, recortarlo y descargarlo.`);
  }
  btnIniciar?.addEventListener("click", iniciarGrabacion);
  btnDetener?.addEventListener("click", () => detenerGrabacion());

  btnDescargar?.addEventListener("click", () => {
    if (ultimoBlob) descargarBlob(ultimoBlob, ultimoNombre || nombreClip(), doc);
  });
  btnRecortar?.addEventListener("click", async () => {
    if (!ultimoBlob) return;
    const rango = rangoRecorte(ultimoDuracion, desde?.value, hasta?.value);
    if (!rango.ok) { mostrarProblema(rango.error); return; }
    btnRecortar.disabled = true;
    deps.pausar?.();
    deps.estado?.(`Recortando ${formatearTiempo(rango.desde)}–${formatearTiempo(rango.hasta)}. Va a tiempo real: un tramo de 30 s tarda unos 30 s.`);
    try {
      const recorte = await recortarVideo(ultimoBlob, rango.desde, rango.hasta, {
        mime: mimeBase,
        doc,
        Recorder,
        onProgreso: (t, fin) => deps.estado?.(`Recortando ${formatearTiempo(t)} / ${formatearTiempo(fin)}…`),
      });
      const nombre = (ultimoNombre || "tenis_youtube.webm").replace(/\.webm$/i, "") + "_recorte.webm";
      descargarBlob(recorte, nombre, doc);
      deps.estado?.(`Recorte descargado (${(recorte.size / 1e6).toFixed(1)} MB).`);
      mostrarProblema("");
    } catch (e) {
      mostrarProblema(e?.message || "No se pudo recortar el clip.");
    } finally {
      btnRecortar.disabled = false;
    }
  });

  const previa = new URLSearchParams(globalThis.location?.search || "").get("yt");
  if (previa && entrada) { entrada.value = previa; pintarEnlace(previa); }

  const api = {
    soporte,
    opciones: () => opcionesDisplayMedia({ audio: !!audio?.checked }),
    get grabando() { return grabando; },
    get mime() { return mimeUsado; },
    blob: null,
    ultimaCaptura: null,
    ultimoError: null,
  };
  if (deps.publicar) deps.publicar(api);
  else if (globalThis.__tenis) globalThis.__tenis.youtubeWeb = api;
  return api;
}
