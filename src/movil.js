// Vista celular (v0.7): pantalla completa vertical con el estilo del mockup de Martín:
// recuadro «TARGET» sobre el jugador, esqueleto amarillo con articulaciones rojas, caja naranja de la
// raqueta y etiquetas de medidas (brazo, apertura de pies, pelota–raqueta, raqueta) calibradas con
// src/escala.js. Sin calibración no se muestran centímetros, solo medidas relativas al tronco.
// Todo es 2D, en el plano de la imagen.
import { L } from "./geometria.js";
import { lados } from "./biomecanica.js";
import { Calibracion, MuestrasRaqueta, Suavizador, LARGO_RAQUETA_CM, LINEAS_CANCHA, MIN_MUESTRAS_AUTO } from "./escala.js";
import { cargarJSON, guardarJSON, VERSION } from "./config.js";

const CONEXIONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32],[27,29],[28,30]];
const VIS = 0.4;
const vis = (p, m = VIS) => p && (p.visibility ?? 1) >= m;
const px = (p, W, H) => ({ x: p.x * W, y: p.y * H });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const COLORES = { objetivo: "#22c55e", hueso: "#facc15", articulacion: "#ef4444", raqueta: "#f59e0b", pelota: "#f472b6", calibracion: "#22d3ee" };

/** Recuadro del jugador (px) a partir de los puntos visibles de la pose, con un margen. null si no hay pose. */
export function cajaObjetivo(pose, W, H) {
  if (!pose) return null;
  const ps = pose.filter((p) => vis(p, 0.3)).map((p) => px(p, W, H));
  if (ps.length < 8) return null;
  let x0 = Math.min(...ps.map((p) => p.x)), x1 = Math.max(...ps.map((p) => p.x)), y0 = Math.min(...ps.map((p) => p.y)), y1 = Math.max(...ps.map((p) => p.y));
  const mx = Math.max(0.12 * (x1 - x0), 0.04 * (y1 - y0)), my = 0.06 * (y1 - y0);
  x0 = Math.max(0, x0 - mx); x1 = Math.min(W, x1 + mx); y0 = Math.max(0, y0 - 1.6 * my); y1 = Math.min(H, y1 + my);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * Distancias del cuadro en px (2D). Cada una es null si sus puntos no se ven bien.
 *  brazo: hombro→codo + codo→muñeca de la mano dominante · pies: tobillo a tobillo
 *  pelotaRaqueta: centro de la pelota → borde de la caja de la raqueta (0 si está dentro)
 *  raqueta: diagonal de la caja de la raqueta (solo detección fresca) · tronco: hombros → caderas
 */
export function medidasCuadro(det, mano = "diestro") {
  const W = det?.W, H = det?.H, pose = det?.pose, s = lados(mano);
  const out = { brazo: null, pies: null, pelotaRaqueta: null, raqueta: null, tronco: null, anclas: {} };
  if (pose) {
    const [h, c, m] = [pose[s.hombro], pose[s.codo], pose[s.muneca]];
    if (vis(h) && vis(c) && vis(m)) { const [H2, C2, M2] = [h, c, m].map((p) => px(p, W, H)); out.brazo = dist(H2, C2) + dist(C2, M2); out.anclas.brazo = C2; }
    const [ti, td] = [pose[L.tobilloI], pose[L.tobilloD]];
    if (vis(ti) && vis(td)) { const a = px(ti, W, H), b = px(td, W, H); out.pies = dist(a, b); out.anclas.pies = { x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) }; }
    const q = [11, 12, 23, 24].map((i) => pose[i]);
    if (q.every((p) => vis(p))) { const hs = { x: (q[0].x + q[1].x) / 2 * W, y: (q[0].y + q[1].y) / 2 * H }, cs = { x: (q[2].x + q[3].x) / 2 * W, y: (q[2].y + q[3].y) / 2 * H }; out.tronco = dist(hs, cs); }
  }
  const r = det?.raqueta, b = det?.pelota;
  if (r && r.origen !== "seguida" && r.w > 0 && r.h > 0) { out.raqueta = Math.hypot(r.w, r.h); out.anclas.raqueta = { x: r.x + r.w / 2, y: r.y - r.h / 2 }; }
  if (r && b && b.origen !== "seguida") {
    const dx = Math.max(0, Math.abs(b.x - r.x) - r.w / 2), dy = Math.max(0, Math.abs(b.y - r.y) - r.h / 2);
    out.pelotaRaqueta = Math.hypot(dx, dy); out.anclas.pelotaRaqueta = { x: b.x, y: b.y };
  }
  return out;
}

/** Etiqueta del mockup: fondo blanco, texto negro. */
function etiqueta(ctx, txt, x, y, k, fondo = "#fff", color = "#0f172a") {
  ctx.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`;
  const w = ctx.measureText(txt).width + 8 * k, h = 15 * k;
  x = Math.min(Math.max(2, x), ctx.canvas.width - w - 2); y = Math.min(Math.max(h + 2, y), ctx.canvas.height - 2);
  ctx.fillStyle = fondo; ctx.globalAlpha = 0.92; ctx.fillRect(x, y - h, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = color; ctx.fillText(txt, x + 4 * k, y - 4 * k);
}

/**
 * Dibuja el cuadro con el estilo del mockup. `k` = escala de trazos/letras (px del lienzo por px de pantalla).
 * `medir` = { cal: Calibracion, suav: Suavizador|null, mostrar: bool, marcas: [{x,y}] }.
 */
export function dibujarOverlayMovil(ctx, fuente, det, mano, k, medir = {}) {
  const W = det.W, H = det.H, pose = det.pose, cal = medir.cal ?? new Calibracion();
  ctx.drawImage(fuente, 0, 0, W, H);
  const caja = cajaObjetivo(pose, W, H);
  if (caja) {
    ctx.strokeStyle = COLORES.objetivo; ctx.lineWidth = 2 * k; ctx.strokeRect(caja.x, caja.y, caja.w, caja.h);
    ctx.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`; ctx.fillStyle = COLORES.objetivo;
    ctx.fillText("TARGET (ID:1)", caja.x, Math.max(12 * k, caja.y - 5 * k));
  }
  if (pose) {
    ctx.strokeStyle = COLORES.hueso; ctx.lineWidth = 2.5 * k; ctx.lineCap = "round";
    for (const [a, b] of CONEXIONES) { const p = pose[a], q = pose[b]; if (!vis(p, 0.3) || !vis(q, 0.3)) continue; ctx.beginPath(); ctx.moveTo(p.x * W, p.y * H); ctx.lineTo(q.x * W, q.y * H); ctx.stroke(); }
    ctx.fillStyle = COLORES.articulacion;
    for (let i = 0; i < 33; i++) { const p = pose[i]; if (!vis(p, 0.3)) continue; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, (i <= 10 ? 2.2 : 3.6) * k, 0, 7); ctx.fill(); }
  }
  const r = det.raqueta;
  if (r) {
    const est = r.origen === "seguida";
    ctx.strokeStyle = COLORES.raqueta; ctx.lineWidth = 2 * k; if (est) ctx.setLineDash([6 * k, 4 * k]);
    ctx.strokeRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`; ctx.fillStyle = COLORES.raqueta;
    ctx.fillText(`RAQUETA${est ? " (est)" : ""} ${Math.round((r.score ?? 0) * 100)}%`, r.x - r.w / 2, Math.max(12 * k, r.y - r.h / 2 - 5 * k));
    if (r.punta) { ctx.fillStyle = "#fff"; ctx.strokeStyle = COLORES.articulacion; ctx.lineWidth = 1.5 * k; ctx.beginPath(); ctx.arc(r.punta.x, r.punta.y, 3.5 * k, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  const b = det.pelota;
  if (b) {
    ctx.strokeStyle = COLORES.pelota; ctx.lineWidth = 2 * k; if (b.origen === "seguida") ctx.setLineDash([4 * k, 4 * k]);
    ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(7 * k, b.w / 2 + 3 * k), 0, 7); ctx.stroke(); ctx.setLineDash([]);
    if (r) { ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(r.x, r.y); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  let textos = {};
  if (medir.mostrar !== false) {
    const m = medidasCuadro(det, mano), sv = (c, v) => (medir.suav ? medir.suav.agregar(c, v) : v);
    const tronco = sv("tronco", m.tronco);
    const t = (c, v) => cal.texto(sv(c, v), tronco);
    const lado = mano === "zurdo" ? "I" : "D";
    textos = { brazo: m.anclas.brazo && t("brazo", m.brazo), pies: m.anclas.pies && t("pies", m.pies), pelotaRaqueta: m.anclas.pelotaRaqueta && t("pr", m.pelotaRaqueta) };
    // el largo de la raqueta solo es una medida si la escala viene de otra referencia (la cancha); con la raqueta sería circular
    if (cal.ok && cal.fuente === "cancha" && m.anclas.raqueta) textos.raqueta = t("raqueta", m.raqueta);
    if (textos.brazo) etiqueta(ctx, `Brazo ${lado}: ${textos.brazo}`, m.anclas.brazo.x + 8 * k, m.anclas.brazo.y, k);
    if (textos.pies) etiqueta(ctx, `Pies: ${textos.pies}`, m.anclas.pies.x - 30 * k, m.anclas.pies.y + 18 * k, k);
    if (textos.pelotaRaqueta) etiqueta(ctx, `Pelota–raqueta: ${textos.pelotaRaqueta}`, m.anclas.pelotaRaqueta.x + 10 * k, m.anclas.pelotaRaqueta.y - 8 * k, k);
    if (textos.raqueta) etiqueta(ctx, `Raqueta: ${textos.raqueta}`, m.anclas.raqueta.x + 4 * k, m.anclas.raqueta.y + 16 * k, k);
  }
  const marcas = medir.marcas ?? [];
  if (marcas.length) {
    ctx.strokeStyle = COLORES.calibracion; ctx.fillStyle = COLORES.calibracion; ctx.lineWidth = 2.5 * k;
    if (marcas.length === 2) { ctx.beginPath(); ctx.moveTo(marcas[0].x, marcas[0].y); ctx.lineTo(marcas[1].x, marcas[1].y); ctx.stroke(); }
    for (const p of marcas) { ctx.beginPath(); ctx.arc(p.x, p.y, 6 * k, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(p.x, p.y, 2 * k, 0, 7); ctx.fill(); }
  }
  return textos;
}

// ---------------- interfaz de la vista celular ----------------
const CLAVE = "tenisVision.vistaMovil", CLAVE_REF = "tenisVision.escala";

export class VistaMovil {
  /** hooks: { pausar(), reanudar(), redibujar(), estaPausado(), alActivar(on) } */
  constructor({ lienzo, video, escenario, hooks = {} }) {
    Object.assign(this, { lienzo, video, escenario, hooks });
    this.cal = new Calibracion(); this.muestras = new MuestrasRaqueta(); this.suav = new Suavizador(9);
    const g = cargarJSON(CLAVE_REF, {}) || {};
    this.ref = { tipo: g.tipo || "raqueta", raquetaCm: g.raquetaCm > 0 ? g.raquetaCm : LARGO_RAQUETA_CM, linea: g.linea || LINEAS_CANCHA[0].clave, otraCm: g.otraCm > 0 ? g.otraCm : null };
    this.mostrarMedidas = g.mostrar !== false;
    this.marcando = false; this.marcas = []; this.activa = false; this.ultimosTextos = {};
    this.construir();
    // nueva fuente (otro video o la cámara): la escala anterior ya no vale
    video.addEventListener("loadstart", () => this.reiniciarEscala("Nueva fuente: calibra otra vez para ver centímetros."));
  }

  static preferida(q) {
    if (q.get("movil") != null) return q.get("movil") !== "0";
    const g = cargarJSON(CLAVE, null);
    if (g != null) return !!g;
    return matchMedia("(max-width: 640px) and (orientation: portrait)").matches;
  }

  construir() {
    const d = document.createElement("div");
    d.className = "vm-capa";
    d.innerHTML = `
      <div class="vm-sup"><span class="vm-titulo">🎾 <b>Tenis Visión</b> <small>v${VERSION}</small></span>
        <button type="button" class="vm-chip" data-a="calibrar" title="Calibración de la escala">📏 <span class="vm-cal">sin calibrar</span></button>
        <button type="button" class="vm-x" data-a="salir" title="Salir de la vista celular">✕</button></div>
      <div class="vm-aviso" hidden></div>
      <div class="vm-inf">
        <div class="vm-estado"></div>
        <div class="vm-botones">
          <button type="button" data-a="camara">📷<small>Cámara</small></button>
          <label class="boton" for="archivo">🎬<small>Video</small></label>
          <button type="button" data-a="pausa">⏯<small>Pausa</small></button>
          <button type="button" data-a="calibrar">📏<small>Calibrar</small></button>
          <button type="button" data-a="medidas">📐<small>Medidas</small></button>
          <button type="button" data-a="analisis">🩻<small>Análisis</small></button>
          <button type="button" data-a="grabar">⏺<small>Grabar</small></button>
          <button type="button" data-a="demo">▶<small>Demo</small></button>
          <button type="button" data-a="resultados">📋<small>Resultados</small></button>
        </div>
      </div>
      <div class="vm-hoja" hidden>
        <h4>📏 Calibrar la escala</h4>
        <p>Los centímetros salen de una referencia de largo conocido en la imagen. Sin calibrar se muestran medidas relativas al tronco.</p>
        <label class="vm-op"><input type="radio" name="vmRef" value="raqueta"> Raqueta: toca el extremo del mango y la punta de la cabeza
          <span>Largo <input type="number" id="vmRaquetaCm" min="40" max="80" step="0.1"> cm</span></label>
        <label class="vm-op"><input type="radio" name="vmRef" value="cancha"> Línea de la cancha: toca sus dos extremos
          <select id="vmLinea">${LINEAS_CANCHA.map((l) => `<option value="${l.clave}">${l.nombre} (${String(l.cm / 100).replace(".", ",")} m)</option>`).join("")}<option value="otra">Otra medida…</option></select>
          <span id="vmOtraCaja" hidden>Medida <input type="number" id="vmOtraCm" min="10" step="1"> cm</span></label>
        <label class="vm-op"><input type="radio" name="vmRef" value="raqueta-auto"> Automática con la raqueta detectada (≈, menos precisa) <span class="vm-n"></span></label>
        <div class="vm-acciones"><button type="button" class="principal" data-a="marcar">Marcar en la imagen</button>
          <button type="button" data-a="quitar">Quitar calibración</button><button type="button" data-a="cerrar">Cerrar</button></div>
        <p class="vm-nota">La escala vale para lo que está a la misma distancia de la cámara que la referencia. Si mueves la cámara o el zoom, calibra otra vez.</p>
      </div>`;
    this.escenario.appendChild(d); this.capa = d;
    const $ = (s) => d.querySelector(s);
    this.el = { cal: $(".vm-cal"), chip: $(".vm-chip"), aviso: $(".vm-aviso"), estado: $(".vm-estado"), hoja: $(".vm-hoja"), n: $(".vm-n"), raq: $("#vmRaquetaCm"), linea: $("#vmLinea"), otraCaja: $("#vmOtraCaja"), otra: $("#vmOtraCm"), medidas: $('[data-a="medidas"]') };
    this.el.raq.value = this.ref.raquetaCm; this.el.linea.value = this.ref.linea; if (this.ref.otraCm) this.el.otra.value = this.ref.otraCm;
    d.querySelectorAll('input[name="vmRef"]').forEach((r) => { r.checked = r.value === this.ref.tipo; r.onchange = () => { this.ref.tipo = r.value; this.guardarRef(); this.pintarHoja(); }; });
    this.el.raq.onchange = () => { const v = parseFloat(this.el.raq.value); if (v > 0) { this.ref.raquetaCm = v; this.guardarRef(); } };
    this.el.linea.onchange = () => { this.ref.linea = this.el.linea.value; this.guardarRef(); this.pintarHoja(); };
    this.el.otra.onchange = () => { const v = parseFloat(this.el.otra.value); this.ref.otraCm = v > 0 ? v : null; this.guardarRef(); };
    d.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) this.accion(b.dataset.a); });
    this.lienzo.addEventListener("pointerdown", (e) => this.toque(e));
    const est = document.querySelector("#estado");
    if (est) { const copiar = () => (this.el.estado.textContent = est.textContent); new MutationObserver(copiar).observe(est, { childList: true, characterData: true, subtree: true }); copiar(); }
    this.pintarMedidas();
    const bg = document.querySelector("#btnGrabar"), mg = d.querySelector('[data-a="grabar"]');
    if (bg) new MutationObserver(() => { const on = bg.classList.contains("grabando"); mg.classList.toggle("grabando", on); mg.innerHTML = on ? "⏹<small>Detener</small>" : "⏺<small>Grabar</small>"; }).observe(bg, { attributes: true, childList: true, subtree: true, characterData: true });
  }

  /** Selector de la etiqueta de la vista análisis (lo llena main.js). */
  selectorEtiqueta() {
    const s = document.createElement("select"); s.className = "vm-etiqueta"; s.title = "Etiqueta del golpe en la vista análisis";
    this.capa.insertBefore(s, this.el.aviso); return s;
  }

  guardarRef() { guardarJSON(CLAVE_REF, { ...this.ref, mostrar: this.mostrarMedidas }); }

  activar(on, guardar = true) {
    this.activa = !!on; document.body.classList.toggle("vista-movil", this.activa);
    if (guardar) guardarJSON(CLAVE, this.activa);
    if (!this.activa) { this.marcando = false; this.marcas = []; this.el.hoja.hidden = true; this.el.aviso.hidden = true; }
    this.hooks.alActivar?.(this.activa);
    this.hooks.redibujar?.();
  }

  /** px del lienzo por px de pantalla: los trazos y las letras se ven del mismo tamaño en cualquier video. */
  escala() { const w = this.lienzo.getBoundingClientRect().width; return w > 0 ? Math.max(0.6, this.lienzo.width / w) : Math.max(0.6, this.lienzo.width / 400); }

  /** Dibuja un cuadro. `fresco` = cuadro nuevo del bucle (no un repintado en pausa). */
  dibujar(ctx, fuente, det, mano, fresco = true) {
    this.ultimoDet = det;
    if (fresco && det.raqueta) this.muestras.agregar(det.raqueta);
    const textos = dibujarOverlayMovil(ctx, fuente, det, mano, this.escala(), { cal: this.cal, suav: fresco ? this.suav : null, mostrar: this.mostrarMedidas, marcas: this.marcas });
    this.ultimosTextos = textos;
    if (this.ref.tipo === "raqueta-auto" && !this.el.hoja.hidden) this.pintarHoja();
    return textos;
  }

  accion(a) {
    const h = this.hooks;
    if (a === "salir") return this.activar(false);
    if (a === "camara") return h.camara ? h.camara() : document.querySelector("#btnCamara")?.click();
    if (a === "demo") return h.demo ? h.demo() : document.querySelector("#btnDemo")?.click();
    if (a === "pausa") return document.querySelector("#btnPausa")?.click();
    if (a === "analisis") { h.alternarAnalisis?.(); return; }
    if (a === "grabar") { // graba el lienzo con el dibujo (la opción «grabar con dibujo» de la página)
      const gd = document.querySelector("#grabarDibujo"), bg = document.querySelector("#btnGrabar");
      if (gd && !gd.checked) gd.checked = true;
      if (bg?.disabled) { this.avisar("Primero abre la cámara o un video."); return; }
      bg?.click(); return;
    }
    if (a === "resultados") { this.activar(false); document.querySelector("#ultimo")?.scrollIntoView({ behavior: "smooth" }); return; }
    if (a === "medidas") { this.mostrarMedidas = !this.mostrarMedidas; this.guardarRef(); this.pintarMedidas(); this.suav.limpiar(); h.redibujar?.(); return; }
    if (a === "calibrar") { this.el.hoja.hidden = !this.el.hoja.hidden; this.pintarHoja(); return; }
    if (a === "cerrar") { this.el.hoja.hidden = true; return; }
    if (a === "quitar") { this.reiniciarEscala("Calibración quitada: las medidas vuelven a ser relativas al tronco."); return; }
    if (a === "marcar") {
      if (this.ref.tipo === "raqueta-auto") return this.calibrarAuto();
      if (!this.video.videoWidth) { this.avisar("Primero abre la cámara o un video."); return; }
      if (this.ref.tipo === "cancha" && this.cmReferencia() == null) { this.avisar("Escribe la medida de la línea en cm."); return; }
      h.pausar?.(); this.marcando = true; this.marcas = []; this.el.hoja.hidden = true;
      this.avisar(this.ref.tipo === "raqueta" ? "Toca el extremo del MANGO de la raqueta (1/2)." : "Toca un extremo de la línea (1/2).", true);
      h.redibujar?.();
    }
  }

  cmReferencia() {
    if (this.ref.tipo === "raqueta") return this.ref.raquetaCm;
    if (this.ref.tipo === "cancha") return this.ref.linea === "otra" ? this.ref.otraCm : LINEAS_CANCHA.find((l) => l.clave === this.ref.linea)?.cm ?? null;
    return this.ref.raquetaCm;
  }

  aLienzo(e) {
    const r = this.lienzo.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * this.lienzo.width, y: ((e.clientY - r.top) / r.height) * this.lienzo.height };
  }

  toque(e) {
    if (!this.marcando) return;
    e.preventDefault();
    this.marcas.push(this.aLienzo(e));
    if (this.marcas.length === 1) { this.avisar(this.ref.tipo === "raqueta" ? "Ahora toca la PUNTA de la cabeza de la raqueta (2/2)." : "Ahora toca el otro extremo de la línea (2/2).", true); this.hooks.redibujar?.(); return; }
    const cm = this.cmReferencia(), nombre = this.ref.tipo === "raqueta" ? "raqueta" : LINEAS_CANCHA.find((l) => l.clave === this.ref.linea)?.nombre ?? "medida propia";
    try {
      this.cal.desdeDosPuntos(this.marcas[0], this.marcas[1], cm, this.ref.tipo, nombre);
      this.suav.limpiar(); this.avisar(`Listo: ${this.cal.resumen()}. Pulsa ⏯ para seguir.`);
    } catch (er) { this.avisar(er.message); }
    this.marcando = false; this.hooks.redibujar?.();
    setTimeout(() => { if (!this.marcando) { this.marcas = []; this.hooks.redibujar?.(); } }, 2500);
    this.pintarCal();
  }

  calibrarAuto() {
    try { this.cal.desdeRaquetaAuto(this.muestras.estimacion(), this.ref.raquetaCm); this.suav.limpiar(); this.el.hoja.hidden = true; this.avisar(`Escala automática (≈): ${this.cal.resumen()}.`); }
    catch (er) { this.avisar(er.message + " Deja correr el video con la raqueta a la vista o marca la raqueta a mano."); }
    this.pintarCal(); this.hooks.redibujar?.();
  }

  reiniciarEscala(msg) { const tenia = this.cal.ok; this.cal.limpiar(); this.muestras.limpiar(); this.suav.limpiar(); this.marcas = []; this.marcando = false; this.pintarCal(); if (tenia && msg) this.avisar(msg); }

  avisar(txt, fijo = false) {
    const a = this.el.aviso; a.textContent = txt; a.hidden = false; clearTimeout(this.tAviso);
    if (!fijo) this.tAviso = setTimeout(() => (a.hidden = true), 4500);
  }
  /**
   * En el modo pared la cámara en vivo no aplica, y «sin calibrar» es de la raqueta.
   * El botón Cámara del dock se oculta. El chip solo sigue si hay escala, y entonces
   * muestra la distancia y las esquinas de la pared.
   */
  aplicarModoPared(activo, texto) {
    this.modoPared = !!activo;
    this.textoPared = texto || null;
    this.capa.classList.toggle("vm-pared", this.modoPared);
    const cam = this.capa.querySelector('[data-a="camara"]');
    if (cam) cam.hidden = this.modoPared;
    this.pintarCal();
  }
  pintarCal() {
    if (this.modoPared) {
      const mostrar = this.cal.ok && !!this.textoPared;
      this.el.chip.hidden = !mostrar;
      if (mostrar) this.el.cal.textContent = this.textoPared;
      this.capa.classList.toggle("vm-calibrada", mostrar);
      return;
    }
    this.el.chip.hidden = false;
    this.el.cal.textContent = this.cal.ok ? this.cal.resumen() : "sin calibrar · toca para ver cm";
    this.capa.classList.toggle("vm-calibrada", this.cal.ok);
  }
  pintarMedidas() { this.el.medidas.classList.toggle("activo", this.mostrarMedidas); }
  pintarHoja() {
    this.el.otraCaja.hidden = this.el.linea.value !== "otra";
    const e = this.muestras.estimacion();
    this.el.n.textContent = `(${e.n}/${MIN_MUESTRAS_AUTO} detecciones)`;
    const b = this.capa.querySelector('[data-a="marcar"]');
    b.textContent = this.ref.tipo === "raqueta-auto" ? "Usar escala automática" : "Marcar en la imagen";
    this.pintarCal();
  }

  estado() { return { activa: this.activa, calibrada: this.cal.ok, cal: this.cal.aJSON(), resumen: this.cal.resumen(), muestrasRaqueta: this.muestras.estimacion().n, textos: this.ultimosTextos, marcando: this.marcando }; }
}
