// Raqueta: seguimiento en el tiempo y estimación de la punta y del ángulo.
// El detector (EfficientDet-Lite, clase COCO "tennis racket") solo entrega una caja alineada con los ejes.
// Aquí se le suma: (1) elegir la caja que de verdad está en la mano, (2) seguirla cuando el detector
// falla un rato (la caja se queda a un desplazamiento fijo de la muñeca), y (3) estimar la punta
// y el ángulo con una regla geométrica simple.
//
// Estimación de la punta: el mango está en la muñeca y la cabeza en el otro extremo de la caja.
// Se traza el rayo muñeca → centro de la caja y se toma el punto donde sale de la caja (el borde lejano).
// Si la muñeca está casi en el centro de la caja (raqueta de frente, o muñeca mal estimada) no hay
// dirección fiable: se usa el eje largo de la caja y se marca `fiable: false`.
// El ángulo es 2D en la imagen: 0° = horizontal hacia la derecha, +90° = vertical hacia arriba.

const grados = (rad) => (rad * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Cuadrado donde buscar la raqueta, en píxeles de la imagen.
 * No se centra en la muñeca: la cabeza está más allá, en la dirección del antebrazo,
 * y de frente (cuerdas hacia la cámara) la caja es grande y se sale de un recorte chico.
 * `deFrente` = el antebrazo casi no se ve en la imagen (apunta a la cámara): el recorte crece.
 * La muñeca queda dentro del cuadrado. Devuelve {cx, cy, lado, deFrente}.
 */
export function recorteRaqueta({ muneca, codo = null, mano = null, tronco = 100, W = 1280, H = 720 } = {}) {
  const T = Math.max(10, tronco || 100);
  let dirx = 0, diry = -1, ante = 0;
  if (codo) {
    dirx = muneca.x - codo.x; diry = muneca.y - codo.y;
    ante = Math.hypot(dirx, diry);
    if (ante > 1) { dirx /= ante; diry /= ante; } else { dirx = 0; diry = -1; }
  }
  if (mano) {
    const hx = mano.x - muneca.x, hy = mano.y - muneca.y, hL = Math.hypot(hx, hy);
    if (hL > 6) { dirx = hx / hL; diry = hy / hL; }
  }
  const deFrente = ante > 0 && ante < 0.55 * T;
  const empuje = deFrente ? 0.35 * T : Math.max(0.85 * Math.max(ante, 0.35 * T), 0.45 * T);
  let cx = muneca.x + dirx * empuje, cy = muneca.y + diry * empuje;
  let lado = deFrente
    ? Math.max(6.5 * T, 0.72 * Math.max(W, H))
    : Math.max(5.2 * T, 3.6 * Math.max(ante, 1), empuje * 2 + 2.4 * Math.max(ante, 0.4 * T));
  lado = Math.min(Math.max(W, H), Math.max(48, lado));
  const mitad = lado / 2;
  const limitar = (v, borde) => Math.min(Math.max(v, Math.min(mitad, borde)), Math.max(mitad, borde));
  cx = limitar(cx, W - mitad); cy = limitar(cy, H - mitad);
  if (Math.abs(cx - muneca.x) > mitad * 0.9 || Math.abs(cy - muneca.y) > mitad * 0.9) {
    cx = limitar(muneca.x, W - mitad); cy = limitar(muneca.y, H - mitad);
  }
  return { cx, cy, lado, deFrente };
}

/** true si el punto cae dentro de la caja o a ≤ holgura px del borde (la muñeca en el mango). */
export function puntoCercaDeCaja(p, caja, holgura) {
  const dx = Math.max(0, Math.abs(p.x - caja.x) - caja.w / 2);
  const dy = Math.max(0, Math.abs(p.y - caja.y) - caja.h / 2);
  return Math.hypot(dx, dy) <= holgura;
}

/** Punto donde el rayo (o + t·d, t ≥ 0) sale de la caja {x,y,w,h} (centro y tamaño). null si no la cruza. */
export function salidaRayo(o, d, caja) {
  const x0 = caja.x - caja.w / 2, x1 = caja.x + caja.w / 2, y0 = caja.y - caja.h / 2, y1 = caja.y + caja.h / 2;
  let tmin = -Infinity, tmax = Infinity;
  for (const [p, v, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1]]) {
    if (Math.abs(v) < 1e-9) { if (p < a || p > b) return null; continue; }
    const t1 = (a - p) / v, t2 = (b - p) / v;
    tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2));
  }
  if (tmax < tmin || tmax < 0) return null;
  return { x: o.x + d.x * tmax, y: o.y + d.y * tmax };
}

/** Punta y ángulo de la raqueta a partir de su caja y de la muñeca (mango). codo es opcional (desempata el sentido). */
export function estimarPunta(caja, muneca, codo = null) {
  if (!caja || !muneca) return null;
  const c = { x: caja.x, y: caja.y };
  let d = { x: c.x - muneca.x, y: c.y - muneca.y };
  const L = Math.hypot(d.x, d.y), tam = Math.max(caja.w, caja.h);
  let fiable = true;
  if (L < 0.18 * tam) { // muñeca casi en el centro de la caja: usar el eje largo
    fiable = false;
    const largo = caja.w >= caja.h ? { x: 1, y: 0 } : { x: 0, y: 1 };
    let s = 1;
    if (codo) { const a = { x: muneca.x - codo.x, y: muneca.y - codo.y }; s = Math.sign(a.x * largo.x + a.y * largo.y) || 1; } // mismo sentido que el antebrazo
    d = { x: largo.x * s, y: largo.y * s };
  } else d = { x: d.x / L, y: d.y / L };
  const punta = salidaRayo(muneca, d, caja) ?? { x: c.x + d.x * tam / 2, y: c.y + d.y * tam / 2 };
  const v = { x: punta.x - muneca.x, y: punta.y - muneca.y };
  return { punta, angulo: grados(Math.atan2(-v.y, v.x)), largo: Math.hypot(v.x, v.y), fiable };
}

/** Promedio de ángulos (grados) sin el salto de ±180°. */
function mezclarAngulo(a, b, w) {
  const r = (x) => (x * Math.PI) / 180;
  return grados(Math.atan2((1 - w) * Math.sin(r(a)) + w * Math.sin(r(b)), (1 - w) * Math.cos(r(a)) + w * Math.cos(r(b))));
}

/**
 * Sigue la raqueta de la mano dominante.
 *  - Solo acepta cajas cerca de una muñeca: el centro a ≤ `radio` troncos, o la muñeca junto al borde de la caja
 *    (raqueta grande de frente, cuyo centro queda lejos de la mano). Descarta las del fondo.
 *  - Una caja de baja confianza (≥ umbralContinuar) se acepta si cae cerca de donde se espera la raqueta.
 *  - Si el detector no la ve, la mantiene unos cuadros (máx. `maxPerdidas` corridas) moviéndola con la muñeca (origen "seguida"),
 *    pero solo si la última detección tenía confianza ≥ `minHold`: en las pruebas, mantener cajas de baja confianza inventaba raquetas (carteles, brazos).
 */
export class SeguidorRaqueta {
  constructor({ radio = 2.5, umbralContinuar = 0.2, maxPerdidas = 3, minHold = 0.3, alfa = 0.6 } = {}) {
    Object.assign(this, { radio, umbralContinuar, maxPerdidas, minHold, alfa });
    this.e = null; this.perdidas = 0;
  }
  reiniciar() { this.e = null; this.perdidas = 0; }

  /**
   * cands: cajas {x,y,w,h,score,min} de la última corrida del detector (solo si `frescos`).
   * muneca / otraMuneca / codo: puntos en px (o null). tronco en px. Devuelve la raqueta a dibujar o null.
   */
  actualizar(cands, frescos, muneca, otraMuneca, codo, tronco) {
    if (!muneca) { this.e = null; return null; }
    const T = tronco ?? 100;
    if (frescos) {
      // Cerca del centro (raqueta chica) o con la muñeca junto a la caja (raqueta grande, de frente:
      // el centro de la cabeza queda lejos de la mano y el radio fijo la descartaba).
      const cerca = (o) => [muneca, otraMuneca].filter(Boolean).some((p) => dist(o, p) <= this.radio * T || puntoCercaDeCaja(p, o, 0.85 * T));
      const esperada = this.e ? { x: muneca.x + this.e.dx, y: muneca.y + this.e.dy } : null;
      let mejor = null, mejorPts = -Infinity;
      for (const o of cands) {
        if (!cerca(o)) continue;
        const continua = esperada && dist(o, esperada) <= 0.9 * T + 0.5 * Math.max(this.e.w, this.e.h);
        if (o.score < (continua ? this.umbralContinuar : o.min)) continue;
        const pts = o.score + (continua ? 0.15 : 0) - 0.05 * dist(o, muneca) / T;
        if (pts > mejorPts) { mejorPts = pts; mejor = o; }
      }
      if (mejor) {
        const dx = mejor.x - muneca.x, dy = mejor.y - muneca.y;
        if (this.e && dist({ x: dx, y: dy }, { x: this.e.dx, y: this.e.dy }) < 1.2 * T) {
          const a = this.alfa, e = this.e;
          this.e = { dx: e.dx + a * (dx - e.dx), dy: e.dy + a * (dy - e.dy), w: e.w + a * (mejor.w - e.w), h: e.h + a * (mejor.h - e.h), score: mejor.score, n: e.n + 1 };
        } else this.e = { dx, dy, w: mejor.w, h: mejor.h, score: mejor.score, n: 1 };
        this.perdidas = 0; this.origen = mejor.origen ?? "modelo";
      } else if (this.e && (++this.perdidas > this.maxPerdidas || this.e.score < this.minHold)) this.e = null; // solo se mantiene una raqueta que se vio con confianza
    }
    if (!this.e) return null;
    const e = this.e, vista = this.perdidas === 0;
    const caja = { x: muneca.x + e.dx, y: muneca.y + e.dy, w: e.w, h: e.h, score: vista ? e.score : e.score * Math.pow(0.8, this.perdidas), origen: vista ? this.origen : "seguida" };
    const pt = estimarPunta(caja, muneca, codo);
    return pt ? { ...caja, punta: pt.punta, angulo: pt.angulo, fiable: pt.fiable } : caja;
  }
}
