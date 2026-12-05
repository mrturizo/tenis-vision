// Vista de trazado (v0.5): el video con el esqueleto y, al lado, un panel negro con el esqueleto solo
// y la trayectoria de la cabeza de la raqueta durante el golpe.
//
// De dónde sale cada punto del trazo, en este orden:
//   1. "punta": la punta estimada de la raqueta (src/raqueta.js, a partir de la caja y la muñeca).
//   2. "caja":  el centro de la caja de la raqueta, si no hay punta.
//   3. "muneca": la muñeca de la mano dominante, si el detector no ve la raqueta.
// Los puntos de respaldo se dibujan más tenues para que se note que no son la cabeza de la raqueta.
// Todo es 2D, en píxeles de la imagen: el panel usa las mismas coordenadas que el video.

import { L } from "./geometria.js";
import { lados } from "./biomecanica.js";

const CONEXIONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32],[27,29],[28,30],[15,19],[16,20]];
const visible = (p) => p && (p.visibility ?? 1) >= 0.3;

/** Punto del trazo para un cuadro: {x, y, origen} en px, o null. pose en coordenadas normalizadas (0–1). */
export function puntoTrazo(det, mano = "diestro") {
  const r = det?.raqueta;
  if (r?.punta && Number.isFinite(r.punta.x) && Number.isFinite(r.punta.y)) return { x: r.punta.x, y: r.punta.y, origen: "punta" };
  if (r && Number.isFinite(r.x) && Number.isFinite(r.y)) return { x: r.x, y: r.y, origen: "caja" };
  const m = det?.pose?.[mano === "zurdo" ? L.munecaI : L.munecaD];
  if (visible(m)) return { x: m.x * det.W, y: m.y * det.H, origen: "muneca" };
  return null;
}

/** Centro de la cadera en px (referencia vertical), o null. */
export function centroCadera(pose, W, H) {
  const a = pose?.[23], b = pose?.[24];
  if (!visible(a) || !visible(b)) return null;
  return { x: ((a.x + b.x) / 2) * W, y: ((a.y + b.y) / 2) * H };
}

/** Largo del tronco en px (hombros → caderas), la escala del cuerpo. 100 si no se ve. */
export function troncoPx(pose, W, H) {
  const a = pose?.[11], b = pose?.[12], c = pose?.[23], d = pose?.[24];
  if (![a, b, c, d].every(visible)) return 100;
  return Math.max(10, Math.hypot(((a.x + b.x) - (c.x + d.x)) / 2 * W, ((a.y + b.y) - (c.y + d.y)) / 2 * H));
}

/**
 * Acumula la trayectoria. Corta el trazo (nuevo tramo) si pasa mucho tiempo sin puntos o si el
 * punto salta demasiado de un cuadro a otro (detección equivocada), para no unir puntos sin relación.
 */
export class Trazo {
  /** maxEdad: segundos de trazo que se conservan (null = todo, hasta maxPuntos). */
  constructor({ maxPuntos = 600, maxHueco = 0.35, maxSalto = 2.2, maxEdad = 2.5 } = {}) {
    Object.assign(this, { maxPuntos, maxHueco, maxSalto, maxEdad });
    this.limpiar();
  }
  limpiar() { this.puntos = []; this.ultimaCadera = null; this.tUltimo = null; }

  /** Referencia vertical: dónde estaba el centro de la cadera cuando empezó el trazo que se ve. */
  get ref() { return this.puntos.find((p) => p.cadera)?.cadera ?? this.ultimaCadera; }

  /** p: {x,y,origen} o null. t en s. tronco en px (escala del cuerpo). cadera: centro de cadera en px o null. */
  agregar(p, t, tronco = 100, cadera = null) {
    if (cadera) this.ultimaCadera = { x: cadera.x, y: cadera.y };
    if (!p) return false;
    const ultimo = this.puntos[this.puntos.length - 1];
    let corte = !ultimo;
    if (ultimo) {
      const dt = t - ultimo.t;
      if (dt < 0) { this.limpiar(); corte = true; } // el video volvió atrás
      else if (dt > this.maxHueco) corte = true;
      else if (Math.hypot(p.x - ultimo.x, p.y - ultimo.y) > this.maxSalto * Math.max(10, tronco)) corte = true;
    }
    this.puntos.push({ x: p.x, y: p.y, t, origen: p.origen, corte, cadera: cadera ? { x: cadera.x, y: cadera.y } : null });
    let quitar = Math.max(0, this.puntos.length - this.maxPuntos);
    if (this.maxEdad != null) while (quitar < this.puntos.length && t - this.puntos[quitar].t > this.maxEdad) quitar++;
    if (quitar) { this.puntos.splice(0, quitar); if (this.puntos[0]) this.puntos[0].corte = true; }
    this.tUltimo = t;
    return true;
  }

  /** Tramos continuos: listas de puntos que se dibujan como una sola línea. */
  tramos() {
    const out = [];
    for (const p of this.puntos) { if (p.corte || !out.length) out.push([]); out[out.length - 1].push(p); }
    return out;
  }

  /** El punto más alto del trazo (menor y en la imagen): ahí va la marca horizontal. */
  masAlto() { return this.puntos.reduce((m, p) => (!m || p.y < m.y ? p : m), null); }
}

const COLOR_TRAZO = "#facc15";

/** Suaviza un tramo para dibujarlo (media móvil centrada de 2·r+1 puntos). No cambia los datos guardados. */
export function suavizar(tramo, r = 2) {
  if (r <= 0 || tramo.length < 3) return tramo;
  return tramo.map((p, i) => {
    let sx = 0, sy = 0, n = 0;
    for (let j = Math.max(0, i - r); j <= Math.min(tramo.length - 1, i + r); j++) { sx += tramo[j].x; sy += tramo[j].y; n++; }
    return { ...p, x: sx / n, y: sy / n };
  });
}

/** Dibuja la línea del trazo en ctx, desplazada dx px. tenue = más fino (sobre el video). */
export function dibujarTrazo(ctx, trazo, dx = 0, k = 1, tenue = false, r = 2) {
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const tramo of trazo.tramos().map((x) => suavizar(x, r))) {
    for (let i = 1; i < tramo.length; i++) {
      const a = tramo[i - 1], b = tramo[i], respaldo = b.origen !== "punta";
      ctx.strokeStyle = COLOR_TRAZO; ctx.globalAlpha = (tenue ? 0.7 : 1) * (respaldo ? 0.45 : 1);
      ctx.lineWidth = (tenue ? 2.5 : 4) * k;
      ctx.beginPath(); ctx.moveTo(a.x + dx, a.y); ctx.lineTo(b.x + dx, b.y); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  const u = trazo.puntos[trazo.puntos.length - 1];
  if (u) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(u.x + dx, u.y, 4 * k, 0, 7); ctx.fill(); }
  ctx.restore();
}

/** Panel negro a la derecha (x0 = W): esqueleto solo, línea vertical de referencia, marca horizontal y trazo. */
export function dibujarPanel(ctx, det, trazo, mano, x0, W, H) {
  const k = Math.max(0.55, W / 640);
  ctx.save();
  ctx.fillStyle = "#000"; ctx.fillRect(x0, 0, W, H);
  ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 1, 0); ctx.lineTo(x0 + 1, H); ctx.stroke();
  // línea vertical de referencia: centro de la cadera cuando empezó el trazo (o el centro actual)
  const ref = trazo.ref ?? centroCadera(det.pose, W, H);
  if (ref) {
    ctx.strokeStyle = COLOR_TRAZO; ctx.globalAlpha = 0.8; ctx.lineWidth = 2 * k;
    ctx.beginPath(); ctx.moveTo(x0 + ref.x, 0); ctx.lineTo(x0 + ref.x, H); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // marca horizontal corta en el punto más alto del trazo
  const alto = trazo.masAlto();
  if (alto) {
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2 * k;
    ctx.beginPath(); ctx.moveTo(x0 + alto.x - 18 * k, alto.y); ctx.lineTo(x0 + alto.x + 18 * k, alto.y); ctx.stroke();
  }
  const pose = det.pose;
  if (pose) {
    const s = lados(mano), brazo = new Set([s.hombro, s.codo, s.muneca]);
    ctx.lineWidth = 4 * k; ctx.lineCap = "round";
    for (const [a, b] of CONEXIONES) {
      const p = pose[a], q = pose[b];
      if (!visible(p) || !visible(q)) continue;
      ctx.strokeStyle = brazo.has(a) && brazo.has(b) ? "#facc15" : "#e2e8f0";
      ctx.beginPath(); ctx.moveTo(x0 + p.x * W, p.y * H); ctx.lineTo(x0 + q.x * W, q.y * H); ctx.stroke();
    }
    ctx.fillStyle = "#fff";
    for (let i = 11; i < 33; i++) { const p = pose[i]; if (!visible(p)) continue; ctx.beginPath(); ctx.arc(x0 + p.x * W, p.y * H, 3 * k, 0, 7); ctx.fill(); }
    const n = pose[0]; // cabeza
    if (visible(n)) { ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.arc(x0 + n.x * W, n.y * H, 9 * k, 0, 7); ctx.stroke(); }
  }
  dibujarTrazo(ctx, trazo, x0, k, false);
  // leyenda
  const fuentes = trazo.puntos.reduce((o, p) => ((o[p.origen] = (o[p.origen] ?? 0) + 1), o), {});
  const tot = trazo.puntos.length || 1, pc = (x) => Math.round((100 * (fuentes[x] ?? 0)) / tot);
  ctx.font = `600 ${Math.round(12 * k)}px system-ui, sans-serif`; ctx.fillStyle = "#94a3b8";
  ctx.fillText(trazo.puntos.length ? `trazo: punta ${pc("punta")}% · caja ${pc("caja")}% · muñeca ${pc("muneca")}%` : "trazo: esperando la raqueta o la muñeca…", x0 + 10 * k, H - 10 * k);
  ctx.restore();
}
