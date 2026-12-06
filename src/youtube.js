// Cliente del servicio de YouTube (carpeta servicio-youtube/ de este repo).
// Orden, el mismo que biomecanica-3d: ?api= y ?token=, /api/health del mismo
// origen, la URL de youtube_config.js y al final el servidor local de siempre.
// En GitHub Pages el formulario solo se ofrece si hay una URL remota (?api= o config).

import { youtubeConfig } from "./youtube_config.js";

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
