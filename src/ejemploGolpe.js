// Golpe de ejemplo sintético (derecha, diestro) para probar la vista 3D sin video.
// No sale de un clip: es una pose construida, en la convención de MediaPipe world.
// `node demo/generar_golpe_ejemplo.mjs` vuelve a escribir demo/golpe_ejemplo_3d.json.

import { esReves } from "./vista3d.js";

const FPS = 30;
const N = 33; // t = i/30, impacto en i = 18 → 0,6 s. Ventana ≈ 0,6 s antes y 0,47 s después.
const T_FIN = (N - 1) / FPS;
const PARES = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];

const clamp01 = (u) => Math.max(0, Math.min(1, u));
const suave = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const easeIn = (u) => { u = clamp01(u); return u * u * u; };
const easeOut = (u) => { u = clamp01(u); return 1 - (1 - u) ** 3; };
const lerp = (a, b, u) => a + (b - a) * u;
const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

function clave(claves, t) {
  if (t <= claves[0].t) return claves[0].v;
  for (let i = 1; i < claves.length; i++) {
    if (t <= claves[i].t || i === claves.length - 1) {
      const u = (t - claves[i - 1].t) / (claves[i].t - claves[i - 1].t);
      const modo = claves[i].ease ?? "suave";
      const e = modo === "in" ? easeIn(u) : modo === "out" ? easeOut(u) : suave(u);
      return typeof claves[0].v === "number" ? lerp(claves[i - 1].v, claves[i].v, e) : lerp3(claves[i - 1].v, claves[i].v, e);
    }
  }
  return claves[claves.length - 1].v;
}

function rotY(p, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const esc = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
function unit(a) { const n = len(a); return n < 1e-8 ? [0, 1, 0] : esc(a, 1 / n); }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

function codoIK(hombro, muneca, l1, l2, polo) {
  let dir = sub(muneca, hombro);
  let d = len(dir);
  const max = l1 + l2 - 1e-4, min = Math.abs(l1 - l2) + 1e-4;
  if (d > max) { dir = esc(unit(dir), max); d = max; }
  else if (d < min) { dir = esc(unit(dir), min); d = min; }
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const eje = unit(dir);
  const proy = polo[0] * eje[0] + polo[1] * eje[1] + polo[2] * eje[2];
  let hacia = sub(polo, esc(eje, proy));
  if (len(hacia) < 1e-4) hacia = unit(cross(eje, [0, 0, 1]));
  else hacia = unit(hacia);
  return add(hombro, add(esc(eje, Math.cos(ang) * l1), esc(hacia, Math.sin(ang) * l1)));
}

function dedos(muneca, codo, lado) {
  const dir = unit(sub(muneca, codo));
  const indice = add(muneca, esc(dir, 0.09));
  let lateral = cross(dir, [0, 1, 0]);
  if (len(lateral) < 1e-4) lateral = [lado, 0, 0];
  lateral = unit(lateral);
  return {
    indice,
    menique: add(indice, esc(lateral, 0.035 * lado)),
    pulgar: add(muneca, esc(lateral, -0.04 * lado)),
  };
}

const HIP = [
  { t: 0, v: -0.45 },
  { t: 0.28, v: -0.55, ease: "suave" },
  { t: 0.6, v: 0.35, ease: "in" },
  { t: T_FIN, v: 0.7, ease: "out" },
];
const HOMBRO = [
  { t: 0, v: -0.85 },
  { t: 0.28, v: -1.2, ease: "suave" },
  { t: 0.6, v: 0.05, ease: "in" },
  { t: T_FIN, v: 0.9, ease: "out" },
];
const MUNECA = [
  { t: 0, v: [0.26, 0.28, -0.02] },
  { t: 0.28, v: [0.34, 0.4, -0.2], ease: "suave" },
  { t: 0.6, v: [0.06, 0.24, 0.46], ease: "in" },
  { t: T_FIN, v: [-0.32, 0.6, 0.0], ease: "out" },
];
const PESO = [
  { t: 0, v: -0.02 },
  { t: 0.28, v: 0.0, ease: "suave" },
  { t: 0.6, v: 0.14, ease: "in" },
  { t: T_FIN, v: 0.12, ease: "out" },
];
const PASO = [
  { t: 0, v: -0.04 },
  { t: 0.6, v: -0.02, ease: "suave" },
  { t: T_FIN, v: 0.18, ease: "out" },
];

function pierna(hip, peso, extra) {
  const ankle = [hip[0], -0.84, hip[2] - peso + extra];
  const knee = [(hip[0] + ankle[0]) / 2, -0.42, (hip[2] + ankle[2]) / 2 + 0.055];
  return {
    knee, ankle,
    heel: [ankle[0], -0.89, ankle[2] - 0.05],
    toe: [ankle[0], -0.84, ankle[2] + 0.14],
  };
}

/** Un cuadro en coordenadas del jugador: +x a su derecha, +y arriba, +z hacia la red. */
function cuadroJugador(t, opciones) {
  const reves = esReves(opciones.tipo);
  const signo = reves ? -1 : 1;
  const defecto = opciones.defecto ?? null;
  let hipYaw = clave(HIP, t) * signo;
  let shoYaw = clave(HOMBRO, t) * signo;
  if (defecto === "sin-rotacion") shoYaw = hipYaw;
  let peso = defecto === "sin-peso" ? 0 : clave(PESO, t);
  let paso = defecto === "pie-quieto" ? -0.02 : clave(PASO, t);

  const hipL = rotY([-0.11, 0, 0], hipYaw);
  const hipR = rotY([0.11, 0, 0], hipYaw);
  const shoL = rotY([-0.18, 0.5, 0], shoYaw);
  const shoR = rotY([0.18, 0.5, 0], shoYaw);
  const atrasDer = !reves;
  const pL = pierna(hipL, peso, atrasDer ? 0 : paso);
  const pR = pierna(hipR, peso, atrasDer ? paso : 0);

  // «detras»: el swing sigue hacia la red, pero el contacto queda detrás de la cadera.
  const clavesMuneca = defecto === "detras"
    ? [
      { t: 0, v: [0.26, 0.28, -0.15] },
      { t: 0.28, v: [0.34, 0.4, -0.48], ease: "suave" },
      { t: 0.6, v: [0.06, 0.24, -0.2], ease: "in" },
      { t: T_FIN, v: [0.02, 0.42, -0.05], ease: "out" },
    ]
    : MUNECA;
  let muneca = clave(clavesMuneca, t);
  muneca = [muneca[0] * signo, muneca[1], muneca[2]];
  // El brazo de la raqueta sigue siendo el derecho en el esqueleto canónico (el zurdo se espeja después).
  const codo = codoIK(shoR, muneca, 0.3, 0.27, [signo, -0.25, -0.35]);
  const mano = dedos(muneca, codo, signo);

  const codoL = add(shoL, rotY([-0.05, -0.22, 0.05], shoYaw));
  const munecaL = add(shoL, rotY([-0.02, -0.42, 0.1], shoYaw));
  const manoL = dedos(munecaL, codoL, -1);

  let nariz = rotY([0, 0.68, 0.04], shoYaw);
  if (defecto === "cabeza" && t >= 0.5) nariz = add(nariz, [0, 0.22 * Math.min(1, (t - 0.5) / 0.1), 0]);
  const orejaL = rotY([-0.08, 0.66, 0], shoYaw);
  const orejaR = rotY([0.08, 0.66, 0], shoYaw);
  const ojoL = rotY([-0.03, 0.7, 0.05], shoYaw);
  const ojoR = rotY([0.03, 0.7, 0.05], shoYaw);

  const p = Array.from({ length: 33 }, () => [0, 0.6, 0]);
  const poner = (i, v) => { p[i] = v; };
  poner(0, nariz);
  poner(1, add(ojoL, [-0.01, 0, 0])); poner(2, ojoL); poner(3, add(ojoL, [0.012, 0, 0]));
  poner(4, add(ojoR, [-0.012, 0, 0])); poner(5, ojoR); poner(6, add(ojoR, [0.01, 0, 0]));
  poner(7, orejaL); poner(8, orejaR);
  poner(9, rotY([-0.02, 0.64, 0.045], shoYaw)); poner(10, rotY([0.02, 0.64, 0.045], shoYaw));
  poner(11, shoL); poner(12, shoR); poner(13, codoL); poner(14, codo);
  poner(15, munecaL); poner(16, muneca);
  poner(17, manoL.menique); poner(18, mano.menique);
  poner(19, manoL.indice); poner(20, mano.indice);
  poner(21, manoL.pulgar); poner(22, mano.pulgar);
  poner(23, hipL); poner(24, hipR);
  poner(25, pL.knee); poner(26, pR.knee);
  poner(27, pL.ankle); poner(28, pR.ankle);
  poner(29, pL.heel); poner(30, pR.heel);
  poner(31, pL.toe); poner(32, pR.toe);
  return p;
}

function aMediaPipe(p) {
  const r = (n) => Math.round(n * 10000) / 10000;
  return [r(-p[0]), r(-p[1]), r(-p[2])];
}

/**
 * @param {{ mano?: "diestro"|"zurdo", tipo?: string, defecto?: null|"detras"|"cabeza"|"sin-rotacion"|"pie-quieto"|"sin-peso", nombre?: string }} [opciones]
 * defecto deforma el golpe a propósito para las pruebas (una indicación deja de cumplirse).
 */
export function generarGolpeEjemplo(opciones = {}) {
  const mano = opciones.mano ?? "diestro";
  const tipo = opciones.tipo ?? "derecha";
  const cuadros = [];
  for (let i = 0; i < N; i++) {
    const t = i / FPS;
    const pts = cuadroJugador(t, { ...opciones, tipo });
    if (mano === "zurdo") {
      for (const q of pts) q[0] = -q[0];
      for (const [a, b] of PARES) { const tmp = pts[a]; pts[a] = pts[b]; pts[b] = tmp; }
    }
    cuadros.push({ t: Math.round(t * 10000) / 10000, p: pts.map(aMediaPipe) });
  }
  return {
    nombre: opciones.nombre ?? "Derecha de ejemplo",
    nota: "Poses sintéticas, no capturadas de un video. Sirven para abrir la vista demostrativa sin cámara ni clip.",
    licencia: "Generado para este repositorio; mismo uso que el código de la app.",
    mano, tipo,
    fps: FPS,
    tImpacto: 0.6,
    sistema: "mediapipe-world",
    ejes: "x a la derecha de la imagen, y hacia abajo, z menor = más cerca de la cámara. Origen en el centro de las caderas de cada cuadro.",
    cuadros,
  };
}
