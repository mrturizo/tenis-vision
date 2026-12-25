// Analizador de golpes de tenis — interfaz y bucle principal (v0.3: derecha, revés, saque, voleas y remate).
import { VERSION, OPCIONES_POR_DEFECTO, REFERENCIAS_POR_DEFECTO, REFERENCIAS_GOLPE, VARIANTES_APOYO, VARIANTES_SAQUE, AVISO_GENERAL, cargarJSON, guardarJSON } from "./config.js";
import { Detectores } from "./detectores.js";
import { rasgosCuadro } from "./biomecanica.js";
import { DetectorGolpes, evaluar, fasesDe, TIPOS } from "./golpes.js";
import { Dibujante, COLOR_FASE, etiqueta } from "./dibujo.js";
import { Historial, descargar } from "./historial.js";
import { graficaLinea } from "./graficas.js";
import { Trazo, puntoTrazo, centroCadera, troncoPx, dibujarPanel, dibujarTrazo } from "./trazado.js";
import { VistaMovil } from "./movil.js";
import { VistaAnalisis, OPCIONES_ETIQUETA } from "./analisis.js";
import { youtubeConfig } from "./youtube_config.js";
import { AVISO_MOVIL_CORTO, bajarYouTube, configEfectiva, elegirBackend, encabezados, montarYouTubeWeb } from "./youtube.js";
import { prepararVista3d, ventanaDesdeBuffer } from "./vista3d.js";
import { abrirVisor, cargarEjemplo, htmlBoton3d } from "./visor3d.js";
import { homografiaDesdeEsquinas, extraerGolpes, resumenPared, htmlTablero, dibujarBarrasVelocidad, dibujarMapaImpactos, poseEnPixeles, textoCalibracionPared } from "./pared.js";

const $ = (s) => document.querySelector(s);
const q = new URLSearchParams(location.search);
// versión web (GitHub Pages): pestaña compartida sin servidor; el cliente de descarga solo si hay ?api=, URL en youtube_config.js o servidor local
const WEB = document.documentElement.dataset.web === "1";
const op = { ...OPCIONES_POR_DEFECTO, ...cargarJSON("tenisVision.opciones", {}) };
if (q.get("cpu")) op.delegado = "CPU";
// Referencias por golpe. Las personalizadas se guardan por golpe; la derecha conserva la clave de la v0.2.
function fusionarRefs(base, guardadas, variantes) {
  return base.map((r) => {
    const g = guardadas.find((x) => x.clave === r.clave), b = structuredClone(r);
    if (g?.variante && variantes?.[g.variante]) { b.variante = g.variante; b.rango = [...variantes[g.variante].rango]; }
    return g && g.personalizado ? { ...b, rango: g.rango, personalizado: true } : b;
  });
}
function cargarRefs() {
  const guardadas = cargarJSON("tenisVision.referencias.v3", {});
  const o = {};
  for (const [tipo, base] of Object.entries(REFERENCIAS_GOLPE))
    o[tipo] = fusionarRefs(base, tipo === "derecha" ? cargarJSON("tenisVision.referencias", []) : guardadas[tipo] ?? [], tipo === "derecha" ? VARIANTES_APOYO : tipo === "saque" ? VARIANTES_SAQUE : null);
  return o;
}
function guardarRefs() {
  guardarJSON("tenisVision.referencias", refsGolpe.derecha);
  guardarJSON("tenisVision.referencias.v3", Object.fromEntries(Object.entries(refsGolpe).filter(([k]) => k !== "derecha")));
}
let refsGolpe = cargarRefs();
let refs = refsGolpe.derecha; // compatibilidad
const vis = { esqueleto: true, angulos: true, pelota: true, raqueta: true, rostro: true };

const video = $("#video"), lienzo = $("#lienzo"), ctx = lienzo.getContext("2d");
const historial = new Historial();
// v0.5: vista de trazado (video + panel negro con el esqueleto y la trayectoria de la raqueta)
const trazo = new Trazo();
let vistaTrazado = q.get("trazado") != null ? q.get("trazado") !== "0" : !!cargarJSON("tenisVision.trazado", false);
let ultimoCuadro = null; // para redibujar el panel con el video en pausa
let appModo = "golpes"; // "golpes" | "pared"
let analisisPared = false, marcandoPared = false, analisisAntesDePared = null;
const calPared = { esquinas: [], nombre: "" };
let sesionPared = null;
const dibujante = new Dibujante();
let detectores = null, detector = new DetectorGolpes(op), corriendo = false, modo = null, flujo = null;
let ultimoTs = 0, offsetTs = 0, previo = null, tAnterior = -1, ultimoGolpe = null;
const stats = { cuadros: 0, conPose: 0, conPelota: 0, conPelotaMedida: 0, conRaqueta: 0, conRostro: 0, derechas: 0, golpes: 0, porTipo: {}, otros: 0, fps: 0, inicio: 0, origen: "", delegado: "" };
window.__tenis = { stats, historial, get ultimo() { return ultimoGolpe; }, op, get golpes() { return historial.actual?.golpes ?? []; } };

// ---------- miniaturas (anillo de cuadros recientes) ----------
const ANILLO = Array.from({ length: 140 }, () => ({ t: -1, c: document.createElement("canvas") }));
let iAnillo = 0;
function guardarMiniatura(t) {
  const s = ANILLO[iAnillo]; iAnillo = (iAnillo + 1) % ANILLO.length;
  const Wv = video.videoWidth || lienzo.width; // con la vista de trazado el lienzo es doble: la miniatura toma solo el video
  s.t = t; s.c.width = 240; s.c.height = Math.round((lienzo.height / Wv) * 240) || 135;
  s.c.getContext("2d").drawImage(lienzo, 0, 0, Wv, lienzo.height, 0, 0, s.c.width, s.c.height);
}
function miniatura(t) {
  let mejor = null, d = Infinity;
  for (const s of ANILLO) if (s.t >= 0 && Math.abs(s.t - t) < d) { d = Math.abs(s.t - t); mejor = s; }
  return mejor ? mejor.c.toDataURL("image/jpeg", 0.75) : null;
}

// ---------- arranque ----------
function estado(txt) { $("#estado").textContent = txt; }
async function asegurarDetectores() {
  if (detectores && detectores.modelo === op.modeloPose) return;
  const nuevo = new Detectores(op); nuevo.modelo = op.modeloPose;
  await nuevo.iniciar(estado);
  detectores = nuevo;
  stats.origen = detectores.origen; stats.delegado = detectores.delegado; stats.delegadoObjetos = detectores.delegadoObjetos || "CPU";
}
function reiniciarSesion(meta) {
  trazo.limpiar(); ultimoCuadro = null;
  detector = new DetectorGolpes(op); previo = null; tAnterior = -1; dibujante.estela = [];
  historial.nueva({ mano: op.mano, origen: meta, golpeElegido: op.golpe, lentitud: op.lentitud });
  stats.derechas = 0; stats.golpes = 0; stats.porTipo = {}; stats.otros = 0; ultimoGolpe = null;
  renderUltimo(null); renderHistorial(); renderProgreso();
}

// ---------- cámara ----------
function explicarErrorCamara(e) {
  const n = e?.name || "";
  if (!navigator.mediaDevices?.getUserMedia)
    return WEB ? "Este navegador no deja usar la cámara aquí. Abre la página con https en Chrome, Edge o Safari actualizados."
      : "Este navegador no deja usar la cámara desde esta dirección. Abre la app con iniciar_windows.bat (http://localhost) en Chrome o Edge.";
  if (n === "NotAllowedError" || n === "SecurityError")
    return location.protocol === "file:"
      ? "Permiso de cámara negado. Haz clic en el candado/ícono de cámara a la izquierda de la barra de direcciones → Cámara → Permitir, y pulsa de nuevo «Usar cámara». Mejor aún: abre la app con iniciar_windows.bat, así Chrome recuerda el permiso."
      : "Permiso de cámara negado. Haz clic en el ícono de cámara/candado de la barra de direcciones → Cámara → Permitir y pulsa de nuevo «Usar cámara». En Windows revisa también Configuración → Privacidad → Cámara → «Permitir que las aplicaciones de escritorio accedan a la cámara».";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "No encontré ninguna cámara. Conecta una webcam (o el celular como webcam) y pulsa «Usar cámara». También puedes grabar con el celular y usar «Analizar video».";
  if (n === "NotReadableError" || n === "AbortError") return "La cámara está ocupada por otra aplicación (Zoom, Teams, Meet, la app Cámara…). Ciérrala y pulsa de nuevo «Usar cámara».";
  return "No se pudo abrir la cámara (" + (n || "error") + ": " + (e?.message || "") + ").";
}
async function abrirFlujo(id) {
  const ideal = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } };
  // "lado:environment" = cámara trasera, "lado:user" = frontal (celulares)
  if (id?.startsWith("lado:")) {
    try { return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: id.slice(5) }, ...ideal } }); }
    catch (e) { if (e.name === "OverconstrainedError" || e.name === "NotFoundError") return navigator.mediaDevices.getUserMedia({ audio: false, video: true }); throw e; }
  }
  try { return await navigator.mediaDevices.getUserMedia({ audio: false, video: id ? { deviceId: { exact: id }, ...ideal } : ideal }); }
  catch (e) {
    if (e.name === "OverconstrainedError" || (id && e.name === "NotFoundError")) return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    throw e;
  }
}
async function usarCamara() {
  if (appModo === "pared") {
    estado("En práctica contra la pared el análisis es de un video ya grabado. La cámara en vivo no está en este modo.");
    return;
  }
  try {
    detener();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("sin-mediaDevices");
    estado("Pidiendo permiso de cámara… (acepta el aviso del navegador)");
    flujo = await abrirFlujo($("#camaras").value);
    video.srcObject = flujo; video.removeAttribute("src"); await video.play();
    await listarCamaras(flujo.getVideoTracks()[0]?.getSettings().deviceId);
    const s = flujo.getVideoTracks()[0]?.getSettings() || {};
    await asegurarDetectores();
    modo = "camara"; reiniciarSesion("cámara"); arrancarBucle();
    $("#btnGrabar").disabled = false;
    estado(`Cámara lista: ${flujo.getVideoTracks()[0]?.label || "cámara"} · ${s.width || "?"}×${s.height || "?"} a ${Math.round(s.frameRate || 0) || "?"} fps. Ponte de lado y empieza a golpear.`);
    window.__tenis.camara = { ok: true, ...s };
  } catch (e) {
    const msg = e.message === "sin-mediaDevices" ? explicarErrorCamara(null) : explicarErrorCamara(e);
    estado("⚠ " + msg); window.__tenis.camara = { ok: false, error: e.name || e.message, mensaje: msg }; console.error(e);
  }
}
// Pestaña compartida (YouTube en la web): el mismo bucle que la cámara, con el reloj de pared.
async function usarPestaña(stream) {
  detener();
  flujo = stream;
  video.srcObject = stream; video.removeAttribute("src"); video.muted = true; video.loop = false;
  await video.play();
  await asegurarDetectores();
  modo = "youtube"; reiniciarSesion("youtube: pestaña"); arrancarBucle();
  $("#btnGrabar").disabled = true;
  const pista = stream.getVideoTracks()[0];
  const s = pista?.getSettings?.() || {};
  const info = { width: video.videoWidth || s.width || 0, height: video.videoHeight || s.height || 0, displaySurface: s.displaySurface || "", frameRate: s.frameRate || 0 };
  window.__tenis.pestaña = info;
  return info;
}
async function listarCamaras(activa) {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const dev = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    const sel = $("#camaras"), actual = activa || sel.value;
    const lados = `<option value="lado:environment">📱 Cámara trasera</option><option value="lado:user">🤳 Cámara frontal</option>`;
    sel.innerHTML = (lados) + (dev.length
      ? dev.map((d, i) => `<option value="${d.deviceId}">${d.label || "Cámara " + (i + 1) + " (da permiso para ver el nombre)"}</option>`).join("")
      : `<option value="">(sin cámaras detectadas)</option>`);
    if (actual && (actual.startsWith("lado:") || dev.some((d) => d.deviceId === actual))) sel.value = actual;
    else if (!actual) sel.value = dev[0]?.deviceId || "lado:environment"; // sin permiso aún: la trasera (en el PC cae en la webcam)
    window.__tenis.camaras = dev.map((d) => d.label);
  } catch {}
}

// ---------- grabación (MediaRecorder) ----------
let grabador = null, trozos = [], tGrab = null, urlGrabacion = null;
function tipoGrabacion() {
  for (const t of ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"])
    if (window.MediaRecorder?.isTypeSupported?.(t)) return t;
  return "";
}
function alternarGrabacion() {
  if (grabador && grabador.state !== "inactive") { grabador.stop(); return; }
  if (!window.MediaRecorder) { estado("⚠ Este navegador no puede grabar video. Usa Chrome o Edge actualizados."); return; }
  const conDibujo = $("#grabarDibujo").checked;
  const fuente = conDibujo ? lienzo.captureStream(30) : flujo;
  if (!fuente) { estado("⚠ Primero pulsa «Usar cámara» (o carga un video si quieres grabar el análisis con dibujo)."); return; }
  const tipo = tipoGrabacion();
  trozos = [];
  grabador = new MediaRecorder(fuente, tipo ? { mimeType: tipo, videoBitsPerSecond: 6e6 } : undefined);
  grabador.ondataavailable = (e) => e.data.size && trozos.push(e.data);
  grabador.onstop = () => {
    clearInterval(tGrab);
    const blob = new Blob(trozos, { type: grabador.mimeType || "video/webm" });
    const ext = (grabador.mimeType || "").includes("mp4") ? "mp4" : "webm";
    if (urlGrabacion) URL.revokeObjectURL(urlGrabacion);
    urlGrabacion = URL.createObjectURL(blob);
    const nombre = `tenis_${conDibujo ? "analisis" : "camara"}_${fechaArchivo()}.${ext}`;
    if ($("#autoGuardar").checked) { const a = document.createElement("a"); a.href = urlGrabacion; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); }
    $("#btnGrabar").textContent = "⏺ Grabar"; $("#btnGrabar").classList.remove("grabando");
    $("#grabacionLista").hidden = false;
    $("#grabacionInfo").textContent = `${nombre} · ${(blob.size / 1e6).toFixed(1)} MB${$("#autoGuardar").checked ? " · guardado en Descargas" : ""}`;
    $("#btnGuardarGrab").onclick = () => { const a = document.createElement("a"); a.href = urlGrabacion; a.download = nombre; a.click(); };
    $("#btnAnalizarGrab").onclick = () => usarVideo(urlGrabacion, nombre);
    window.__tenis.grabacion = { bytes: blob.size, tipo: blob.type, nombre };
    destello("Grabación lista");
  };
  grabador.start(1000);
  const t0 = Date.now();
  $("#btnGrabar").classList.add("grabando");
  tGrab = setInterval(() => ($("#btnGrabar").textContent = `⏹ Detener ${Math.round((Date.now() - t0) / 1000)} s`), 500);
  $("#btnGrabar").textContent = "⏹ Detener 0 s";
}

// ---------- enlace de YouTube ----------
// Web (data-web="1"): panel de pestaña compartida, sin descargar.
// Cliente del servicio, el mismo orden que biomecanica-3d: ?api=/?token=,
// /api/health de esta página, la URL de src/youtube_config.js y, si nada de eso
// responde, el servidor local (GET /api/estado, /api/youtube?url= y /api/trabajo?id=).
// En Pages el formulario de descarga solo aparece si hay URL remota o servicio local.
let backend = null;
let backendListo = false;
function opcionesYouTube() {
  const ventana = window.TENIS_YOUTUBE && typeof window.TENIS_YOUTUBE === "object" ? window.TENIS_YOUTUBE : {};
  return { fetch, pageUrl: location.href, search: location.search, archivo: youtubeConfig, ventana, web: WEB, onEspera: (texto) => estado(texto) };
}
function aplicarBackend(b) {
  backend = b;
  document.querySelector(".controles.yt")?.classList.toggle("web-off", !b.mostrar);
  $("#ytBoton").disabled = !b.puede;
  $("#ytEnlace").disabled = !b.mostrar;
  $("#ytAviso").textContent = b.mensaje || "";
  window.__tenis.servidor = b.tipo === "legacy" ? b.salud : null;
  window.__tenis.youtubeApi = b;
}
function montarPanelYouTubeWeb() {
  montarYouTubeWeb({
    estado,
    alIniciarStream: usarPestaña,
    alTerminarGrabacion: async (blob, nombre) => {
      await usarVideo(URL.createObjectURL(blob), nombre);
      estado(`Clip de YouTube listo (${nombre}). Márcalo «cuadro a cuadro» para analizarlo entero, o recórtalo y descárgalo en el panel de YouTube.`);
    },
    alCortarSinClip: () => {
      detener();
      estado("Dejaste de compartir la pestaña. Cuando el video de YouTube se esté reproduciendo, pulsa «Compartir pestaña» otra vez.");
    },
    soltar: () => detener(),
    pausar: () => { if (!video.paused) video.pause(); },
    publicar: (api) => { window.__tenis.youtubeWeb = api; },
  });
  const yt = window.__tenis.youtubeWeb;
  if (yt && !yt.soporte.soportado && movil.activa) {
    estado(AVISO_MOVIL_CORTO);
    movil.avisar(AVISO_MOVIL_CORTO, true);
    const aviso = movil.el.aviso;
    aviso.style.cursor = "pointer";
    const cerrar = () => { if (aviso.textContent === AVISO_MOVIL_CORTO) aviso.hidden = true; aviso.removeEventListener("click", cerrar); };
    aviso.addEventListener("click", cerrar);
  }
}
async function revisarServidor() {
  if (WEB) montarPanelYouTubeWeb();
  try { aplicarBackend(await elegirBackend(opcionesYouTube())); }
  catch (e) { aplicarBackend({ tipo: "ninguno", mostrar: false, puede: false, mensaje: e.message || "No se pudo revisar el servicio de YouTube.", salud: null }); }
  finally { backendListo = true; }
}
async function analizarYouTube() {
  const url = $("#ytEnlace").value.trim();
  if (!url) { estado("Pega primero un enlace de YouTube."); return; }
  const boton = $("#ytBoton");
  try {
    boton.disabled = true;
    const actual = await elegirBackend(opcionesYouTube());
    aplicarBackend(actual);
    if (actual.tipo !== "nuevo" && actual.tipo !== "legacy") { estado("⚠ " + actual.mensaje); return; }
    const resultado = await bajarYouTube({
      fetch,
      backend: actual,
      url,
      headers: actual.tipo === "nuevo" ? encabezados(configEfectiva({ search: location.search, archivo: youtubeConfig, ventana: window.TENIS_YOUTUBE || {} })) : {},
      onProgreso: (p) => {
        estado(p.texto);
        if (p.progress != null && p.status !== "done") boton.textContent = `${Math.round(p.progress)} %`;
      },
    });
    if (typeof resultado.fps === "number") {
      if (resultado.fps >= 50) $("#fpsVideo").value = resultado.fps >= 100 ? (resultado.fps >= 200 ? "240" : "120") : "60";
      else $("#fpsVideo").value = "30";
    }
    if (resultado.titulo) estado(`Descargado: «${resultado.titulo}» (${resultado.alto || "?"}p, ${resultado.fps || "?"} fps). Analizando…`);
    else estado("Video descargado. Analizando…");
    window.__tenis.youtube = { bytes: resultado.blob.size, titulo: resultado.titulo, fps: resultado.fps, alto: resultado.alto };
    await usarVideo(URL.createObjectURL(resultado.blob), resultado.titulo ? "YouTube: " + resultado.titulo : "YouTube");
  } catch (e) { estado("⚠ YouTube: " + e.message); window.__tenis.youtube = { error: e.message }; }
  finally { boton.textContent = "▶ Analizar enlace"; boton.disabled = !(backend && backend.puede); }
}

async function usarVideo(url, nombre) {
  detener();
  video.srcObject = null; video.src = url; video.muted = true; video.loop = false;
  video.playbackRate = parseFloat($("#velocidadVideo").value);
  await new Promise((r, j) => { video.onloadeddata = r; video.onerror = () => j(new Error("formato de video no soportado")); });
  await asegurarDetectores();
  modo = "video"; reiniciarSesion("video: " + nombre);
  estado(`Analizando: ${nombre}`); $("#btnGrabar").disabled = false;
  video.playbackRate = parseFloat($("#velocidadVideo").value);
  if (!$("#cuadroACuadro").checked) await video.play();
  arrancarBucle();
}
function detener() {
  corriendo = false; generacion++;
  if (grabador && grabador.state !== "inactive" && !$("#grabarDibujo").checked) grabador.stop();
  if (flujo) { flujo.getTracks().forEach((t) => t.stop()); flujo = null; }
  video.pause();
}

// ---------- bucle ----------
async function bucleCuadroACuadro() {
  corriendo = true; stats.inicio = performance.now();
  const gen = ++generacion;
  const fps = parseFloat($("#fpsVideo").value) || 30, paso = parseInt(q.get("paso") || "1") / fps;
  video.pause();
  for (let t = 0; corriendo && gen === generacion && t < video.duration; t += paso) {
    await new Promise((r) => { video.onseeked = r; video.currentTime = t; });
    // Un webm de MediaRecorder a veces no trae duración (Infinity) y el bucle no terminaría.
    if (!Number.isFinite(video.duration) && t > 0.05 && video.currentTime < t - 0.05) break;
    procesarCuadro(t);
    if (stats.cuadros % 10 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  if (corriendo) { estado(`Video analizado cuadro a cuadro: ${resumenGolpes()}.`); window.__tenis.terminado = true; }
  corriendo = false;
}
let generacion = 0;
function arrancarBucle() {
  if (modo === "video" && $("#cuadroACuadro").checked) return bucleCuadroACuadro();
  corriendo = true; stats.inicio = performance.now();
  const gen = ++generacion;
  const usarRVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
  const paso = (ahora, meta) => {
    if (!corriendo || gen !== generacion) return;
    if (video.readyState >= 2 && !video.paused) {
      const t = modo === "video" ? (meta?.mediaTime ?? video.currentTime) : performance.now() / 1000;
      procesarCuadro(t);
    }
    if (video.ended) { corriendo = false; estado(`Video terminado: ${resumenGolpes()}.`); window.__tenis.terminado = true; return; }
    usarRVFC ? video.requestVideoFrameCallback(paso) : requestAnimationFrame(paso);
  };
  usarRVFC ? video.requestVideoFrameCallback(paso) : requestAnimationFrame(paso);
}

function procesarCuadro(t) {
  const W = video.videoWidth, H = video.videoHeight;
  if (!W) return;
  const ancho = analisisPared ? W : (vistaTrazado ? 2 * W : W);
  if (lienzo.width !== ancho || lienzo.height !== H) { lienzo.width = ancho; lienzo.height = H; }
  if (t <= tAnterior) { // el video volvió atrás: reiniciar el búfer del detector
    if (t < tAnterior) { const n = detector.n; detector = new DetectorGolpes(op); detector.n = n; previo = null; }
    else return;
  }
  tAnterior = t;
  let tMs = Math.round(t * 1000) + offsetTs;
  if (tMs <= ultimoTs) { offsetTs += ultimoTs + 1 - tMs; tMs = ultimoTs + 1; }
  ultimoTs = tMs;
  const det = detectores.procesar(video, tMs);
  if (analisisPared) {
    pintarBase(det, null, "listo", true, t);
    acumularPared(t, det, W, H);
    ultimoCuadro = { det, f: null, fase: "listo" };
    return;
  }
  const lento = op.lentitud > 0 ? op.lentitud : 1;
  const f = rasgosCuadro(t / lento, det, op.mano, previo); // tiempo real (si el video es cámara lenta)
  previo = f;
  if (q.get("serie") && f) { const { prev, ...copia } = f; (window.__tenis.serie ??= []).push(JSON.parse(JSON.stringify(copia, (k, v) => (typeof v === "number" ? +v.toFixed(3) : v)))); }
  const fase = detector.faseEnVivo(f);
  pintarBase(det, f, fase, true, t);
  if (vistaTrazado) {
    trazo.agregar(puntoTrazo(det, op.mano), t, troncoPx(det.pose, W, H), centroCadera(det.pose, W, H));
    pintarTrazado(det);
  }
  ultimoCuadro = { det, f, fase };
  if (!movil.activa && !analisis.activa) hud(fase, f, W);
  guardarMiniatura(t);
  stats.cuadros++; if (det.pose) stats.conPose++; if (det.pelota) stats.conPelota++; if (det.pelotaMedida) stats.conPelotaMedida++; if (det.raqueta) { stats.conRaqueta++; if (det.raqueta.origen === "seguida") stats.conRaquetaSeguida = (stats.conRaquetaSeguida ?? 0) + 1; if (det.raqueta.punta) stats.conPunta = (stats.conPunta ?? 0) + 1; } if (det.rostros.length) stats.conRostro++;
  const g = detector.agregar(f);
  if (g && g.tipo !== "otro") {
    // Ventana 3D para la vista demostrativa. El modo pared puede armar la misma
    // `vista3d` y llamar a abrirVisor(golpe).
    const crudos = ventanaDesdeBuffer(detector.buf, g.t);
    if (crudos.length >= 4) g.vista3d = prepararVista3d({ cuadros: crudos, tImpacto: g.t, mano: op.mano, tipo: g.tipo });
    g.tVideo = +(g.t * lento).toFixed(2);
    g.miniaturas = Object.fromEntries(Object.entries(g.miniT).map(([fz, tt]) => [fz, miniatura(tt * lento)]));
    delete g.miniT;
    stats.golpes++; stats.porTipo[g.tipo] = (stats.porTipo[g.tipo] ?? 0) + 1; if (g.tipo === "derecha") stats.derechas++;
    ultimoGolpe = g; historial.agregar(g);
    renderUltimo(g); renderHistorial(); renderProgreso(); destello(`¡${TIPOS[g.tipo]} #${g.numero}!`);
  } else if (g?.tipo === "otro") { stats.otros++; (window.__tenis.otros ??= []).push(g); }
  stats.corridasRostro = detectores.corridasRostro ?? 0; stats.corridasConRostro = detectores.corridasConRostro ?? 0; stats.rostrosPorRecorte = detectores.rostrosPorRecorte ?? 0;
  stats.corridasObjetos = detectores.corridasObjetos; stats.corridasConPelota = detectores.corridasConPelota ?? 0; stats.corridasConRaqueta = detectores.corridasConRaqueta ?? 0;
  stats.conPelotaSeguida = (stats.conPelotaSeguida ?? 0) + (det.pelota?.origen === "seguida" ? 1 : 0);
  const seg = (performance.now() - stats.inicio) / 1000;
  stats.fps = stats.cuadros / Math.max(seg, 1e-3);
  if (stats.cuadros % 15 === 0) $("#contadores").textContent = `${resumenGolpes()} · pose ${pct(stats.conPose)} · pelota ${pct(stats.conPelota)} (detectada ${pct(stats.conPelotaMedida)}) · raqueta ${pct(stats.conRaqueta)} · rostro ${pct(stats.conRostro)} · ${modo === "camara" || modo === "youtube" ? stats.fps.toFixed(0) + " fps · " : ""}${stats.origen} · pose ${stats.delegado} · objetos ${stats.delegadoObjetos || "CPU"} · v${VERSION}`;
}
function pintarTrazado(det) {
  const W = det.W, H = det.H, k = Math.max(0.55, W / 640);
  dibujarTrazo(ctx, trazo, 0, k, true);
  dibujarPanel(ctx, det, trazo, op.mano, W, W, H);
  stats.trazo = { puntos: trazo.puntos.length, tramos: trazo.tramos().length, ...trazo.puntos.reduce((o, p) => ((o[p.origen] = (o[p.origen] ?? 0) + 1), o), {}) };
}
function redibujarEnPausa() { // con el video quieto no llegan cuadros: repintar el último
  if (appModo === "pared") {
    if (analisisPared && ultimoCuadro?.det) {
      pintarBase(ultimoCuadro.det, null, "listo", false, video.currentTime || 0);
      dibujarMarcasPared(ultimoCuadro.det.W, ultimoCuadro.det.H);
    } else if (video.videoWidth) mostrarCuadroPared(video.currentTime || 0);
    return;
  }
  if (!ultimoCuadro || (corriendo && !video.paused)) return;
  const { det, f, fase } = ultimoCuadro;
  const ancho = vistaTrazado ? 2 * det.W : det.W;
  if (lienzo.width !== ancho) { lienzo.width = ancho; lienzo.height = det.H; }
  pintarBase(det, f, fase, false);
  if (vistaTrazado) pintarTrazado(det);
  if (!movil.activa && !analisis.activa) hud(fase, f, det.W);
}
function resumenGolpes() {
  const p = Object.entries(stats.porTipo).map(([k, n]) => `${n} ${TIPOS[k].toLowerCase()}`).join(", ");
  return `${stats.golpes} golpe(s)${p ? " (" + p + ")" : ""}, ${stats.otros} movimiento(s) sin clasificar`;
}
const pct = (n) => (stats.cuadros ? Math.round((100 * n) / stats.cuadros) + "%" : "–");

function hud(fase, f, W) {
  const k = Math.max(0.55, W / 640);
  ctx.fillStyle = "rgba(2,6,23,.65)"; ctx.fillRect(8 * k, 8 * k, 230 * k, 62 * k);
  ctx.fillStyle = COLOR_FASE[fase] || "#fff"; ctx.font = `700 ${Math.round(20 * k)}px system-ui`;
  ctx.fillText(fase.toUpperCase(), 16 * k, 34 * k);
  const v = f?.v ?? 0, umbral = op.umbralVelocidad;
  const ancho = 210 * k, lleno = Math.min(1, v / (umbral * 2));
  ctx.fillStyle = "#1e293b"; ctx.fillRect(16 * k, 46 * k, ancho, 12 * k);
  ctx.fillStyle = v > umbral ? "#ef4444" : "#facc15"; ctx.fillRect(16 * k, 46 * k, ancho * lleno, 12 * k);
  ctx.fillStyle = "#fff"; ctx.fillRect(16 * k + ancho / 2, 43 * k, 2 * k, 18 * k);
  ctx.font = `${Math.round(10 * k)}px system-ui`; ctx.fillText(`velocidad muñeca · | = umbral · golpe: ${op.golpe === "auto" ? "automático" : op.golpe === "reves" ? "revés" : TIPOS[op.golpe]}`, 16 * k, 68 * k);
}
let tDestello;
function destello(txt) { const d = $("#destello"); d.textContent = txt; d.classList.add("ver"); clearTimeout(tDestello); tDestello = setTimeout(() => d.classList.remove("ver"), 1400); }

// ---------- práctica contra la pared ----------
const ORDEN_ESQUINAS = ["arriba a la izquierda", "arriba a la derecha", "abajo a la derecha", "abajo a la izquierda"];
function tituloModo() {
  const s = document.querySelector("header h1 span");
  if (s) s.textContent = appModo === "pared" ? "Práctica contra la pared" : "Analizador de golpes";
}
function ponerModo(m) {
  if (m !== "golpes" && m !== "pared") return;
  detener();
  analisisPared = false;
  marcandoPared = false;
  appModo = m;
  document.body.classList.toggle("modo-pared", m === "pared");
  const cal = $("#calPared"); if (cal) cal.hidden = m !== "pared";
  $("#golpe").disabled = m === "pared";
  $("#btnCamara").disabled = m === "pared";
  $("#cuadroACuadro").disabled = m === "pared";
  if (m === "pared") $("#cuadroACuadro").checked = true;
  const cajaTrazo = document.querySelector(".vis.trazado");
  if (cajaTrazo) cajaTrazo.hidden = m === "pared";
  const pestanas = document.querySelector(".pestanas");
  if (pestanas) pestanas.hidden = m === "pared";
  tituloModo();
  if (m === "pared") {
    if (analisisAntesDePared == null && typeof analisis !== "undefined" && analisis.activa) analisisAntesDePared = true;
    if (typeof analisis !== "undefined" && analisis.activa) ponerAnalisis(false, false);
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = true));
    if (detectores) detectores.modoPared = false;
    renderTableroPared(false);
    plegarCalPared(calPared.esquinas.length === 4);
    estado("Práctica contra la pared: sube un video grabado, escribe la distancia a la pared y marca las 4 esquinas. La cámara en vivo no está en este modo.");
  } else {
    if (detectores) detectores.modoPared = false;
    if (analisisAntesDePared) { analisisAntesDePared = null; ponerAnalisis(true, false); }
    plegarCalPared(false);
    sesionPared = null;
    vistaTrazado = $("#vistaTrazado").checked;
    document.querySelector(".pestanas button.activa")?.click();
    renderUltimo(ultimoGolpe);
  }
}
function seekVideo(t) {
  return new Promise((resolve) => {
    if (!video.videoWidth) { resolve(); return; }
    const destino = Math.min(Math.max(0, t), Math.max(0, (video.duration || t) - 0.001));
    if (video.readyState >= 2 && Math.abs(video.currentTime - destino) < 0.0008) { resolve(); return; }
    let listo = false;
    const fin = () => {
      if (listo) return;
      listo = true;
      video.removeEventListener("seeked", fin);
      clearTimeout(tope);
      resolve();
    };
    // Con el video oculto, Chrome a veces no dispara seeked al volver a 0.
    const tope = setTimeout(fin, 700);
    video.addEventListener("seeked", fin);
    try { video.currentTime = destino; } catch { fin(); }
  });
}
function coordLienzo(ev) {
  const r = lienzo.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (lienzo.width / Math.max(1, r.width)), y: (ev.clientY - r.top) * (lienzo.height / Math.max(1, r.height)) };
}
function actualizarAvisoPared(txt) { const a = $("#avisoPared"); if (a) a.textContent = txt; }
function actualizarBotonAnalizar() {
  const btn = $("#btnAnalizarPared"); if (!btn) return;
  btn.disabled = !(appModo === "pared" && video.videoWidth && calPared.esquinas.length === 4 && parseFloat($("#distanciaPared").value) > 0 && !corriendo);
}
function plegarCalPared(plegar) {
  const cal = $("#calPared"); if (!cal) return;
  cal.classList.toggle("plegada", !!plegar);
  const resumen = $("#resumenPared");
  if (resumen) {
    const d = parseFloat($("#distanciaPared").value);
    const n = calPared.esquinas.length;
    const metros = d > 0 ? `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(d)} m` : "sin distancia";
    const marcas = n === 4 ? "4 esquinas" : `${n} de 4 esquinas`;
    resumen.textContent = `Pared · ${metros} · ${marcas}`;
  }
  actualizarChipPared();
}
function actualizarChipPared() {
  if (typeof movil === "undefined") return;
  const texto = appModo === "pared"
    ? textoCalibracionPared({
      distancia: parseFloat($("#distanciaPared")?.value),
      esquinas: calPared.esquinas.length,
      tieneEscala: !!movil.cal?.ok,
    })
    : null;
  movil.aplicarModoPared(appModo === "pared", texto);
}
async function cuadroPresentado() {
  if (typeof video.requestVideoFrameCallback !== "function") return;
  await new Promise((resolve) => {
    const tope = setTimeout(resolve, 500);
    video.requestVideoFrameCallback(() => { clearTimeout(tope); resolve(); });
  });
}
function cuadroEnNegro(W, H) {
  const px = ctx.getImageData(Math.floor(W / 2), Math.min(H - 1, Math.floor(H * 0.28)), 1, 1).data;
  return px[0] + px[1] + px[2] < 12;
}
async function mostrarCuadroPared(t = 0) {
  if (!video.videoWidth) return;
  // Chrome deja el cuadro 0 en negro si el video está oculto y currentTime ya es 0:
  // drawImage no tiene píxeles todavía. Un seek corto, y si hace falta un play mudo, lo presenta.
  const quiereCero = !(t > 0);
  const salto = quiereCero && video.duration > 0.05 ? Math.min(1 / 30, video.duration / 2) : t;
  await seekVideo(salto);
  await cuadroPresentado();
  const W = video.videoWidth, H = video.videoHeight;
  if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
  ctx.drawImage(video, 0, 0, W, H);
  if (quiereCero && salto > 0 && !cuadroEnNegro(W, H)) {
    // El cuadro 0 a veces sigue en negro. Se conserva el de 1/30, que ya tiene la pared.
    const respaldo = ctx.getImageData(0, 0, W, H);
    await seekVideo(0);
    await cuadroPresentado();
    ctx.drawImage(video, 0, 0, W, H);
    if (cuadroEnNegro(W, H)) ctx.putImageData(respaldo, 0, 0);
  } else if (cuadroEnNegro(W, H)) {
    try {
      const estilo = video.style.display;
      video.style.display = "block";
      video.style.position = "fixed";
      video.style.left = "-4000px";
      video.style.width = "8px";
      video.style.height = "8px";
      await Promise.race([video.play(), new Promise((r) => setTimeout(r, 800))]);
      await cuadroPresentado();
      video.pause();
      video.style.display = estilo || "none";
      ctx.drawImage(video, 0, 0, W, H);
    } catch { /* sin gesto, se queda el seek */ }
  }
  dibujarMarcasPared(W, H);
}
function dibujarMarcasPared(W, H) {
  const k = Math.max(0.55, W / 640);
  const eq = calPared.esquinas;
  if (eq.length) {
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2 * k; ctx.beginPath();
    eq.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (eq.length === 4) ctx.closePath();
    ctx.stroke();
    eq.forEach((p, i) => {
      ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(p.x, p.y, 8 * k, 0, 7); ctx.fill();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(p.x, p.y, 6 * k, 0, 7); ctx.fill();
      ctx.fillStyle = "#111"; ctx.font = `700 ${Math.round(12 * k)}px system-ui`;
      ctx.fillText(String(i + 1), p.x - 4 * k, p.y + 4 * k);
    });
  }
  const estela = sesionPared?.estela;
  if (estela?.length) {
    ctx.strokeStyle = "rgba(163,230,53,.9)"; ctx.lineWidth = 2.5 * k; ctx.beginPath();
    estela.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
  for (const g of sesionPared?.golpes ?? []) {
    ctx.beginPath(); ctx.fillStyle = g.tipo === "reves" ? "#38bdf8" : "#facc15";
    ctx.arc(g.xImpacto, g.yImpacto, 8 * k, 0, 7); ctx.fill();
    ctx.fillStyle = "#111"; ctx.font = `700 ${Math.round(11 * k)}px system-ui`;
    ctx.fillText(String(g.numero), g.xImpacto - 3 * k, g.yImpacto + 4 * k);
  }
  const n = sesionPared?.cuadro ?? 0, total = sesionPared?.total ?? 0;
  if (!total && !n) return;
  const txt = `cuadro ${n}${total ? " / " + total : ""}`;
  ctx.font = `600 ${Math.round(13 * k)}px system-ui`;
  const tw = ctx.measureText(txt).width + 12 * k;
  ctx.fillStyle = "rgba(2,6,23,.72)"; ctx.fillRect(W - tw - 8 * k, H - 26 * k, tw, 18 * k);
  ctx.fillStyle = "#e2e8f0"; ctx.fillText(txt, W - tw - 2 * k, H - 13 * k);
}
function recalcularPared(cerrado = false) {
  if (!sesionPared) return;
  sesionPared.golpes = extraerGolpes(sesionPared.muestras, {
    alto: video.videoHeight || 0,
    distanciaM: sesionPared.distancia,
    mano: op.mano,
    homografia: sesionPared.H,
    cmPorPx: movil.cal.ok ? movil.cal.cmPorPx : null,
    cerrado,
  });
}
function renderTableroPared(terminado) {
  const golpes = sesionPared?.golpes ?? [];
  const dist = sesionPared?.distancia ?? parseFloat($("#distanciaPared")?.value);
  $("#ultimo").innerHTML = htmlTablero(resumenPared(golpes), {
    cuadro: sesionPared?.cuadro ?? 0, total: sesionPared?.total ?? 0, terminado, distancia: dist,
  });
  const pintar = () => { dibujarBarrasVelocidad($("#graficaPared"), golpes); dibujarMapaImpactos($("#mapaPared"), golpes); };
  pintar();
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(pintar);
  window.__tenis.pared = { golpes, resumen: resumenPared(golpes), muestras: sesionPared?.muestras?.length ?? 0, terminado: !!terminado };
}
function acumularPared(t, det, W, H) {
  if (!sesionPared) return;
  const fps = parseFloat($("#fpsVideo").value) || 30;
  sesionPared.cuadro = Math.round(t * fps) + 1;
  const pelota = det.pelota;
  if (pelota) {
    sesionPared.estela.push({ x: pelota.x, y: pelota.y });
    if (sesionPared.estela.length > 18) sesionPared.estela.shift();
  }
  if (det.pelotaMedida && pelota && pelota.origen !== "seguida") {
    const pose = poseEnPixeles(det.pose, W, H);
    sesionPared.muestras.push({
      t, frame: sesionPared.cuadro, x: pelota.x, y: pelota.y, tam: (pelota.w + pelota.h) / 2,
      hombroI: pose.hombroI, hombroD: pose.hombroD, nariz: pose.nariz, tronco: pose.tronco,
      munecaI: pose.munecaI, munecaD: pose.munecaD,
    });
  }
  if (sesionPared.cuadro % 5 === 0) recalcularPared();
  dibujarMarcasPared(W, H);
  stats.cuadros++;
  if (det.pose) stats.conPose++;
  if (det.pelota) stats.conPelota++;
  if (det.pelotaMedida) stats.conPelotaMedida++;
  if (det.raqueta) stats.conRaqueta++;
  if (sesionPared.cuadro % 8 === 0) {
    renderTableroPared(false);
    const pctP = stats.cuadros ? Math.round((100 * stats.conPelotaMedida) / stats.cuadros) : 0;
    estado(`Analizando la práctica contra la pared… cuadro ${sesionPared.cuadro} de ${sesionPared.total} · pelota vista en el ${pctP} % de los cuadros.`);
    $("#contadores").textContent = `cuadro ${sesionPared.cuadro} / ${sesionPared.total} · pelota ${pctP} % · v${VERSION}`;
  }
}
async function cargarVideoPared(url, nombre) {
  detener();
  analisisPared = false;
  video.srcObject = null; video.src = url; video.muted = true; video.loop = false;
  await new Promise((res, rej) => { video.onloadeddata = res; video.onerror = () => rej(new Error("formato de video no soportado")); });
  await asegurarDetectores();
  if (detectores) detectores.modoPared = true;
  calPared.nombre = nombre;
  calPared.esquinas = [];
  sesionPared = null;
  modo = "video";
  marcandoPared = true;
  plegarCalPared(false);
  window.__tenis.terminado = false;
  await mostrarCuadroPared(0);
  actualizarAvisoPared("Haz clic en las 4 esquinas de la pared: 1 arriba a la izquierda, 2 arriba a la derecha, 3 abajo a la derecha, 4 abajo a la izquierda.");
  estado(`«${nombre}» cargado. Escribe la distancia, marca la pared y pulsa Analizar. Los fps de ahora son ${$("#fpsVideo").value}: cámbialos si el video se grabó a otra velocidad.`);
  actualizarBotonAnalizar();
  $("#btnGrabar").disabled = false;
}
async function cargarEjemploPared() {
  const r = await fetch("demo/pared_sintetica.mp4");
  if (!r.ok) throw new Error("sin ejemplo");
  $("#fpsVideo").value = "30";
  $("#distanciaPared").value = "5";
  await cargarVideoPared(URL.createObjectURL(await r.blob()), "ejemplo sintético de pared");
  // El rectángulo gris del clip de ejemplo. El usuario puede borrarlas y marcar las suyas.
  calPared.esquinas = [{ x: 80, y: 30 }, { x: 560, y: 30 }, { x: 560, y: 220 }, { x: 80, y: 220 }];
  marcandoPared = false;
  await mostrarCuadroPared(0);
  plegarCalPared(true);
  actualizarAvisoPared("Ejemplo sintético: la pared ya está marcada (el rectángulo gris) y la distancia es 5 m. Pulsa Analizar, o cambia las marcas.");
  actualizarBotonAnalizar();
}
async function analizarPared() {
  const distancia = parseFloat($("#distanciaPared").value);
  if (!(distancia > 0)) { actualizarAvisoPared("Escribe la distancia del jugador a la pared, en metros."); return; }
  if (calPared.esquinas.length !== 4) { actualizarAvisoPared("Faltan las 4 esquinas de la pared."); return; }
  const H = homografiaDesdeEsquinas(calPared.esquinas);
  if (!H) { actualizarAvisoPared("Esas 4 marcas no forman una pared. Bórralas y márcalas de nuevo, en orden."); return; }
  if (!video.videoWidth) { actualizarAvisoPared("Primero sube un video."); return; }
  sesionPared = { H, distancia, muestras: [], golpes: [], estela: [], cuadro: 0, total: 0 };
  marcandoPared = false;
  plegarCalPared(true);
  renderTableroPared(false);
  await buclePared();
}
async function buclePared() {
  if (!sesionPared?.H) return;
  await asegurarDetectores();
  detectores.modoPared = true;
  detectores.reiniciarPared();
  detectores.homografiaPared = sesionPared.H;
  analisisPared = true;
  corriendo = true;
  stats.cuadros = 0; stats.conPose = 0; stats.conPelota = 0; stats.conPelotaMedida = 0; stats.conRaqueta = 0; stats.inicio = performance.now();
  tAnterior = -1; ultimoTs = 0; offsetTs = 0;
  const gen = ++generacion;
  const fps = parseFloat($("#fpsVideo").value) || 30;
  const paso = 1 / fps;
  const duracion = Number.isFinite(video.duration) ? video.duration : 0;
  if (!(duracion > 0)) {
    estado("Este video no dice cuánto dura, así que no puedo recorrerlo cuadro a cuadro. Prueba con otro archivo.");
    analisisPared = false; corriendo = false; actualizarBotonAnalizar(); return;
  }
  const pedido = q.get("hasta") ? parseFloat(q.get("hasta")) : duracion;
  const tope = Math.min(duracion, Number.isFinite(pedido) && pedido > 0 ? pedido : duracion);
  sesionPared.total = Math.max(1, Math.round(tope * fps));
  sesionPared.muestras = [];
  sesionPared.golpes = [];
  sesionPared.estela = [];
  video.pause();
  $("#btnAnalizarPared").disabled = true;
  try {
    for (let t = 0; corriendo && gen === generacion && t < tope - 1e-4; t += paso) {
      await seekVideo(t);
      procesarCuadro(t);
      if (sesionPared.cuadro % 6 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    if (gen !== generacion) return;
    recalcularPared(true);
    renderTableroPared(true);
    const r = resumenPared(sesionPared.golpes);
    estado(`Listo: ${r.golpes} golpe(s) contra la pared. Las velocidades son una estimación de la cámara.`);
    $("#contadores").textContent = `cuadro ${sesionPared.cuadro} / ${sesionPared.total} · ${r.golpes} golpes · ${r.derechas} derechas · ${r.reveses} reveses · v${VERSION}`;
    window.__tenis.terminado = true;
    window.__tenis.pared = { golpes: sesionPared.golpes, resumen: r, muestras: sesionPared.muestras.length, terminado: true };
  } finally {
    if (gen === generacion) { analisisPared = false; corriendo = false; }
    actualizarBotonAnalizar();
  }
}
async function arranqueParedURL() {
  const sel = $("#modoApp"); if (sel) sel.value = "pared";
  ponerModo("pared");
  if (q.get("distancia")) $("#distanciaPared").value = q.get("distancia");
  if (q.get("fps")) $("#fpsVideo").value = q.get("fps");
  const videoUrl = q.get("video");
  if (!videoUrl) return;
  const r = await fetch(videoUrl);
  if (!r.ok) { estado("No se pudo abrir el video de la dirección."); return; }
  await cargarVideoPared(URL.createObjectURL(await r.blob()), videoUrl);
  const n = (q.get("esquinas") || "").split(",").map(Number);
  if (n.length === 8 && n.every(Number.isFinite)) {
    calPared.esquinas = [{ x: n[0], y: n[1] }, { x: n[2], y: n[3] }, { x: n[4], y: n[5] }, { x: n[6], y: n[7] }];
    marcandoPared = false;
    await mostrarCuadroPared(0);
    actualizarAvisoPared("Esquinas tomadas de la dirección. Revisa el cuadrilátero y pulsa Analizar.");
    plegarCalPared(true);
  }
  actualizarBotonAnalizar();
  if (q.get("auto") === "1") await analizarPared();
}

// ---------- paneles ----------
const fmt = (v, u) => (Number.isFinite(v) ? `${v}${u === "°" ? "°" : " " + u}` : "–");
const unidadTxt = (u) => (u === "°" ? "°" : " " + u);
const rangoTxt = (r) => (!r.rango ? "sin rango (no se juzga; configurable)" : r.rango[1] == null ? `≥ ${r.rango[0]}${unidadTxt(r.unidad)}` : r.rango[0] == null ? `≤ ${r.rango[1]}${unidadTxt(r.unidad)}` : `${r.rango[0]} a ${r.rango[1]}${unidadTxt(r.unidad)}`);
const ICONO = { ok: "✔ dentro", bajo: "↓ por debajo", alto: "↑ por encima", "sin-rango": "· sin rango" };

const refsDe = (tipo) => refsGolpe[tipo] ?? refsGolpe.derecha;
const SIN_JUICIO = "Las filas «sin rango» se muestran sin juzgar porque la fuente no publica media y DE (o no hay fuente).";

function renderUltimo(g) {
  const caja = $("#ultimo");
  if (!g) { caja.innerHTML = `<p class="vacio">Golpea frente a la cámara (o carga un video). La app reconoce derecha, revés (1 o 2 manos), saque, voleas y remate, o analiza el golpe que elijas arriba. Aquí verás las fases y tus ángulos.</p>`; return; }
  const fases = fasesDe(g.tipo), rf = refsDe(g.tipo);
  const tira = fases.map((fz) => `<figure style="--c:${COLOR_FASE[fz]}"><img alt="${fz}" src="${g.miniaturas?.[fz] ?? ""}"><figcaption>${fz}</figcaption></figure>`).join("");
  const filas = rf.map((r) => { const v = g.metricas[r.clave]; const e = evaluar(v, r);
    return `<tr class="${e}"><td>${r.nombre}${r.orientativa ? ' <span class="orient" title="Baja confiabilidad con una cámara">orientativa</span>' : ""}<div class="fuente">${r.fuente}</div></td><td class="num">${fmt(v, r.unidad)}</td><td>${rangoTxt(r)}</td><td class="est">${ICONO[e]}</td></tr>`; }).join("");
  const aviso = g.dudoso ? `<p class="aviso">⚠ Lo analizo como ${TIPOS[g.tipo].toLowerCase()} porque lo elegiste, pero la detección automática ${g.auto ? "decía <b>" + TIPOS[g.auto].toLowerCase() + "</b>" : "no lo reconoció como golpe"}.</p>` : "";
  const d = g.duraciones;
  caja.innerHTML = `<h3>${TIPOS[g.tipo]} #${g.numero} <small>${g.dudoso ? "elegido a mano" : op.golpe === "auto" ? "reconocido automáticamente" : "elegido a mano"} · impacto por ${g.fuenteImpacto} · ${g.fps} fps · t = ${g.tVideo ?? g.t} s · prep ${d.preparacion}s${d.carga != null ? " · carga " + d.carga + "s" : ""} · ${fasesDe(g.tipo) === fases && d.carga != null ? "aceleración" : "swing"} ${d.swing}s · term ${d.terminacion}s</small></h3>
    <div class="controles">${htmlBoton3d(g)}</div>
    ${aviso}<div class="tira" style="grid-template-columns:repeat(${fases.length},1fr)">${tira}</div>
    <table class="metricas"><thead><tr><th>Medida</th><th>Tú</th><th>Referencia</th><th></th></tr></thead><tbody>${filas}</tbody></table><p class="fuente">${AVISO_GENERAL} ${SIN_JUICIO}</p>`;
}

function renderHistorial() {
  const s = historial.actual, caja = $("#tablaHistorial");
  if (!s || !s.golpes.length) { caja.innerHTML = `<p class="vacio">Sin golpes en esta sesión.</p>`; return; }
  const tipos = [...new Set(s.golpes.map((g) => g.tipo))];
  caja.innerHTML = tipos.map((tipo) => {
    const cols = refsDe(tipo).slice(0, 7), gs = s.golpes.filter((g) => g.tipo === tipo);
    return `<h3>${TIPOS[tipo] ?? tipo} <small>${gs.length} golpe(s)</small></h3><table class="metricas"><thead><tr><th>#</th><th>hora</th><th>t video</th>${cols.map((r) => `<th title="${r.nombre}">${r.nombre.split(" ").slice(0, 3).join(" ")}</th>`).join("")}</tr></thead><tbody>` +
      gs.map((g) => `<tr><td>${g.numero}${g.dudoso ? " ⚠" : ""}<div>${htmlBoton3d(g)}</div></td><td>${g.hora}</td><td>${g.tVideo ?? g.t}</td>${cols.map((r) => `<td class="num ${evaluar(g.metricas[r.clave], r)}">${fmt(g.metricas[r.clave], r.unidad)}</td>`).join("")}</tr>`).join("") + "</tbody></table>";
  }).join("");
}

function opcionesProgreso() {
  const sel = $("#metricaProgreso"), actual = sel.value;
  sel.innerHTML = Object.entries(refsGolpe).map(([tipo, rf]) => `<optgroup label="${TIPOS[tipo]}">${rf.map((r) => `<option value="${tipo}|${r.clave}">${TIPOS[tipo]} · ${r.nombre}</option>`).join("")}</optgroup>`).join("");
  if (actual) sel.value = actual;
}
function renderProgreso() {
  const [tipo, clave] = ($("#metricaProgreso").value || "derecha|" + refsGolpe.derecha[0].clave).split("|");
  const r = refsDe(tipo).find((x) => x.clave === clave) ?? refsDe(tipo)[0];
  const golpes = (historial.actual?.golpes ?? []).filter((g) => (g.tipo ?? "derecha") === tipo);
  graficaLinea($("#graficaSesion"), golpes.map((g) => g.metricas[r.clave]), { titulo: `${TIPOS[tipo]} · ${r.nombre} — golpe a golpe (sesión actual)`, unidad: r.unidad, rango: r.rango });
  const ses = historial.sesiones.filter((s) => s.golpes.some((g) => (g.tipo ?? "derecha") === tipo));
  const medias = ses.map((s) => { const v = s.golpes.filter((g) => (g.tipo ?? "derecha") === tipo).map((g) => g.metricas[r.clave]).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; });
  graficaLinea($("#graficaSesiones"), medias, { titulo: `${TIPOS[tipo]} · ${r.nombre} — promedio por sesión`, unidad: r.unidad, rango: r.rango, etiquetasX: ses.map((s) => s.id.slice(5, 10)) });
}

const OPS_NUM = ["umbralVelocidad", "refractario", "objetosCadaN", "umbralObjetos", "umbralArriba", "umbralVolea", "umbralDosManos", "umbralDesplazamiento", "umbralManosJuntas", "umbralCamino", "recuperacion", "lentitud"];
const OPS_BOOL = ["pelotaPorColor", "roiObjetos", "seguirPelota", "rostroRecorte", "contarDudosos"];
function renderAjustes() {
  const tipo = $("#refGolpe").value || "derecha", rf = refsDe(tipo);
  $("#tablaRefs").innerHTML = rf.map((r, i) => `<tr><td><b>${r.nombre}</b>${r.orientativa ? ' <span class="orient">orientativa</span>' : ""}<div class="fuente">${r.fuente} · confiabilidad 2D: ${r.confiabilidad}${r.ids.length ? " · tabla: " + r.ids.join(", ") : ""}${r.nota ? "<br><i>" + r.nota + "</i>" : ""}</div></td>
    <td><input type="number" step="0.1" data-i="${i}" data-k="0" value="${r.rango?.[0] ?? ""}" placeholder="mín"></td>
    <td><input type="number" step="0.1" data-i="${i}" data-k="1" value="${r.rango?.[1] ?? ""}" placeholder="máx"></td><td>${r.unidad}</td></tr>`).join("");
  const cad = refsGolpe.derecha.find((r) => r.clave === "flexCaderaDomMax");
  $("#op_apoyo").innerHTML = Object.entries(VARIANTES_APOYO).map(([k, v]) => `<option value="${k}">${v.nombre} (${v.texto})</option>`).join("");
  $("#op_apoyo").value = cad.variante || "ans";
  const ext = refsGolpe.saque.find((r) => r.clave === "extRodillaNo");
  $("#op_saquePie").innerHTML = Object.entries(VARIANTES_SAQUE).map(([k, v]) => `<option value="${k}">${v.nombre} (${v.texto})</option>`).join("");
  $("#op_saquePie").value = ext.variante || "fu";
  $("#avisoRefs").textContent = AVISO_GENERAL + " " + SIN_JUICIO;
  for (const k of OPS_NUM) $("#op_" + k).value = op[k];
  for (const k of OPS_BOOL) $("#op_" + k).checked = op[k] !== false;
  $("#op_contarDudosos").checked = !!op.contarDudosos;
  $("#op_modeloObjetos").value = op.modeloObjetos || "lite0";
}
function guardarAjustes() {
  const tipo = $("#refGolpe").value || "derecha", rf = refsDe(tipo);
  const cad = refsGolpe.derecha.find((r) => r.clave === "flexCaderaDomMax"), va = $("#op_apoyo").value;
  const ext = refsGolpe.saque.find((r) => r.clave === "extRodillaNo"), vs = $("#op_saquePie").value;
  document.querySelectorAll("#tablaRefs input").forEach((inp) => {
    const r = rf[+inp.dataset.i], v = inp.value === "" ? null : parseFloat(inp.value);
    const actual = r.rango ? [...r.rango] : [null, null]; actual[+inp.dataset.k] = v;
    const nuevo = actual[0] == null && actual[1] == null ? null : actual;
    if (JSON.stringify(nuevo) !== JSON.stringify(r.rango)) { r.rango = nuevo; r.personalizado = true; }
  });
  if (va !== cad.variante) { cad.variante = va; cad.rango = [...VARIANTES_APOYO[va].rango]; cad.personalizado = false; }
  if (vs !== ext.variante) { ext.variante = vs; ext.rango = [...VARIANTES_SAQUE[vs].rango]; ext.personalizado = false; }
  const modeloAntes = op.modeloObjetos;
  for (const k of OPS_NUM) op[k] = parseFloat($("#op_" + k).value);
  for (const k of OPS_BOOL) op[k] = $("#op_" + k).checked;
  op.modeloObjetos = $("#op_modeloObjetos").value;
  guardarRefs(); guardarJSON("tenisVision.opciones", op);
  Object.assign(detector.op, op); if (detectores) Object.assign(detectores.op, op);
  if (modeloAntes !== op.modeloObjetos && detectores) { detectores.modelo = null; if (corriendo) asegurarDetectores(); }
  renderAjustes(); renderUltimo(ultimoGolpe); renderHistorial(); renderProgreso(); destello("Ajustes guardados");
}

// ---------- eventos ----------
$("#btnCamara").onclick = usarCamara;
$("#camaras").onchange = () => { if (modo === "camara" && flujo) usarCamara(); };
$("#btnGrabar").onclick = alternarGrabacion;
$("#ytBoton").onclick = analizarYouTube;
$("#ytEnlace").onkeydown = (e) => { if (e.key === "Enter" && !$("#ytBoton").disabled) analizarYouTube(); };
navigator.mediaDevices?.addEventListener?.("devicechange", () => listarCamaras());
$("#archivo").onchange = (e) => {
  const f = e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f);
  const ir = appModo === "pared" ? cargarVideoPared(url, f.name) : usarVideo(url, f.name);
  ir.catch((er) => estado("Error: " + er.message));
};
$("#btnDemo").onclick = async () => {
  if (appModo === "pared") {
    try { await cargarEjemploPared(); }
    catch { estado("No se pudo cargar el ejemplo de la pared. También puedes subirlo con «Analizar video»: está en demo/pared_sintetica.mp4."); }
    return;
  }
  try { const r = await fetch("demo/derecha_coldeportes.mp4"); if (!r.ok) throw new Error(); usarVideo(URL.createObjectURL(await r.blob()), "demo Coldeportes"); }
  catch { estado(WEB ? "No se pudo bajar el video demo. Revisa tu conexión." : "El video demo solo carga si abriste la app con el servidor (iniciar_windows.bat / iniciar_mac_linux.sh). También puedes elegirlo con 'Analizar video': está en la carpeta demo/."); }
};
$("#btnPausa").onclick = () => { if (video.paused) video.play(); else video.pause(); };
$("#velocidadVideo").onchange = (e) => (video.playbackRate = parseFloat(e.target.value));
$("#mano").value = op.mano; $("#mano").onchange = (e) => {
  op.mano = e.target.value; guardarJSON("tenisVision.opciones", op);
  if (appModo === "pared") { if (sesionPared?.muestras?.length) { recalcularPared(); renderTableroPared(!!window.__tenis.terminado); } return; }
  reiniciarSesion(modo ?? "—");
};
$("#modelo").value = op.modeloPose; $("#modelo").onchange = async (e) => { op.modeloPose = e.target.value; guardarJSON("tenisVision.opciones", op); if (corriendo) { await asegurarDetectores(); } };
document.querySelectorAll("[data-vis]").forEach((c) => (c.onchange = () => (vis[c.dataset.vis] = c.checked)));
$("#btnNueva").onclick = () => reiniciarSesion(modo ?? "—");
const todasLasRefs = () => { const vistas = new Set(); return Object.values(refsGolpe).flat().filter((r) => !vistas.has(r.clave) && vistas.add(r.clave)); };
$("#btnCSV").onclick = () => descargar(`tenis_golpes_${fechaArchivo()}.csv`, historial.csv($("#todas").checked, todasLasRefs()), "text/csv");
$("#btnJSON").onclick = () => descargar(`tenis_golpes_${fechaArchivo()}.json`, historial.json($("#todas").checked), "application/json");
$("#importar").onchange = async (e) => { try { historial.importar(JSON.parse(await e.target.files[0].text())); renderProgreso(); destello("Historial importado"); } catch (er) { estado("No se pudo importar: " + er.message); } };
$("#btnBorrar").onclick = () => { if (confirm("¿Borrar el historial guardado en este navegador? (Exporta antes si lo quieres conservar)")) { historial.borrarTodo(); renderProgreso(); } };
opcionesProgreso();
$("#metricaProgreso").onchange = renderProgreso;
$("#btnGuardarAjustes").onclick = guardarAjustes;
$("#btnRestaurar").onclick = () => { localStorage.removeItem("tenisVision.referencias"); localStorage.removeItem("tenisVision.referencias.v3"); refsGolpe = cargarRefs(); refs = refsGolpe.derecha; Object.assign(op, OPCIONES_POR_DEFECTO, { mano: op.mano, modeloPose: op.modeloPose, golpe: op.golpe }); guardarRefs(); guardarJSON("tenisVision.opciones", op); Object.assign(detector.op, op); renderAjustes(); renderUltimo(ultimoGolpe); destello("Valores de las fuentes restaurados"); };
$("#refGolpe").innerHTML = Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
$("#refGolpe").onchange = renderAjustes;
$("#golpe").value = op.golpe || "auto"; $("#golpe").onchange = (e) => { op.golpe = e.target.value; guardarJSON("tenisVision.opciones", op); detector.op.golpe = op.golpe; };
document.querySelectorAll(".pestanas button").forEach((b) => (b.onclick = () => {
  document.querySelectorAll(".pestanas button").forEach((x) => x.classList.toggle("activa", x === b));
  document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== b.dataset.p));
  if (b.dataset.p === "pProgreso") renderProgreso();
}));
const fechaArchivo = () => { const d = new Date(), z = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`; };

$("#modoApp").onchange = (e) => ponerModo(e.target.value);
$("#btnMarcarPared").onclick = () => {
  if (!video.videoWidth) { actualizarAvisoPared("Primero sube un video: el botón «Analizar video» o «Video de ejemplo»."); return; }
  calPared.esquinas = [];
  marcandoPared = true;
  plegarCalPared(false);
  actualizarBotonAnalizar();
  mostrarCuadroPared(video.currentTime || 0);
  actualizarAvisoPared("Clic 1 de 4: esquina de arriba a la izquierda de la pared.");
};
$("#btnEditarPared").onclick = () => {
  plegarCalPared(false);
  actualizarAvisoPared("Puedes cambiar la distancia o volver a marcar las 4 esquinas. Al terminar, pulsa Analizar.");
};
$("#btnBorrarEsquinas").onclick = () => {
  calPared.esquinas = [];
  marcandoPared = true;
  plegarCalPared(false);
  actualizarBotonAnalizar();
  if (video.videoWidth) mostrarCuadroPared(video.currentTime || 0);
  actualizarAvisoPared("Marcas borradas. Vuelve a hacer clic en las 4 esquinas.");
};
$("#btnAnalizarPared").onclick = () => analizarPared().catch((e) => estado("Error: " + e.message));
$("#btnEjemploPared").onclick = () => cargarEjemploPared().catch((e) => estado("Error: " + e.message));
$("#btnGuiaPared").onclick = () => document.querySelector('.pestanas button[data-p="pGuia"]')?.click();
$("#distanciaPared").oninput = () => { actualizarBotonAnalizar(); if ($("#calPared")?.classList.contains("plegada")) plegarCalPared(true); };
lienzo.addEventListener("click", (ev) => {
  if (appModo !== "pared" || !marcandoPared || analisisPared || corriendo || !video.videoWidth) return;
  if (movil.marcando) return;
  if (calPared.esquinas.length >= 4) calPared.esquinas = [];
  calPared.esquinas.push(coordLienzo(ev));
  mostrarCuadroPared(video.currentTime || 0);
  if (calPared.esquinas.length === 4) {
    marcandoPared = false;
    const H = homografiaDesdeEsquinas(calPared.esquinas);
    actualizarAvisoPared(H ? "Pared marcada. Si el cuadrilátero amarillo coincide con la pared, pulsa Analizar." : "Esas marcas se cruzan o quedan muy juntas. Bórralas y márcalas otra vez, en orden.");
    if (H) plegarCalPared(true);
  } else actualizarAvisoPared(`Esquina ${calPared.esquinas.length} de 4. Siguiente: ${ORDEN_ESQUINAS[calPared.esquinas.length]}.`);
  actualizarBotonAnalizar();
});
$("#version").textContent = "v" + VERSION;
$("#vistaTrazado").checked = vistaTrazado;
$("#vistaTrazado").onchange = (e) => { vistaTrazado = e.target.checked; guardarJSON("tenisVision.trazado", vistaTrazado); trazo.limpiar(); redibujarEnPausa(); };
$("#btnLimpiarTrazo").onclick = () => { trazo.limpiar(); redibujarEnPausa(); };
$("#duracionTrazo").value = q.get("trazoDur") ?? String(cargarJSON("tenisVision.trazoDuracion", 2.5) ?? "todo");
const ponerDuracion = () => { const v = $("#duracionTrazo").value; trazo.maxEdad = v === "todo" ? null : +v; guardarJSON("tenisVision.trazoDuracion", trazo.maxEdad); };
$("#duracionTrazo").onchange = ponerDuracion; ponerDuracion();
window.__tenis.trazo = trazo;
// v0.7: vista celular (src/movil.js) con medidas calibradas (src/escala.js). Ocupa la pantalla con el lienzo;
// el resto de la página sigue igual debajo. No convive con la vista de trazado (el lienzo doble no cabe a lo alto).
// Vista análisis (src/analisis.js): gris, esqueleto rojo, estela verde de la raqueta, esquinas y etiqueta.
const sinTrazado = () => { if (vistaTrazado) { $("#vistaTrazado").checked = false; $("#vistaTrazado").dispatchEvent(new Event("change")); } };
const analisis = new VistaAnalisis();
const movil = new VistaMovil({ lienzo, video, escenario: $(".escenario"), hooks: {
  pausar: () => { if (!video.paused) video.pause(); },
  redibujar: () => redibujarEnPausa(),
  alActivar: (on) => { $("#vistaMovil").checked = on; if (on) sinTrazado(); },
  alternarAnalisis: () => { if (appModo === "pared") return; ponerAnalisis(!analisis.activa); },
  camara: () => {
    if (appModo === "pared") { estado("En la práctica contra la pared la cámara en vivo no está. Sube un video ya grabado."); return; }
    $("#btnCamara").click();
  },
  demo: () => (appModo === "pared" ? $("#btnEjemploPared") : $("#btnDemo")).click(),
} });
function pintarBase(det, f, fase, fresco, t) {
  const verAnalisis = analisis.activa && appModo !== "pared" && !movil.marcando && !movil.marcas.length;
  if (verAnalisis) analisis.dibujar(ctx, video, det, op.mano, movil.escala(), t, fresco, op.golpe, ultimoGolpe?.tipo);
  else if (movil.activa) movil.dibujar(ctx, video, det, op.mano, fresco);
  else dibujante.dibujar(ctx, video, det, f, fase, vis, op.mano);
}
const selEtiqueta = [$("#etiquetaAnalisis"), movil.selectorEtiqueta(OPCIONES_ETIQUETA)];
function ponerAnalisis(on, guardar = true) {
  analisis.activa = !!on; analisis.limpiar(); $("#vistaAnalisis").checked = analisis.activa;
  document.body.classList.toggle("vista-analisis", analisis.activa);
  if (guardar) guardarJSON("tenisVision.analisis", analisis.activa);
  if (analisis.activa) sinTrazado();
  redibujarEnPausa();
}
analisis.etiqueta = q.get("etiqueta") || cargarJSON("tenisVision.analisisEtiqueta", "auto") || "auto";
for (const sel of selEtiqueta) {
  sel.innerHTML = OPCIONES_ETIQUETA.map(([v, t]) => `<option value="${v}">${t}</option>`).join(""); sel.value = analisis.etiqueta;
  sel.onchange = () => { analisis.etiqueta = sel.value; selEtiqueta.forEach((x) => (x.value = sel.value)); guardarJSON("tenisVision.analisisEtiqueta", sel.value); redibujarEnPausa(); };
}
video.addEventListener("loadstart", () => analisis.limpiar());
$("#vistaAnalisis").onchange = (e) => { if (appModo === "pared") { e.target.checked = false; return; } ponerAnalisis(e.target.checked); };
$("#vistaMovil").onchange = (e) => movil.activar(e.target.checked);
movil.activar(VistaMovil.preferida(q), false);
ponerAnalisis(q.get("analisis") != null ? q.get("analisis") !== "0" : !!cargarJSON("tenisVision.analisis", false), false);
window.__tenis.movil = movil; window.__tenis.analisis = analisis;
renderUltimo(null); renderHistorial(); renderAjustes();
if (!window.isSecureContext || !navigator.mediaDevices) estado("⚠ " + explicarErrorCamara(null));
else if (location.protocol === "file:") estado("Abriste el archivo directo: la cámara funciona, pero Chrome puede pedir permiso cada vez y los enlaces de YouTube no. Para todo, usa iniciar_windows.bat.");
listarCamaras(); revisarServidor();
if (WEB && "serviceWorker" in navigator && location.protocol.startsWith("http")) {
  // Si ya había un worker viejo, al tomar el control la página se recarga: nadie se queda en la versión anterior.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch((e) => console.warn("service worker:", e.message));
}

// Vista demostrativa 3D. ?vista3d=ejemplo&pausa=impacto|terminacion  o  &auto=1
function golpePorNumero(n) {
  const num = Number(n);
  return (historial.actual?.golpes ?? []).find((g) => g.numero === num) || (ultimoGolpe?.numero === num ? ultimoGolpe : null);
}
document.body.addEventListener("click", (ev) => {
  const b = ev.target.closest?.(".btn-3d");
  if (!b || b.disabled) return;
  const g = golpePorNumero(b.dataset.n);
  if (g?.vista3d) abrirVisor(g).catch((e) => estado("Vista 3D: " + e.message));
});
$("#btnEjemplo3d").onclick = () => cargarEjemplo().then((g) => abrirVisor(g)).catch((e) => estado("Vista 3D: " + e.message));
window.__tenis.abrirVisor = abrirVisor;
window.__tenis.cargarEjemplo = cargarEjemplo;

// Automatización para pruebas: ?video=URL&vel=1  ·  pared: ?modo=pared&video=...&distancia=5&fps=30&esquinas=x,y,...&auto=1
if (q.get("cuadro")) $("#cuadroACuadro").checked = true;
for (const k of ["golpe", "modeloObjetos", "mano", ...OPS_NUM, ...OPS_BOOL]) if (q.get(k) != null) { const v = q.get(k); op[k] = OPS_BOOL.includes(k) ? v !== "0" : isNaN(+v) ? v : +v; }
if (q.get("golpe")) $("#golpe").value = op.golpe;
if (q.get("modo") === "pared") arranqueParedURL().catch((e) => estado("Error: " + e.message));
else if (q.get("video")) { $("#velocidadVideo").value = q.get("vel") || "1"; fetch(q.get("video")).then((r) => r.blob()).then((b) => usarVideo(URL.createObjectURL(b), q.get("video"))).catch((e) => estado("Error: " + e.message)); }
if (q.get("vista3d") === "ejemplo") cargarEjemplo().then((g) => abrirVisor(g, { pausa: q.get("pausa") || "", auto: q.get("auto") === "1" })).catch((e) => estado("Vista 3D: " + e.message));
if (q.get("camara")) usarCamara();
if (q.get("yt")) {
  $("#ytEnlace").value = q.get("yt");
  const esperar = setInterval(() => {
    if (!backendListo) return;
    clearInterval(esperar);
    if (backend?.puede) analizarYouTube();
  }, 300);
}
