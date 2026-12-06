// Vista demostrativa del golpe: ventana de poseWorldLandmarks, fases e indicaciones.
//
// Contrato para otros modos (por ejemplo la práctica contra la pared, cuando se una):
// un golpe puede traer `vista3d` con { mano, tipo, cuadros: [{ t, p }], impacto }.
// `prepararVista3d` acepta esa ventana y calcula fases e indicaciones.
// El visor se abre con `abrirVisor` (src/visor3d.js). No depende del modo pared.
//
// Convención guardada (MediaPipe world): x a la derecha de la imagen, y hacia abajo,
// z menor = más cerca de la cámara. Origen en el centro de las caderas de cada cuadro.
// Dentro de este módulo se pasa a una escena con y hacia arriba y +z hacia la cámara:
//   escena = [x, -y, -z]
//
// Las indicaciones son HEURÍSTICAS (ver UMBRALES_VISTA3D). No son una medida clínica
// ni un rango publicado. La profundidad de una sola cámara es aproximada.

import { UMBRALES_VISTA3D } from "./config.js";

export const LM = {
  nariz: 0,
  hombroI: 11, hombroD: 12, codoI: 13, codoD: 14, munecaI: 15, munecaD: 16,
  meniqueI: 17, meniqueD: 18, indiceI: 19, indiceD: 20,
  caderaI: 23, caderaD: 24, rodillaI: 25, rodillaD: 26,
  tobilloI: 27, tobilloD: 28, pieI: 31, pieD: 32,
};

export const NOMBRES_FASE = {
  preparacion: "Preparación y carga",
  aceleracion: "Aceleración",
  impacto: "Impacto",
  terminacion: "Terminación relajada",
};

export const NOTA_HEURISTICA = "Marcas heurísticas de esta vista, no una medida biomecánica. La profundidad de MediaPipe con una sola cámara es aproximada: el eje del golpe sale del propio swing, y el peso se lee de la cadera respecto a los tobillos porque el origen del mundo está en la cadera en cada cuadro.";

const r4 = (n) => Math.round(n * 10000) / 10000;

export function esReves(tipo) {
  return tipo === "reves" || tipo === "reves1" || tipo === "reves2" || tipo === "volea_reves";
}

export function munecaDominante(mano) { return mano === "zurdo" ? LM.munecaI : LM.munecaD; }
export function codoDominante(mano) { return mano === "zurdo" ? LM.codoI : LM.codoD; }
export function indiceDominante(mano) { return mano === "zurdo" ? LM.indiceI : LM.indiceD; }

/** Pie de atrás: el del lado de la raqueta en la derecha, el contrario en el revés. */
export function pieAtras(mano, tipo) {
  const derecho = (mano !== "zurdo") !== esReves(tipo);
  return derecho ? LM.tobilloD : LM.tobilloI;
}

/** MediaPipe world → escena (x imagen, y arriba, z hacia la cámara). */
export function aEscena(p) {
  return [p[0], -p[1], -p[2]];
}
export function aEscenaLista(puntos) {
  return puntos.map(aEscena);
}

export function suavizarCuadros(cuadros, radio = UMBRALES_VISTA3D.suavizadoRadio) {
  if (!cuadros?.length) return [];
  const n = cuadros.length;
  const m = cuadros[0].p.length;
  const r = Math.max(0, radio | 0);
  return cuadros.map((c, i) => {
    const i0 = Math.max(0, i - r), i1 = Math.min(n - 1, i + r);
    const w = i1 - i0 + 1;
    const p = [];
    for (let k = 0; k < m; k++) {
      let x = 0, y = 0, z = 0;
      for (let j = i0; j <= i1; j++) {
        const q = cuadros[j].p[k];
        x += q[0]; y += q[1]; z += q[2];
      }
      p.push([r4(x / w), r4(y / w), r4(z / w)]);
    }
    return { t: r4(c.t), p };
  });
}

/** Recorta el búfer del detector a la ventana del impacto. */
export function ventanaDesdeBuffer(buf, tImpacto, umbrales = UMBRALES_VISTA3D) {
  const antes = umbrales.antesS, despues = umbrales.despuesS;
  const cuadros = [];
  for (const f of buf ?? []) {
    if (!f?.mundoPts || f.mundoPts.length < 33 || !Number.isFinite(f.t)) continue;
    if (f.t < tImpacto - antes - 1e-4 || f.t > tImpacto + despues + 1e-4) continue;
    cuadros.push({ t: r4(f.t), p: f.mundoPts });
  }
  return limitarCuadros(cuadros, umbrales.maxCuadros, tImpacto);
}

/** Baja la cantidad de cuadros conservando el del impacto. */
export function limitarCuadros(cuadros, max = UMBRALES_VISTA3D.maxCuadros, tImpacto = null) {
  if (!cuadros || cuadros.length <= max) return cuadros ? cuadros.slice() : [];
  const iImp = tImpacto == null ? null : indiceCercano(cuadros, tImpacto);
  const elegidos = new Set();
  const paso = (cuadros.length - 1) / Math.max(1, max - 1);
  for (let k = 0; k < max; k++) elegidos.add(Math.round(k * paso));
  if (iImp != null) {
    elegidos.add(iImp);
    while (elegidos.size > max) {
      let peor = null, dMin = Infinity;
      for (const i of elegidos) {
        if (i === iImp) continue;
        const d = Math.abs(i - iImp);
        if (d < dMin) { dMin = d; peor = i; }
      }
      if (peor == null) break;
      elegidos.delete(peor);
    }
  }
  return [...elegidos].sort((a, b) => a - b).map((i) => cuadros[i]);
}

function indiceCercano(cuadros, t) {
  let b = 0, d = Infinity;
  for (let i = 0; i < cuadros.length; i++) {
    const dd = Math.abs(cuadros[i].t - t);
    if (dd < d) { d = dd; b = i; }
  }
  return b;
}

function envolverRad(d) { return Math.atan2(Math.sin(d), Math.cos(d)); }
function dist3(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function escala(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function largo(a) { return Math.hypot(a[0], a[1], a[2]); }
function unit(a) { const n = largo(a); return n < 1e-8 ? null : escala(a, 1 / n); }
function medio(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }
function dotH(a, eje) { return a[0] * eje[0] + a[2] * eje[2]; }

function yaw(a, b) { return Math.atan2(b[2] - a[2], b[0] - a[0]); }

function horizontal(x, z) {
  const n = Math.hypot(x, z);
  if (n < 1e-6) return null;
  return [x / n, 0, z / n];
}

function velocidades(cuadros, escena, indice) {
  const v = new Array(cuadros.length).fill(0);
  for (let i = 1; i < cuadros.length; i++) {
    const dt = Math.max(1e-4, cuadros[i].t - cuadros[i - 1].t);
    v[i] = dist3(escena[i][indice], escena[i - 1][indice]) / dt;
  }
  return v;
}

function separacionGrados(escena) {
  return escena.map((p) => envolverRad(yaw(p[LM.hombroI], p[LM.hombroD]) - yaw(p[LM.caderaI], p[LM.caderaD])) * 180 / Math.PI);
}

/**
 * Fases de la vista: preparación/carga, aceleración, impacto y terminación.
 * El impacto es el cuadro del detector (tImpacto) o, si no viene, el pico de
 * velocidad de la muñeca. La carga termina en la mayor separación |cadera−hombros|
 * hasta ese cuadro. La aceleración empieza cuando la muñeca supera el 45 % de
 * su pico previo al impacto. La terminación se congela en el cuadro lento en
 * que la muñeca ya se alejó del contacto.
 */
export function segmentarFases(cuadros, opciones = {}) {
  const mano = opciones.mano ?? "diestro";
  const n = cuadros.length;
  if (!n) throw new Error("sin cuadros");
  const escena = cuadros.map((c) => aEscenaLista(c.p));
  const iMun = munecaDominante(mano);
  const vel = velocidades(cuadros, escena, iMun);
  const sep = separacionGrados(escena);
  let iImpacto = opciones.tImpacto == null ? 0 : indiceCercano(cuadros, opciones.tImpacto);
  if (opciones.tImpacto == null) {
    let pico = -Infinity;
    for (let i = 0; i < n; i++) if (vel[i] > pico) { pico = vel[i]; iImpacto = i; }
  }
  iImpacto = Math.max(0, Math.min(n - 1, iImpacto));

  let iCarga = 0, mejorSep = -1;
  for (let i = 0; i <= iImpacto; i++) {
    const a = Math.abs(sep[i]);
    if (a > mejorSep) { mejorSep = a; iCarga = i; }
  }
  const picoPre = Math.max(0, ...vel.slice(0, iImpacto + 1));
  const umbralV = Math.max(0.15, 0.45 * picoPre);
  let iAcel = iCarga;
  for (let i = iCarga; i < iImpacto; i++) {
    if (vel[i] >= umbralV) { iAcel = i; break; }
  }
  if (iAcel === iCarga && iImpacto > iCarga) {
    let m = Infinity;
    for (let i = iCarga; i < iImpacto; i++) if (vel[i] < m) { m = vel[i]; iAcel = i; }
  }

  const picoImp = vel[iImpacto] || picoPre;
  let iFin = n - 1, mejorD = -1;
  const mun = (i) => escena[i][iMun];
  for (let i = iImpacto; i < n; i++) {
    const d = dist3(mun(i), mun(iImpacto));
    const quieto = vel[i] <= 0.40 * picoImp || i === n - 1;
    if (i === iImpacto) continue;
    if (quieto && d >= mejorD) { mejorD = d; iFin = i; }
  }
  if (n === 1) iFin = 0;

  const indices = { carga: iCarga, aceleracion: iAcel, impacto: iImpacto, terminacion: iFin };
  return { indices, velocidad: vel, separacion: sep, escena };
}

export function faseDe(u, indices) {
  const i = Math.round(Math.max(0, u));
  if (i < indices.aceleracion) return "preparacion";
  if (i < indices.impacto) return "aceleracion";
  if (i === indices.impacto) return "impacto";
  return "terminacion";
}

/** Eje horizontal del golpe (escena), apuntando hacia donde viaja la muñeca hasta el impacto. */
export function ejeGolpe(escena, iDesde, iImpacto, iMuneca) {
  const viaje = sub(escena[iImpacto][iMuneca], escena[iDesde][iMuneca]);
  const porViaje = horizontal(viaje[0], viaje[2]);
  const hipL = escena[iImpacto][LM.caderaI], hipR = escena[iImpacto][LM.caderaD];
  const linea = horizontal(hipR[0] - hipL[0], hipR[2] - hipL[2]);
  if (!linea) return porViaje ?? [0, 0, 1];
  const n1 = horizontal(-linea[2], linea[0]);
  const n2 = n1 ? [-n1[0], 0, -n1[2]] : null;
  if (!porViaje || !n1) {
    const c = medio(hipL, hipR), w = escena[iImpacto][iMuneca];
    return horizontal(w[0] - c[0], w[2] - c[2]) ?? [0, 0, 1];
  }
  const d1 = n1[0] * porViaje[0] + n1[2] * porViaje[2];
  const d2 = n2[0] * porViaje[0] + n2[2] * porViaje[2];
  // Si la cadera está de canto al swing, su normal se alinea con el viaje.
  // Si no, manda el viaje de la muñeca (cámara de lado o de frente).
  return (d1 >= d2 ? d1 : d2) > 0.35 ? (d1 >= d2 ? n1 : n2) : porViaje;
}

function proyeccion(p, origen, eje) {
  return (p[0] - origen[0]) * eje[0] + (p[2] - origen[2]) * eje[2];
}

const fmtNum = (n, d) => n.toLocaleString("es-CO", { maximumFractionDigits: d, minimumFractionDigits: d });

/**
 * Cinco indicaciones. Verde si cumple el umbral, ámbar si no.
 * - delante: en el impacto, la muñeca está por delante de la cadera en el eje del golpe.
 * - peso: la cadera avanza respecto al punto medio de los tobillos (el mundo de MediaPipe no trae traslación de la pelvis).
 * - rotacion: grados de |separación hombros−cadera| máximos hasta el impacto.
 * - pie: el pie de atrás avanza en el eje del golpe entre el impacto y la terminación.
 * - cabeza: la nariz, respecto al centro de los hombros, se mueve poco de la aceleración al impacto.
 */
export function calcularIndicaciones(seg, opciones = {}) {
  const mano = opciones.mano ?? "diestro";
  const tipo = opciones.tipo ?? "derecha";
  const u = { ...UMBRALES_VISTA3D, ...opciones.umbrales };
  const { indices, escena, separacion } = seg;
  const iMun = munecaDominante(mano);
  const iPie = pieAtras(mano, tipo);
  const i0 = indices.aceleracion;
  const iImp = indices.impacto;
  const iFin = indices.terminacion;
  const eje = ejeGolpe(escena, i0, iImp, iMun);
  const cadera = (i) => medio(escena[i][LM.caderaI], escena[i][LM.caderaD]);
  const hombros = (i) => medio(escena[i][LM.hombroI], escena[i][LM.hombroD]);
  const tobillos = (i) => medio(escena[i][LM.tobilloI], escena[i][LM.tobilloD]);

  const delante = proyeccion(escena[iImp][iMun], cadera(iImp), eje);
  const peso0 = proyeccion(cadera(i0), tobillos(i0), eje);
  const peso1 = proyeccion(cadera(iImp), tobillos(iImp), eje);
  const peso = peso1 - peso0;
  let rot = 0;
  for (let i = 0; i <= iImp; i++) rot = Math.max(rot, Math.abs(separacion[i]));
  const pie = proyeccion(escena[iFin][iPie], escena[iImp][iPie], eje);
  const narizRel = (i) => sub(escena[i][LM.nariz], hombros(i));
  const baseNariz = narizRel(i0);
  let cabeza = 0;
  for (let i = i0; i <= iImp; i++) cabeza = Math.max(cabeza, dist3(narizRel(i), baseNariz));

  const marca = (clave, texto, valor, umbral, unidad, cumpleSiMayor, ancla, momento, frase) => ({
    clave, texto, valor: r4(valor), umbral, unidad, cumple: cumpleSiMayor ? valor >= umbral : valor <= umbral,
    ancla, momento,
    detalle: frase,
  });
  return [
    marca("delante", "Golpe delante del cuerpo", delante, u.golpeDelanteM, "m", true, "muneca", "impacto",
      `La muñeca queda ${fmtNum(delante * 100, 0)} cm por delante de la cadera en el eje del golpe. Umbral heurístico: ${fmtNum(u.golpeDelanteM * 100, 0)} cm.`),
    marca("peso", "Peso hacia adelante", peso, u.pesoAdelanteM, "m", true, "pelvis", "impacto",
      `La cadera avanza ${fmtNum(peso * 100, 0)} cm respecto a los tobillos hasta el impacto. Umbral heurístico: ${fmtNum(u.pesoAdelanteM * 100, 0)} cm.`),
    marca("rotacion", "Rotación de cadera", rot, u.rotacionCaderaGrados, "°", true, "pelvis", "preparacion",
      `La separación hombros−cadera llega a ${fmtNum(rot, 0)}°. Umbral heurístico: ${fmtNum(u.rotacionCaderaGrados, 0)}°.`),
    marca("pie", "Pie de atrás acompaña", pie, u.pieAtrasM, "m", true, "pie", "terminacion",
      `El pie de atrás avanza ${fmtNum(pie * 100, 0)} cm en el eje del golpe después del impacto. Umbral heurístico: ${fmtNum(u.pieAtrasM * 100, 0)} cm.`),
    marca("cabeza", "Cabeza estable", cabeza, u.cabezaEstableM, "m", false, "nariz", "impacto",
      `La nariz se mueve ${fmtNum(cabeza * 100, 0)} cm respecto a los hombros. Umbral heurístico: ${fmtNum(u.cabezaEstableM * 100, 0)} cm.`),
  ];
}

/** Cabeza de raqueta estimada: se alarga el antebrazo, corregido por el dedo índice. */
export function puntoRaqueta(escena, mano, largoM = UMBRALES_VISTA3D.largoRaquetaM) {
  const m = escena[munecaDominante(mano)];
  const c = escena[codoDominante(mano)];
  const ind = escena[indiceDominante(mano)];
  const ante = unit(sub(m, c));
  const dedo = unit(sub(ind, m));
  let dir = ante;
  if (ante && dedo) dir = unit(add(escala(ante, 0.65), escala(dedo, 0.35))) ?? ante;
  if (!dir) return m.slice();
  return add(m, escala(dir, largoM));
}

/** Arco punteado de la rotación de cadera, en escena, del inicio del clip al impacto. */
export function arcoRotacion(escena, indices) {
  const i0 = 0, i1 = indices.impacto;
  const c0 = medio(escena[i0][LM.caderaI], escena[i0][LM.caderaD]);
  const c1 = medio(escena[i1][LM.caderaI], escena[i1][LM.caderaD]);
  const centro = medio(c0, c1);
  let a0 = yaw(escena[i0][LM.caderaI], escena[i0][LM.caderaD]);
  let a1 = yaw(escena[i1][LM.caderaI], escena[i1][LM.caderaD]);
  let d = envolverRad(a1 - a0);
  if (Math.abs(d) < 0.15) d = d >= 0 ? 0.8 : -0.8;
  const y = centro[1] + 0.12;
  const radio = 0.42;
  const puntos = [];
  const pasos = 18;
  for (let k = 0; k <= pasos; k++) {
    const a = a0 + d * (k / pasos);
    puntos.push([centro[0] + Math.cos(a) * radio, y, centro[2] + Math.sin(a) * radio]);
  }
  return { puntos, centro, y };
}

export function fpsDe(cuadros) {
  if (!cuadros || cuadros.length < 2) return 30;
  const dt = (cuadros[cuadros.length - 1].t - cuadros[0].t) / (cuadros.length - 1);
  return dt > 1e-4 ? 1 / dt : 30;
}

/** Suaviza, segmenta y calcula las indicaciones. Devuelve null si no hay ventana útil. */
export function prepararVista3d({ cuadros, tImpacto, mano = "diestro", tipo = "derecha", umbrales } = {}) {
  if (!cuadros || cuadros.length < 4) return null;
  const u = { ...UMBRALES_VISTA3D, ...umbrales };
  const suaves = suavizarCuadros(limitarCuadros(cuadros, u.maxCuadros, tImpacto), u.suavizadoRadio);
  const seg = segmentarFases(suaves, { tImpacto, mano, tipo, umbrales: u });
  const indicaciones = calcularIndicaciones(seg, { mano, tipo, umbrales: u });
  return {
    sistema: "mediapipe-world",
    mano, tipo,
    cuadros: suaves,
    fps: r4(fpsDe(suaves)),
    indices: seg.indices,
    indicaciones,
    sintetico: false,
  };
}

export { UMBRALES_VISTA3D };
