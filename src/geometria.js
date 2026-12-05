// Utilidades geométricas (reutilizables para cualquier deporte).
export const L = { // índices de MediaPipe Pose (33 puntos)
  nariz: 0, ojoI: 2, ojoD: 5, orejaI: 7, orejaD: 8,
  hombroI: 11, hombroD: 12, codoI: 13, codoD: 14, munecaI: 15, munecaD: 16,
  caderaI: 23, caderaD: 24, rodillaI: 25, rodillaD: 26, tobilloI: 27, tobilloD: 28,
};
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z ?? 0) - (b.z ?? 0) });
export const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 });
export const norma = (v) => Math.hypot(v.x, v.y, v.z ?? 0);
export const norma2 = (v) => Math.hypot(v.x, v.y);
export const dot = (a, b) => a.x * b.x + a.y * b.y + (a.z ?? 0) * (b.z ?? 0);
export const grados = (r) => (r * 180) / Math.PI;

/** Ángulo interior en b (grados) formado por a-b-c, en 3D. 180 = recto. */
export function angulo3(a, b, c) {
  const u = sub(a, b), v = sub(c, b);
  const d = norma(u) * norma(v);
  if (!d) return NaN;
  return grados(Math.acos(Math.max(-1, Math.min(1, dot(u, v) / d))));
}
/** Ángulo (grados) de un segmento proyectado en el plano horizontal x-z. */
export function anguloHorizontal(a, b) {
  return grados(Math.atan2(b.z - a.z, b.x - a.x));
}
export function envolver(d) { // a [-180, 180)
  return ((((d + 180) % 360) + 360) % 360) - 180;
}
export function visible(p, min = 0.5) { return p && (p.visibility ?? 1) >= min; }
