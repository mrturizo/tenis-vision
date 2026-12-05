// Vista análisis (v0.7): estilo de video de análisis biomecánico.
//  - video en escala de grises · esqueleto rojo/rosa fino con puntos en las articulaciones
//  - estela verde de la cabeza de la raqueta que se desvanece (mismo origen que la vista de trazado de la
//    v0.5: punta → centro de la caja → muñeca, suavizado). Es 2D: la curva está en el plano de la imagen.
//  - esquinas de encuadre blancas · etiqueta «ANÁLISIS — <GOLPE>» en monoespaciada.
// La etiqueta no inventa la clasificación: usa el golpe que eligió el usuario; en «automático» muestra el
// último golpe detectado marcado «(auto)», o solo «ANÁLISIS» si todavía no hay ninguno.
import { L } from "./geometria.js";
import { Trazo, puntoTrazo, troncoPx, centroCadera, suavizar } from "./trazado.js";

export const COLOR_ESQUELETO = "#ff3355", COLOR_ESTELA = "#33ff66";
export const NOMBRES = { derecha: "DERECHA", reves: "REVÉS", reves1: "REVÉS", reves2: "REVÉS", saque: "SAQUE", volea_derecha: "VOLEA DE DERECHA", volea_reves: "VOLEA DE REVÉS", remate: "REMATE" };
export const OPCIONES_ETIQUETA = [["auto", "Etiqueta: golpe elegido / detectado"], ["derecha", "Etiqueta: DERECHA"], ["reves", "Etiqueta: REVÉS"], ["saque", "Etiqueta: SAQUE"], ["volea_derecha", "Etiqueta: VOLEA DE DERECHA"], ["volea_reves", "Etiqueta: VOLEA DE REVÉS"], ["remate", "Etiqueta: REMATE"], ["ninguna", "Etiqueta: solo «ANÁLISIS»"]];

// cabeza (nariz) y tronco/extremidades; el cuello va de la nariz al centro de los hombros
const HUESOS = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
const ARTICULACIONES = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const vis = (p) => p && (p.visibility ?? 1) >= 0.4;

/** Texto de la etiqueta. manual: "auto" | clave de golpe | "ninguna". */
export function textoEtiqueta(manual, golpeElegido, ultimoTipo) {
  if (manual === "ninguna") return "ANÁLISIS";
  if (manual && manual !== "auto") return `ANÁLISIS — ${NOMBRES[manual] ?? manual.toUpperCase()}`;
  if (golpeElegido && golpeElegido !== "auto" && NOMBRES[golpeElegido]) return `ANÁLISIS — ${NOMBRES[golpeElegido]}`;
  if (ultimoTipo && NOMBRES[ultimoTipo]) return `ANÁLISIS — ${NOMBRES[ultimoTipo]} (auto)`;
  return "ANÁLISIS";
}

let filtroOk = null;
function soportaFiltro() {
  if (filtroOk != null) return filtroOk;
  try {
    const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d");
    x.filter = "grayscale(1)"; x.fillStyle = "#f00"; x.fillRect(0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data; filtroOk = Math.abs(d[0] - d[1]) < 8;
  } catch { filtroOk = false; }
  return filtroOk;
}

/** El cuadro en escala de grises (ctx.filter; si el navegador no lo tiene, a mano con los píxeles). */
export function dibujarGris(ctx, fuente, W, H) {
  if (soportaFiltro()) { ctx.save(); ctx.filter = "grayscale(1) contrast(1.05)"; ctx.drawImage(fuente, 0, 0, W, H); ctx.restore(); return; }
  ctx.drawImage(fuente, 0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = y; }
  ctx.putImageData(img, 0, 0);
}

export function dibujarEsquinas(ctx, W, H, k) {
  const m = 14 * k, l = Math.min(W, H) * 0.06;
  ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2 * k; ctx.lineCap = "square";
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * l); ctx.lineTo(x, y); ctx.lineTo(x + sx * l, y); ctx.stroke();
  }
  ctx.restore();
}

export function dibujarEsqueletoAnalisis(ctx, pose, W, H, k) {
  if (!pose) return;
  ctx.save(); ctx.strokeStyle = COLOR_ESQUELETO; ctx.fillStyle = COLOR_ESQUELETO; ctx.lineWidth = 1.8 * k; ctx.lineCap = "round";
  const P = (i) => ({ x: pose[i].x * W, y: pose[i].y * H });
  for (const [a, b] of HUESOS) { if (!vis(pose[a]) || !vis(pose[b])) continue; const p = P(a), q = P(b); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
  if (vis(pose[L.nariz]) && vis(pose[11]) && vis(pose[12])) { const n = P(0), c = { x: (P(11).x + P(12).x) / 2, y: (P(11).y + P(12).y) / 2 }; ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
  for (const i of ARTICULACIONES) { if (!vis(pose[i])) continue; const p = P(i); ctx.beginPath(); ctx.arc(p.x, p.y, 3.2 * k, 0, 7); ctx.fill(); }
  ctx.restore();
}

/** Estela verde: cada segmento se desvanece con la edad (s) respecto al punto más nuevo. */
export function dibujarEstela(ctx, trazo, k, vida = 1.2) {
  const tAhora = trazo.tUltimo; if (tAhora == null) return;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = COLOR_ESTELA; ctx.shadowColor = COLOR_ESTELA; ctx.shadowBlur = 6 * k;
  for (const tramo of trazo.tramos().map((x) => suavizar(x, 3))) {
    for (let i = 1; i < tramo.length; i++) {
      const a = tramo[i - 1], b = tramo[i], edad = tAhora - b.t;
      const alfa = Math.max(0, 1 - edad / vida) * (b.origen === "punta" ? 1 : 0.5);
      if (alfa <= 0.02) continue;
      ctx.globalAlpha = alfa; ctx.lineWidth = (1.5 + 2.5 * alfa) * k;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.restore();
}

export function dibujarEtiquetaAnalisis(ctx, txt, W, H, k) {
  ctx.save(); ctx.font = `500 ${Math.round(11 * k)}px ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace`;
  ctx.fillStyle = "#fff"; ctx.shadowColor = "#000"; ctx.shadowBlur = 4 * k; ctx.textBaseline = "middle";
  ctx.fillText(txt, 16 * k, H * 0.49); ctx.restore();
}

/** Estado de la vista análisis: su propio trazo (no toca el de la vista de trazado). */
export class VistaAnalisis {
  constructor({ vida = 1.2 } = {}) { this.activa = false; this.vida = vida; this.trazo = new Trazo({ maxEdad: vida + 0.3, maxHueco: 0.3 }); this.etiqueta = "auto"; this.texto = "ANÁLISIS"; }
  limpiar() { this.trazo.limpiar(); }
  /** fresco = cuadro nuevo (agrega al trazo); t en s del video. */
  dibujar(ctx, fuente, det, mano, k, t, fresco, golpeElegido, ultimoTipo) {
    const W = det.W, H = det.H;
    if (fresco) this.trazo.agregar(puntoTrazo(det, mano), t, troncoPx(det.pose, W, H), centroCadera(det.pose, W, H));
    dibujarGris(ctx, fuente, W, H);
    dibujarEstela(ctx, this.trazo, k, this.vida);
    dibujarEsqueletoAnalisis(ctx, det.pose, W, H, k);
    dibujarEsquinas(ctx, W, H, k);
    this.texto = textoEtiqueta(this.etiqueta, golpeElegido, ultimoTipo);
    dibujarEtiquetaAnalisis(ctx, this.texto, W, H, k);
  }
}
