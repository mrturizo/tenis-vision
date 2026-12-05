// Calibración de escala (v0.7): pasar distancias de píxeles a centímetros con una referencia conocida.
// Módulo independiente de la interfaz para que lo reusen otras vistas (vista celular, práctica contra la pared…).
//
// Una calibración es solo un factor cm/px válido para el plano donde estaba la referencia:
//   - "raqueta": el usuario toca el extremo del mango y la punta de la cabeza (largo editable, 68,5 cm por defecto).
//   - "cancha":  el usuario toca dos puntos de una línea de la cancha de largo conocido (medidas ITF).
//   - "raqueta-auto": mediana de la diagonal de las cajas de la raqueta detectadas (aproximada, ver LIMITES).
// Sin calibración no se devuelven centímetros: solo medidas relativas al tronco del jugador.

export const LARGO_RAQUETA_CM = 68.5; // largo típico de una raqueta de adulto (el reglamento ITF permite hasta 73,7 cm)

// Medidas oficiales de la cancha (ITF, Reglas del Tenis, regla 1), en cm.
export const LINEAS_CANCHA = [
  { clave: "fondo_dobles", nombre: "Línea de fondo completa (dobles)", cm: 1097 },
  { clave: "fondo_individual", nombre: "Línea de fondo entre laterales de individuales", cm: 823 },
  { clave: "cuadro_saque_ancho", nombre: "Ancho del cuadro de saque", cm: 411.5 },
  { clave: "red_saque", nombre: "Red → línea de saque", cm: 640 },
  { clave: "saque_fondo", nombre: "Línea de saque → línea de fondo", cm: 548.5 },
  { clave: "pasillo", nombre: "Pasillo de dobles (ancho)", cm: 137 },
  { clave: "largo_cancha", nombre: "Largo total de la cancha", cm: 2377 },
];

export const MIN_MUESTRAS_AUTO = 20;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Calibracion {
  constructor() { this.limpiar(); }
  limpiar() { this.cmPorPx = null; this.fuente = null; this.refCm = null; this.refPx = null; this.puntos = null; this.detalle = ""; this.aprox = false; }
  get ok() { return Number.isFinite(this.cmPorPx) && this.cmPorPx > 0; }

  /** Dos puntos (px de la imagen) separados `cm` centímetros en la realidad. */
  desdeDosPuntos(a, b, cm, fuente = "raqueta", detalle = "") {
    const px = dist(a, b);
    if (!(px >= 8) || !(cm > 0)) throw new Error("Los dos puntos están demasiado cerca o la medida no es válida.");
    this.cmPorPx = cm / px; this.fuente = fuente; this.refCm = cm; this.refPx = px; this.puntos = [a, b]; this.detalle = detalle; this.aprox = false;
    return this;
  }

  /** Largo en px de la raqueta estimado por el detector (ver MuestrasRaqueta). Siempre aproximado. */
  desdeRaquetaAuto(est, cm = LARGO_RAQUETA_CM) {
    if (!est || !(est.px > 8) || est.n < MIN_MUESTRAS_AUTO) throw new Error(`Faltan detecciones de la raqueta (hay ${est?.n ?? 0}, se necesitan ${MIN_MUESTRAS_AUTO}).`);
    this.cmPorPx = cm / est.px; this.fuente = "raqueta-auto"; this.refCm = cm; this.refPx = est.px; this.puntos = null; this.detalle = `${est.n} detecciones`; this.aprox = true;
    return this;
  }

  aCm(px) { return this.ok && Number.isFinite(px) ? px * this.cmPorPx : null; }

  /**
   * Texto para una distancia en px. Con calibración: «59 cm» («≈59 cm» si es aproximada).
   * Sin calibración: relativa al tronco («1,4× tronco»), o null si tampoco hay tronco.
   */
  texto(px, troncoPx = null) {
    if (!Number.isFinite(px)) return null;
    if (this.ok) return `${this.aprox ? "≈" : ""}${Math.round(px * this.cmPorPx)} cm`;
    if (Number.isFinite(troncoPx) && troncoPx > 10) return `${(px / troncoPx).toFixed(1).replace(".", ",")}× tronco`;
    return null;
  }

  resumen() {
    if (!this.ok) return "sin calibrar";
    const nom = { raqueta: "raqueta", cancha: "línea de la cancha", "raqueta-auto": "raqueta detectada (aprox.)" }[this.fuente] ?? this.fuente;
    return `${nom} · ${String(+this.refCm.toFixed(1)).replace(".", ",")} cm = ${Math.round(this.refPx)} px`;
  }

  aJSON() { return this.ok ? { cmPorPx: this.cmPorPx, fuente: this.fuente, refCm: this.refCm, refPx: this.refPx, puntos: this.puntos, detalle: this.detalle, aprox: this.aprox } : null; }
  static desdeJSON(o) { const c = new Calibracion(); if (o && o.cmPorPx > 0) Object.assign(c, o); return c; }
}

/**
 * Junta los largos en px de la raqueta detectada para la calibración automática.
 * Solo usa detecciones frescas del modelo (no las cajas «seguidas»). La diagonal de la caja alineada con
 * los ejes se acerca al largo de la raqueta cuando está paralela a la imagen, pero el ancho de la cabeza la
 * alarga y el escorzo (raqueta hacia la cámara) la acorta: por eso se usa la mediana y se marca «≈».
 */
export class MuestrasRaqueta {
  constructor(max = 300) { this.max = max; this.px = []; }
  limpiar() { this.px = []; }
  agregar(r) {
    if (!r || r.origen === "seguida" || !(r.w > 0) || !(r.h > 0)) return false;
    this.px.push(Math.hypot(r.w, r.h)); if (this.px.length > this.max) this.px.shift();
    return true;
  }
  estimacion() {
    const n = this.px.length; if (!n) return { px: null, n: 0 };
    const s = [...this.px].sort((a, b) => a - b);
    return { px: n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2, n };
  }
}

/** Mediana móvil para que los números en pantalla no salten cuadro a cuadro. */
export class Suavizador {
  constructor(n = 9) { this.n = n; this.v = new Map(); }
  agregar(clave, x) {
    let a = this.v.get(clave); if (!a) this.v.set(clave, (a = []));
    if (Number.isFinite(x)) { a.push(x); if (a.length > this.n) a.shift(); } else if (a.length) a.shift();
    if (!a.length) return null;
    const s = [...a].sort((p, q) => p - q), m = s.length;
    return m % 2 ? s[(m - 1) / 2] : (s[m / 2 - 1] + s[m / 2]) / 2;
  }
  limpiar() { this.v.clear(); }
}
